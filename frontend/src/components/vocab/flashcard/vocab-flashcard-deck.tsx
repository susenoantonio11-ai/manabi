"use client";

/** Kartu kosakata: tulisan, arti, atau suaranya dulu, lalu jawabannya dengan contoh kalimat dan bahasa arti pilihan siswa (docs/171). */
import { Volume2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { lengthOf, shortTerm } from "@/components/kanji/flashcard/flashcard-box";
import { Deck } from "@/components/kanji/flashcard/flashcard-deck";
import { Foot, RoundFrame, TimeLine, useTurn, type RoundProps, type TurnProps } from "@/components/kanji/flashcard/flashcard-play";
import { Mean, MeaningLang } from "@/components/kanji/meaning-lang";
import { SourceLink } from "@/components/sources/source-link";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { useMeanings } from "@/lib/meanings";
import { SenseiVoice, serverSpeaks, serverVoiceStatus } from "@/lib/sensei-voice";
import type { FlashWord, VocabExample } from "@/lib/vocab-schemas";
import { VOCAB_FLASHCARD_TEXT, type Way } from "./vocab-flashcard-text";

/** Kata di luar database tidak punya halaman pelajaran sendiri, jadi dibuka sebagai pencarian. */
export const lessonHref = (w: FlashWord) => `/vocabulary/learn?${w.vocabulary_id ? "" : "tab=material&"}word=${encodeURIComponent(w.vocabulary_id ?? w.term)}`;
/** Keterangan dalam kurung yang ikut menjelaskan artinya, mis. (かさを～) さす. Tanda (かん) hanya jenis katanya. */
const noteOf = (term: string) => {
  const note = term.replace(/\s*\(かん\)/, "");
  return shortTerm(note) === note.trim() ? null : note;
};
const readingOf = (w: FlashWord) => (w.reading && w.reading !== w.term && w.reading !== shortTerm(w.term) ? w.reading : null);

let voice: SenseiVoice | null = null;
const speaker = () => (voice ??= new SenseiVoice(() => undefined));
/** Dipanggil saat tombol Mulai ditekan, karena browser hanya mengizinkan suara sesudah tombol ditekan. */
export const allowSound = () => speaker().unlock();

/** Suara server saja, tidak pernah suara perangkat. */
function useSay(text: string) {
  const [state, setState] = useState<"idle" | "playing" | "done" | "failed">("idle");
  const say = useCallback(async () => {
    setState("playing");
    speaker().unlock();
    const result = serverSpeaks(await serverVoiceStatus(), "ja") ? await speaker().speakServer([text]) : "failed";
    if (result !== "stopped") setState(result);
  }, [text]);
  useEffect(() => () => speaker().stop(), []);
  return { state, say };
}

function Sentence({ ex }: { ex: VocabExample }) {
  const parts: { marked: boolean; tokens: VocabExample["tokens"] }[] = [];
  for (const t of ex.tokens) {
    if (parts.at(-1)?.marked === !!t.m) parts.at(-1)!.tokens.push(t);
    else parts.push({ marked: !!t.m, tokens: [t] });
  }
  return (
    <p lang="ja">
      {parts.length
        ? parts.map(({ marked, tokens }, i) => {
            const text = tokens.map((t, n) => (t.r ? <ruby key={n}>{t.s}<rt>{t.r}</rt></ruby> : t.s));
            return marked ? <mark key={i}>{text}</mark> : <span key={i}>{text}</span>;
          })
        : ex.ja}
    </p>
  );
}

const BEHIND = [{ color: "#fff3c9" }, { color: "#26325c" }, { color: "#fff" }];

function WordTurn({ k, way, seconds, left, next, onAnswer }: TurnProps<FlashWord> & { way: Way; seconds: number }) {
  const T = VOCAB_FLASHCARD_TEXT[useI18n().locale];
  const M = useMeanings();
  const { state, say } = useSay(k.say);
  const meaning = M.word(k);
  // Waktunya baru berjalan setelah ada yang bisa ditebak
  const ready = way === "ja" || (way === "meaning" ? !meaning.waiting : state === "done" || state === "failed");
  const [asked, setAsked] = useState(false);
  if (ready && !asked) setAsked(true);
  const turn = useTurn(seconds, onAnswer, ready || asked);
  useEffect(() => {
    if (way !== "listen") return;
    // Ditunda sebentar, supaya kartu yang langsung diganti tidak sempat berbunyi
    const timer = window.setTimeout(() => void say(), 50);
    return () => window.clearTimeout(timer);
  }, [way, say]);

  const term = shortTerm(k.term);
  const reading = readingOf(k);
  const note = noteOf(k.term);
  const word = (
    <>
      <span lang="ja" style={lengthOf(k.term)}>
        {term}
      </span>
      {note && <small lang="ja">{note}</small>}
    </>
  );
  const hear = (again: boolean) => (
    <button type="button" className="vf-hear" onClick={() => void say()} disabled={state === "playing"} data-testid="flashcard-hear">
      <Volume2 aria-hidden /> {again ? T.hearAgain : T.hear}
    </button>
  );
  const size = meaning.text.length > 40 ? " is-long" : meaning.text.length > 16 ? " is-mid" : "";
  return (
    <>
      <Deck className="is-play" fullRing under={BEHIND.slice(BEHIND.length - Math.min(left, BEHIND.length))}>
        {turn.open ? (
          <div className="kf-card kf-back" data-testid="flashcard-back" role="status">
            <div className="vf-word">
              {reading && <span lang="ja">{reading}</span>}
              <b lang="ja" style={lengthOf(k.term)}>
                {term}
              </b>
              {note && <small lang="ja">{note}</small>}
              {hear(false)}
            </div>
            <div className="kf-r">
              <p className={`kf-mean${size}`} data-testid="flashcard-meaning">
                <Mean m={meaning} />
              </p>
              {k.example && (
                <div className="vf-example" data-testid="flashcard-example">
                  <Sentence ex={k.example} />
                  <p>
                    <Mean m={M.example(k.example)} />
                  </p>
                </div>
              )}
              {state === "failed" && <p className="vf-voice">{T.noVoice}</p>}
              <div className="vf-tools">
                <MeaningLang />
                <small>
                  <SourceLink to="jmdict" sentences={[k.example?.source === "tatoeba" ? k.example.source_ref : null]} newTab />
                </small>
              </div>
            </div>
          </div>
        ) : way === "listen" ? (
          <div className="kf-card kf-front is-listen" data-testid="flashcard">
            <div>
              {hear(asked)}
              {state === "failed" && (
                <p role="status" data-testid="flashcard-no-voice">
                  <b lang="ja">{reading ?? term}</b>
                  {T.noVoice}
                </p>
              )}
            </div>
            <TimeLine turn={turn} />
          </div>
        ) : (
          <button type="button" className={`kf-card kf-front${way === "meaning" ? " is-meaning" : ""}`} onClick={turn.flip} aria-label={`${way === "meaning" ? meaning.text : k.term}. ${T.turn}`} data-testid="flashcard">
            <span className="vf-front">{way === "meaning" ? <span className={`kf-mean${size}`}><Mean m={meaning} /></span> : word}</span>
            <TimeLine turn={turn} />
          </button>
        )}
      </Deck>
      <Foot turn={turn} next={next} say={way === "listen" && !asked ? T.listening : T.ask[way]} lesson={{ href: lessonHref(k), text: term }} />
    </>
  );
}

export function Round({ way, seconds, ...round }: RoundProps<FlashWord> & { way: Way; seconds: number }) {
  return (
    <RoundFrame {...round} label="Vocabulary Flashcard">
      {(turn, key) => <WordTurn key={key} way={way} seconds={seconds} {...turn} />}
    </RoundFrame>
  );
}
