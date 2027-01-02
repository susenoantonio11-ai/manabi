import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator

from app.schemas.explainer import Issue, TargetIn

Lang = Literal["id", "ja", "en"]
BoardKind = Literal["opening", "closing", "intro", "pattern", "example", "compare", "points", "question", "arrange", "answer", "summary"]


class VideoIn(TargetIn):
    """Daftarkan video yang sudah diunggah browser langsung ke object storage (/uploads/presign, scope media)."""
    lang: Lang
    pathname: str = Field(min_length=1, max_length=512)
    filename: str = Field(min_length=1, max_length=255)
    assistant: bool = Field(default=False, description="Papannya ditulis AI dari ucapan video (docs/89)")


class DraftIn(TargetIn):
    lang: Lang
    book: bool = Field(default=False, description="Pakai naskah siap dari buku kurikulum (docs/144)")


class ReadyScript(BaseModel):
    """Naskah dari buku kurikulum untuk satu pola. Kosong bila polanya sudah punya video."""
    style: str
    text: str
    seconds: float
    draft_id: uuid.UUID | None = Field(description="Naskah buku yang sudah pernah dibuka dan disimpan")
    added: int = Field(default=0, description="Kalimat yang ditambahkan dari penjelasan materi, supaya semua poin pentingnya diucapkan (docs/236)")
    left: list[str] = Field(default_factory=list, description="Tulisan materi yang tidak muat di batas waktu, jadi tidak diucapkan (docs/241)")


class Part(BaseModel):
    """Satu bagian: jenis papan dan ucapannya. Satu teks ini untuk HeyGen dan untuk papan."""
    kind: BoardKind
    ref: int | None = Field(default=None, ge=1, le=50)
    focus_option: int | None = Field(default=None, ge=1, le=10)
    order: list[int] = Field(default_factory=list, max_length=10)


class ScriptPart(Part):
    text: str = Field(default="", max_length=3000)
    rich: str = Field(default="", max_length=5000, description="Kalimat yang sama dengan tag nada, gestur, dan jeda (docs/86)")


class Say(BaseModel):
    """Cara baca satu kata, hanya untuk suara."""
    word: str = Field(min_length=1, max_length=60)
    say: str = Field(min_length=1, max_length=120)


class ScriptIn(BaseModel):
    parts: list[ScriptPart] = Field(min_length=1, max_length=80)
    says: list[Say] | None = Field(default=None, max_length=60, description="Kosong = daftar cara baca tidak diubah")
    sheet: bool = Field(default=False, description="Naskah utuh satu lembar, satu bagian per baris, tanpa salam tetap (docs/94)")


Style = Literal["none", "mine", "auto", "friendly", "confident", "excited", "sincere", "casual", "custom"]


class StyleIn(BaseModel):
    """Gaya bicara: tag dipilih AI, kalimatnya tidak berubah."""
    style: Style
    intensity: Literal["subtle", "strong"] = "subtle"
    gestures: bool = True
    custom: str = Field(default="", max_length=400)


class VideoScene(Part):
    start: float = Field(ge=0, le=3600)
    checked: bool = Field(default=False, description="Admin sudah mendengarkan dan memastikan ucapan sama dengan papan")


ChalkColor = Literal["white", "yellow", "pink", "red", "blue", "green", "orange"]
Place = Annotated[float, Field(ge=0, le=2000)]
Stroke = Annotated[list[Annotated[int, Field(ge=0, le=10000)]], Field(min_length=2, max_length=800)]


class Mark(BaseModel):
    """Sebagian huruf yang diwarnai, dihitung dari awal tulisan."""
    start: int = Field(ge=0, le=600)
    end: int = Field(ge=1, le=600)
    color: ChalkColor


class Look(BaseModel):
    """Tempat dan warna tulisan yang diatur admin langsung di papan (docs/98). Satuan tempat = kanvas papan 780 x 320, sama di semua layar."""
    x: Place | None = Field(default=None, description="Kosong = mengikuti susunan papan")
    y: Place | None = None
    size: float = Field(default=1, ge=0.4, le=4)
    color: ChalkColor | None = None
    marks: list[Mark] = Field(default_factory=list, max_length=40)


# Gambar kapur siap pakai di papan (docs/100). Bentuknya di frontend, components/class/board-art.tsx
SKETCHES = ("ask", "talk", "person", "idea", "clock", "calendar", "house", "school", "office", "book", "pencil", "camera", "food", "drink", "train", "phone", "money",
            "shopping", "sun", "rain", "heart", "stop", "run", "mountain")


class Art(BaseModel):
    """Simbol atau sketsa tangan di papan. label = tempat dan warna judul atau nama bagian (of), bukan gambar."""
    kind: Literal["pen", "label", "arrow", "curve", "line", "wave", "circle", "box", "check", "cross", "triangle", "star", "bracket", "bubble",
                  "ask", "talk", "person", "idea", "clock", "calendar", "house", "school", "office", "book", "pencil", "camera", "food", "drink", "train", "phone", "money",
                  "shopping", "sun", "rain", "heart", "stop", "run", "mountain"]
    of: Literal["title", "use", "when", "form", "example", "quiz", "points", "summary"] | None = None
    w: float = Field(default=0, ge=0, le=2000)
    h: float = Field(default=0, ge=0, le=2000)
    turn: int = Field(default=0, ge=0, le=359)
    strokes: list[Stroke] = Field(default_factory=list, max_length=80, description="Goresan pena: x, y bergantian, 0 sampai 10000 dari lebar dan tinggi kotaknya")


class CaptionIn(BaseModel):
    start: float = Field(ge=0, le=3600)
    end: float = Field(ge=0, le=3600)
    text: str = Field(default="", max_length=600)
    note: bool = Field(default=False, description="Catatan dari berkas materi, dibahas dengan kata lain (docs/75)")
    role: Literal["meaning", "group", "change", "form", "example", "text", "when", "quiz", "key", "points", "summary", "art"] | None = Field(default=None, description="Tempat poin materi di papan, kosong = tidak ditulis di papan (docs/78). art = tulisan bebas, simbol, atau sketsa (docs/98)")
    n: int | None = Field(default=None, ge=0, le=5000, description="Urutan baris di berkas materi")
    ai: Literal["said", "added"] | None = Field(default=None, description="Ditulis AI: said = dibahas di video, added = ditambahkan AI (docs/89)")
    look: Look | None = None
    art: Art | None = None


def light(captions: list[CaptionIn]) -> None:
    if sum(len(s) for c in captions if c.art for s in c.art.strokes) > 60000:
        raise ValueError("Sketsa di papan terlalu banyak. Hapus sebagian lalu simpan lagi.")


class VideoPatch(BaseModel):
    scenes: list[VideoScene] = Field(min_length=1, max_length=80)
    captions: list[CaptionIn] = Field(default_factory=list, max_length=600)
    publish: bool = False

    @model_validator(mode="after")
    def _light(self):
        light(self.captions)
        return self


class Fix(BaseModel):
    """Satu kalimat video yang diperbaiki tanpa render ulang di HeyGen (docs/70)."""
    line: int = Field(ge=0, le=599, description="Urutan kalimat di captions video ini")
    action: Literal["voice", "cut"]
    text: str = Field(default="", max_length=600, description="Kalimat yang benar: dibacakan suara MANABI dan ditulis di papan")
    speak: str = Field(default="", max_length=600, description="Cara baca untuk suara bila berbeda dari tulisan")
    start: float = Field(ge=0, le=3600)
    end: float = Field(gt=0, le=3600)
    exact: bool = Field(default=False, description="Waktu diatur admin, jangan digeser ke jeda terdekat")


class FixIn(BaseModel):
    fixes: list[Fix] = Field(min_length=1, max_length=200)


class VoiceIn(BaseModel):
    text: str = Field(min_length=1, max_length=600)
    lang: Lang


class WriteIn(BaseModel):
    """AI menulis naskah video (docs/82)."""
    request: str = Field(default="", max_length=1200, description="Permintaan guru tentang fokus atau gaya")
    seconds: int = Field(default=70, ge=30, le=480, description="Lama video yang dituju, paling lama 1 menit 10 detik (docs/241)")
    replace: bool = Field(default=False, description="Ganti naskah yang sudah pernah ditulis")


# Dua yang pertama menyesuaikan mulut di video dasar, selebihnya avatar HeyGen yang bergerak sendiri
MakeMode = Literal["speed", "precision", "avatar-6-turbo", "avatar-6", "avatar-v"]


class MakeIn(BaseModel):
    """Buat video lewat HeyGen. Dikirim hanya setelah admin melihat perkiraan biayanya."""
    base_id: uuid.UUID | None = Field(default=None, description="Video dasar, untuk speed dan precision")
    start: float = Field(default=0, ge=0, le=3600)
    end: float = Field(default=3600, gt=0, le=3600)
    avatar_id: str | None = Field(default=None, min_length=1, max_length=128, description="Avatar di akun HeyGen, untuk mode avatar")
    mode: MakeMode
    track: str = Field(min_length=1, max_length=64, description="Suara yang sudah didengarkan, atau tanda naskah dari perkiraan biaya bila direct")
    direct: bool = Field(default=False, description="Suara, mulut, dan gerakan dibuat HeyGen dalam satu proses (docs/97)")
    voice: str | None = Field(default=None, min_length=1, max_length=128, description="Suara di akun HeyGen, untuk direct")


class BaseOut(BaseModel):
    """Video HeyGen asli yang gerakannya bisa dipakai lagi."""
    id: uuid.UUID
    title: str
    lang: Lang
    duration: float
    status: str
    url: str
    good: tuple[float, float] | None = Field(default=None, description="Rentang gestur bagus hasil pembacaan gestur, detik di berkas asli")
    created_at: datetime


class PriceOut(BaseModel):
    mode: MakeMode
    seconds: float
    cost: float
    unit: str
    official: bool = Field(description="Dihitung HeyGen. False = dari daftar harga")
    balance: str | None
    key_ready: bool
    note: str | None
    mark: str | None = Field(default=None, description="Tanda naskah yang dihitung, dikirim kembali saat Buat video")


class AvatarOut(BaseModel):
    """Avatar milik akun HeyGen ini yang gerakannya bisa diarahkan."""
    id: str
    name: str
    image: str | None
    modes: list[MakeMode]


class LikeOut(BaseModel):
    """Pengaturan di video terakhir yang dibuat user di HeyGen sendiri."""
    avatar: str
    mode: MakeMode | None
    voice: str | None
    title: str


class AvatarsOut(BaseModel):
    items: list[AvatarOut]
    like: LikeOut | None = None
    note: str | None = Field(description="Alasan avatar tidak tersedia")


class TrackOut(BaseModel):
    id: str
    state: Literal["making", "ready", "failed"]
    done: int
    total: int
    seconds: float | None
    error: str | None
    voice: str | None
    own: bool = Field(default=False, description="Rekaman suara yang diunggah admin")


class TrackIn(BaseModel):
    voice: str | None = Field(default=None, min_length=1, max_length=128, description="Voice ID dari My Voices HeyGen, kosong = suara MANABI")


class VoiceOut(BaseModel):
    id: str
    name: str
    preview: str | None
    same: bool = Field(default=False, description="Memakai mesin dan setelan yang sama dengan video HeyGen milik admin")


class SamplePrice(BaseModel):
    """Biaya nyata menurut selisih saldo saat contoh suara dibuat."""
    cost: float
    unit: str


class SampleOut(BaseModel):
    id: str
    state: Literal["making", "ready", "failed"]
    voice: str
    error: str | None
    cost: SamplePrice | None
    old: bool = Field(default=False, description="Dibuat sebelum gaya atau naskahnya diganti")


class VoicesOut(BaseModel):
    items: list[VoiceOut]
    minute: SamplePrice | None = Field(default=None, description="Biaya per menit suara yang sama dengan video HeyGen, kosong = belum terukur")
    char_price: float = Field(default=0, description="Perkiraan dolar per huruf")
    note: str | None = Field(description="Alasan suara HeyGen tidak tersedia")


class MakerOut(BaseModel):
    state: Literal["idle", "base", "submit", "wait", "fetch", "done"]
    written: bool
    unsourced: bool = Field(description="Isi materinya ditulis AI tanpa berkas sumber, jadi perlu diperiksa")
    error: str | None
    mode: MakeMode | None
    base: dict | None
    avatar: dict | None
    direct: bool = Field(default=False, description="Dibuat HeyGen dalam satu proses (docs/97)")
    retry: str | None = Field(default=None, description="Gangguan terakhir yang sedang dicoba lagi")
    seconds: float | None
    says: list[Say]
    style: StyleIn | None
    track: TrackOut | None
    sample: SampleOut | None = None
    sheet: bool = False
    repair: bool = Field(default=False, description="Hanya gerakannya yang diganti, suara dan papannya dari video asal (docs/95)")
    rates: dict[str, float] = Field(default_factory=dict, description="Perkiraan dolar per menit tiap mode")
    unsaid: list[str] = Field(default_factory=list, description="Tulisan papan yang belum diucapkan di naskah (docs/217)")
    stale: bool = Field(default=False, description="Suara yang pernah jadi tidak cocok lagi dengan naskah atau gayanya")


class VideoOut(BaseModel):
    """Yang diterima siswa: hanya video approved."""
    id: uuid.UUID
    key: str
    title: str
    lang: Lang
    source: dict
    scenes: list[dict]
    captions: list[dict]
    width: int | None
    height: int | None
    duration: float | None
    keyed: bool
    framing: Literal["full", "bust"] | None = Field(default=None, description="Sensei seluruh badan atau setengah badan, kosong = belum terbaca")
    voice: str | None = Field(default=None, description="Mesin suara yang wajib disebut, bila memakai suara MANABI")
    url: str | None = Field(default=None, description="Tautan putar bertanda tangan, hanya di daftar siswa. Kosong = minta lewat /url")


class Match(BaseModel):
    """Kecocokan ucapan video dengan teks di papan untuk satu bagian. score kosong = tidak ada yang terdengar."""
    score: int | None
    heard: str


class BoardMaterialIn(BaseModel):
    pathname: str = Field(min_length=1, max_length=512)
    filename: str = Field(min_length=1, max_length=255)


class BoardLine(BaseModel):
    """Satu baris materi. fixed = salah dengar dibetulkan, close = ada kata berbeda, note = ditulis sebagai catatan."""
    text: str
    state: Literal["same", "fixed", "close", "note", "missing"]
    start: float | None
    heard: str


class BoardMaterialOut(BaseModel):
    filename: str
    size_bytes: int
    status: Literal["reading", "ready", "failed"]
    error: str | None
    warnings: list[str]
    pages: int
    read: int
    queued: bool = False  # menunggu giliran di AI Worker
    ai: Literal["wait", "done", "off"] | None
    lines: list[BoardLine]
    # Video yang sudah tayang tidak diubah sendiri. Papan barunya diperiksa dan disimpan admin
    proposal: dict | None


class BoardAiIn(BaseModel):
    request: str = Field(default="", max_length=1000, description="Permintaan guru untuk isi papan")


class BoardAiOut(BaseModel):
    """AI assistant for smartboard (docs/89)."""
    status: Literal["wait", "ready", "failed"]
    error: str | None
    request: str
    lines: int = Field(description="Baris papan yang ditulis AI")
    added: list[str] = Field(description="Baris yang tidak dibahas di video, perlu diperiksa")
    skipped: list[str] = Field(description="Contoh kalimat yang tidak terdengar di video, jadi tidak ditulis")
    proposal: dict | None = Field(description="Papan baru untuk video yang sudah tayang, menunggu disimpan")
    undo: bool


class SpokenLine(BaseModel):
    """Satu kalimat naskah acuan dengan kode bahasanya: id, en, ja, id+ja, atau en+ja (docs/104)."""
    lang: str
    text: str


class SpokenChange(BaseModel):
    start: float
    before: str
    after: str


class SpokenOut(BaseModel):
    """Naskah asli yang dibacakan di video, sumber subtitle dan sulih suara."""
    origin: Literal["manabi", "heygen", "paste", "parent"] | None = Field(description="Kosong = teksnya masih hasil dengar mesin")
    exact: bool = Field(description="Suaranya dibuat mesin dari naskah ini")
    title: str
    score: int | None
    waiting: bool = Field(description="Teks yang benar menunggu dipasang admin")
    changed: list[SpokenChange]
    lines: list[SpokenLine]


class SpokenIn(BaseModel):
    text: str = Field(min_length=1, max_length=20000)


class SpokenAll(BaseModel):
    videos: int


GestureCode = Literal["GS", "GW", "GB", "GD", "GP", "GL", "GT", "GO", "GM", "GJ"]
ExpressionCode = Literal["EN", "ES", "EG", "EA", "EF"]


class Expression(BaseModel):
    start: float = Field(ge=0, le=3600)
    end: float = Field(ge=0, le=3600)
    code: ExpressionCode


class Gesture(BaseModel):
    """Kode tetap dari services/gesture_codes.py (docs/83)."""
    start: float = Field(ge=0, le=3600)
    end: float = Field(ge=0, le=3600)
    code: GestureCode
    quality: Literal["good", "fair", "stiff"]
    still: float = Field(ge=0, le=3600, description="Detik terlama tangan terangkat tanpa bergerak")


class Base(BaseModel):
    """Rentang menyambung dengan gestur netral yang bagus, calon video dasar."""
    start: float = Field(ge=0, le=3600)
    end: float = Field(ge=0, le=3600)
    gestures: list[GestureCode] = Field(max_length=10)
    expression: ExpressionCode


class GesturesOut(BaseModel):
    status: Literal["wait", "done", "failed"]
    on: Literal["original", "result"] | None = Field(description="Detiknya dihitung dari berkas asli atau dari video hasil olahan")
    gestures: list[Gesture]
    expressions: list[Expression]
    bases: list[Base]


class VideoAdminOut(VideoOut):
    gestures: GesturesOut | None = None
    board: BoardMaterialOut | None = None
    assistant: BoardAiOut | None = None
    spoken: SpokenOut
    maker: MakerOut | None = None
    script: list[dict]
    heard: list[dict]
    match: list[Match]
    status: str
    filename: str
    size_bytes: int
    progress: int
    ahead: int | None = Field(default=None, description="Video di depannya di antrean, None bila tidak sedang menunggu")
    error: str | None
    issues: list[Issue]
    stale: bool
    refreshing: bool = False
    download: bool = Field(default=False, description="Berkas videonya bisa diunduh (docs/99)")
    download_board: bool = Field(default=False, description="Bisa diunduh lengkap dengan papannya (docs/101)")
    version: int = 0
    parent_id: uuid.UUID | None
    fixes: list[dict]
    # Pola yang dibuat saat mengunggah: empty = belum terisi, auto = diisi AI dari ucapan video. None = materinya sudah diperiksa
    material: Literal["empty", "auto"] | None = None
    material_program: Literal["jlpt", "jft"] = "jlpt"
    created_at: datetime


class VideoItem(BaseModel):
    id: uuid.UUID
    key: str
    kind: str
    title: str
    level: str | None = Field(default=None, description="Level materi, untuk folder daftar video (docs/96)")
    lang: Lang
    status: str
    progress: int
    maker: str | None = Field(default=None, description="Tahap pembuatan dari MANABI, bila sedang dibuat")
    fixed: int = Field(description="Jumlah kalimat yang diperbaiki di MANABI")
    repair: bool = Field(default=False, description="Versi yang gerakannya diganti")
    spoken: Literal["exact", "fix"] | None = Field(default=None, description="fix = teks ucapan yang benar menunggu dipasang (docs/104)")
    created_at: datetime


class DownloadOut(BaseModel):
    state: Literal["ready", "making", "draw"] = Field(description="making = AI Worker sedang membuat berkasnya, tanyakan lagi sebentar lagi. draw = halaman harus mengirim gambar papannya dulu")
    url: str | None = None
    upload: dict | None = Field(default=None, description="Form unggah gambar papan, hanya untuk draw")


class VideoUrl(BaseModel):
    url: str
    expires_in: int


class RunIn(BaseModel):
    run: int = Field(ge=1)


class ProgressIn(RunIn):
    progress: int = Field(ge=0, le=100)


class Piece(BaseModel):
    """Detik lama start..end menjadi at..at+length di video hasil perbaikan."""
    start: float
    end: float
    at: float
    length: float
    line: int | None = None


class DoneIn(RunIn):
    width: int | None = Field(default=None, gt=0, le=4096)
    height: int | None = Field(default=None, gt=0, le=4096)
    duration: float = Field(gt=0, le=3600)
    keyed: bool | None = None
    timeline: list[Piece] = Field(default_factory=list, max_length=1000, description="Hanya untuk perbaikan kalimat")
    segments: list[CaptionIn] = Field(max_length=2000)
    look: int = Field(default=0, ge=0, le=1000, description="Versi cara menghapus latar yang dipakai worker")


class GesturesDoneIn(RunIn):
    gestures: list[Gesture] = Field(max_length=2000)
    expressions: list[Expression] = Field(max_length=2000)
    bases: list[Base] = Field(max_length=200)


class FailedIn(RunIn):
    message: str = Field(max_length=500)
