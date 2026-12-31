/**
 * Dinding layar yang cekung (docs/225). Titik datar (x, y) dalam ukuran gambar ruangnya (lebar 1670) dipindah menurut jaraknya dari
 * tengah, jadi tulisan, garis, dan tombol ikut melengkung bersama layar di gambarnya.
 */
const MID = 545;
const BEND = 0.46;
const CENTER = 836;
const HALF = 835;

const u = (x: number) => (x - CENTER) / HALF;
const bend = (x: number) => 1 + BEND * u(x) ** 2;
export const curveY = (x: number, y: number) => MID + (y - MID) * bend(x);

/** Transform untuk isi yang digambar di sekitar titik (0, 0). */
export function at(x: number, y: number) {
  const slope = ((y - MID) * 2 * BEND * u(x)) / HALF;
  return `translate(${x} ${curveY(x, y).toFixed(1)}) skewY(${((Math.atan(slope) * 180) / Math.PI).toFixed(3)}) scale(1 ${bend(x).toFixed(3)})`;
}

/** Kotak bersudut bulat yang melengkung. */
export function box(x0: number, y0: number, x1: number, y1: number, r: number) {
  const corners: [number, number, number][] = [
    [x1 - r, y0 + r, -90],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, 90],
    [x0 + r, y0 + r, 180],
  ];
  const points = corners.flatMap(([cx, cy, from]) =>
    Array.from({ length: 13 }, (_, i) => {
      const a = ((from + i * 7.5) * Math.PI) / 180;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    }),
  );
  const path = points.flatMap(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    const n = Math.max(1, Math.floor(Math.abs(nx - x) / 12));
    return Array.from({ length: n }, (_, k) => {
      const px = x + ((nx - x) * k) / n;
      return `${px.toFixed(1)} ${curveY(px, y + ((ny - y) * k) / n).toFixed(1)}`;
    });
  });
  return `M${path.join("L")}Z`;
}

export const line = (x: number, a: number, b: number) => `M${x} ${curveY(x, a).toFixed(1)}V${curveY(x, b).toFixed(1)}`;
