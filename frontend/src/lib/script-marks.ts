/** Tag di dalam naskah video Sensei: nada, gestur, dan jeda (docs/86). Daftarnya sama dengan services/script_marks.py. */
export const TONES = ["warm", "happy", "excited", "calm", "serious", "surprised", "slowly", "curious", "nervous", "confident", "frustrated", "as if sharing a secret"] as const;
export const HAND_TAGS = ["open arms", "hand on heart", "point", "thumbs up", "ok sign", "fist pump", "peace sign"] as const;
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
  const before = rich.slice(0, at).trimEnd();
  const head = before ? `${before} ${mark} ` : `${mark} `;
  return { text: head + rich.slice(at).trimStart(), caret: head.length };
}
