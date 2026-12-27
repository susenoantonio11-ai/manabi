/** Tulisan Jepang dengan cara baca di dalamnya, seperti di web: 学{がく}せい. */
const RUBY = /([一-龯々]+)\{([^}]*)\}/g;
export const plain = (s: string) => s.replace(/\{[^}]*\}/g, "").replace(/(?<=[ぁ-ヿ一-龯。、？！]) (?=[ぁ-ヿ一-龯])/g, "");
export const kanaOf = (s: string) => s.replace(RUBY, "$2");
export const isJa = (s: string) => /[ぁ-ヿ一-龯]/.test(s);
export type Token = { s: string; r?: string };
export function tokens(s: string): Token[] {
  const out: Token[] = [];
  let at = 0;
  for (const m of s.matchAll(RUBY)) {
    if (m.index > at) out.push({ s: s.slice(at, m.index) });
    out.push({ s: m[1], r: m[2] });
    at = m.index + m[0].length;
  }
  if (at < s.length) out.push({ s: s.slice(at) });
  return out;
}
export type Glyph = { s: string; r?: string; /** Tanda baca penutup yang tidak boleh turun baris sendirian. */ tail: string; /** Nomor katanya. */ at: number };
/** Dipotong per huruf supaya kalimat panjang bisa turun baris. Angka dan huruf Latin tetap utuh, dan 。 selalu menempel pada huruf sebelumnya. */
export function glyphs(list: readonly Token[]): Glyph[] {
  const out: Glyph[] = [];
  list.forEach((k, at) => {
    for (const s of k.r ? [k.s] : (k.s.match(/[A-Za-z0-9０-９.,%]+|./gu) ?? [])) {
      const last = out[out.length - 1];
      if (!k.r && last && /^[、。」』）！？ー]$/.test(s)) last.tail += s;
      else out.push({ s, r: k.r, tail: "", at });
    }
  });
  return out;
}
