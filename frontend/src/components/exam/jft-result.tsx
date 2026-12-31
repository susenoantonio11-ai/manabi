"use client";

/** Hasil Simulasi JFT-Basic (docs/125), bagiannya sama dengan hasil simulasi JLPT. Nilai resmi 10 sampai 250 tidak pernah ditebak. */
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { isPreviewId } from "@/lib/exam-preview";
import { examSetupHref } from "@/lib/exam-room";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { formatClock, type PracticeSession } from "@/lib/practice-schemas";
import { useFullView } from "./full-view";
import { useReading } from "./jlpt-tools";
import { PreviewNotice } from "./preview-notice";
import { GuardNote } from "./exam-guard";
import { AidedNote } from "./room-aids";
import { ResultAnalysis } from "./result-analysis";
import { isWrong, jftParts, LessonCards, OpenedQuestion, roomClass, useNames, useOpened } from "./result-parts";
import { AnswerPad, RoomHead } from "./room-parts";
import { ROOM_TEXT } from "./room-text";
import { useStartExam } from "./use-exam";

export function JftResult({ s, onUpdate }: { s: PracticeSession; onUpdate: (s: PracticeSession) => void }) {
  const { locale } = useI18n();
  const T = ROOM_TEXT[locale];
  const { title, ja } = useNames(s, T);
  const [reading, setReading] = useReading();
  const view = useFullView();
  const { busy, start } = useStartExam();
  const opened = useOpened(s.items);
  const { item, index } = opened;

  const parts = jftParts(s.items).map((p) => {
    const ms = p.items.map((x) => x.answer?.time_spent_ms).filter((x) => x != null);
    const seconds = Math.round(ms.reduce((a, x) => a + x, 0) / 1000);
    return { ...p, right: p.items.filter((x) => x.answer?.is_correct).length, seconds, each: ms.length ? Math.max(1, Math.round(seconds / ms.length)) : null };
  });
  const slow = parts.filter((p) => p.each).length > 1 ? parts.reduce((a, p) => ((p.each ?? 0) > (a.each ?? 0) ? p : a)) : null;
  const right = s.correct_count ?? 0;
  const left = s.items.filter((x) => isWrong(x) && !x.recovered);
  const spent = s.submitted_at ? Math.max(1, Math.round((Date.parse(s.submitted_at) - Date.parse(s.started_at)) / 60000)) : 1;
  const retry = (ids: string[]) => void start({ type: "retry", ids: ids.slice(0, 100) });
  const tagOf = (x: PracticeSession["items"][number]) => `${s.items.indexOf(x) + 1}`;

  return (
    <div className={roomClass(view.on, !!item?.passage_ja)} data-size={reading.size} data-testid="jft-result">
      <RoomHead T={T} title={fill(T.result, { x: title })} ja={ja} here={T.simResult}>
        <PreviewNotice id={s.id} />
      </RoomHead>
      <AidedNote s={s} />
      <GuardNote s={s} />
      <section className="rx-score is-sim">
        <div>
          <h2 lang="ja">正解数</h2>
          <strong className="jh-serif" data-testid="class-score">
            {right}
            <small> / {s.total_questions}</small>
          </strong>
          <p className="rx-verdict">{Math.round((right / Math.max(1, s.total_questions)) * 100)}%</p>
        </div>
        <div>
          <ul className="rx-bars" data-testid="part-scores">
            {parts.map((p) => (
              <li key={p.ja}>
                <span lang="ja">{p.ja}</span>
                <strong>
                  {p.right}/{p.items.length}
                </strong>
                <i aria-hidden>
                  <b style={{ width: `${(p.right / p.items.length) * 100}%` }} />
                </i>
              </li>
            ))}
          </ul>
          <p>
            {s.status === "abandoned" ? T.stopped : s.status === "expired" ? T.timeUp : fill(T.spent, { n: spent })} {T.jftNote}
          </p>
          {s.items.some((x) => x.answer_origin === "ai_suggested") && <p>{T.aiKey}</p>}
          <p className="rx-actions">
            {left.length > 0 && !isPreviewId(s.id) && (
              <button type="button" className="rx-btn is-red" disabled={busy} onClick={() => retry(left.map((x) => x.question_id))} data-testid="result-retry">
                {fill(T.redo, { n: left.length })} {busy && <Loader2 className="animate-spin" aria-hidden />}
              </button>
            )}
            <Link href={examSetupHref("jft")} className="rx-btn">
              {T.another}
            </Link>
          </p>
        </div>
      </section>

      <div className="is-result">
        <AnswerPad
          T={T}
          wide
          note={`${fill(T.papersN, { a: right, b: s.items.length })}. ${T.press}`}
          blocks={parts.map((p) => ({ ja: p.ja, rows: p.items.map((x) => ({ item: x, no: s.items.indexOf(x) + 1, tone: !isWrong(x) ? undefined : x.recovered ? "green" : "yellow" })) }))}
          current={item?.question_id}
          onOpen={opened.open}
          legend={["wrong", "recovered"]}
        />
      </div>

      <OpenedQuestion T={T} s={s} items={s.items} opened={opened} view={view} reading={reading} onReading={setReading} label={parts.find((p) => item && p.items.includes(item))?.ja ?? ""} note={fill(T.of, { a: index + 1, b: s.items.length })} no={`${index + 1}`} busy={busy} onRetry={retry} />

      <div className="rx-cards is-result" data-testid="result-lessons">
        <LessonCards T={T} s={s} tagOf={tagOf} onDeeper={opened.open} />
        <section data-testid="paper-time">
          <h2 className="jh-serif">{T.partTime}</h2>
          <dl>
            {parts.map((p) => (
              <div key={p.ja}>
                <dt lang="ja" className="shrink-0">{p.ja}</dt>
                <dd>{p.each ? fill(T.partUsed, { t: formatClock(p.seconds), n: p.each }) : T.noTime}</dd>
              </div>
            ))}
          </dl>
          {slow && <p>{fill(T.slowest, { x: slow.ja })}</p>}
        </section>
      </div>
      {s.status !== "abandoned" && <ResultAnalysis T={T} s={s} tagOf={tagOf} onUpdate={onUpdate} />}
    </div>
  );
}
