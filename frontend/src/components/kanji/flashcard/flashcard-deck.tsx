"use client";

/** Kartu cincin 単語帳 dan satu putaran kartunya: tebak, balik, lalu Lupa atau Ingat (docs/167). */
import type { CSSProperties, ReactNode } from "react";
import type { KanjiCard, KanjiFull } from "@/lib/kanji-library-schemas";
import type { Meaning, Meanings } from "@/lib/meanings";
import { useMeanings } from "@/lib/meanings";
import { Mean } from "../meaning-lang";
import { Foot, RoundFrame, TimeLine, useTurn, type RoundProps, type TurnProps } from "./flashcard-play";
import { useFlashText } from "./flashcard-text";

export type Answer = { ok: boolean; seconds: number };
export const lessonHref = (char: string) => `/kanji/learn?char=${encodeURIComponent(char)}`;

/** Tanpa titik okurigana. Bacaan yang hanya untuk akhiran atau awalan (-ば.れ) dilewati selama ada yang lain. */
const clean = (readings: string[]) => {
  const whole = readings.filter((r) => !r.includes("-"));
  return [...new Set((whole.length ? whole : readings).map((r) => r.replace(/[.\-]/g, "")))];
};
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

const RING = "M72 49A24 24 0 1 1 71 44";
const FULL = "M73 49A24 24 0 1 1 25 49A24 24 0 1 1 73 49";

export function Deck({ under, children, className = "", fullRing }: { /** Kartu di belakang, dari yang paling jauh. ink = warna tulisannya. */ under: { mark?: string; color: string; ink?: string }[]; children: ReactNode; className?: string; /** Cincin penuh, untuk kartu yang sisi kirinya berwarna gelap. */ fullRing?: boolean }) {
  return (
    <div className={`kf-deck ${className}`}>
      {under.map((u, i) => (
        <i key={i} lang="ja" aria-hidden style={{ "--n": under.length - i, "--c": u.color, color: u.ink } as CSSProperties}>
          {u.mark}
        </i>
      ))}
      {children}
      <svg className="kf-ring" viewBox="0 0 98 98" aria-hidden>
        {!fullRing && <circle cx="72" cy="49" r="9" fill="#26325c" />}
        <path d={fullRing ? FULL : RING} fill="none" stroke="#26325c" strokeWidth="10" />
        <path d={fullRing ? FULL : RING} fill="none" stroke="#dfe4ee" strokeWidth="6" />
      </svg>
    </div>
  );
}

const BEHIND = ["#ff9e8a", "#a9dcc0", "#fff"];

function KanjiTurn({ k, seconds, left, next, onAnswer }: TurnProps<KanjiFull> & { seconds: number }) {
  const T = useFlashText();
  const M = useMeanings();
  const turn = useTurn(seconds, onAnswer);

  const meaning = meaningOf(k, M);
  const word = k.words.find((w) => [...w.ja].length > 1);
  const kun = clean(k.kunyomi).slice(0, 3);
  const on = clean(k.onyomi).slice(0, 3);
  return (
    <>
      <Deck className="is-play" under={BEHIND.slice(BEHIND.length - Math.min(left, BEHIND.length)).map((color) => ({ color }))}>
        {turn.open ? (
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
          <button type="button" className="kf-card kf-front" onClick={turn.flip} aria-label={`${k.character}. ${T.turn}`} data-testid="flashcard">
            <span lang="ja">{k.character}</span>
            <TimeLine turn={turn} />
          </button>
        )}
      </Deck>
      <Foot turn={turn} next={next} say={T.say} lesson={{ href: lessonHref(k.character), text: k.character }} />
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

export function Round({ seconds, ...round }: RoundProps<KanjiFull> & { seconds: number }) {
  return (
    <RoundFrame {...round} label="Kanji Flashcard">
      {(turn, key) => <KanjiTurn key={key} seconds={seconds} {...turn} />}
    </RoundFrame>
  );
}
