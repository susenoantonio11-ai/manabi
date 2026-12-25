"use client";

/**
 * Langkah memahami satu bacaan (docs/115): Baca, Kata tunjuk, Urutan, dan Inti. Dipakai di papan Bacaan Interaktif dan di
 * contoh halaman Reading Master Class, tampilannya mengikuti tempatnya (kapur di .kjb-board, kertas di .km-work).
 */
import { Fragment, useState } from "react";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import { mixed, plain, say, segments, textOf, translate, type ReadingLesson } from "./reading-lessons";
import type { ReadingMasterText } from "./reading-master-text";

type StepProps = { T: ReadingMasterText; lesson: ReadingLesson; locale: AuthLocale; prefix: string; onDone?: () => void };

/** Cerita ditulis menyambung, sedangkan jadwal dan catatan tetap satu baris per isi. */
const flows = (l: ReadingLesson) => textOf(l).every((x) => /[。」]$/.test(x));
const textClass = (l: ReadingLesson) => `rd-text${flows(l) ? "" : " is-lines"}`;

/** Selesai setelah arti semua kalimatnya dibuka. */
export function ReadStep({ T, lesson, locale, prefix, onDone, speak }: StepProps & { speak: ((text: string) => void) | null }) {
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState([0]);
  const pick = (i: number) => {
    const next = seen.includes(i) ? seen : [...seen, i];
    setAt(i);
    setSeen(next);
    if (next.length === lesson.lines.length) onDone?.();
  };
  return (
    <div className="rd-step">
      <p className="rd-ask">{T.readAsk}</p>
      <p className={textClass(lesson)} lang="ja">
        {lesson.lines.map(([line], i) => (
          <button key={line} type="button" aria-pressed={i === at} className={seen.includes(i) ? "is-seen" : undefined} onClick={() => pick(i)} data-testid={`${prefix}-line-${i}`}>
            {plain(line)}
          </button>
        ))}
      </p>
      <p className="rd-answer" aria-live="polite" data-testid={`${prefix}-line-meaning`}>
        {translate([lesson.lines[at][1], lesson.lines[at][2]], locale)}
      </p>
      <button type="button" className="rd-btn" disabled={!speak} onClick={() => speak?.(textOf(lesson).join("\n"))}>
        {T.listen}
      </button>
    </div>
  );
}

export function PointStep({ T, lesson, locale, prefix, onDone }: StepProps) {
  const [at, setAt] = useState<string | null>(null);
  const lines = lesson.lines.map(([line]) => segments(line));
  const right = lines.flat().find((s) => s.right)?.text;
  const count = lines.flat().filter((s) => s.kind === "pick").length;
  return (
    <div className="rd-step">
      <p className="rd-ask">
        <b>{say(lesson.point.ask, locale)}</b>
      </p>
      <p className={textClass(lesson)} lang="ja">
        {lines.map((segs, i) => (
          <span key={i}>
            {segs.map((s, j) =>
              s.kind === "pick" ? (
                <button
                  key={j}
                  type="button"
                  aria-pressed={at === s.text}
                  className={`rd-word${at === s.text ? (s.right ? " is-yes" : " is-no") : ""}`}
                  onClick={() => {
                    setAt(s.text);
                    if (s.right) onDone?.();
                  }}
                  data-right={s.right || undefined}
                  data-testid={`${prefix}-point`}
                >
                  {s.text}
                </button>
              ) : s.kind === "asked" ? (
                <mark key={j}>{s.text}</mark>
              ) : (
                <Fragment key={j}>{s.text}</Fragment>
              ),
            )}
          </span>
        ))}
      </p>
      <p className="rd-answer" aria-live="polite" data-testid={`${prefix}-point-result`}>
        {at === null ? T.pointCount.replace("{n}", String(count)) : say(at === right ? lesson.point.why : lesson.point.hint, locale)}
      </p>
    </div>
  );
}

export function OrderStep({ T, lesson, locale, prefix, onDone }: StepProps) {
  const [picked, setPicked] = useState<number[]>([]);
  const [wrong, setWrong] = useState(false);
  const total = lesson.events.length;
  const pick = (i: number) => {
    if (picked.includes(i)) return;
    if (i !== picked.length) return setWrong(true);
    setWrong(false);
    setPicked([...picked, i]);
    if (i === total - 1) onDone?.();
  };
  return (
    <div className="rd-step">
      <p className="rd-ask">{T.orderAsk}</p>
      <div className="rd-list">
        {mixed(total, lesson.id).map((i) => (
          <button key={i} type="button" className="rd-event" aria-pressed={picked.includes(i)} onClick={() => pick(i)} data-order={i} data-testid={`${prefix}-event`}>
            <b>{picked.includes(i) ? i + 1 : ""}</b>
            <span>{say(lesson.events[i], locale)}</span>
          </button>
        ))}
      </div>
      <div className="rd-foot">
        <button
          type="button"
          className="rd-btn"
          onClick={() => {
            setPicked([]);
            setWrong(false);
          }}
        >
          {T.again}
        </button>
        <p aria-live="polite" data-testid={`${prefix}-order-result`}>
          {picked.length === total ? T.orderDone : wrong ? T.orderWrong : picked.length ? T.orderGo : T.orderStart}
        </p>
      </div>
    </div>
  );
}

export function GistStep({ T, lesson, locale, prefix, onDone }: StepProps) {
  const [at, setAt] = useState<number | null>(null);
  return (
    <div className="rd-step">
      <p className="rd-ask">{T.gistAsk}</p>
      <div className="rd-list">
        {mixed(lesson.titles.length, lesson.title).map((i) => {
          const [ja, ...meaning] = lesson.titles[i];
          return (
            <button
              key={ja}
              type="button"
              className={`rd-title${at === i ? (i === 0 ? " is-yes" : " is-no") : ""}`}
              aria-pressed={at === i}
              onClick={() => {
                setAt(i);
                if (i === 0) onDone?.();
              }}
              data-right={i === 0 || undefined}
              data-testid={`${prefix}-gist`}
            >
              <span lang="ja">{ja}</span>
              {locale !== "ja" && <span>{translate(meaning, locale)}</span>}
            </button>
          );
        })}
      </div>
      <p className="rd-answer" aria-live="polite" data-testid={`${prefix}-gist-result`}>
        {at === null ? T.gistStart : at === 0 ? say(lesson.gist, locale) : T.gistWrong}
      </p>
    </div>
  );
}
