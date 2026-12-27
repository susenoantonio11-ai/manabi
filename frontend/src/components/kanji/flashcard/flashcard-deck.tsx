"use client";

/** Kartu cincin 単語帳 dan satu putaran kartunya: tebak, balik, lalu Lupa atau Ingat (docs/167). */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CollectZone } from "@/components/collect/collect-provider";
import { fill } from "@/components/course/jlpt-text";
import { FullButton, useFullView } from "@/components/exam/full-view";
import { useStudyPresence } from "@/components/my-learning/presence";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { KanjiCard, KanjiFull } from "@/lib/kanji-library-schemas";
import type { Meaning, Meanings } from "@/lib/meanings";
import { useMeanings } from "@/lib/meanings";
import { Mean } from "../meaning-lang";
import { FLASHCARD_TEXT } from "./flashcard-text";
import type { CardVoice } from "./flashcard-voice";

export type Answer = { ok: boolean; seconds: number };
export const lessonHref = (char: string) => `/kanji/learn?char=${encodeURIComponent(char)}`;

/** Tanpa titik okurigana. Bacaan yang hanya untuk akhiran atau awalan (-ば.れ) dilewati selama ada yang lain. */
const clean = (readings: string[]) => {
  const whole = readings.filter((r) => !r.includes("-"));
  return [...new Set((whole.length ? whole : readings).map((r) => r.replace(/[.\-]/g, "")))];
};
/** Bacaan yang tampil di belakang kartu, sama dengan yang diucapkan (services/kanji_voice.py). */
const readingsOf = (k: KanjiCard) => ({ kun: clean(k.kunyomi).slice(0, 3), on: clean(k.onyomi).slice(0, 3) });
/** Bacaan pertama untuk kartu kecil. */
export const firstReading = (k: KanjiCard) => clean(k.kunyomi)[0] ?? k.onyomi[0] ?? "";

const cut = (m: Meaning, n: number): Meaning => ({ ...m, text: m.text.split(/[,;]\s*/).slice(0, n).join(", ") });
/** Arti dalam bahasa pilihan siswa (docs/169), paling banyak n arti. */
export function meaningOf(k: KanjiCard, M: Meanings, n = 3): Meaning {
  const m = M.kanji(k);
  if (m.lang !== "en") return cut(m, n);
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

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
      {on ? <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4" /> : <path d="m16 9.5 5 5m0-5-5 5" />}
    </svg>
  );
}

const TICK = 100;
const BEHIND = ["#ff9e8a", "#a9dcc0", "#fff"];

/** Satu kartu. Dipasang ulang (key) setiap giliran, jadi waktu dan sisi kartunya selalu mulai dari awal. */
function Turn({ k, seconds, left, next, voice, sound, onAnswer }: { k: KanjiFull; seconds: number; /** Kartu di belakangnya. */ left: number; /** Hari sampai muncul lagi bila diingat, null = jadwalnya tetap. */ next: number | null; voice: CardVoice; /** Bacaannya diucapkan sendiri saat kartunya terbalik. */ sound: boolean; onAnswer: (a: Answer) => void }) {
  const { locale } = useI18n();
  const T = FLASHCARD_TEXT[locale];
  const M = useMeanings();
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

  const { kun, on } = readingsOf(k);
  const char = kun.length + on.length ? k.character : null;
  const { say, stop } = voice;
  useEffect(() => {
    if (!open || !sound || !char) return;
    say(char);
    return stop;
  }, [open, sound, char, say, stop]);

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

  const meaning = meaningOf(k, M);
  const word = k.words.find((w) => [...w.ja].length > 1);
  return (
    <>
      <Deck className="is-play" under={BEHIND.slice(BEHIND.length - Math.min(left, BEHIND.length)).map((color) => ({ color }))}>
        {open ? (
          <div className="kf-card kf-back" data-testid="flashcard-back" role="status">
            <div className="kf-l" lang="ja">
              {k.character}
            </div>
            <div className="kf-r">
              <p className={`kf-mean${meaning.text.length > 26 ? " is-long" : meaning.text.length > 12 ? " is-mid" : ""}`} >
                <Mean m={meaning} />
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
                {char && (
                  <button type="button" className="kf-listen" onClick={() => { voice.unlock(); say(char); }} aria-label={T.listen} title={T.listen} data-testid="flashcard-listen">
                    <SoundIcon on />
                  </button>
                )}
              </dl>
              {word && (
                <p className="kf-word">
                  <b lang="ja">{word.ja}</b> <span lang="ja">{word.reading}</span>
                  <span className="kf-tr">
                    <Mean m={cut(M.exampleWord(word), 2)} />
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
export function Round({ cards, name, seconds, voice, sound, onSound, nextOf, onGrade, onDone, onQuit }: { cards: KanjiFull[]; /** Level dan paketnya. */ name: string; seconds: number; voice: CardVoice; sound: boolean; onSound: (on: boolean) => void; nextOf: (k: KanjiFull) => number | null; onGrade: (k: KanjiFull, ok: boolean) => void; onDone: (answers: Answer[]) => void; onQuit: () => void }) {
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
  // Suara kartu ini dan kartu berikutnya disiapkan selagi siswa menebak
  const ahead = run.queue.slice(0, 2).map((i) => cards[i]).filter((k) => k.kunyomi.length + k.onyomi.length).map((k) => k.character).join("");
  const { prepare } = voice;
  useEffect(() => {
    prepare(sound ? [...ahead] : []);
  }, [sound, ahead, prepare]);
  useEffect(() => () => prepare([]), [prepare]);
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
        <span className="kf-name">{name}</span>
        <Dots total={cards.length} answers={run.answers} now={now} />
        <span className="kf-count" data-testid="flashcard-count">
          {answered < cards.length ? fill(T.count, { x: answered + 1, n: cards.length }) : fill(T.again, { n: run.queue.length })}
        </span>
        <button type="button" className="kf-full" aria-pressed={sound} aria-label={T.sound} title={T.sound} onClick={() => { voice.unlock(); onSound(!sound); }} data-testid="flashcard-sound">
          <SoundIcon on={sound} />
          <span>{T.sound}</span>
        </button>
        <FullButton view={view} className="kf-full" />
      </div>
      <CollectZone source={{ module: "library", label: "Kanji Flashcard" }} className="kf-stage">
        <Turn key={run.turn} k={cards[now]} seconds={seconds} left={run.queue.length - 1} next={nextOf(cards[now])} voice={voice} sound={sound} onAnswer={onAnswer} />
        {voice.failed && (
          <p className="kf-silent" role="status" data-testid="flashcard-silent">
            {T.silent}
          </p>
        )}
      </CollectZone>
    </div>
  );
}
