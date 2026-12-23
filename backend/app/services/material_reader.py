"""Membaca berkas materi papan video HeyGen (docs/75): isi tulisan apa adanya, per halaman, dari format apa pun yang lazim.

Berbeda dari document_reader (pencari soal JLPT), di sini halaman berbahasa Indonesia juga dianggap teks, furigana dibuang,
dan kalimat yang terpotong pindah baris disambung lagi. Halaman tanpa teks (hasil pindai, foto, slide berupa gambar) dikumpulkan
menjadi satu PDF untuk dibaca OCR di AI Worker."""
import csv
import io
import re
import zipfile
from dataclasses import dataclass, field
from html.parser import HTMLParser
from xml.etree import ElementTree as ET

from app.services.document_reader import DocumentReadError, decode_text, ext_of

MAX_PAGES = 60
MAX_XML = 30 * 1024 * 1024
MIN_LETTERS = 12            # halaman dengan huruf lebih sedikit dari ini dan bergambar dianggap gambar
_LETTER = re.compile(r"[A-Za-zÀ-ÿぁ-ゖァ-ヺ一-鿿々]")
_KANA = re.compile(r"[ぁ-ゖァ-ヺー\s]+")
_BULLET = re.compile(r"^\s*(?:[•●・◆■□▶→\-–*#>①-⑳]|\(?\d{1,2}[.)）．、])")
_DONE = re.compile(r"[。！？.!?:：」』）)]\s*$")
_LATIN_END, _LATIN_START = re.compile(r"[A-Za-zÀ-ÿ0-9,;]$"), re.compile(r"^[A-Za-zÀ-ÿ0-9(\"“]")


@dataclass
class Material:
    pages: list[dict] = field(default_factory=list)      # [{page, text}], text kosong = menunggu OCR
    scans: list[int] = field(default_factory=list)       # nomor halaman di `pdf` yang dibaca OCR, sama dengan nomor di pages
    pdf: bytes | None = None                             # PDF gambar yang dibuat di sini. None = PDF aslinya
    warnings: list[str] = field(default_factory=list)


def _letters(text: str) -> int:
    return len(_LETTER.findall(text))


def _tag(e) -> str:
    return e.tag.rsplit("}", 1)[-1] if isinstance(e.tag, str) else ""


def _xml(z: zipfile.ZipFile, name: str):
    if z.getinfo(name).file_size > MAX_XML:
        raise DocumentReadError("Isi berkas terlalu besar untuk diproses")
    try:
        return ET.fromstring(z.read(name))
    except ET.ParseError as e:
        raise DocumentReadError("Berkas rusak atau tidak bisa dibaca") from e


def _numbered(names: list[str], pattern: str) -> list[str]:
    found = [(int(m.group(1)), n) for n in names if (m := re.fullmatch(pattern, n))]
    return [n for _, n in sorted(found)]


# ------------------------------------------------------------------ PDF dan gambar

def join_wrapped(rows: list[tuple[str, float]]) -> list[str]:
    """Baris yang terpotong karena lebar kolom disambung. rows = [(teks, seberapa penuh barisnya 0..1)]."""
    out: list[str] = []
    full = False
    for text, fill in rows:
        text = text.strip()
        if not text:
            continue
        if out and full and not _DONE.search(out[-1]) and not _BULLET.match(text):
            out[-1] += (" " if _LATIN_END.search(out[-1]) and _LATIN_START.match(text) else "") + text
        else:
            out.append(text)
        full = fill >= 0.85
    return out


def _pdf_page(page) -> str:
    """Teks satu halaman tanpa furigana, urut baca."""
    blocks = [b for b in page.get_text("dict", sort=True).get("blocks", []) if b.get("lines")]
    sizes = sorted(s["size"] for b in blocks for ln in b["lines"] for s in ln["spans"] for _ in s["text"])
    usual = sizes[len(sizes) // 2] if sizes else 0
    out: list[str] = []
    for b in blocks:
        rows, right = [], max((ln["bbox"][2] for ln in b["lines"]), default=1)
        last = None
        for ln in b["lines"]:
            text = "".join(s["text"] for s in ln["spans"] if not (s["size"] < usual * 0.72 and _KANA.fullmatch(s["text"])))
            if not text.strip():
                continue
            x0, y0, x1, y1 = ln["bbox"]
            fill = (x1 - b["bbox"][0]) / max(1, right - b["bbox"][0]) if len(b["lines"]) > 1 else 0
            # Ganti huruf di tengah baris memecah barisnya, jadi potongan yang menempel di baris yang sama disatukan
            if last and min(y1, last[3]) - max(y0, last[1]) > (y1 - y0) * 0.5 and -2 <= x0 - last[2] < (y1 - y0) * 0.8:
                rows[-1] = (rows[-1][0] + text, fill)
            else:
                rows.append((text, fill))
            last = ln["bbox"]
        out += join_wrapped(rows)
    return "\n".join(out)


def _pdf(data: bytes) -> Material:
    import pymupdf

    from app.services import page_router
    out = Material()
    try:
        doc = pymupdf.open(stream=data, filetype="pdf")
    except Exception as e:  # noqa: BLE001 - PyMuPDF memakai beberapa jenis galat untuk berkas rusak
        raise DocumentReadError("PDF rusak atau tidak bisa dibaca") from e
    with doc:
        if doc.needs_pass:
            raise DocumentReadError("PDF terkunci kata sandi. Buka kuncinya dulu lalu unggah lagi.")
        if doc.page_count > MAX_PAGES:
            out.warnings.append(f"Berkas {doc.page_count} halaman. Hanya {MAX_PAGES} halaman pertama yang dibaca.")
        for i in range(min(doc.page_count, MAX_PAGES)):
            try:
                text, route = _pdf_page(doc[i]), page_router.route_page(doc[i]).route
            except Exception:  # noqa: BLE001 - halaman rusak dibaca sebagai gambar
                text, route = "", "scan"
            readable = _letters(text) >= MIN_LETTERS and "�" not in text and "(cid:" not in text
            if route == "mixed" or (route == "scan" and not readable):
                out.scans.append(i + 1)
                text = ""
            out.pages.append({"page": i + 1, "text": text})
    return out


def _image_pdf(images: list[bytes]) -> bytes:
    """Gambar menjadi halaman PDF 300 dpi, supaya OCR membacanya pada ukuran aslinya."""
    from PIL import Image, ImageOps, UnidentifiedImageError
    try:
        import pillow_heif
        pillow_heif.register_heif_opener()
    except ImportError:
        pass
    pages = []
    for raw in images:
        try:
            img = Image.open(io.BytesIO(raw))
            img = ImageOps.exif_transpose(img)
            if img.mode in ("RGBA", "LA", "P"):
                img = img.convert("RGBA")
                back = Image.new("RGB", img.size, "white")
                back.paste(img, mask=img.getchannel("A"))
                img = back
            img = img.convert("RGB")
        except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as e:
            raise DocumentReadError("Gambar rusak atau tidak bisa dibaca") from e
        img.thumbnail((3500, 3500))
        pages.append(img)
    buf = io.BytesIO()
    pages[0].save(buf, "PDF", save_all=True, append_images=pages[1:], resolution=300, quality=92)
    return buf.getvalue()


def _with_images(texts: list[str], images: dict[int, list[bytes]], warnings: list[str] | None = None) -> Material:
    """Halaman yang hampir tanpa tulisan tetapi bergambar dibaca dari gambarnya. Nomor halaman mengikuti PDF gambar."""
    out = Material(warnings=warnings or [])
    pics: list[bytes] = []
    order: list[tuple[str, int | None]] = []
    for i, text in enumerate(texts):
        order.append((text, None))
        if _letters(text) < MIN_LETTERS:
            for raw in images.get(i, []):
                if len(pics) < MAX_PAGES and _photo(raw):
                    pics.append(raw)
                    order.append(("", len(pics)))
    if pics:
        out.pdf = _image_pdf(pics)
        out.scans = list(range(1, len(pics) + 1))
    n = len(pics)
    for text, scan in order:
        if scan is not None:
            out.pages.append({"page": scan, "text": ""})
        elif text.strip():
            n += 1
            out.pages.append({"page": n, "text": text})
    return out


def _photo(raw: bytes) -> bool:
    """Cukup besar untuk berisi tulisan (logo dan ikon dilewati)."""
    from PIL import Image
    try:
        w, h = Image.open(io.BytesIO(raw)).size
    except Exception:  # noqa: BLE001 - EMF/WMF dan sejenisnya
        return False
    return w >= 300 and h >= 150


# ------------------------------------------------------------------ Office (XML)

def _runs(p) -> str:
    """Teks satu paragraf Word/PowerPoint tanpa furigana dan tanpa salinan mc:Fallback."""
    out: list[str] = []

    def walk(e) -> None:
        for c in e:
            t = _tag(c)
            if t in ("rt", "Fallback", "delText", "instrText", "txbxContent"):
                continue
            if t == "t":
                out.append(c.text or "")
            elif t == "tab":
                out.append("\t")
            elif t in ("br", "cr"):
                out.append("\n")
            else:
                walk(c)
    walk(p)
    return "".join(out)


def _docx(z: zipfile.ZipFile) -> Material:
    lines: list[str] = []

    def walk(e) -> None:
        for c in e:
            t = _tag(c)
            if t == "Fallback":
                continue
            if t == "p":
                lines.append(_runs(c))
                for box in c.iter():
                    if _tag(box) == "txbxContent" and not any(_tag(f) == "Fallback" and box in list(f.iter()) for f in c.iter()):
                        walk(box)
            else:
                walk(c)
    walk(_xml(z, "word/document.xml"))
    media = [z.read(n) for n in z.namelist() if n.startswith("word/media/")]
    return _with_images(["\n".join(lines)], {0: media})


def _pptx(data: bytes) -> Material:
    from pptx import Presentation
    from pptx.enum.shapes import MSO_SHAPE_TYPE
    try:
        slides = list(Presentation(io.BytesIO(data)).slides)
    except Exception as e:  # noqa: BLE001
        raise DocumentReadError("PowerPoint rusak atau tidak bisa dibaca") from e
    texts, images = [], {}
    for i, slide in enumerate(slides[:MAX_PAGES]):
        lines: list[str] = []
        pics: list[bytes] = []

        def take(shapes, lines=lines, pics=pics) -> None:
            for s in sorted(shapes, key=lambda s: (s.top or 0, s.left or 0)):
                if s.shape_type == MSO_SHAPE_TYPE.GROUP:
                    take(s.shapes)
                elif s.has_text_frame:
                    lines.extend(_runs(p._p) for p in s.text_frame.paragraphs)
                elif getattr(s, "has_table", False) and s.has_table:
                    lines.extend(_runs(p._p) for row in s.table.rows for c in row.cells for p in c.text_frame.paragraphs)
                elif hasattr(s, "image"):
                    try:
                        pics.append(s.image.blob)
                    except (KeyError, ValueError, AttributeError):
                        pass
        take(slide.shapes)
        try:  # slide yang seluruhnya gambar latar
            for rel in slide.part.rels.values():
                if rel.reltype.endswith("/image") and not pics:
                    pics.append(rel.target_part.blob)
        except (KeyError, ValueError):
            pass
        texts.append("\n".join(lines))
        images[i] = pics
    warn = [f"Hanya {MAX_PAGES} slide pertama yang dibaca."] if len(slides) > MAX_PAGES else []
    return _with_images(texts, images, warn)


def _sheets(rows_by_sheet: list[list[list[str]]]) -> Material:
    """Tiap sel menjadi baris sendiri, supaya contoh kalimat dan artinya bisa dicocokkan terpisah."""
    return _with_images(["\n".join(c for row in rows for c in row if c) for rows in rows_by_sheet[:MAX_PAGES]], {})


def _xlsx(data: bytes) -> Material:
    from app.services.document_reader import _xlsx_rows
    rows, n = _xlsx_rows(data, MAX_PAGES)
    return _sheets([[r.split("　") for k, r in rows if k == i + 1] for i in range(n)])


def _odf(z: zipfile.ZipFile) -> Material:
    root = _xml(z, "content.xml")
    pages: list[list[str]] = [[]]

    def text(e) -> str:
        out = [e.text or ""]
        for c in e:
            if _tag(c) not in ("ruby-text", "annotation", "note"):
                out.append({"tab": "\t", "line-break": "\n", "s": " "}.get(_tag(c), "") or text(c))
            out.append(c.tail or "")
        return "".join(out)

    def walk(e) -> None:
        for c in e:
            t = _tag(c)
            if t in ("page", "table") and pages[-1] and (t == "page" or _tag(e) == "spreadsheet"):
                pages.append([])
            if t in ("p", "h"):
                pages[-1].append(text(c))
            elif t not in ("notes", "tracked-changes"):
                walk(c)
    walk(root)
    media = [z.read(n) for n in z.namelist() if n.startswith("Pictures/")]
    texts = ["\n".join(p) for p in pages]
    return _with_images(texts, {0: media} if sum(map(_letters, texts)) < MIN_LETTERS else {})


# ------------------------------------------------------------------ Office lama (OLE)

def _word97(ole) -> str:
    doc = ole.openstream("WordDocument").read()
    flags = int.from_bytes(doc[0x0A:0x0C], "little")
    if flags & 0x0100:
        raise DocumentReadError("Berkas Word terkunci kata sandi. Buka kuncinya dulu lalu unggah lagi.")
    table = ole.openstream("1Table" if flags & 0x0200 else "0Table").read()
    at, size = (int.from_bytes(doc[p:p + 4], "little") for p in (0x01A2, 0x01A6))
    clx = table[at:at + size]
    i = 0
    while i < len(clx) and clx[i] == 1:
        i += 3 + int.from_bytes(clx[i + 1:i + 3], "little")
    if i >= len(clx) or clx[i] != 2:
        raise DocumentReadError("Berkas Word lama ini tidak bisa dibaca. Simpan ulang sebagai DOCX atau PDF.")
    plc = clx[i + 5:i + 5 + int.from_bytes(clx[i + 1:i + 5], "little")]
    n = (len(plc) - 4) // 12
    cps = [int.from_bytes(plc[k * 4:k * 4 + 4], "little") for k in range(n + 1)]
    out = []
    for k in range(n):
        d = (n + 1) * 4 + k * 8
        fc, count = int.from_bytes(plc[d + 2:d + 6], "little"), cps[k + 1] - cps[k]
        if fc & 0x40000000:
            start = (fc & 0x3FFFFFFF) // 2
            out.append(doc[start:start + count].decode("cp1252", "replace"))
        else:
            out.append(doc[fc:fc + count * 2].decode("utf-16-le", "replace"))
    # Isi utama saja (tanpa catatan kaki dan kepala halaman)
    text = "".join(out)[:int.from_bytes(doc[0x4C:0x50], "little")]
    text = re.sub(r"\x13\s*EQ[^\x13\x15]*?\\up\s*\d+\([^)]*\),([^)]*)\)[^\x13\x15]*\x15", r"\1", text)  # huruf berfurigana
    text = re.sub(r"\x13[^\x14\x15]*\x14?", "", text).replace("\x15", "")
    return re.sub(r"[\r\x07\x0b\x0c]", "\n", text)


def _ppt97(ole) -> list[str]:
    data = ole.openstream("PowerPoint Document").read()
    outline: list[list[str]] = []
    slides: list[list[str]] = []

    def walk(at: int, end: int, into: list[str] | None, listing: bool) -> None:
        while at + 8 <= end:
            head, kind, size = (int.from_bytes(data[at + a:at + b], "little") for a, b in ((0, 2), (2, 4), (4, 8)))
            body, stop = at + 8, min(end, at + 8 + size)
            if kind == 0x0FF0:                      # daftar teks slide (instance 0), bukan master atau catatan
                if head >> 4 == 0:
                    walk(body, stop, None, True)
            elif kind == 0x03F3 and listing:
                outline.append([])
            elif kind == 0x03EE:                    # satu slide
                slides.append([])
                walk(body, stop, slides[-1], False)
            elif kind in (0x0FA0, 0x0FA8):
                text = data[body:stop].decode("utf-16-le" if kind == 0x0FA0 else "latin-1", "replace")
                into = outline[-1] if listing and outline else into
                if into is not None:
                    into += re.split(r"[\r\x0b\n]", text)
            elif head & 0xF == 0xF and kind not in (0x03F8, 0x03F0):
                walk(body, stop, into, listing)
            at = stop
    walk(0, len(data), None, False)
    out = []
    for i in range(max(len(outline), len(slides))):
        lines = list(outline[i]) if i < len(outline) else []
        out.append("\n".join(dict.fromkeys(lines + (slides[i] if i < len(slides) else []))))
    return out


def _ole(data: bytes) -> Material:
    import olefile
    try:
        with olefile.OleFileIO(io.BytesIO(data)) as ole:
            if ole.exists("WordDocument"):
                return _with_images([_word97(ole)], {})
            if ole.exists("PowerPoint Document"):
                return _with_images(_ppt97(ole), {})
            if ole.exists("Workbook") or ole.exists("Book"):
                import xlrd
                book = xlrd.open_workbook(file_contents=data)
                return _sheets([[[str(int(v)) if isinstance(v, float) and v.is_integer() else str(v).strip() for v in s.row_values(r)] for r in range(s.nrows)] for s in book.sheets()])
            if ole.exists("EncryptedPackage"):
                raise DocumentReadError("Berkas Office ini terkunci kata sandi. Buka kuncinya dulu lalu unggah lagi.")
    except DocumentReadError:
        raise
    except Exception as e:  # noqa: BLE001 - struktur biner rusak memberi bermacam galat
        raise DocumentReadError("Berkas Office lama ini tidak bisa dibaca. Simpan ulang sebagai DOCX, PPTX, XLSX, atau PDF.") from e
    raise DocumentReadError("Jenis berkas ini tidak dikenali. Simpan ulang sebagai PDF lalu unggah lagi.")


# ------------------------------------------------------------------ teks dan web

class _Html(HTMLParser):
    BLOCK = {"p", "div", "li", "tr", "td", "th", "br", "h1", "h2", "h3", "h4", "h5", "h6", "section", "article", "blockquote", "dt", "dd"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out: list[str] = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style", "rt", "rp", "title"):
            self.skip += 1
        elif tag in self.BLOCK:
            self.out.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "rt", "rp", "title"):
            self.skip = max(0, self.skip - 1)
        elif tag in self.BLOCK:
            self.out.append("\n")

    def handle_data(self, data):
        if not self.skip:
            self.out.append(re.sub(r"\s+", " ", data))


def _html(text: str) -> str:
    p = _Html()
    p.feed(text)
    return "".join(p.out)


def _plain(data: bytes, ext: str) -> Material:
    if data[:2] in (b"\xff\xfe", b"\xfe\xff"):
        text = data.decode("utf-16", "replace")
    elif b"\x00" in data[:4096]:
        raise DocumentReadError(f"Format {f'.{ext}' if ext else 'ini'} tidak berisi tulisan yang bisa dibaca. Simpan sebagai PDF, Word, PowerPoint, Excel, teks, atau gambar.")
    else:
        text = decode_text(data)
    if sum(c.isprintable() or c in "\n\t\r" for c in text[:4000]) < len(text[:4000]) * 0.97:
        raise DocumentReadError(f"Format {f'.{ext}' if ext else 'ini'} tidak bisa dibaca. Simpan sebagai PDF, Word, PowerPoint, Excel, teks, atau gambar.")
    if text.lstrip().startswith("{\\rtf"):
        from striprtf.striprtf import rtf_to_text
        text = rtf_to_text(text, errors="ignore").replace("|", "\n")
    elif ext in ("html", "htm", "xhtml", "svg", "xml") or re.match(r"\s*<(?:!doctype html|html|\?xml)", text, re.I):
        text = _html(text)
    elif ext in ("csv", "tsv"):
        return _sheets([[[c.strip() for c in row] for row in csv.reader(io.StringIO(text), delimiter="\t" if ext == "tsv" else ";" if text.count(";") > text.count(",") else ",")]])
    elif ext in ("srt", "vtt"):
        text = "\n".join(ln for ln in text.split("\n") if not re.match(r"\s*(?:\d+\s*$|WEBVTT|.*-->)", ln))
    return _with_images([text], {})


def _zip(data: bytes) -> Material:
    try:
        z = zipfile.ZipFile(io.BytesIO(data))
        names = z.namelist()
    except zipfile.BadZipFile as e:
        raise DocumentReadError("Berkas rusak atau tidak lengkap. Unggah ulang berkas aslinya.") from e
    if "word/document.xml" in names:
        return _docx(z)
    if "ppt/presentation.xml" in names:
        return _pptx(data)
    if "xl/workbook.xml" in names:
        return _xlsx(data)
    if "content.xml" in names and "mimetype" in names:
        return _odf(z)
    if "META-INF/container.xml" in names:
        return _with_images([_html(z.read(n).decode("utf-8", "replace")) for n in names if re.search(r"\.x?html?$", n, re.I)][:MAX_PAGES], {})
    if any(n.endswith(".iwa") for n in names) or "Index.zip" in names:
        raise DocumentReadError("Berkas Pages, Keynote, atau Numbers belum bisa dibaca langsung. Di Mac pilih File > Export To > PDF, lalu unggah PDF-nya.")
    raise DocumentReadError("Berkas ZIP belum bisa dibaca. Buka dulu ZIP-nya, lalu unggah berkas materi di dalamnya.")


def _is_image(data: bytes) -> bool:
    return (data[:3] == b"\xff\xd8\xff" or data[:8] == b"\x89PNG\r\n\x1a\n" or data[:4] in (b"GIF8", b"II*\x00", b"MM\x00*") or data[:2] == b"BM"
            or (data[:4] == b"RIFF" and data[8:12] == b"WEBP") or (data[4:8] == b"ftyp" and data[8:12] in (b"heic", b"heix", b"hevc", b"mif1", b"msf1", b"avif")))


def _is_media(data: bytes) -> bool:
    return (data[4:8] in (b"ftyp", b"moov") or data[:3] == b"ID3" or data[:4] in (b"OggS", b"fLaC", b"\x1a\x45\xdf\xa3")
            or (data[:4] == b"RIFF" and data[8:12] in (b"WAVE", b"AVI ")) or (data[0] == 0xFF and data[1] & 0xE0 == 0xE0 and data[:2] != b"\xff\xfe"))


def read(data: bytes, filename: str) -> Material:
    """Jenis berkas dilihat dari isinya, bukan dari namanya. DocumentReadError = alasan yang ditulis ke admin."""
    if len(data) < 2 or not data.strip():
        raise DocumentReadError("Berkas materi kosong")
    if b"%PDF-" in data[:1024]:
        out = _pdf(data)
    elif _is_image(data):
        out = Material(pages=[{"page": 1, "text": ""}], scans=[1], pdf=_image_pdf([data]))
    elif data[:4] == b"PK\x03\x04":
        out = _zip(data)
    elif data[:8] == b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1":
        out = _ole(data)
    elif _is_media(data):
        raise DocumentReadError("Ini berkas audio atau video. Materi papan harus berupa tulisan atau gambar, misalnya PDF, Word, PowerPoint, atau foto.")
    else:
        out = _plain(data, ext_of(filename))
    if not out.scans and not any(_letters(p["text"]) for p in out.pages):
        raise DocumentReadError("Tidak ada tulisan yang bisa dibaca di berkas ini")
    return out
