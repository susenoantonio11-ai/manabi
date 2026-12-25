"use client";

/** Hasil ujian kelas, simulasi JFT, dan kuis (docs/125). Setiap jawaban salah punya jalan pulang, nilainya tidak pernah disebut nilai resmi. */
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
import { isJft, isWrong, jftParts, lessonHref, lessonsOf, Numbers, OpenedQuestion, roomClass, useNames, useOpened } from "./result-parts";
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
  const quiz = raw.instant_feedback;
  const s: PracticeSession = { ...raw, items: raw.items.map((x) => (fixed.includes(x.question_id) && isWrong(x) ? { ...x, recovered: true } : x)) };
  const opened = useOpened(s.items);

  const misses = s.items.filter(isWrong);
  const left = misses.filter((x) => !x.recovered);
  const right = s.correct_count ?? 0;
  const spent = s.submitted_at ? Math.max(1, Math.round((Date.parse(s.submitted_at) - Date.parse(s.started_at)) / 60000)) : null;
  const sample = isPreviewId(s.id);
  const retry = (ids: string[]) => void start({ type: "retry", ids: ids.slice(0, 100) });
  const numberOf = (x: SessionItem) => s.items.indexOf(x) + 1;
  const numbers = (list: SessionItem[]) => list.map((x) => ({ id: x.question_id, tag: `${numberOf(x)}`, green: x.recovered }));
  const tone = (x: SessionItem): PadRow["tone"] => (!isWrong(x) ? (quiz ? "green" : undefined) : x.recovered ? "green" : "yellow");
  const setup = isJft(s) ? examSetupHref("jft") : "/exam#pilih";
  const { item, index } = opened;

  const time = s.status === "abandoned" ? T.stopped : s.status === "expired" ? T.timeUp : fill(T.spent, { n: spent ?? 1 });
  const redo = !sample && left.length > 0 && (
    <button type="button" className="rx-btn is-red" disabled={busy} onClick={() => retry(left.map((x) => x.question_id))} data-testid="result-retry">
      {fill(T.redo, { n: left.length })} {busy && <Loader2 className="animate-spin" aria-hidden />}
    </button>
  );
  const pad = (
    <AnswerPad
      T={T}
      wide={!quiz}
      note={quiz ? fill(T.count, { a: s.items.length - left.length, b: s.items.length }) : T.press}
      blocks={isJft(s) ? jftParts(s.items).map((p) => ({ ja: p.ja, rows: p.items.map((x) => ({ item: x, no: numberOf(x), tone: tone(x) })) })) : numberBlocks(s.items, tone)}
      current={item?.question_id}
      onOpen={opened.open}
      legend={quiz ? ["right", "wrong"] : ["wrong", "recovered"]}
    />
  );

  return (
    <div className={roomClass(view.on, !!item?.passage_ja)} data-size={reading.size} data-testid={quiz ? "quiz-result" : "class-exam-result"}>
      <RoomHead T={T} title={fill(T.result, { x: title })} ja={ja} here={fill(T.result, { x: kind })}>
        <PreviewNotice id={s.id} />
      </RoomHead>
      <section className="rx-score">
        <strong className="jh-serif" data-testid="class-score">
          {right}
          <small> / {s.total_questions}</small>
        </strong>
        <div>
          <h2 className="jh-serif">{quiz ? (!misses.length ? T.quizAll : left.length ? fill(T.quizLeft, { n: left.length }) : T.quizGreen) : misses.length ? fill(T.misses, { n: misses.length }) : T.allRight}</h2>
          <p>{quiz && misses.length ? fill(T.quizFirst, { a: right, b: misses.length - left.length }) : time}</p>
          {s.items.some((x) => x.answer_origin === "ai_suggested") && <p>{T.aiKey}</p>}
          <p className="rx-actions">
            {redo}
            {quiz && s.mode === "random" && !redo && <NewQuiz s={s} busy={busy} start={start} label={fill(T.quizNew, { n: s.total_questions })} />}
            <Link href={quiz ? "/exam#pilih" : setup} className="rx-btn">
              {quiz ? T.quizOther : T.another}
            </Link>
          </p>
        </div>
      </section>
      <div className={quiz ? "rx-grid is-result is-quiz" : "rx-grid is-result"}>
        {!quiz && pad}
        <section className="rx-lessons" data-testid="result-lessons">
          <h2 className="jh-serif">{quiz && misses.length ? (left.length ? T.stillWrong : T.fixedNow) : T.lessons}</h2>
          {!misses.length && <p>{T.noLessons}</p>}
          <ul>
            {quiz
              ? [...misses].sort((a, b) => Number(a.recovered) - Number(b.recovered)).map((x) => (
                  <li key={x.question_id}>
                    <div>
                      <b lang="ja">{x.stem_ja}</b>
                      <p>
                        {x.answer?.selected_option_id ? fill(T.picked, { x: x.options.find((o) => o.id === x.answer?.selected_option_id)?.text_ja ?? "" }) : T.skipped} {x.explanation}
                      </p>
                      <Numbers T={T} rows={numbers([x])} onOpen={opened.open} />
                    </div>
                    <button type="button" className="rx-btn" onClick={() => opened.open(x.question_id)}>
                      {T.openQ}
                    </button>
                  </li>
                ))
              : lessonsOf(s.items).map(([name, list]) => (
                  <li key={name}>
                    <div>
                      <b lang="ja">{name}</b>
                      <Numbers T={T} rows={numbers(list)} onOpen={opened.open} />
                    </div>
                    <Link href={lessonHref(list[0], s)} className="rx-btn">
                      {T.open}
                    </Link>
                  </li>
                ))}
            {quiz && misses.length > 0 && (
              <li>
                <div>
                  <b>{T.keep}</b>
                  <p>{sample ? T.sampleKeep : T.keepBody}</p>
                </div>
                {!sample && (
                  <Link href={practiceStartHref("review")} className="rx-btn">
                    {T.openReview}
                  </Link>
                )}
              </li>
            )}
          </ul>
        </section>
        {quiz && pad}
      </div>
      <OpenedQuestion T={T} s={s} items={s.items} opened={opened} view={view} reading={reading} onReading={setReading} label={`問 ${index + 1}`} note={fill(T.of, { a: index + 1, b: s.items.length })} no={`${index + 1}`} busy={busy} onRetry={retry} />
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
