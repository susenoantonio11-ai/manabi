"use client";

/**
 * Data dan hitungan halaman Persiapan (docs/129). Semua angka dari GET /practice/prep. Jumlah soal di ujian dari PAPERS (JLPT) dan
 * JFT_COUNTS, jadi susunan soal di halaman ini sama dengan format ujiannya.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { countOf, EXAM_CLASSES, JFT_COUNTS, PAPERS } from "@/components/exam/exam-format";
import { useLoad, type Loaded } from "@/components/exam/use-exam";
import { api } from "@/lib/api";
import { prepRoomHref, type PrepAt, type PrepScope } from "@/lib/prep-links";
import { prepMissesSchema, prepSchema, prepSessionSchema, type PrepCount, type PrepMisses, type PrepOverview } from "@/lib/prep-schemas";
import type { Category } from "@/lib/schemas";

/** Soal paling banyak dalam satu sesi, sama dengan batas server. */
export const MAX_COUNT = 200;
/** Disarankan mencoba ujian kelas setelah 80% soal bisa sendiri, sama dengan readyAt di Ruang Belajar. */
export const READY = 0.8;

const place = (at: PrepAt) => `exam=${at.exam}&level=${at.exam === "jft" ? 5 : at.level}`;
export const usePrepOverview = (at: Omit<PrepAt, "cat"> | null, turn = 0): Loaded<PrepOverview> =>
  useLoad(at && `${place({ ...at, cat: null })}#${turn}`, () => api(`/practice/prep?${place({ ...at!, cat: null })}`, prepSchema));
export const usePrepMisses = (at: PrepAt | null, limit: number): Loaded<PrepMisses> => {
  const query = at && [place(at), ...catsOf(at).map((c) => `category=${c}`), `limit=${limit}`].join("&");
  return useLoad(query, () => api(`/practice/prep/misses?${query}`, prepMissesSchema));
};

/** Kelas yang dibaca halaman ini. Bagian 文字と語彙 di JFT memuat kanji dan kosakata. */
export const catsOf = ({ exam, cat }: Pick<PrepAt, "exam" | "cat">): Category[] => (!cat ? [...EXAM_CLASSES] : exam === "jft" && cat === "vocabulary" ? ["vocabulary", "kanji"] : [cat]);

/** Satu bentuk soal: hasil soalnya dan jumlahnya di ujian. */
export type Mondai = PrepCount & { exam: number };
/** Satu baris di lembar soal: satu 問題, atau satu kelas di halaman Semua. */
export type SheetRow = { key: string; cat: Category; ja: string; mondai: Mondai[] };

const JFT_MONDAI: Partial<Record<Category, [Category, string][]>> = {
  vocabulary: [["vocabulary", "語の意味"], ["vocabulary", "語の用法"], ["kanji", "漢字の読み"], ["kanji", "漢字の意味と用法"]],
  grammar: [["grammar", "文法"], ["grammar", "表現"]],
  listening: [["listening", "内容理解"]],
  reading: [["reading", "内容理解"], ["reading", "情報検索"]],
};
/** Bentuk soal di ujian, berurutan. */
function formatOf(at: PrepAt): [Category, string, number][] {
  if (at.exam === "jlpt") return PAPERS[at.level].flatMap((p) => p.mondai).filter((m) => !at.cat || m[2] === at.cat).map(([ja, n, cat]) => [cat, ja, n]);
  const own = JFT_MONDAI[at.cat ?? "vocabulary"] ?? [];
  return own.map(([cat, ja]) => [cat, ja, JFT_COUNTS[at.cat ?? "vocabulary"] / own.length]);
}

export function sheetOf(at: PrepAt, data: PrepOverview | null | undefined): SheetRow[] {
  const cats = catsOf(at);
  const found = (data?.rows ?? []).filter((r) => cats.includes(r.category));
  const format = formatOf(at);
  const rows: Mondai[] = format.map(([category, mondai, exam]) => ({ category, mondai, alone: 0, helped: 0, again: 0, fresh: 0, ...found.find((r) => r.category === category && r.mondai === mondai), exam }));
  // Bentuk yang tidak ada di ujian level ini tetap tampil bila soalnya ada
  for (const r of found) if (!format.some(([c, m]) => c === r.category && m === r.mondai)) rows.push({ ...r, exam: 0 });
  if (at.cat) return rows.map((m) => ({ key: `${m.category}:${m.mondai}`, cat: m.category, ja: m.mondai, mondai: [m] }));
  return EXAM_CLASSES.map((cat) => ({ key: cat, cat, ja: "", mondai: rows.filter((m) => m.category === cat) }));
}

export type Tally = { alone: number; helped: number; again: number; fresh: number; done: number; total: number; /** Persentase benar, null = belum ada jawaban. */ pct: number | null };
export function tally(list: Omit<PrepCount, "category" | "mondai">[]): Tally {
  const sum = (k: "alone" | "helped" | "again" | "fresh") => list.reduce((a, m) => a + m[k], 0);
  const [alone, helped, again, fresh] = [sum("alone"), sum("helped"), sum("again"), sum("fresh")];
  const done = alone + helped + again;
  return { alone, helped, again, fresh, done, total: done + fresh, pct: done ? Math.round(((alone + helped) / done) * 100) : null };
}
/** Baris dengan jawaban benar paling sedikit. null = belum ada yang dijawab, atau semuanya sudah benar. */
export function weakestRow(rows: SheetRow[]): SheetRow | null {
  const tried = rows.map((row) => ({ row, t: tally(row.mondai) })).filter((x) => x.t.again > 0);
  return tried.sort((a, b) => a.t.pct! - b.t.pct! || b.t.again - a.t.again)[0]?.row ?? null;
}

// ------------------------------------------------------------------ susunan soal

export type Mix = { row: SheetRow; count: number; take: { category: Category; mondai: string; count: number }[] }[];

/** Bagi `want` soal mengikuti perbandingan di ujian, dibatasi soal yang cocok. */
export function mixOf(rows: SheetRow[], scope: PrepScope, only: string | null, want: number): { mix: Mix; count: number; max: number } {
  const weak = scope === "weak" && !only ? weakestRow(rows)?.key : null;
  const parts = rows.flatMap((row) => {
    const off = only ? row.key !== only : scope === "weak" && row.key !== weak;
    return row.mondai.map((m) => ({ row, m, cap: off ? 0 : scope === "again" ? m.again : scope === "fresh" ? m.fresh : tally([m]).total, got: 0 }));
  });
  const max = Math.min(MAX_COUNT, parts.reduce((a, p) => a + p.cap, 0));
  const count = Math.min(want, max);
  // Setiap soal berikutnya untuk bentuk yang paling kurang dibanding jatahnya. Bentuk di luar format ujian diisi terakhir
  const need = (p: (typeof parts)[number]) => (p.m.exam ? (p.got + 0.5) / p.m.exam : 1000 + p.got);
  for (let i = 0; i < count; i++) parts.filter((p) => p.got < p.cap).reduce((a, b) => (need(b) < need(a) ? b : a)).got++;
  const mix = rows.flatMap((row) => {
    const own = parts.filter((p) => p.row === row && p.got);
    return own.length ? [{ row, count: own.reduce((a, p) => a + p.got, 0), take: own.map((p) => ({ category: p.m.category, mondai: p.m.mondai, count: p.got })) }] : [];
  });
  return { mix, count, max };
}
/** Jumlah soal kelas ini di ujian. */
export const examCount = (rows: SheetRow[]) => rows.reduce((a, r) => a + r.mondai.reduce((b, m) => b + m.exam, 0), 0);

/** Jatah detik rata-rata per soal di ujian. */
export function paceOf(at: PrepAt, cat: Category) {
  if (at.exam === "jft") return 72; // 60 menit untuk sekitar 50 soal
  const paper = PAPERS[at.level].find((p) => p.cats.includes(cat))!;
  return Math.round((paper.minutes * 60) / countOf(paper));
}
export const minutesOf = (at: PrepAt, mix: Mix) => Math.max(1, Math.round(mix.reduce((a, x) => a + x.count * paceOf(at, x.row.cat), 0) / 60));

// ------------------------------------------------------------------ mulai

type Start = { scope?: "all" | "again" | "fresh"; take: Mix[number]["take"] } | { question_ids: string[] };
/** Susun sesi di server lalu buka di Ruang Belajar. busy = tombol yang sedang menunggu. */
export function useStartPrep(at: PrepAt, failed: string) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const start = async (key: string, body: Start, alone = false) => {
    setBusy(key);
    try {
      const r = await api("/practice/prep/session", prepSessionSchema, { method: "POST", body: { exam: at.exam, level: at.exam === "jft" ? 5 : at.level, ...body } });
      router.push(prepRoomHref(at, r.session_id, r.question_id, alone));
    } catch {
      toast.error(failed);
    }
    // Halaman ini tetap tersimpan saat siswa pindah ke Ruang Belajar, jadi tombolnya harus hidup lagi
    setBusy(null);
  };
  return { busy, start };
}
