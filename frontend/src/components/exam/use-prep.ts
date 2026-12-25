"use client";

/**
 * Data kartu Persiapan (docs/126, docs/128): semua soal yang siap beserta hasil siswa dari GET /practice/prep, dan kelas terlemah di
 * simulasi terakhir pada level yang sama. Tidak ada angka karangan.
 */
import { catsOf, usePrepOverview } from "@/components/exam-prep/prep-data";
import { scoreOf } from "@/components/course/use-last-session";
import { api } from "@/lib/api";
import { isFinished } from "@/lib/exam-room";
import type { PrepAt } from "@/lib/prep-links";
import { prepSchema, type PrepOverview } from "@/lib/prep-schemas";
import type { Category } from "@/lib/schemas";
import { EXAM_CLASSES, LEVELS_ASC } from "./exam-format";
import { useExamSession, useLoad, type Loaded, type RoomData } from "./use-exam";

export type Prep = {
  at: PrepAt;
  data: Loaded<PrepOverview>;
  weakest: Category | null;
  /** Level lain yang soalnya sudah ada untuk kategori ini, dicari hanya bila level ini kosong. */
  other: number | null;
};

const stock = (data: PrepOverview, cats: Category[]) => data.rows.some((r) => cats.includes(r.category));

export function usePrep({ on, exam, level, cat, sessions }: { on: boolean; exam: PrepAt["exam"]; level: number; cat: Category | null; sessions: RoomData["sessions"] }): Prep {
  const jft = exam === "jft";
  // JFT tidak punya kelas kanji dan pilihan Semua, keduanya dibuka di 文字と語彙
  const at: PrepAt = { exam, level: jft ? 5 : level, cat: jft && (!cat || cat === "kanji") ? "vocabulary" : cat };
  const data = usePrepOverview(on ? at : null);
  const cats = catsOf(at);

  const day = (s: { submitted_at: string | null; started_at: string }) => s.submitted_at ?? s.started_at;
  const last = on && !jft ? (sessions ?? []).filter((s) => s.mode === "mock" && s.level === level && isFinished(s)).sort((a, b) => day(b).localeCompare(day(a)))[0] : undefined;
  const session = useExamSession(last?.id ?? null);
  const scores = EXAM_CLASSES.flatMap((c) => {
    const got = scoreOf(session, [c]);
    return got && got.pct < 100 ? [{ c, pct: got.pct }] : [];
  });

  const empty = !!data && !stock(data, cats);
  const other = useLoad(empty ? `prep-other:${cats.join()}:${jft ? "jft" : level}` : null, async () => {
    const levels = LEVELS_ASC.filter((l) => jft || l !== level);
    const found = await Promise.all(levels.map((l) => api(`/practice/prep?exam=jlpt&level=${l}`, prepSchema)));
    // Yang levelnya paling dekat didahulukan, JFT setara dengan N5
    const near = jft ? 5 : level;
    return levels.filter((_, i) => stock(found[i], cats)).sort((a, b) => Math.abs(a - near) - Math.abs(b - near))[0] ?? null;
  });
  return { at, data, weakest: scores.sort((a, b) => a.pct - b.pct)[0]?.c ?? null, other: other ?? null };
}
