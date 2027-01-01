"use client";

/** Hasil ujian kelas dan kuis (docs/125). Setiap jawaban salah punya jalan pulang, nilainya tidak pernah disebut nilai resmi. */
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { isPreviewId } from "@/lib/exam-preview";
import { examSetupHref } from "@/lib/exam-room";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { practiceStartHref } from "@/lib/practice-links";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";
import { useFullView } from "./full-view";
import { useReading } from "./jlpt-tools";
import { PreviewNotice } from "./preview-notice";
import { GuardNote } from "./exam-guard";
import { AidedNote } from "./room-aids";
import { isWrong, lessonsOf, Numbers, OpenedQuestion, roomClass, useNames, useOpened } from "./result-parts";
import { ResultBrief } from "./result-brief";
import { AnswerPad, numberBlocks, RoomHead, type PadRow } from "./room-parts";
import { ROOM_TEXT } from "./room-text";
import { useStartExam } from "./use-exam";

/** Soal kuis yang benar setelah diulang, disimpan di perangkat supaya hasilnya dan muat ulang tetap hijau. Nilai di server tidak berubah. */
export function useFixed(sessionId: string) {
  const key = `manabi.quiz.fixed.${sessionId}`;
  const [fixed, setFixed] = useState<string[]>(() => {
    try {
      const v: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  });
  const fix = (id: string) => {
    const next = [...new Set([...fixed, id])];
    setFixed(next);
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // penyimpanan diblokir: hijaunya berlaku sampai halaman ditutup
    }
  };
  return [fixed, fix] as const;
}

export function ClassExamResult({ s: raw }: { s: PracticeSession }) {
  const { locale } = useI18n();
  const T = ROOM_TEXT[locale];
  const { kind, title, ja } = useNames(raw, T);
  const [reading, setReading] = useReading();
  const view = useFullView();
  const { busy, start } = useStartExam();
  const [fixed] = useFixed(raw.id);
  const quiz = raw.mode === "random";
  const s: PracticeSession = { ...raw, items: raw.items.map((x) => (fixed.includes(x.question_id) && isWrong(x) ? { ...x, recovered: true } : x)) };
  const opened = useOpened(s.items);

  const misses = s.items.filter(isWrong);
  const left = misses.filter((x) => !x.recovered);
  const right = s.correct_count ?? 0;
  const spent = s.submitted_at ? Math.max(1, Math.round((Date.parse(s.submitted_at) - Date.parse(s.started_at)) / 60000)) : null;
  const sample = isPreviewId(s.id);
  const retry = (ids: string[]) => void start({ type: "retry", ids: ids.slice(0, 100) });
  const numberOf = (x: SessionItem) => s.items.indexOf(x) + 1;
  const tone = (x: SessionItem): PadRow["tone"] => (!isWrong(x) ? (quiz ? "green" : undefined) : x.recovered ? "green" : "yellow");
  // Belum memilih nomor: jawaban salah pertama yang terbuka
  const shown = opened.item ?? left[0] ?? misses[0] ?? s.items[0];
  const index = s.items.indexOf(shown);

  const time = s.status === "abandoned" ? T.stopped : s.status === "expired" ? T.timeUp : fill(T.spent, { n: spent ?? 1 });
  const redo = !sample && left.length > 0 && (
    <button type="button" className="rx-btn is-red" disabled={busy} onClick={() => retry(left.map((x) => x.question_id))} data-testid="result-retry">
      {fill(T.redo, { n: left.length })} {busy && <Loader2 className="animate-spin" aria-hidden />}
    </button>
  );
  const pad = (
    <AnswerPad
      T={T}
      note={quiz ? fill(T.count, { a: s.items.length - left.length, b: s.items.length }) : T.press}
      blocks={numberBlocks(s.items, tone)}
      current={shown?.question_id}
      onOpen={opened.open}
      legend={quiz ? ["right", "wrong"] : ["wrong", "recovered"]}
    />
  );

  return (
    <div className={`${roomClass(view.on, !!shown?.passage_ja)} nx rx-done`} data-paper="light" data-size={reading.size} data-testid={quiz ? "quiz-result" : "class-exam-result"}>
      <RoomHead T={T} title={fill(T.result, { x: title })} ja={ja} here={fill(T.result, { x: kind })}>
        <PreviewNotice id={s.id} />
      </RoomHead>
      <AidedNote s={s} />
      <GuardNote s={s} />
      <section className="rx-score">
        <strong className="jh-serif" data-testid="class-score">
          {right}
          <small> / {s.total_questions}</small>
        </strong>
        <div>
          <h2 className="jh-serif">{quiz ? (!misses.length ? T.quizAll : left.length ? fill(T.quizLeft, { n: left.length }) : T.quizGreen) : misses.length ? fill(T.misses, { n: misses.length }) : T.allRight}</h2>
          <p>{quiz && misses.length ? fill(T.quizFirst, { a: right, b: misses.length - left.length }) : time}</p>
          {s.items.some((x) => x.answer_origin === "ai_suggested") && <p>{T.aiKey}</p>}
        </div>
        <p className="rx-actions">
          {redo}
          {quiz && s.mode === "random" && !redo && <NewQuiz s={s} busy={busy} start={start} label={fill(T.quizNew, { n: s.total_questions })} />}
          <Link href="/exam#pilih" className="rx-btn">
            {quiz ? T.quizOther : T.another}
          </Link>
        </p>
      </section>
      {/* Satu jawaban salah dibuka sekali, di samping lembar jawabannya, supaya halamannya tidak memanjang ke bawah (docs/229) */}
      <div className="rx-grid">
        <div className="rx-one">
          <section className="rx-pick is-result" data-testid="result-lessons">
            <h2>{quiz && misses.length ? (left.length ? T.stillWrong : T.fixedNow) : T.lessons}</h2>
            {!misses.length && <p>{T.noLessons}</p>}
            {misses.length > 0 && (
              <ul className="mnb-scroll">
                {lessonsOf(s.items).map(([name, list]) => (
                  <li key={name}>
                    <b lang="ja">{name}</b>
                    <Numbers rows={list.map((x) => ({ id: x.question_id, tag: `${numberOf(x)}`, green: x.recovered }))} current={shown?.question_id ?? ""} label={T.whyNo} onOpen={opened.open} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          <OpenedQuestion T={T} s={s} items={s.items} opened={{ ...opened, item: shown, index }} docked view={view} reading={reading} onReading={setReading} label={`問 ${index + 1}`} note={fill(T.of, { a: index + 1, b: s.items.length })} no={`${index + 1}`} busy={busy} onRetry={retry} />
        </div>
        <aside className="is-result">
          {pad}
          {quiz && misses.length > 0 && (
            <p className="rx-keep">
              {sample ? T.sampleKeep : T.keepBody} {!sample && <Link href={practiceStartHref("review")}>{T.openReview}</Link>}
            </p>
          )}
          <ResultBrief items={s.items} onOpen={opened.open} />
        </aside>
      </div>
    </div>
  );
}

/** Kuis baru dengan pilihan yang sama. Ruang contoh kembali ke kartu ujiannya. */
function NewQuiz({ s, busy, start, label }: { s: PracticeSession; busy: boolean; start: ReturnType<typeof useStartExam>["start"]; label: string }) {
  const f = (s.config.filters ?? {}) as { categories?: string[]; level?: number | null; include_unverified_keys?: boolean };
  if (isPreviewId(s.id))
    return (
      <Link href={examSetupHref("quiz", { level: s.level })} className="rx-btn is-red">
        {label}
      </Link>
    );
  return (
    <button
      type="button"
      className="rx-btn is-red"
      disabled={busy}
      onClick={() => void start({ type: "quiz", filters: { categories: f.categories ?? [], level: f.level ?? null, include_unverified_keys: f.include_unverified_keys ?? false }, count: s.total_questions, minutes: 0 })}
      data-testid="quiz-new"
    >
      {label} {busy && <Loader2 className="animate-spin" aria-hidden />}
    </button>
  );
}
