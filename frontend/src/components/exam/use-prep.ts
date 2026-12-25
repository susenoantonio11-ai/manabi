"use client";

/**
 * Data kartu Persiapan (docs/126): materi dan yang sudah dikuasai per kelas, pelajaran berikutnya, soal yang siap, dan kelas
 * terlemah di simulasi terakhir. Semua dari API yang sudah ada dan catatan belajar di perangkat siswa, tidak ada angka karangan.
 */
import { z } from "zod";
import { useAuth } from "@/components/auth/auth-provider";
import { scoreOf } from "@/components/course/use-last-session";
import { api } from "@/lib/api";
import { isFinished } from "@/lib/exam-room";
import { grammarItemSchema } from "@/lib/grammar-schemas";
import { jlptOverviewSchema } from "@/lib/jlpt-schemas";
import { moduleListSchema } from "@/lib/kanji-library-schemas";
import type { PrepExam } from "@/lib/prep-links";
import { learningCatalogSchema } from "@/lib/question-bank-schemas";
import type { Category } from "@/lib/schemas";
import { setListSchema } from "@/lib/vocab-schemas";
import { EXAM_CLASSES } from "./exam-format";
import { useExamSession, useJftPool, useLoad, type Loaded, type RoomData } from "./use-exam";

export type PrepStat = { done: number; total: number };
/** Pelajaran berikutnya. n = nomor modul, set, atau pertemuan, ja = judulnya. at = parameter di alamat kelasnya. */
export type PrepNext = { n?: number; ja?: string; at: Record<string, string> };
type Study = Record<Category, PrepStat & { next?: PrepNext | null }>;

/** Isi lima kelas di satu level JLPT. Kanji, kosakata, dan grammar dari server, bacaan dan percakapan dari perangkat ini. */
async function jlptStudy(level: number, userId: string): Promise<Study> {
  const [overview, { LESSONS }, { isCleared, readBoardSteps }, { TALK_IDS, TALKS }, { PASSES, readListenLog }] = await Promise.all([
    api("/jlpt/overview?level=" + level, jlptOverviewSchema),
    import("@/components/reading/reading-lessons"),
    import("@/components/reading/reading-class-data"),
    import("@/components/choukai/choukai-master-data"),
    import("@/components/choukai/choukai-log"),
  ]);
  const c = overview.levels.find((x) => x.level === level);
  const steps = readBoardSteps(userId);
  const texts = LESSONS.filter((l) => l.level === level);
  const text = texts.find((l) => !isCleared(steps, l.id));
  const log = readListenLog(userId);
  const talks = TALK_IDS.filter((id) => TALKS[id].level === level);
  const heard = (id: (typeof TALK_IDS)[number]) => (log[id]?.passes.length ?? 0) >= PASSES;
  const talk = talks.find((id) => !heard(id));
  return {
    kanji: { done: c?.kanji_mastered ?? 0, total: c?.kanji_total ?? 0 },
    vocabulary: { done: c?.vocab_mastered ?? 0, total: c?.vocab_total ?? 0 },
    grammar: { done: c?.grammar_mastered ?? 0, total: c?.grammar_total ?? 0 },
    reading: { done: texts.filter((l) => isCleared(steps, l.id)).length, total: texts.length, next: text ? { ja: text.name[2], at: { lesson: text.id } } : null },
    // Papan Choukai memilih levelnya dari percakapan, jadi percakapannya selalu ikut di alamat
    listening: { done: talks.filter(heard).length, total: talks.length, next: talks.length ? { ja: TALKS[talk ?? talks[0]].ja, at: { talk: talk ?? talks[0] } } : null },
  };
}

async function jftStudy(userId: string): Promise<Study> {
  const [{ classLessons, JFT_CLASSES }, { jftProgressKey, readJftProgress }, added] = await Promise.all([
    import("@/lib/jft-curriculum"),
    import("@/components/course/jft-progress"),
    // Pola tambahan dari guru ikut dihitung, urutannya sama dengan kelasnya
    api("/grammar?jft=true&sort=recent", z.array(grammarItemSchema)).then((l) => l.reverse(), () => []),
  ]);
  const { done } = readJftProgress(jftProgressKey(userId));
  const of = (cat: Category) => {
    const own = classLessons(JFT_CLASSES.find((c) => c.catalogCategory === cat)!).map((l) => l.id);
    const ids = cat === "grammar" ? [...own, ...added.map((g) => g.id)] : own;
    const i = ids.findIndex((id) => !done.includes(id));
    return { done: ids.filter((id) => done.includes(id)).length, total: ids.length, next: i < 0 ? null : { n: i + 1, at: { lesson: ids[i] } } };
  };
  return Object.fromEntries(EXAM_CLASSES.map((c) => [c, of(c)])) as Study;
}

/** Modul kanji, set kosakata, atau pola pertama yang belum selesai. null = semuanya selesai. */
async function serverNext(cat: Category, level: number): Promise<PrepNext | null> {
  if (cat === "kanji") {
    const m = (await api("/kanji-library/modules", moduleListSchema)).modules.find((x) => x.levels.includes(level) && x.mastered < x.size);
    return m ? { n: m.number, at: { module: String(m.number) } } : null;
  }
  if (cat === "vocabulary") {
    const s = (await api(`/vocab/sets?level=${level}`, setListSchema)).items.find((x) => x.mastered < x.word_count);
    return s ? { n: s.number, at: { set: s.id } } : null;
  }
  const [items, { groupByCategory, isUnderstood }] = await Promise.all([api(`/grammar?level=${level}`, z.array(grammarItemSchema)), import("@/components/grammar/grammar-eco-data")]);
  const g = groupByCategory(items).flatMap((x) => x.items).find((x) => !isUnderstood(x));
  return g ? { ja: g.pattern, at: { point: g.id } } : null;
}

export type Prep = {
  study: Loaded<Study>;
  next: Loaded<PrepNext>;
  /** Soal ujian yang siap per kelas. */
  ready: Loaded<Record<string, number>>;
  weakest: Category | null;
  /** Kelas yang dibuka tombolnya: pilihan siswa, atau yang terlemah bila memilih Semua. */
  cat: Category;
};

export function usePrep({ on, exam, level, cat, questions, sessions }: { on: boolean; exam: PrepExam; level: number; cat: Category | null; questions: boolean; sessions: RoomData["sessions"] }): Prep {
  const { user } = useAuth();
  const uid = user?.id ?? "guest";
  const jft = exam === "jft";
  const study = useLoad(on ? `${uid}:${jft ? "jft" : level}` : null, () => (jft ? jftStudy(uid) : jlptStudy(level, uid)));

  const at = (s: { submitted_at: string | null; started_at: string }) => s.submitted_at ?? s.started_at;
  const last = on && !jft ? (sessions ?? []).filter((s) => s.mode === "mock" && s.level === level && isFinished(s)).sort((a, b) => at(b).localeCompare(at(a)))[0] : undefined;
  const session = useExamSession(last?.id ?? null);
  const scores = EXAM_CLASSES.flatMap((c) => {
    const got = scoreOf(session, [c]);
    return got && got.pct < 100 ? [{ c, pct: got.pct }] : [];
  });
  const weakest = scores.sort((a, b) => a.pct - b.pct)[0]?.c ?? null;

  const jftPool = useJftPool(on && jft && questions);
  const catalog = useLoad(on && !jft && questions ? `soal:${level}` : null, async () => {
    const counts: Record<string, number> = {};
    for (const m of (await api(`/learning-materials/catalog?level=${level}`, learningCatalogSchema)).materials) for (const [c, n] of Object.entries(m.category_counts)) counts[c] = (counts[c] ?? 0) + n;
    return counts;
  });
  const ready = jft ? (jftPool && jftPool.counts) : catalog;

  const loaded = questions ? ready : study;
  const has = (c: Category) => (questions ? !!ready?.[c] : !!study?.[c].total);
  const target = cat ?? (weakest && (!loaded || has(weakest)) ? weakest : (EXAM_CLASSES.find(has) ?? "kanji"));
  const own = study?.[target].next;
  const remote = useLoad(on && !jft && !questions && (target === "kanji" || target === "vocabulary" || target === "grammar") ? `${uid}:${target}:${level}` : null, () => serverNext(target, level));
  return { study, next: own === undefined ? remote : own, ready, weakest, cat: target };
}
