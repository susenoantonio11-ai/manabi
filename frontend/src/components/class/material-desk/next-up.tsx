"use client";

/**
 * Materi lain yang perlu dicek (docs/202): setelah satu materi atau kuis terbit, yang berikutnya langsung bisa dibuka dari
 * halaman yang sama. Tahap setiap materi dihitung di satu tempat ini, dipakai juga oleh meja Semua materi.
 */
import { useEffect, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { studioListSchema, type StudioItem } from "@/lib/content-studio-schemas";
import { QUIZ_URL, quizListSchema, type QuizSummary } from "@/lib/quizzes";
import type { DeskText } from "./desk-text";

export const STAGES = ["todo", "working", "review", "ready", "live", "off"] as const;
export type Stage = (typeof STAGES)[number];
/** kin: ujian, level, dan kelas yang sama ditawarkan lebih dulu. */
export type Row = { id: string; quiz: boolean; title: string; sub: string; stage: Stage; failed: boolean; at: string; kin: string };

const ofItem = (x: StudioItem): Stage => ({ uploaded: "todo", failed: "todo", processing: "working", needs_review: "review", ready_to_publish: "ready", published: "live", unpublished: "off", archived: "off" } as const)[x.stage];
export const ofQuiz = (x: QuizSummary): Stage => (x.status === "writing" ? "working" : x.status === "published" ? (x.published < x.total ? "review" : "live") : x.status === "withdrawn" ? "off" : x.total && x.checked === x.total ? "ready" : "review");
export const needsCheck = (s: Stage) => s === "review" || s === "ready";

export async function loadRows(T: DeskText): Promise<Row[]> {
  const [m, z] = await Promise.all([api("/content-studio/items", studioListSchema), api(QUIZ_URL, quizListSchema)]);
  return [
    ...m.items.map((x) => ({ id: x.id, quiz: false, title: x.title, sub: [x.jlpt_level && `N${x.jlpt_level}`, x.folder_path, x.question_count && fill(T.nQuestions, { n: x.question_count })].filter(Boolean).join(", "), stage: ofItem(x), failed: x.stage === "failed", at: x.updated_at, kin: `material-${x.jlpt_level}` })),
    ...z.map((x) => ({ id: x.id, quiz: true, title: x.title, sub: `${T.quizTag}, ${x.exam.toUpperCase()} N${x.jlpt_level}, ${T.cls[x.category]}, ${fill(T.nQuestions, { n: x.total })}`, stage: ofQuiz(x), failed: x.status === "failed", at: x.updated_at, kin: `quiz-${x.exam}-${x.jlpt_level}-${x.category}` })),
  ].sort((a, b) => b.at.localeCompare(a.at));
}

/** Minggu 2 sebelum minggu 10. */
const byTitle = (a: string, b: string) => a.localeCompare(b, "id", { numeric: true });

/** Yang sejenis dulu, mulai dari judul sesudah yang sedang dibuka, lalu yang terlewat, lalu jenis lain. */
export function queue(rows: Row[], current: string): Row[] {
  const me = rows.find((r) => r.id === current);
  const rank = (r: Row) => (!me ? 0 : r.kin !== me.kin ? (r.quiz === me.quiz ? 2 : 3) : byTitle(r.title, me.title) > 0 ? 0 : 1);
  return rows.filter((r) => r.id !== current && needsCheck(r.stage)).sort((a, b) => rank(a) - rank(b) || byTitle(a.title, b.title));
}

/** done berubah = daftar dibaca lagi, jadi yang baru diterbitkan atau disimpan di tab lain tidak ditawarkan lagi. */
export function useQueue(T: DeskText, current: string | null, done: boolean): Row[] | null {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    if (!current) return;
    let alive = true;
    loadRows(T).then((d) => alive && setRows(d), () => undefined);
    return () => {
      alive = false;
    };
  }, [T, current, done]);
  return rows && current ? queue(rows, current) : null;
}

/** Tombol merah ke materi berikutnya, dipakai di kartu dan di bar bawah ponsel. */
export function NextButton({ T, next, onOpen, testId }: { T: DeskText; next: Row; onOpen: (r: Row) => void; testId: string }) {
  return (
    <button type="button" className="t-go" onClick={() => onOpen(next)} title={next.title} data-testid={testId}>
      {T.nextUp.go}
    </button>
  );
}

/** Selesai = terbuka di atas kartunya dengan tombol merah. Belum selesai = satu baris yang bisa dibuka di bawah kartunya. */
export function NextUp({ T, rows, done, onOpen }: { T: DeskText; rows: Row[] | null; done: boolean; onOpen: (r: Row) => void }) {
  if (!rows) return null;
  const list = (shown: Row[]) => (
    <ul className="mnb-scroll" data-testid="next-list">
      {shown.map((r) => (
        <li key={r.id}>
          <button type="button" onClick={() => onOpen(r)} data-testid={`next-open-${r.id}`}>
            <b>{r.title}</b>
            <span>
              {r.sub}, {T.stages[r.stage].toLowerCase()}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
  if (!done)
    return rows.length ? (
      <details className="t-nx" data-testid="next-up">
        <summary>{fill(T.nextUp.more, { n: rows.length })}</summary>
        {list(rows)}
      </details>
    ) : null;
  return (
    <section className="t-nx is-done" data-testid="next-up">
      <h2>{rows.length ? fill(T.nextUp.title, { n: rows.length }) : T.nextUp.none}</h2>
      {!!rows.length && (
        <>
          <p>{rows[0].title}</p>
          <NextButton T={T} next={rows[0]} onOpen={onOpen} testId="next-go" />
          {rows.length > 1 && list(rows.slice(1))}
        </>
      )}
    </section>
  );
}
