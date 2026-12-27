"use client";

/** Kartu cincin 単語帳 dan satu putaran kartunya: tebak, balik, lalu Lupa atau Ingat (docs/167). */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CollectZone } from "@/components/collect/collect-provider";
import { fill } from "@/components/course/jlpt-text";
import { FullButton, useFullView } from "@/components/exam/full-view";
import { useStudyPresence } from "@/components/my-learning/presence";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import type { KanjiCard, KanjiFull } from "@/lib/kanji-library-schemas";
import { AiBadge } from "../kanji-bits";
import { FLASHCARD_TEXT } from "./flashcard-text";

export type Answer = { ok: boolean; seconds: number };
export const lessonHref = (char: string) => `/kanji/learn?char=${encodeURIComponent(char)}`;

/** Tanpa titik okurigana. Bacaan yang hanya untuk akhiran atau awalan (-ば.れ) dilewati selama ada yang lain. */
const clean = (readings: string[]) => {
  const whole = readings.filter((r) => !r.includes("-"));
  return [...new Set((whole.length ? whole : readings).map((r) => r.replace(/[.\-]/g, "")))];
};
/** Bacaan pertama untuk kartu kecil. */
export const firstReading = (k: KanjiCard) => clean(k.kunyomi)[0] ?? k.onyomi[0] ?? "";

/** Arti sesuai bahasa situs. ai = arti Indonesianya diterjemahkan AI dan wajib ditandai. */
export function meaningOf(k: KanjiCard, locale: AuthLocale, n = 3) {
  if (locale === "id" && k.meaning_id) return { lang: "id", text: k.meaning_id.split(/[,;]\s*/).slice(0, n).join(", "), ai: k.meaning_id_origin === "ai_generated" };
  const plain = k.meanings_en.filter((m) => !/radical/i.test(m));
  return { lang: "en", text: (plain.length ? plain : k.meanings_en).slice(0, n).join(", "), ai: false };
}

export function Deck({ under, children, className = "" }: { /** Kartu di belakang, dari yang paling jauh. */ under: { mark?: string; color: string }[]; children: ReactNode; className?: string }) {
  return (
    <div className={`kf-deck ${className}`}>
      {under.map((u, i) => (
        <i key={i} lang="ja" aria-hidden style={{ "--n": under.length - i, "--c": u.color } as CSSProperties}>
          {u.mark}
        </i>
      ))}
      {children}
      <svg className="kf-ring" viewBox="0 0 98 98" aria-hidden>
        <circle cx="72" cy="49" r="9" fill="#26325c" />
        <path d="M72 49A24 24 0 1 1 71 44" fill="none" stroke="#26325c" strokeWidth="10" />
        <path d="M72 49A24 24 0 1 1 71 44" fill="none" stroke="#dfe4ee" strokeWidth="6" />
      </svg>
    </div>
  );
}

const TICK = 100;
const BEHIND = ["#ff9e8a", "#a9dcc0", "#fff"];

/** Satu kartu. Dipasang ulang (key) setiap giliran, jadi waktu dan sisi kartunya selalu mulai dari awal. */
function Turn({ k, seconds, left, next, onAnswer }: { k: KanjiFull; seconds: number; /** Kartu di belakangnya. */ left: number; /** Hari sampai muncul lagi bila diingat, null = jadwalnya tetap. */ next: number | null; onAnswer: (a: Answer) => void }) {
  const { locale } = useI18n();
  const T = FLASHCARD_TEXT[locale];
  const [spent, setSpent] = useState(0);
  const [turned, setTurned] = useState(false);
  const open = turned || (seconds > 0 && spent >= seconds * 1000);

  // Waktu berhenti selama tab ini tidak dilihat
  useEffect(() => {
    if (open) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const step = Math.min(now - last, 1000);
      last = now;
      if (document.visibilityState === "visible") setSpent((x) => x + step);
    }, TICK);
    return () => clearInterval(timer);
  }, [open]);

  const answer = useCallback((ok: boolean) => onAnswer({ ok, seconds: seconds ? Math.min(spent / 1000, seconds) : spent / 1000 }), [onAnswer, seconds, spent]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest?.("input, select, textarea, [role=dialog], [role=menu]")) return;
      if (e.key === " ") {
        // Tombol lain yang sedang difokus tetap menerima spasinya sendiri
        if ((e.target as Element).closest?.("a, button")) return;
        e.preventDefault();
        setTurned(true);
      } else if (open && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        answer(e.key === "ArrowRight");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, answer]);

  const meaning = meaningOf(k, locale);
  const word = k.words.find((w) => [...w.ja].length > 1);
  const kun = clean(k.kunyomi).slice(0, 3);
  const on = clean(k.onyomi).slice(0, 3);
  return (
    <>
      <Deck className="is-play" under={BEHIND.slice(BEHIND.length - Math.min(left, BEHIND.length)).map((color) => ({ color }))}>
        {open ? (
          <div className="kf-card kf-back" data-testid="flashcard-back" role="status">
            <div className="kf-l" lang="ja">
              {k.character}
            </div>
            <div className="kf-r">
              <p className={`kf-mean${meaning.text.length > 26 ? " is-long" : meaning.text.length > 12 ? " is-mid" : ""}`} lang={meaning.lang}>
                {meaning.text} {meaning.ai && <AiBadge />}
              </p>
              <dl className="kf-yomi">
                {[[T.kun, kun] as const, [T.on, on] as const].map(([name, list]) =>
                  list.length ? (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd lang="ja">{list.join("、")}</dd>
                    </div>
                  ) : null,
                )}
              </dl>
              {word && (
                <p className="kf-word">
                  <b lang="ja">{word.ja}</b> <span lang="ja">{word.reading}</span>
                  <span className="kf-tr">
                    {((locale === "id" && word.id) || word.en || "").split(/;\s*/).slice(0, 2).join(", ")} {locale === "id" && word.id && word.id_origin === "ai_generated" && <AiBadge />}
                  </span>
                </p>
              )}
            </div>
          </div>
        ) : (
          <button type="button" className="kf-card kf-front" onClick={() => setTurned(true)} aria-label={`${k.character}. ${T.turn}`} data-testid="flashcard">
            <span lang="ja">{k.character}</span>
            {seconds > 0 && (
              <i className="kf-time" aria-hidden>
                <b style={{ transform: `scaleX(${Math.max(0, 1 - spent / (seconds * 1000))})` }} />
              </i>
            )}
          </button>
        )}
      </Deck>
      {open ? (
        <div className="kf-foot">
          <div className="kf-ans">
            <button type="button" className="is-no" onClick={() => answer(false)} data-testid="flashcard-forgot">
              <b>{T.forgot}</b>
              {T.forgotNote}
            </button>
            <button type="button" className="is-yes" onClick={() => answer(true)} data-testid="flashcard-got">
              <b>{T.got}</b>
              {next === null ? T.same : next <= 1 ? T.tomorrow : fill(T.inDays, { n: next })}
            </button>
          </div>
          <p className="kf-under">
            <span className="kf-keys">
              <kbd>←</kbd> {T.keys[0]} <kbd>→</kbd> {T.keys[1]}
            </span>
            <a className="kf-line" href={lessonHref(k.character)} target="_blank" rel="noopener" data-testid="flashcard-lesson">
              {T.lesson} <span lang="ja">{k.character}</span>
            </a>
          </p>
        </div>
      ) : (
        <div className="kf-foot">
          <div className="kf-ask">
            <p>
              <b>{T.say}</b>
              <br />
              {seconds ? fill(T.turnsIn, { n: Math.max(1, Math.ceil(seconds - spent / 1000)) }) : T.tap}
            </p>
            <button type="button" className="kf-cta" onClick={() => setTurned(true)} data-testid="flashcard-turn">
              {T.turn}
            </button>
          </div>
          <p className="kf-under">
            <span className="kf-keys">
              <kbd>{T.space}</kbd> {T.turn}
            </span>
          </p>
        </div>
      )}
    </>
  );
}

export function Dots({ total, answers, now }: { total: number; answers: (Answer | undefined)[]; now: number | null }) {
  return (
    <div className={`kf-dots${total > 20 ? " is-many" : ""}`} aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i === now ? "is-now" : answers[i] ? (answers[i].ok ? "is-ok" : "is-no") : ""} />
      ))}
    </div>
  );
}

/** Satu putaran. Kartu yang dijawab lupa kembali ke belakang sampai diingat, hasilnya memakai jawaban pertama. */
export function Round({ cards, level, seconds, nextOf, onGrade, onDone, onQuit }: { cards: KanjiFull[]; level: number; seconds: number; nextOf: (k: KanjiFull) => number | null; onGrade: (k: KanjiFull, ok: boolean) => void; onDone: (answers: Answer[]) => void; onQuit: () => void }) {
  const { locale } = useI18n();
  const T = FLASHCARD_TEXT[locale];
  const [run, setRun] = useState<{ queue: number[]; answers: (Answer | undefined)[]; turn: number }>(() => ({ queue: cards.map((_, i) => i), answers: [], turn: 0 }));
  const view = useFullView();
  const top = useRef<HTMLDivElement>(null);
  useStudyPresence("cards");
  useEffect(() => {
    window.scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  }, []);

  const now = run.queue[0];
  const answered = run.answers.filter(Boolean).length;
  const onAnswer = useCallback(
    (a: Answer) => {
      const answers = [...run.answers];
      answers[now] ??= a;
      onGrade(cards[now], a.ok);
      const queue = a.ok ? run.queue.slice(1) : [...run.queue.slice(1), now];
      if (queue.length) setRun({ queue, answers, turn: run.turn + 1 });
      else onDone(answers as Answer[]);
    },
    [run, now, cards, onGrade, onDone],
  );
  return (
    <div className={`kf-play${view.on ? " is-fullview" : ""}`} ref={top} tabIndex={-1} data-testid="flashcard-round">
      <div className="lp-wrap kf-bar">
        <button type="button" className="kf-line" onClick={onQuit} data-testid="flashcard-quit">
          {T.quit}
        </button>
        <span className="kf-name">{fill(T.deck, { level: `N${level}` })}</span>
        <Dots total={cards.length} answers={run.answers} now={now} />
        <span className="kf-count" data-testid="flashcard-count">
          {answered < cards.length ? fill(T.count, { x: answered + 1, n: cards.length }) : fill(T.again, { n: run.queue.length })}
        </span>
        <FullButton view={view} className="kf-full" />
      </div>
      <CollectZone source={{ module: "library", label: "Kanji Flashcard" }} className="kf-stage">
        <Turn key={run.turn} k={cards[now]} seconds={seconds} left={run.queue.length - 1} next={nextOf(cards[now])} onAnswer={onAnswer} />
      </CollectZone>
    </div>
  );
}
