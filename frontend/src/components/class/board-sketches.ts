/**
 * Gambar kapur siap pakai di papan video Sensei (docs/100). Digambar di kotak 100 x 80 sebagai garis SVG (M, L, Q, C, Z),
 * lalu diukur ulang seperti simbol lain. Nama gambarnya sama dengan SKETCHES di backend/app/schemas/explainer_video.py.
 */
import type { BoardLabel } from "@/lib/explainer-videos";

const o = (x: number, y: number, r: number, ry = r) => {
  const [a, b] = [r * 0.55, ry * 0.55];
  return `M${x - r} ${y}C${x - r} ${y - b} ${x - a} ${y - ry} ${x} ${y - ry}C${x + a} ${y - ry} ${x + r} ${y - b} ${x + r} ${y}C${x + r} ${y + b} ${x + a} ${y + ry} ${x} ${y + ry}C${x - a} ${y + ry} ${x - r} ${y + b} ${x - r} ${y}Z`;
};
const box = (x: number, y: number, w: number, h: number, r = 4) =>
  `M${x + r} ${y}L${x + w - r} ${y}Q${x + w} ${y} ${x + w} ${y + r}L${x + w} ${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}L${x + r} ${y + h}Q${x} ${y + h} ${x} ${y + h - r}L${x} ${y + r}Q${x} ${y} ${x + r} ${y}Z`;
/** Orang setengah badan dengan wajah tersenyum. */
const man = (x: number, y = 28) => `${o(x, y, 13)}M${x - 5} ${y - 2}L${x - 5} ${y}M${x + 5} ${y - 2}L${x + 5} ${y}M${x - 5} ${y + 5}Q${x} ${y + 9} ${x + 5} ${y + 5}M${x - 20} 78Q${x - 19} ${y + 18} ${x} ${y + 18}Q${x + 19} ${y + 18} ${x + 20} 78`;

export const SKETCH = {
  ask: `${man(28, 34)}M52 10Q52 4 58 4L92 4Q98 4 98 10L98 32Q98 38 92 38L66 38L54 48L58 38Q52 38 52 32ZM69 15Q69 10 75 10Q82 10 82 16Q82 20 76 22L76 25M76 31L76 32`,
  talk: `${man(22, 40)}${man(78, 40)}M34 6Q34 2 38 2L56 2Q60 2 60 6L60 15Q60 19 56 19L46 19L40 25L41 19L38 19Q34 19 34 15ZM40 10L54 10M50 30L64 30M52 36L60 36`,
  person: `${man(50)}`,
  idea: `M38 54Q36 46 30 40Q24 33 26 24Q30 9 50 9Q70 9 74 24Q76 33 70 40Q64 46 62 54ZM40 61L60 61M43 68L57 68M43 40L47 30L53 36L57 28M50 1L50 2M14 12L20 16M86 12L80 16M8 34L15 34M92 34L85 34`,
  clock: `${o(50, 42, 33)}M50 22L50 42L64 50M50 13L50 16M50 68L50 71M21 42L24 42M76 42L79 42M26 9L18 16M74 9L82 16`,
  calendar: `${box(16, 12, 68, 62)}M16 30L84 30M32 5L32 19M68 5L68 19M28 42L34 42M47 42L53 42M66 42L72 42M28 58L34 58M46 57L50 63L62 50`,
  house: `M8 40L50 8L92 40M18 34L18 74L82 74L82 34M42 74L42 52L58 52L58 74M26 46L36 46L36 56L26 56ZM64 46L74 46L74 56L64 56ZM70 22L70 10L78 10L78 29`,
  school: `M10 74L10 34L90 34L90 74ZM34 34L50 18L66 34M50 18L50 4L64 8L50 12M43 74L43 56L57 56L57 74M18 44L28 44L28 54L18 54ZM72 44L82 44L82 54L72 54Z${o(50, 42, 5)}M4 74L96 74`,
  office: `${box(12, 22, 76, 50, 6)}M36 22L36 14Q36 8 42 8L58 8Q64 8 64 14L64 22M12 42Q50 56 88 42M46 46L54 46L54 54L46 54Z`,
  book: `M50 20Q34 8 8 14L8 66Q34 60 50 72Q66 60 92 66L92 14Q66 8 50 20ZM50 20L50 72M18 27Q30 25 40 31M18 39Q30 37 40 43M82 27Q70 25 60 31M82 39Q70 37 60 43`,
  pencil: `M20 72L26 50L70 6L88 24L44 68ZM26 50L44 68M60 16L78 34M20 72L30 69L23 62M52 76L90 76`,
  camera: `${box(8, 20, 84, 54, 8)}M32 20L38 9L62 9L68 20${o(50, 47, 18)}${o(50, 47, 8)}M78 31L82 31M16 13L24 13`,
  food: `M10 40L90 40Q88 70 62 74L38 74Q12 70 10 40ZM22 40Q30 26 42 32Q50 20 60 31Q72 26 78 40M36 18Q32 12 36 5M50 14Q46 8 50 1M58 34L92 6M64 37L97 14`,
  drink: `M16 26L70 26L66 66Q65 74 56 74L30 74Q21 74 20 66ZM69 34Q90 32 86 46Q83 58 67 56M32 18Q28 12 32 5M46 18Q42 12 46 5M58 18Q54 12 58 5`,
  train: `${box(22, 6, 56, 56, 10)}M30 18L70 18L70 36L30 36ZM50 18L50 36${o(34, 49, 3.5)}${o(66, 49, 3.5)}M44 11L56 11M34 62L22 78M66 62L78 78M28 70L72 70`,
  phone: `${box(30, 4, 40, 72, 7)}M30 16L70 16M30 60L70 60${o(50, 68, 3)}M38 27L58 27M38 36L62 36M38 45L52 45M80 20Q88 30 80 40M88 12Q102 30 88 48`,
  money: `${o(38, 44, 28)}M26 28L38 44L50 28M38 44L38 62M28 46L48 46M28 53L48 53M62 28Q76 18 88 28Q98 42 88 58Q78 68 62 62M82 12L84 4M92 18L99 13`,
  shopping: `M18 26L82 26L90 74L10 74ZM34 36L34 18Q36 5 50 5Q64 5 66 18L66 36M36 52Q50 64 64 52`,
  sun: `${o(50, 40, 18)}M50 4L50 13M50 67L50 76M14 40L23 40M77 40L86 40M24 14L31 21M69 59L76 66M76 14L69 21M31 59L24 66M43 37L43 38M57 37L57 38M43 45Q50 51 57 45`,
  rain: `M50 8Q16 10 12 40Q22 32 31 40Q40 32 50 40Q60 32 69 40Q78 32 88 40Q84 10 50 8ZM50 3L50 8M50 40L50 66Q50 75 42 75Q35 75 35 67M14 56L10 66M28 54L24 64M68 54L64 64M82 56L78 66M92 50L89 57`,
  heart: `M50 72Q12 46 12 26Q13 8 31 8Q44 9 50 22Q56 9 69 8Q87 8 88 26Q88 46 50 72ZM24 28Q25 19 33 18`,
  stop: `${o(50, 40, 34)}M26 16L74 64`,
  run: `${o(62, 13, 9)}M54 27L42 50L56 60L52 78M42 50L34 64L16 66M54 27L34 30L24 42M56 30L68 42L82 38M6 24L22 24M2 36L14 36M8 50L20 50`,
  mountain: `M4 74L38 14Q41 9 44 14L60 40L68 30Q71 26 74 30L97 74ZM28 32L35 37L41 32L47 38L54 31${o(82, 13, 8)}`,
} as const;
export type SketchKind = keyof typeof SKETCH;

/** Gambar pada ukuran yang diminta. Angka di jalur selalu berpasangan x lalu y. */
export function sketchPath(kind: SketchKind, w: number, h: number): string {
  let i = 0;
  return SKETCH[kind].replace(/-?\d+(?:\.\d+)?/g, (n) => String(Math.round((Number(n) * (i++ % 2 ? h / 80 : w / 100)) * 10) / 10));
}

/** Gambar kecil di nama bagian (kotak 24 x 24), selalu sama di semua papan supaya bagiannya cepat dikenali. */
export const MARK: Partial<Record<BoardLabel, string>> = {
  use: "M8 16C4 12 5 3 12 3C19 3 20 12 16 16ZM9 19L15 19M10 22L14 22",
  when: `${o(12, 12, 9)}M12 6L12 12L16 14`,
  form: "M4 21L6 14L17 3L21 7L10 18ZM6 14L10 18M14 6L18 10",
  example: "M3 4L21 4L21 16L11 16L6 21L6 16L3 16ZM8 10L8.1 10M12 10L12.1 10M16 10L16.1 10",
  quiz: `${o(12, 12, 9.5)}M9 9.5Q9 6.5 12 6.5Q15.2 6.5 15.2 9.3Q15.2 11 12 12.6L12 13.8M12 17L12 17.1`,
  points: "M12 2L15 9L22 9.6L16.6 14.2L18.4 21.4L12 17.4L5.6 21.4L7.4 14.2L2 9.6L9 9Z",
  summary: "M12 6Q8 3 2 4L2 19Q8 18 12 21Q16 18 22 19L22 4Q16 3 12 6ZM12 6L12 21",
};
/** Tanda bagian コツ (docs/152). */
export const TIP_MARK = `${o(12, 12, 9.5)}${o(12, 12, 4.5)}M12 12L12.1 12`;
