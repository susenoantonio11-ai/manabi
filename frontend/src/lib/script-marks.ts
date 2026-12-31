/** Tag di dalam naskah video Sensei: nada, gestur, dan jeda (docs/86). Daftarnya sama dengan services/script_marks.py. */
export const TONES = ["warm", "happy", "excited", "calm", "serious", "surprised", "slowly", "curious", "nervous", "confident", "frustrated", "as if sharing a secret"] as const;
export const HAND_TAGS = ["open arms", "hand on heart", "point", "thumbs up", "ok sign", "fist pump", "peace sign", "bow"] as const;
export const PAUSES = [0.3, 0.5, 1, 2] as const;
export type MarkKind = "say" | "tone" | "gesture" | "pause";

const MARK = new RegExp(`\\[(?:(${TONES.join("|")})|(${HAND_TAGS.join("|")})|pause \\d(?:\\.\\d)?s)\\]`, "g");
const JA = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uff60]/;

/** Potongan naskah berurutan, tulisannya utuh seperti di kotak isian. */
export function markSegments(rich: string): { kind: MarkKind; text: string }[] {
  const out: { kind: MarkKind; text: string }[] = [];
  let at = 0;
  for (const m of rich.matchAll(MARK)) {
    if (m.index > at) out.push({ kind: "say", text: rich.slice(at, m.index) });
    out.push({ kind: m[1] ? "tone" : m[2] ? "gesture" : "pause", text: m[0] });
    at = m.index + m[0].length;
  }
  if (at < rich.length) out.push({ kind: "say", text: rich.slice(at) });
  return out;
}

/** Kalimat tanpa tag, untuk papan. Tag di antara dua kata Jepang tidak meninggalkan spasi. */
export function plainText(rich: string): string {
  let out = "";
  for (const s of markSegments(rich)) {
    const said = s.kind === "say" ? s.text.trim() : "";
    if (said) out += out && !(JA.test(out.at(-1)!) && JA.test(said[0])) ? ` ${said}` : said;
  }
  return out;
}

export const hasMark = (rich: string, kind: MarkKind) => markSegments(rich).some((s) => s.kind === kind);

/** Sisipkan tag di posisi kursor. Kursor di dalam tag lain dipindah ke ujung tag itu. */
export function insertMark(rich: string, at: number, mark: string): { text: string; caret: number } {
  let pos = 0;
  for (const s of markSegments(rich)) {
    if (s.kind !== "say" && at > pos && at < pos + s.text.length) at = pos + s.text.length;
    pos += s.text.length;
  }
  const before = rich.slice(0, at).replace(/[^\S\n]+$/, "");
  const head = before && !before.endsWith("\n") ? `${before} ${mark} ` : `${before}${mark} `;
  return { text: head + rich.slice(at).replace(/^[^\S\n]+/, ""), caret: head.length };
}

/** Perkiraan lama ucapan dan jeda dalam detik. Hitungannya mengikuti speech.seconds di backend, dan kata Latin di naskah Jepang ikut dihitung. */
export function speechSeconds(rich: string, lang: string): number {
  const text = plainText(rich);
  const ja = text.match(/[\u3040-\u30ff\u3400-\u9fff々]/g)?.length ?? 0;
  const words = text.match(/[A-Za-zÀ-ÿ0-9]+/g)?.length ?? 0;
  const rest = markSegments(rich).reduce((n, s) => n + (s.kind === "pause" ? Number(s.text.slice(7, -2)) : 0), 0);
  return ja / 5.4 + words / (lang === "id" ? 2 : 2.6) + rest;
}

const isMark = (s: string) => markSegments(s)[0]?.kind !== "say";

/** Naskah yang ditempel dari HeyGen: tag jeda dan penulisan tagnya disamakan dengan tag MANABI. */
export function fromHeyGen(text: string): string {
  return text
    .replace(/<break\s+time="?(\d+(?:\.\d+)?)s"?\s*\/?>/gi, (_, n) => `[pause ${Math.min(5, Math.round(Number(n) * 10) / 10)}s]`)
    .replace(/\[([^\]\n]{1,40})\]/g, (all, name: string) => {
      const mark = `[${name.toLowerCase().replace(/[^a-z0-9. ]/g, "").trim()}]`;
      return isMark(mark) ? mark : all;
    });
}

/** Tag yang tidak dikenal MANABI. Tulisannya ikut dibacakan, jadi harus diberi tahu. */
export const unknownMarks = (rich: string) => [...new Set(markSegments(rich).flatMap((s) => (s.kind === "say" ? (s.text.match(/\[[A-Za-z][^\]\n]{0,40}\]/g) ?? []) : [])))];
