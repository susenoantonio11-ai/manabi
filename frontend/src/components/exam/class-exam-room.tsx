"use client";

/**
 * Ruang ujian kelas, kuis, dan simulasi JFT (docs/125). Datanya dari session-player.tsx: di sini hanya tampilannya, dengan lembar
 * jawaban yang terisi di samping soal. Kuis mengulang jawaban yang salah di akhir. Hasilnya di class-exam-result.tsx.
 */
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { isPreviewId } from "@/lib/exam-preview";
import { sessionRules } from "@/lib/exam-setup";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";
import { useFixed } from "./class-exam-result";
import { useFullView } from "./full-view";
import { Explanation, QuestionContent } from "./jlpt-question";
import { useReading } from "./jlpt-tools";
import { PreviewNotice } from "./preview-notice";
import { isJft, isWrong, jftParts, roomClass, useNames, WayHome } from "./result-parts";
import { AnswerPad, numberBlocks, Pace, PadDock, PaperQuestion, PartStrip, RoomHead, RoomTools } from "./room-parts";
import { OpenPart } from "./room-aids";
import { ROOM_TEXT } from "./room-text";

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
  /** Buka jawaban satu bagian (menu Atur ujianmu). */
  onOpenPart: (key: string) => void;
};

export function ClassExamRoom({ s, index, onIndex, remaining, busy, onChoose, onMark, onAsk, onSubmit, onOpenPart }: Props) {
  const { locale } = useI18n();
  const T = ROOM_TEXT[locale];
  const { kind, title, ja } = useNames(s, T);
  const [reading, setReading] = useReading();
  const view = useFullView(!!sessionRules(s)?.guard?.on && !isPreviewId(s.id)); // tanda soal contoh ada di kepala ruang, jadi harus tetap terlihat
  const quiz = s.mode === "random";
  // Kuis: soal yang salah muncul lagi di akhir sampai benar. Nilainya tetap dari jawaban pertama.
  const [again, setAgain] = useState<{ id: string; picked: string | null } | null>(null);
  const [fixed, fix] = useFixed(s.id);

  // Simulasi JFT: empat bagian, lembarnya memuat bagian yang sedang dikerjakan
  const parts = isJft(s) ? jftParts(s.items) : [];
  const partAt = parts.findIndex((x) => x.items.includes(s.items[index]));
  const part = parts[partAt];
  const filled = (list: SessionItem[]) => list.filter((x) => x.answer?.selected_option_id).length;

  const total = s.items.length;
  const item = s.items[index];
  const answered = filled(s.items);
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
    if (optionId === item.answer?.correct_option_id) fix(item.question_id);
  };

  const last = index >= total - 1;
  const endLabel = quiz ? T.finish : part ? T.finishExam : T.submit;
  const [go, goLabel] = repeating
    ? left.length
      ? [solved ? repeat : undefined, T.next]
      : [finish, T.finish]
    : !last
      ? [() => open(index + 1), T.next]
      : left.length && answered === total
        ? [repeat, T.toRepeat]
        : [finish, endLabel];

  const tone = (x: SessionItem) => (!quiz && !x.revealed ? (x.marked ? "yellow" : undefined) : !x.revealed ? undefined : isWrong(x) && !fixed.includes(x.question_id) ? "yellow" : "green");
  const opened = (part?.items ?? s.items).some((x) => x.revealed);
  const right = s.items.filter((x) => x.answer?.is_correct || fixed.includes(x.question_id)).length;
  const pad = (close?: () => void) => (
    <AnswerPad
      T={T}
      title={part?.ja}
      note={fill(T.count, part ? { a: filled(part.items), b: part.items.length } : { a: answered, b: total })}
      blocks={part ? numberBlocks(part.items, tone, part.from) : numberBlocks(s.items, tone)}
      current={item.question_id}
      onOpen={(id) => {
        open(s.items.findIndex((x) => x.question_id === id));
        close?.();
      }}
      legend={quiz ? ["right", "again"] : opened ? ["right", "wrong"] : ["filled", "later"]}
    >
      {quiz && answered > 0 && <p data-testid="quiz-sum">{fill(left.length ? T.quizSum : T.quizClear, { a: right, b: left.length })}</p>}
      <OpenPart s={s} item={item} busy={busy} onOpen={onOpenPart} />
      <button
        type="button"
        className="rx-btn is-wide"
        disabled={busy}
        onClick={() => {
          close?.();
          finish();
        }}
      >
        {quiz || part ? endLabel : T.submitAll}
      </button>
    </AnswerPad>
  );
  const clock = s.time_limit_seconds ? remaining : undefined;
  const pace = !quiz && !part && s.time_limit_seconds ? Math.round(s.time_limit_seconds / total) : null;

  return (
    <div className={`${roomClass(view.on, !!shown.passage_ja)} nx`} data-paper="light" data-size={reading.size} data-testid="class-exam-room">
      <RoomHead T={T} title={title} ja={ja} here={kind} seconds={clock}>
        <PreviewNotice id={s.id} />
      </RoomHead>
      {parts.length > 1 && (
        <PartStrip
          label={T.parts}
          current={partAt}
          parts={parts.map((x, i) => {
            const count = filled(x.items);
            return { key: x.ja, ja: x.ja, count, total: x.items.length, state: i === partAt ? T.partHere : count === x.items.length ? T.partFull : T.partGap };
          })}
          onOpen={(i) => open(s.items.indexOf(parts[i].items.find((x) => !x.answer?.selected_option_id) ?? parts[i].items[0]))}
        />
      )}
      <RoomTools T={T} s={s} item={item} reading={reading} onReading={setReading} answered={answered}>
        <button type="button" className="rx-btn is-end" onClick={finish} disabled={busy} data-testid="room-finish">
          {busy && <Loader2 className="animate-spin" aria-hidden />} {endLabel}
        </button>
      </RoomTools>
      <div className="rx-grid">
        <PaperQuestion
          T={T}
          view={view}
          label={part ? part.ja : `問\u00a0${index + 1}`}
          note={repeating ? fill(T.repeat, { a: fixed.length + (solved ? 0 : 1), b: fixed.length + left.length }) : part ? fill(T.of, { a: part.items.indexOf(item) + 1, b: part.items.length }) : fill(s.time_limit_seconds ? T.of : T.ofFree, { a: index + 1, b: total })}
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
              <WayHome T={T} s={s} item={item} no={index + 1}>
                {!quiz ? T.retryLater : fixed.includes(item.question_id) ? fill(T.retryRight, { n: index + 1 }) : T.retryBody}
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
