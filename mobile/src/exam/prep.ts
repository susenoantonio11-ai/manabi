/** Hitungan halaman Persiapan, sama dengan prep-data.ts di web. Jumlah soal di ujian dari format ujiannya, hasilnya dari jawaban siswa. */
import EXAM from "@/content/exam.json";
import { CATS, type Cat, type Item } from "./model";
import type { Place } from "./run";

export const SCOPES = ["all", "weak", "again", "fresh"] as const;
export type Scope = (typeof SCOPES)[number];
export const MAX = 200;
export const READY = 0.8;
type Count = { category: Cat; mondai: string; alone: number; helped: number; again: number; fresh: number };
export type Picks = { key: string; other: string | null; kind: string | null; wrong: number; total: number; note: string | null; ids: string[] }[];
export type Analysis = { bars: { key: string; right: number; total: number }[]; picks: Picks; times: { mondai: string; seconds: number; count: number }[]; heard: { mondai: string; once: number; twice: number; script: number; wrong: number }[] };
export type Overview = { rows: Count[]; analysis: Record<string, Analysis | undefined> };
export type Misses = { total: number; items: Item[]; mondai: Record<string, string> };

type Paper = { minutes: number; cats: Cat[]; mondai: [string, number, Cat, ...unknown[]][] };
const papers = (level: number) => (EXAM.papers as unknown as Record<string, Paper[]>)[String(level)];
const JFT_COUNT = EXAM.jft.counts as Record<Cat, number>;
export const query = (at: Place) => `exam=${at.exam}&level=${at.exam === "jft" ? 5 : at.level}`;
/** Bagian 文字と語彙 di JFT memuat kanji dan kosakata. */
export const catsOf = ({ exam, cat }: Pick<Place, "exam" | "cat">): Cat[] => (!cat ? [...CATS] : exam === "jft" && cat === "vocabulary" ? ["vocabulary", "kanji"] : [cat]);

export type Mondai = Count & { exam: number };
/** Satu baris: satu 問題, atau satu kelas di pilihan Semua. */
export type SheetRow = { key: string; cat: Cat; ja: string; mondai: Mondai[] };
const JFT: Partial<Record<Cat, [Cat, string][]>> = {
  vocabulary: [["vocabulary", "語の意味"], ["vocabulary", "語の用法"], ["kanji", "漢字の読み"], ["kanji", "漢字の意味と用法"]],
  grammar: [["grammar", "文法"], ["grammar", "表現"]],
  listening: [["listening", "内容理解"]],
  reading: [["reading", "内容理解"], ["reading", "情報検索"]],
};
function formatOf(at: Place): [Cat, string, number][] {
  if (at.exam === "jlpt") return papers(at.level).flatMap((p) => p.mondai).filter((m) => !at.cat || m[2] === at.cat).map(([ja, n, cat]) => [cat, ja, n]);
  const own = JFT[at.cat ?? "vocabulary"] ?? [];
  return own.map(([cat, ja]) => [cat, ja, JFT_COUNT[at.cat ?? "vocabulary"] / own.length]);
}
export function sheetOf(at: Place, data: Overview | undefined): SheetRow[] {
  const cats = catsOf(at);
  const found = (data?.rows ?? []).filter((r) => cats.includes(r.category));
  const format = formatOf(at);
  const rows: Mondai[] = format.map(([category, mondai, exam]) => ({ category, mondai, alone: 0, helped: 0, again: 0, fresh: 0, ...found.find((r) => r.category === category && r.mondai === mondai), exam }));
  // Bentuk yang tidak ada di ujian level ini tetap tampil bila soalnya ada
  for (const r of found) if (!format.some(([c, m]) => c === r.category && m === r.mondai)) rows.push({ ...r, exam: 0 });
  if (at.cat) return rows.map((m) => ({ key: `${m.category}:${m.mondai}`, cat: m.category, ja: m.mondai, mondai: [m] }));
  return CATS.map((cat) => ({ key: cat, cat, ja: "", mondai: rows.filter((m) => m.category === cat) }));
}
export function tally(list: Omit<Count, "category" | "mondai">[]) {
  const sum = (k: "alone" | "helped" | "again" | "fresh") => list.reduce((a, m) => a + m[k], 0);
  const [alone, helped, again, fresh] = [sum("alone"), sum("helped"), sum("again"), sum("fresh")];
  const done = alone + helped + again;
  return { alone, helped, again, fresh, done, total: done + fresh, /** null = belum ada jawaban. */ pct: done ? Math.round(((alone + helped) / done) * 100) : null };
}
export function weakestRow(rows: SheetRow[]): SheetRow | null {
  const tried = rows.map((row) => ({ row, t: tally(row.mondai) })).filter((x) => x.t.again > 0);
  return tried.sort((a, b) => a.t.pct! - b.t.pct! || b.t.again - a.t.again)[0]?.row ?? null;
}
export type Mix = { cat: Cat; count: number; take: { category: Cat; mondai: string; count: number }[] }[];
/** Bagi soal mengikuti perbandingan di ujian, dibatasi soal yang cocok. */
export function mixOf(rows: SheetRow[], scope: Scope, only: string | null, want: number): { mix: Mix; count: number; max: number } {
  const weak = scope === "weak" && !only ? weakestRow(rows)?.key : null;
  const parts = rows.flatMap((row) => {
    const off = only ? row.key !== only : scope === "weak" && row.key !== weak;
    return row.mondai.map((m) => ({ row, m, cap: off ? 0 : scope === "again" ? m.again : scope === "fresh" ? m.fresh : tally([m]).total, got: 0 }));
  });
  const max = Math.min(MAX, parts.reduce((a, p) => a + p.cap, 0));
  const count = Math.min(want, max);
  // Soal berikutnya untuk bentuk yang paling kurang dibanding jatahnya. Bentuk di luar format ujian diisi terakhir
  const need = (p: (typeof parts)[number]) => (p.m.exam ? (p.got + 0.5) / p.m.exam : 1000 + p.got);
  for (let i = 0; i < count; i++) parts.filter((p) => p.got < p.cap).reduce((a, b) => (need(b) < need(a) ? b : a)).got++;
  const mix = rows.flatMap((row) => {
    const own = parts.filter((p) => p.row === row && p.got);
    return own.length ? [{ cat: row.cat, count: own.reduce((a, p) => a + p.got, 0), take: own.map((p) => ({ category: p.m.category, mondai: p.m.mondai, count: p.got })) }] : [];
  });
  return { mix, count, max };
}
export const examCount = (rows: SheetRow[]) => Math.round(rows.reduce((a, r) => a + r.mondai.reduce((b, m) => b + m.exam, 0), 0));
/** Jatah detik rata-rata per soal di ujian. */
export function paceOf(at: Place, cat: Cat) {
  if (at.exam === "jft") return 72; // 60 menit untuk sekitar 50 soal
  const paper = papers(at.level).find((p) => p.cats.includes(cat))!;
  return Math.round((paper.minutes * 60) / paper.mondai.reduce((a, m) => a + m[1], 0));
}
export const minutesOf = (at: Place, mix: Mix) => Math.max(1, Math.round(mix.reduce((a, x) => a + x.count * paceOf(at, x.cat), 0) / 60));
