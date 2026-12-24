/** Simbol, sketsa, dan warna kapur di papan video Sensei (docs/98). Semua digambar sebagai garis SVG, jadi tajam di layar apa pun. */
import { SKETCH, sketchPath, type SketchKind } from "@/components/class/board-sketches";
import type { BoardArt, BoardLook, Chalk } from "@/lib/explainer-videos";
import type { ExplainToken } from "@/lib/explainers";

/** Kanvas papan: ukuran tetap yang diperbesar atau diperkecil utuh, supaya susunannya sama di komputer dan ponsel. */
export const STAGE = { w: 780, h: 320 };
/** Tinggi huruf tulisan bebas pada ukuran 1, sama dengan huruf papan biasa. */
export const LETTER = 27.2;
const UNIT = 10000;

type Shape = Exclude<BoardArt["kind"], "pen" | "label" | SketchKind>;
export const SHAPE_SIZE: Record<Shape, [number, number]> = {
  arrow: [110, 30],
  curve: [100, 56],
  line: [150, 10],
  wave: [150, 14],
  circle: [150, 60],
  box: [150, 56],
  check: [44, 38],
  cross: [38, 38],
  triangle: [50, 44],
  star: [48, 46],
  bracket: [22, 90],
  bubble: [170, 80],
};

const isSketch = (kind: BoardArt["kind"]): kind is SketchKind => kind in SKETCH;
export const sizeOf = (kind: Exclude<BoardArt["kind"], "pen" | "label">): [number, number] => (isSketch(kind) ? [110, 88] : SHAPE_SIZE[kind]);

const poly = (at: number[][]) => `M${at.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;

function shape(kind: Shape, w: number, h: number): string {
  const a = Math.min(18, w * 0.4);
  const r = Math.min(14, w / 3, h / 3);
  switch (kind) {
    case "arrow":
      return `${poly([[0, h / 2], [w, h / 2]])}${poly([[w - a, h / 2 - a * 0.65], [w, h / 2], [w - a, h / 2 + a * 0.65]])}`;
    case "curve":
      return `M0 ${h}C${w * 0.1} ${h * 0.1} ${w * 0.75} ${-h * 0.15} ${w * 0.92} ${h * 0.7}${poly([[w * 0.92 - a * 0.9, h * 0.7 - a * 0.45], [w * 0.92, h * 0.7], [w * 0.92 + a * 0.35, h * 0.7 - a * 0.95]])}`;
    case "line":
      return poly([[0, h / 2], [w, h / 2]]);
    case "wave": {
      const n = Math.max(2, Math.round(w / 22));
      return `M0 ${h / 2}${Array.from({ length: n }, (_, i) => `Q${((i + 0.5) * w) / n} ${i % 2 ? h : 0} ${((i + 1) * w) / n} ${h / 2}`).join("")}`;
    }
    case "circle":
      return `M0 ${h / 2}A${w / 2} ${h / 2} 0 1 1 ${w} ${h / 2}A${w / 2} ${h / 2} 0 1 1 0 ${h / 2}Z`;
    case "box":
      return `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`;
    case "check":
      return poly([[0, h * 0.55], [w * 0.36, h], [w, 0]]);
    case "cross":
      return `${poly([[0, 0], [w, h]])}${poly([[w, 0], [0, h]])}`;
    case "triangle":
      return `${poly([[w / 2, 0], [w, h], [0, h]])}Z`;
    case "star":
      return `${poly(Array.from({ length: 10 }, (_, i) => { const t = (i * Math.PI) / 5; const k = i % 2 ? 0.42 : 1; return [w / 2 + (Math.sin(t) * k * w) / 2, h / 2 - (Math.cos(t) * k * h) / 2]; }))}Z`;
    case "bracket":
      return `M0 0Q${w / 2} 0 ${w / 2} ${h * 0.12}V${h * 0.38}Q${w / 2} ${h / 2} ${w} ${h / 2}Q${w / 2} ${h / 2} ${w / 2} ${h * 0.62}V${h * 0.88}Q${w / 2} ${h} 0 ${h}`;
    case "bubble": {
      const b = h * 0.78;
      return `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${b - r}Q${w} ${b} ${w - r} ${b}H${w * 0.34}L${w * 0.16} ${h}L${w * 0.2} ${b}H${r}Q0 ${b} 0 ${b - r}V${r}Q0 0 ${r} 0Z`;
    }
  }
}

/** Goresan pena yang dihaluskan. at = x, y bergantian. */
export function strokePath(at: number[]): string {
  if (at.length < 6) return `M${at[0]} ${at[1]}L${at.at(-2)! + (at.length === 2 ? 0.1 : 0)} ${at.at(-1)}`;
  let d = `M${at[0]} ${at[1]}`;
  for (let i = 2; i < at.length - 2; i += 2) d += `Q${at[i]} ${at[i + 1]} ${((at[i] + at[i + 2]) / 2).toFixed(1)} ${((at[i + 1] + at[i + 3]) / 2).toFixed(1)}`;
  return `${d}L${at.at(-2)} ${at.at(-1)}`;
}

export const artPath = (a: BoardArt, w = a.w, h = a.h) =>
  a.kind === "pen" ? a.strokes.map((s) => strokePath(s.map((v, i) => Number(((v / UNIT) * (i % 2 ? h : w)).toFixed(1))))).join("") : a.kind === "label" ? "" : isSketch(a.kind) ? sketchPath(a.kind, w, h) : shape(a.kind, w, h);

/** Titik yang hampir segaris dibuang (Douglas-Peucker), supaya sketsa ringan disimpan. */
function thin(at: number[], slack: number): number[] {
  const n = at.length / 2;
  if (n < 3) return at;
  const [ax, ay, bx, by] = [at[0], at[1], at[at.length - 2], at[at.length - 1]];
  const len = Math.hypot(bx - ax, by - ay);
  let far = 0;
  let where = 0;
  for (let i = 1; i < n - 1; i++) {
    const [px, py] = [at[i * 2], at[i * 2 + 1]];
    const d = len ? Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len : Math.hypot(px - ax, py - ay);
    if (d > far) [far, where] = [d, i];
  }
  if (far <= slack) return [ax, ay, bx, by];
  return [...thin(at.slice(0, where * 2 + 2), slack).slice(0, -2), ...thin(at.slice(where * 2), slack)];
}

/** Goresan baru digabung ke sketsa yang sedang digambar, atau memulai sketsa baru. */
export function addStroke(old: { art: BoardArt; look: BoardLook } | null, raw: number[]): { art: BoardArt; x: number; y: number } {
  let pts = raw;
  for (let slack = 0.7; (pts = thin(raw, slack)).length > 800; slack *= 1.6);
  const all = [...(old ? old.art.strokes.map((s) => s.map((v, i) => (i % 2 ? old.look.y! + (v / UNIT) * old.art.h : old.look.x! + (v / UNIT) * old.art.w))) : []), pts];
  const xs = all.flatMap((s) => s.filter((_, i) => i % 2 === 0));
  const ys = all.flatMap((s) => s.filter((_, i) => i % 2 === 1));
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(6, Math.max(...xs) - x), Math.max(6, Math.max(...ys) - y)];
  return { x, y, art: { kind: "pen", of: null, w, h, turn: 0, strokes: all.map((s) => s.map((v, i) => Math.round(((i % 2 ? (v - y) / h : (v - x) / w)) * UNIT))) } };
}

/** Warna sebagian huruf. Huruf yang diwarnai ulang memakai warna baru, null = kembali ke warna tulisannya. */
export function paint(marks: BoardLook["marks"], start: number, end: number, color: Chalk | null): BoardLook["marks"] {
  const kept = marks.flatMap((m) => [{ ...m, end: Math.min(m.end, start) }, { ...m, start: Math.max(m.start, end) }].filter((p) => p.start < p.end));
  return [...kept, ...(color ? [{ start, end, color }] : [])].sort((a, b) => a.start - b.start);
}

/** Warna tetap di huruf yang sama setelah tulisannya diubah. */
export function moveMarks(marks: BoardLook["marks"], before: string, after: string): BoardLook["marks"] {
  let head = 0;
  while (head < before.length && head < after.length && before[head] === after[head]) head++;
  let tail = 0;
  while (tail < before.length - head && tail < after.length - head && before.at(-1 - tail) === after.at(-1 - tail)) tail++;
  const at = (n: number, end: boolean) => (n <= head ? n : n >= before.length - tail ? n + after.length - before.length : end ? after.length - tail : head);
  return marks.map((m) => ({ ...m, start: at(m.start, false), end: at(m.end, true) })).filter((m) => m.start < m.end);
}

export type TintToken = ExplainToken & { c?: Chalk };
/** Token tulisan dengan warna sebagian huruf. Kata berfurigana diwarnai utuh. */
export function tint(text: string, tokens: ExplainToken[], marks: BoardLook["marks"]): TintToken[] {
  const all = tokens.length ? tokens : [{ s: text }];
  if (!marks.length) return all;
  let at = 0;
  return all.flatMap((tk): TintToken[] => {
    const from = at;
    at += tk.s.length;
    const hits = marks.filter((m) => m.start < at && m.end > from);
    if (!hits.length) return [tk];
    if (tk.r) return [{ ...tk, c: hits[0].color }];
    const cuts = [...new Set([from, at, ...hits.flatMap((m) => [Math.max(from, m.start), Math.min(at, m.end)])])].sort((a, b) => a - b);
    return cuts.slice(1).map((to, i) => ({ s: tk.s.slice(cuts[i] - from, to - from), c: hits.find((m) => m.start <= cuts[i] && m.end >= to)?.color }));
  });
}
