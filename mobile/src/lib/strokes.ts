/** Menilai goresan jari: titik-titik di jalur KanjiVG dibandingkan dengan jalur jari siswa. Kotaknya 109 x 109. */
export type Point = readonly [number, number];
export const BOX = 109;
const N = 13;

/** Titik di sepanjang jalur SVG (perintah M m L l C c S s, hanya itu yang dipakai KanjiVG). */
export function trace(d: string): Point[] {
  const out: Point[] = [];
  const parts = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  let [x, y, cx, cy, i] = [0, 0, 0, 0, 0];
  let cmd = "";
  const num = () => Number(parts[i++]);
  const curve = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    for (let k = 1; k <= 16; k++) {
      const [t, u] = [k / 16, 1 - k / 16];
      out.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
    }
    [x, y, cx, cy] = [x3, y3, x2, y2];
  };
  while (i < parts.length) {
    if (/[a-zA-Z]/.test(parts[i])) cmd = parts[i++];
    const rel = cmd === cmd.toLowerCase();
    const [ox, oy] = rel ? [x, y] : [0, 0];
    switch (cmd.toLowerCase()) {
      case "m":
      case "l":
        [x, y] = [ox + num(), oy + num()];
        [cx, cy] = [x, y];
        out.push([x, y]);
        break;
      case "c":
        curve(ox + num(), oy + num(), ox + num(), oy + num(), ox + num(), oy + num());
        break;
      case "s":
        curve(2 * x - cx, 2 * y - cy, ox + num(), oy + num(), ox + num(), oy + num());
        break;
      default:
        return out; // perintah lain tidak ada di datanya
    }
  }
  return out;
}

/** 13 titik berjarak sama. */
export function sample(line: readonly Point[]): Point[] {
  const len = [0];
  for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const total = len[len.length - 1];
  let i = 0;
  return Array.from({ length: N }, (_, k) => {
    const want = (total * k) / (N - 1);
    while (i < len.length - 2 && len[i + 1] < want) i++;
    const gap = len[i + 1] - len[i] || 1;
    const t = Math.min(1, Math.max(0, (want - len[i]) / gap));
    const [a, b] = [line[i], line[Math.min(i + 1, line.length - 1)]];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}
export const lengthOf = (line: readonly Point[]) => line.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);

/** Pas bila rata-rata jaraknya dekat dan arahnya sama. */
export function matches(d: string, drawn: readonly Point[]): boolean {
  if (drawn.length < 2 || lengthOf(drawn) < 4) return false;
  const [want, got] = [sample(trace(d)), sample(drawn)];
  return want.reduce((n, p, i) => n + Math.hypot(p[0] - got[i][0], p[1] - got[i][1]), 0) / N < 13;
}
