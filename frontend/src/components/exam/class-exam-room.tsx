"use client";

/**
 * Ruang ujian kelas dan kuis, dan hasil ujian kelas (docs/125). Datanya dari session-player.tsx: di sini hanya tampilannya, dengan lembar
 * jawaban yang terisi di samping soal. Kuis mengulang jawaban yang salah di akhir, dan setiap jawaban salah punya jalan pulang.
 */
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { nextSteps, TYPE_JA } from "@/components/landing/exam-room-data";
import { isPreviewId } from "@/lib/exam-preview";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";
import { CLASS_HREF, CLASS_JA } from "./exam-format";
import { useFullView } from "./full-view";
import { Explanation, QuestionContent } from "./jlpt-question";
import { useReading } from "./jlpt-tools";
import { PreviewNotice } from "./preview-notice";
import { AnswerPad, numberBlocks, Pace, PadDock, PaperQuestion, RoomHead, RoomTools } from "./room-parts";
import { ROOM_TEXT, type RoomText } from "./room-text";
import { useStartExam } from "./use-exam";

type Props = {
  s: PracticeSession;
  index: number;
  onIndex: (i: number) => void;
  /** Sisa waktu, null = tanpa batas waktu. */
  remaining: number | null;
  busy: boolean;
  onChoose: (item: SessionItem, optionId: string) => void;
  onMark: (item: SessionItem) => void;
  /** Tanya dulu sebelum mengumpulkan. */
  onAsk: () => void;
  onSubmit: () => void;
};

const isWrong = (i: SessionItem) => i.revealed && !i.answer?.is_correct;

function useNames(s: PracticeSession, T: RoomText) {
  const { t } = useI18n();
  const cats = [...new Set(s.items.map((x) => x.category))];
  const kind = s.instant_feedback ? T.quiz : T.classExam;
  const named = s.mode === "exam" || s.mode === "random";
  return {
    kind,
    title: named ? [kind, cats.length === 1 && t(`practice.cat_${cats[0]}` as I18nKey), s.level && `N${s.level}`].filter(Boolean).join(" ") : localizeTitle(s.title),
    ja: `${s.instant_feedback ? "クイズ" : "クラス試験"}　${cats.length === 1 ? CLASS_JA[cats[0]] : "全科目"}`,
  };
}

/** Halaman pelajaran untuk satu soal: polanya bila tercatat, kalau tidak kelasnya di level yang sama. */
const lessonHref = (i: SessionItem, level: number | null | undefined) =>
  i.grammar_id ? `/grammar/learn?point=${i.grammar_id}` : level ? nextSteps(i.category, "jlpt", level)[0] : CLASS_HREF[i.category];
const lessonName = (i: SessionItem) => i.grammar_ja ?? [CLASS_JA[i.category], i.question_type && TYPE_JA[i.question_type]].filter(Boolean).join("　");

export function ClassExamRoom({ s, index, onIndex, remaining, busy, onChoose, onMark, onAsk, onSubmit }: Props) {
  const { locale } = useI18n();
  const T = ROOM_TEXT[locale];
  const { kind, title, ja } = useNames(s, T);
  const [reading, setReading] = useReading();
  const view = useFullView();
  const quiz = s.instant_feedback;
  // Kuis: soal yang salah muncul lagi di akhir sampai benar. Nilainya tetap dari jawaban pertama.
  const [again, setAgain] = useState<{ id: string; picked: string | null } | null>(null);
  const [fixed, setFixed] = useState<string[]>([]);

  const total = s.items.length;
  const item = s.items[index];
  const answered = s.items.filter((x) => x.answer?.selected_option_id).length;
  const left = quiz ? s.items.filter((x) => isWrong(x) && !fixed.includes(x.question_id)) : [];
  const repeating = again && again.id === item.question_id ? again : null;
  const solved = !!repeating && repeating.picked === item.answer?.correct_option_id;
  const shown: SessionItem = repeating
    ? { ...item, revealed: solved, answer: { selected_option_id: repeating.picked, is_correct: solved, correct_option_id: solved ? repeating.picked : null } }
    : item;

  const open = (i: number) => {
    setAgain(null);
    onIndex(i);
  };
  const repeat = () => {
    const next = left.find((x) => x.question_id !== item.question_id) ?? left[0];
    setAgain({ id: next.question_id, picked: null });
    onIndex(s.items.indexOf(next));
  };
  const finish = () => (answered < total || !quiz ? onAsk() : onSubmit());
  const choose = (optionId: string) => {
    if (!repeating) return onChoose(item, optionId);
    setAgain({ ...repeating, picked: optionId });
    if (optionId === item.answer?.correct_option_id) setFixed((x) => [...x, item.question_id]);
  };

  const last = index >= total - 1;
  const [go, goLabel] = repeating
    ? left.length
      ? [solved ? repeat : undefined, T.next]
      : [finish, T.finish]
    : !last
      ? [() => open(index + 1), T.next]
      : left.length && answered === total
        ? [repeat, T.toRepeat]
        : [finish, quiz ? T.finish : T.submit];

  const tone = (x: SessionItem) => (!quiz ? (x.marked ? "yellow" : undefined) : !x.revealed ? undefined : isWrong(x) && !fixed.includes(x.question_id) ? "yellow" : "green");
  const right = s.items.filter((x) => x.answer?.is_correct || fixed.includes(x.question_id)).length;
  const pad = (close?: () => void) => (
    <AnswerPad
      T={T}
      note={fill(T.count, { a: answered, b: total })}
      blocks={numberBlocks(s.items, tone)}
      current={item.question_id}
      onOpen={(id) => {
        open(s.items.findIndex((x) => x.question_id === id));
        close?.();
      }}
      legend={quiz ? ["right", "again"] : ["filled", "later"]}
    >
      {quiz && answered > 0 && <p data-testid="quiz-sum">{fill(left.length ? T.quizSum : T.quizClear, { a: right, b: left.length })}</p>}
      <button
        type="button"
        className="rx-btn is-wide"
        disabled={busy}
        onClick={() => {
          close?.();
          finish();
        }}
      >
        {quiz ? T.finish : T.submitAll}
      </button>
    </AnswerPad>
  );
  const clock = s.time_limit_seconds ? remaining : undefined;
  const pace = !quiz && s.time_limit_seconds ? Math.round(s.time_limit_seconds / total) : null;

  return (
    <div className={roomClass(view.on, !!shown.passage_ja)} data-size={reading.size} data-testid="class-exam-room">
      <RoomHead T={T} title={title} ja={ja} here={kind} seconds={clock}>
        <PreviewNotice id={s.id} />
      </RoomHead>
      <RoomTools T={T} s={s} item={item} reading={reading} onReading={setReading} answered={answered}>
        <button type="button" className="rx-btn is-end" onClick={finish} disabled={busy} data-testid="room-finish">
          {busy && <Loader2 className="animate-spin" aria-hidden />} {quiz ? T.finish : T.submit}
        </button>
      </RoomTools>
      <div className="rx-grid">
        <PaperQuestion
          T={T}
          view={view}
          label={`問 ${index + 1}`}
          note={repeating ? fill(T.repeat, { a: fixed.length + (solved ? 0 : 1), b: fixed.length + left.length }) : fill(s.time_limit_seconds ? T.of : T.ofFree, { a: index + 1, b: total })}
          pace={pace && <Pace key={item.question_id} T={T} seconds={pace} />}
          onPrev={index > 0 && !repeating ? () => open(index - 1) : undefined}
          onNext={go}
          nextLabel={goLabel}
          later={
            quiz
              ? undefined
              : {
                  on: item.marked,
                  toggle: () => {
                    onMark(item);
                    if (!item.marked && !last) open(index + 1);
                  },
                }
          }
        >
          <QuestionContent s={s} item={shown} furigana={reading.furigana} onChoose={choose} tags={{ key: T.key, mine: T.mine }}>
            {repeating ? (
              repeating.picked && (
                <p className="rx-said" role="status" data-testid="quiz-again">
                  {fill(solved ? T.retryRight : T.retryWrong, { n: index + 1 })}
                </p>
              )
            ) : isWrong(item) ? (
              <WayHome T={T} item={item} no={index + 1} level={s.level}>
                {fixed.includes(item.question_id) ? fill(T.retryRight, { n: index + 1 }) : T.retryBody}
              </WayHome>
            ) : (
              item.revealed && <Explanation item={item} />
            )}
          </QuestionContent>
        </PaperQuestion>
        {pad()}
      </div>
      <PadDock T={T} seconds={clock} count={answered} total={total}>
        {pad}
      </PadDock>
    </div>
  );
}

export const roomClass = (full: boolean, passage: boolean) => ["jh mcl-scope exr sim rx", full && "is-fullview", passage && "has-passage"].filter(Boolean).join(" ");

/** Kenapa salah, pelajarannya, lalu dicoba lagi. */
function WayHome({ T, item, no, level, children }: { T: RoomText; item: SessionItem; no: number; level: number | null | undefined; children: ReactNode }) {
  const { t } = useI18n();
  const key = item.options.find((o) => o.id === item.answer?.correct_option_id)?.text_ja ?? "";
  return (
    <section className="rx-way" data-testid="way-home">
      <h3 className="jh-serif">{fill(T.way, { n: no })}</h3>
      <ol>
        <li>
          <i aria-hidden>{no}</i>
          <div>
            <b>{T.why}</b>
            <p>{item.explanation?.trim() || fill(T.noWhy, { x: key })}</p>
            {item.answer_origin === "ai_suggested" && <p>{t("ses.kunci_masih_saran_ai_belum")}</p>}
            {item.translation_id && <p>{item.translation_id}</p>}
            {item.transcript_ja && (
              <details>
                <summary>{t("ses.skrip_audio")}</summary>
                <p lang="ja">{item.transcript_ja}</p>
              </details>
            )}
          </div>
        </li>
        <li>
          <i lang="ja" aria-hidden>
            本
          </i>
          <div>
            <b>{T.lesson}</b>
            <p lang="ja">{lessonName(item)}</p>
          </div>
          <Link href={lessonHref(item, level)} target="_blank" className="rx-btn">
            {T.openLesson}
          </Link>
        </li>
        <li>
          <i lang="ja" className="is-again" aria-hidden>
            再
          </i>
          <div>
            <b>{T.retry}</b>
            {typeof children === "string" ? <p>{children}</p> : children}
          </div>
        </li>
      </ol>
    </section>
  );
}

// ------------------------------------------------------------------ hasil ujian kelas

export function ClassExamResult({ s }: { s: PracticeSession }) {
  const { locale } = useI18n();
  const T = ROOM_TEXT[locale];
  const { title, ja } = useNames(s, T);
  const [reading, setReading] = useReading();
  const view = useFullView();
  const { busy, start } = useStartExam();
  const [openId, setOpen] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (openId) card.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [openId]);

  const misses = s.items.filter(isWrong);
  const left = misses.filter((x) => !x.recovered);
  const index = s.items.findIndex((x) => x.question_id === openId);
  const item = s.items[index];
  const spent = s.submitted_at ? Math.max(1, Math.round((Date.parse(s.submitted_at) - Date.parse(s.started_at)) / 60000)) : null;
  const canRepeat = !isPreviewId(s.id);
  const retry = (ids: string[]) => void start({ type: "retry", ids: ids.slice(0, 100) });

  const lessons = new Map<string, SessionItem[]>();
  for (const x of misses) lessons.set(lessonName(x), [...(lessons.get(lessonName(x)) ?? []), x]);
  const ordered = [...lessons.entries()].sort((a, b) => b[1].length - a[1].length);
  const numberOf = (x: SessionItem) => s.items.indexOf(x) + 1;

  return (
    <div className={roomClass(view.on, !!item?.passage_ja)} data-size={reading.size} data-testid="class-exam-result">
      <RoomHead T={T} title={fill(T.result, { x: title })} ja={ja} here={fill(T.result, { x: T.classExam })}>
        <PreviewNotice id={s.id} />
      </RoomHead>
      <section className="rx-score">
        <strong className="jh-serif" data-testid="class-score">
          {s.correct_count ?? 0}
          <small> / {s.total_questions}</small>
        </strong>
        <div>
          <h2 className="jh-serif">{misses.length ? fill(T.misses, { n: misses.length }) : T.allRight}</h2>
          <p>{s.status === "expired" ? T.timeUp : fill(T.spent, { n: spent ?? 1 })}</p>
          {s.items.some((x) => x.answer_origin === "ai_suggested") && <p>{T.aiKey}</p>}
          <p className="rx-actions">
            {canRepeat && left.length > 0 && (
              <button type="button" className="rx-btn is-red" disabled={busy} onClick={() => retry(left.map((x) => x.question_id))} data-testid="result-retry">
                {fill(T.redo, { n: left.length })} {busy && <Loader2 className="animate-spin" aria-hidden />}
              </button>
            )}
            <Link href="/exam#pilih" className="rx-btn">
              {T.another}
            </Link>
          </p>
        </div>
      </section>
      <div className="rx-grid is-result">
        <AnswerPad
          T={T}
          wide
          note={T.press}
          blocks={numberBlocks(s.items, (x) => (!isWrong(x) ? undefined : x.recovered ? "green" : "yellow"))}
          current={openId ?? undefined}
          onOpen={setOpen}
          legend={["wrong", "recovered"]}
        />
        <section className="rx-lessons" data-testid="result-lessons">
          <h2 className="jh-serif">{T.lessons}</h2>
          {!ordered.length && <p>{T.noLessons}</p>}
          <ul>
            {ordered.map(([name, list]) => (
              <li key={name}>
                <div>
                  <b lang="ja">{name}</b>
                  <p>
                    {list.map((x) => (
                      <button key={x.question_id} type="button" className={x.recovered ? "is-green" : undefined} onClick={() => setOpen(x.question_id)} aria-label={fill(T.of, { a: numberOf(x), b: s.items.length })}>
                        {numberOf(x)}
                      </button>
                    ))}
                  </p>
                </div>
                <Link href={lessonHref(list[0], s.level)} className="rx-btn">
                  {T.open}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {item && (
        <div ref={card} className="rx-opened" data-testid="result-question">
          <RoomTools T={T} s={s} item={item} reading={reading} onReading={setReading} answered={s.answered}>
            <button type="button" className="rx-btn is-end" onClick={() => setOpen(null)}>
              {T.close}
            </button>
          </RoomTools>
          <PaperQuestion
            T={T}
            view={view}
            label={`問 ${index + 1}`}
            note={fill(T.of, { a: index + 1, b: s.items.length })}
            onPrev={index > 0 ? () => setOpen(s.items[index - 1].question_id) : undefined}
            onNext={index < s.items.length - 1 ? () => setOpen(s.items[index + 1].question_id) : undefined}
          >
            <QuestionContent s={s} item={item} furigana={reading.furigana} onChoose={() => undefined} tags={{ key: T.key, mine: T.mine }}>
              {isWrong(item) ? (
                <WayHome T={T} item={item} no={index + 1} level={s.level}>
                  {item.recovered ? (
                    <p>{fill(T.retryRight, { n: index + 1 })}</p>
                  ) : canRepeat ? (
                    <button type="button" className="rx-btn" disabled={busy} onClick={() => retry([item.question_id])}>
                      {fill(T.redo, { n: 1 })}
                    </button>
                  ) : (
                    <p>{T.sampleRetry}</p>
                  )}
                </WayHome>
              ) : (
                <Explanation item={item} />
              )}
            </QuestionContent>
          </PaperQuestion>
        </div>
      )}
    </div>
  );
}
