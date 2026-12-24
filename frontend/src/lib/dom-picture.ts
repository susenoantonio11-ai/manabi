/**
 * Menggambar satu bagian halaman ke kanvas, persis seperti yang tampil (docs/101). Browser menggambarnya sendiri lewat
 * SVG foreignObject, jadi gaya, huruf, dan gambarnya harus ikut dibawa di dalam SVG.
 */
const SVG = "http://www.w3.org/2000/svg";
const URLS = /url\((["']?)(?!data:|#)([^"')]+)\1\)/g;

/** Berkas yang sama hanya diunduh sekali untuk seluruh video. */
const files = new Map<string, Promise<string>>();
function inlined(url: string): Promise<string> {
  let got = files.get(url);
  if (!got) {
    got = fetch(url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`${r.status}`))))
      .then(
        (b) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(b);
          }),
      );
    got.catch(() => files.delete(url));
    files.set(url, got);
  }
  return got;
}

async function withFiles(css: string, base: string): Promise<string> {
  const urls = [...new Set([...css.matchAll(URLS)].map((m) => m[2]))];
  const data = new Map(await Promise.all(urls.map(async (u) => [u, await inlined(new URL(u, base).href)] as const)));
  return css.replace(URLS, (_, __, u: string) => `url("${data.get(u)}")`);
}

const inRange = (range: string, codes: Set<number>) => {
  const spans = range.split(",").map((r) => {
    const [a, b] = r.trim().replace(/^U\+/i, "").split("-");
    return [parseInt(a.replace(/\?/g, "0"), 16), parseInt((b ?? a).replace(/\?/g, "F"), 16)];
  });
  for (const c of codes) if (spans.some(([a, b]) => c >= a && c <= b)) return true;
  return false;
};
const clean = (family: string) => family.trim().replace(/^["']|["']$/g, "");

/** Berkas huruf yang memang dipakai tulisan itu saja. Huruf Jepang terbagi ke lebih dari seratus berkas. */
export async function fontsFor(root: HTMLElement): Promise<string> {
  const doc = root.ownerDocument;
  const codes = new Set([...(root.textContent ?? "")].map((c) => c.codePointAt(0)!));
  const used = new Set<string>();
  for (const el of [root, ...root.querySelectorAll<HTMLElement>("*")]) for (const f of getComputedStyle(el).fontFamily.split(",")) used.add(clean(f));
  const out: Promise<string>[] = [];
  for (const sheet of doc.styleSheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // gaya dari situs lain, misalnya ekstensi browser
    }
    for (const rule of rules) {
      if (rule.constructor.name !== "CSSFontFaceRule") continue;
      const style = (rule as CSSFontFaceRule).style;
      const range = style.getPropertyValue("unicode-range");
      if (used.has(clean(style.getPropertyValue("font-family"))) && (!range || inRange(range, codes))) out.push(withFiles(rule.cssText, sheet.href ?? doc.baseURI));
    }
  }
  return (await Promise.all(out)).join("\n");
}

const styleText = (cs: CSSStyleDeclaration) => {
  let s = "";
  for (let i = 0; i < cs.length; i++) s += `${cs[i]}:${cs.getPropertyValue(cs[i])};`;
  return s;
};

/** Salinan elemen dengan seluruh gayanya. Gulungan papan dipertahankan, kanvas dan video dikosongkan. */
async function copy(el: Element, base: string, up = 0): Promise<Element> {
  const out = el.cloneNode(false) as Element;
  const cs = getComputedStyle(el);
  let css = styleText(cs);
  if (up) css += `translate:0 ${-up}px;`;
  if (el.scrollTop) css += "overflow:hidden;";
  if (el.matches("canvas, video")) css += "visibility:hidden;";
  out.setAttribute("style", await withFiles(css, base));
  if (el.matches("img")) {
    out.setAttribute("src", await inlined((el as HTMLImageElement).currentSrc));
    out.removeAttribute("srcset");
  }
  const kids: (Node | Element)[] = [];
  const pseudo = async (which: string) => {
    const p = getComputedStyle(el, which);
    if (!p.content || p.content === "none" || p.content === "normal") return;
    const span = el.ownerDocument.createElement("span");
    span.textContent = p.content.replace(/^"|"$/g, "");
    span.setAttribute("style", await withFiles(styleText(p), base));
    kids.push(span);
  };
  if (!(el.namespaceURI === SVG)) await pseudo("::before");
  for (const n of el.childNodes) {
    if (n.nodeType === Node.TEXT_NODE) kids.push(n.cloneNode());
    else if (n.nodeType === Node.ELEMENT_NODE) kids.push(await copy(n as Element, base, el.scrollTop));
  }
  if (!(el.namespaceURI === SVG)) await pseudo("::after");
  out.append(...kids);
  return out;
}

export async function drawElement(root: HTMLElement, canvas: HTMLCanvasElement, fonts: string): Promise<void> {
  const [w, h] = [root.offsetWidth, root.offsetHeight];
  const body = new XMLSerializer().serializeToString(await copy(root, root.ownerDocument.baseURI));
  const svg = `<svg xmlns="${SVG}" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${w} ${h}"><style>${fonts.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</style><foreignObject width="${w}" height="${h}">${body}</foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
}
