/**
 * Nama Indonesia menjadi katakana menurut bunyinya (docs/117), aturan buatan MANABI. Hasilnya selalu disebut perkiraan.
 * kind memilih penjelasannya: v vokal, p suku kata, l bunyi l, x l tanpa vokal, e konsonan tanpa vokal, n ン, q ッ.
 */
export type NameKind = "v" | "p" | "l" | "x" | "e" | "n" | "q";
export type NamePart = { source: string; kana: string; romaji: string; kind: NameKind };

const w = (s: string) => s.split(" ");
/** Konsonan: lima huruf katakana dan bacaannya untuk a i u e o. */
const ROWS: Record<string, [kana: string[], romaji: string[]]> = {
  "": [w("ア イ ウ エ オ"), w("a i u e o")],
  k: [w("カ キ ク ケ コ"), w("ka ki ku ke ko")],
  s: [w("サ シ ス セ ソ"), w("sa shi su se so")],
  t: [w("タ ティ トゥ テ ト"), w("ta ti tu te to")],
  n: [w("ナ ニ ヌ ネ ノ"), w("na ni nu ne no")],
  h: [w("ハ ヒ フ ヘ ホ"), w("ha hi fu he ho")],
  m: [w("マ ミ ム メ モ"), w("ma mi mu me mo")],
  y: [w("ヤ イ ユ イェ ヨ"), w("ya i yu ye yo")],
  r: [w("ラ リ ル レ ロ"), w("ra ri ru re ro")],
  w: [w("ワ ウィ ウ ウェ ウォ"), w("wa wi u we uo")],
  g: [w("ガ ギ グ ゲ ゴ"), w("ga gi gu ge go")],
  z: [w("ザ ジ ズ ゼ ゾ"), w("za ji zu ze zo")],
  d: [w("ダ ディ ドゥ デ ド"), w("da di du de do")],
  b: [w("バ ビ ブ ベ ボ"), w("ba bi bu be bo")],
  p: [w("パ ピ プ ペ ポ"), w("pa pi pu pe po")],
  f: [w("ファ フィ フ フェ フォ"), w("fa fi fu fe fo")],
  j: [w("ジャ ジ ジュ ジェ ジョ"), w("ja ji ju je jo")],
  c: [w("チャ チ チュ チェ チョ"), w("cha chi chu che cho")],
  S: [w("シャ シ シュ シェ ショ"), w("sha shi shu she sho")],
  N: [w("ニャ ニ ニュ ニェ ニョ"), w("nya ni nyu nye nyo")],
};
const GLIDE: Record<string, [string, string]> = { k: ["キ", "ky"], g: ["ギ", "gy"], h: ["ヒ", "hy"], m: ["ミ", "my"], b: ["ビ", "by"], p: ["ピ", "py"], r: ["リ", "ry"] };
const SMALL: Record<string, string> = { a: "ャ", u: "ュ", o: "ョ" };
/** Dua huruf Latin yang satu bunyi disimpan sebagai satu huruf besar: S = sy, N = ny, L = l, G = ng. */
const SPELL: Record<string, string> = { S: "sy", N: "ny", L: "l", G: "ng" };
const REWRITE: [RegExp, string][] = [
  [/([^aiueon])y(?![aiueo])/g, "$1i"], [/ny$/, "ni"], [/([td])y/g, "$1iy"], [/chr/g, "kr"], [/tj/g, "c"], [/dj/g, "j"], [/oe/g, "u"], [/ph|v/g, "f"], [/kh/g, "h"],
  [/th/g, "t"], [/dh/g, "d"], [/ck|q/g, "k"], [/x/g, "ks"], [/s[yh]/g, "S"], [/ch/g, "c"], [/ny/g, "N"], [/ng(?=g)/g, "G"], [/ng(?=[aiueo])/g, "Gg"], [/ng/g, "G"], [/l/g, "L"],
];
const VOWELS = "aiueo";

export function nameToKana(name: string): NamePart[] {
  const t = REWRITE.reduce((s, [a, b]) => s.replace(a, b), name.toLowerCase().normalize("NFD").replace(/[^a-z]/g, ""));
  const out: NamePart[] = [];
  const add = (source: string, kana: string, romaji: string, kind: NameKind) => out.push({ source, kana, romaji, kind });
  for (let i = 0; i < t.length; ) {
    const soft = t[i] === "L";
    const c = soft ? "r" : t[i];
    const next = t[i + 1] ?? "";
    const source = SPELL[t[i]] ?? t[i];
    const closing = !next && i > 0 && VOWELS.includes(t[i - 1]); // konsonan penutup nama
    if (VOWELS.includes(c)) {
      add(c, ROWS[""][0][VOWELS.indexOf(c)], c, "v");
    } else if (c === "G") {
      add("ng", "ン", "n", "n");
    } else if (t[i] === next) {
      if ("nm".includes(c)) add(c, "ン", "n", "n");
      else if ("tpksdcbgj".includes(c)) add(c, "ッ", "", "q");
    } else if (next && VOWELS.includes(next)) {
      const j = VOWELS.indexOf(next);
      add(source + next, ROWS[c][0][j], ROWS[c][1][j], soft ? "l" : "p");
      i += 1;
    } else if (next === "y" && GLIDE[c] && SMALL[t[i + 2]]) {
      const v = t[i + 2];
      add(`${source}y${v}`, GLIDE[c][0] + SMALL[v], GLIDE[c][1] + v, "p");
      i += 2;
    } else if (c === "n" || c === "N" || (c === "m" && next && "bp".includes(next))) {
      add(source, "ン", "n", "n");
    } else if (c === "y") {
      add("y", "イ", "i", "p");
    } else if (c === "w") {
      add("w", "ウ", "u", "p");
    } else if (c === "t" || c === "d") {
      if (c === "t" && closing) add("", "ッ", "", "q");
      add(c, c === "t" ? "ト" : "ド", `${c}o`, "e");
    } else if (c === "c" || c === "j") {
      add(c, ROWS[c][0][1], ROWS[c][1][1], "e");
    } else if (c !== "h" || next) {
      // h di akhir nama tidak terdengar
      if (c === "p" && closing) add("", "ッ", "", "q");
      add(source, ROWS[c][0][2], ROWS[c][1][2], soft ? "x" : "e");
    }
    i += 1;
  }
  return out;
}

/** Bacaan romaji seluruh nama. ッ menggandakan konsonan sesudahnya. */
export const nameRomaji = (parts: NamePart[]) => {
  const s = parts.map((x, i) => (x.kind === "q" ? (parts[i + 1]?.romaji[0] ?? "") : x.romaji)).join("");
  return s.charAt(0).toUpperCase() + s.slice(1);
};
