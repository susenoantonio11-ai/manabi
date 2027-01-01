"use client";

/** Kalimat Jepang di Ruang Belajar (docs/127): furigana, kata yang bisa dicari di kamus, suara, dan terjemahan di bawahnya. */
import { useEffect, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { z } from "zod";
import { markTarget, type Line, type Token } from "./study-data";
import type { StudyText } from "./study-text";

export function SpeakerIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.3a8 8 0 0 1 0 11.4" />
    </svg>
  );
}

export function Ruby({ tokens }: { tokens: Token[] }) {
  return tokens.map((x, i) =>
    x.r ? (
      <ruby key={i}>
        {x.s}
        <rt>{x.r}</rt>
      </ruby>
    ) : (
      <span key={i}>{x.s}</span>
    ),
  );
}

/** Arti yang ditutup Lembar merah sampai ditekan. */
export function Covered({ on, children, T }: { on: boolean; children: string; T: StudyText }) {
  const [open, setOpen] = useState(false);
  if (!on || open) return <span>{children}</span>;
  return (
    <button type="button" className="rb-red" aria-label={`${T.reveal} (${T.covered})`} onClick={() => setOpen(true)} data-testid="red-cover">
      {children}
    </button>
  );
}

const wordsSchema = z.object({ items: z.array(z.object({ word: z.string() })) });
/** Kata yang ada di kamus, supaya hanya kata itu yang bisa ditekan. */
export function useBoardWords(text: string, enabled: boolean) {
  const [state, setState] = useState<{ text: string; words: Set<string> } | null>(null);
  useEffect(() => {
    if (!enabled || !text.trim()) return;
    let alive = true;
    api("/study/dictionary/board", wordsSchema, { method: "POST", body: { text: text.slice(0, 2000), lang: "id" } })
      .then((r) => alive && setState({ text, words: new Set(r.items.map((x) => x.word)) }))
      .catch(() => undefined); // tanpa ini kata tetap bisa dicari lewat tombol Kamus
    return () => {
      alive = false;
    };
  }, [text, enabled]);
  return state?.text === text ? state.words : null;
}

type Props = {
  T: StudyText;
  lines: Line[];
  small?: boolean;
  /** Nama kotaknya. Diisi = tulisannya digulung di dalam kotak, halamannya tidak memanjang. */
  scroll?: string;
  /** Kata yang diuji di soal ini. cover = bacaannya masih ditutup. */
  target?: string | null;
  cover?: boolean;
  words: Set<string> | null;
  onWord: (w: string) => void;
  /** Baris yang sedang dibacakan. */
  reading: number | null;
  onSpeak?: (i: number) => void;
  translate: boolean;
  redSheet: boolean;
  evidence?: number[];
};

export function StudyLines({ T, lines, small, scroll, target = null, cover = false, words, onWord, reading, onSpeak, translate, redSheet, evidence = [] }: Props) {
  return (
    <div className={["rb-text", small && "is-small", scroll && "rb-script mnb-scroll"].filter(Boolean).join(" ")} {...(scroll && { role: "region", tabIndex: 0, "aria-label": scroll, "data-testid": "study-script" })}>
      {lines.map((l, i) => (
        <div key={i} className={["rb-ln", reading === i && "is-reading", evidence.includes(i) && "is-proof"].filter(Boolean).join(" ")} data-testid={evidence.includes(i) ? "study-proof" : undefined}>
          {onSpeak && (
            <button type="button" className="rb-say" aria-label={T.hearSentence} onClick={() => onSpeak(i)} data-collect-ignore="">
              <SpeakerIcon />
            </button>
          )}
          <span lang="ja" data-collect-block="">
            {markTarget(l.tokens, target).map((x, k) => {
              if (x.target) {
                return (
                  <span key={k} className="rb-target">
                    {x.r ? (
                      <ruby>
                        {x.s}
                        <rt>{cover ? "？" : x.r}</rt>
                      </ruby>
                    ) : (
                      x.s
                    )}
                  </span>
                );
              }
              const text = x.r ? (
                <ruby>
                  {x.s}
                  <rt>{x.r}</rt>
                </ruby>
              ) : (
                x.s
              );
              if (!x.r || !words?.has(x.s)) return <span key={k}>{text}</span>;
              const pick = () => !window.getSelection()?.toString() && onWord(x.s);
              return (
                // Bukan <button>: teks di dalam tombol tidak bisa diblok di Safari dan Firefox
                <span key={k} role="button" tabIndex={0} className="rb-word" aria-label={fill("{w}, {d}", { w: x.s, d: T.dictionary })} onClick={pick} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onWord(x.s))} data-testid="study-word">
                  {text}
                </span>
              );
            })}
          </span>
          {translate && l.translation && (
            <span className="rb-tr" translate="no" data-testid="study-translation">
              <Covered on={redSheet} T={T}>
                {l.translation}
              </Covered>
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
