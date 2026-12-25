"use client";

/**
 * Kuis cara baca, Kuis arti, dan Flashcard di tab Latihan Vocabulary Master Class (docs/114). Katanya dari set yang sedang
 * dibuka, pengecohnya dihitung di perangkat (vocab-quiz.ts), dan hasilnya masuk ke jadwal ulang yang sama (SM-2).
 */
import { useEffect, useRef, useState } from "react";
import { ChevronRight, RotateCcw, Volume2 } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { AiBadge } from "@/components/kanji/kanji-bits";
import { VoiceSources } from "@/components/sources/voice-sources";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { SenseiVoice, serverVoiceStatus } from "@/lib/sensei-voice";
import { speakJa } from "@/lib/speech";
import { studySchema, wordListSchema, type VocabWord } from "@/lib/vocab-schemas";
import { gradeWord, isAiMeaning, isReviewTime, meaningOf, pad, recordAnswer } from "./vocab-class-data";
import { VOCAB_MASTER_TEXT } from "./vocab-master-text";
import { buildQuiz, type QuizMode } from "./vocab-quiz";
import "@/components/grammar/grammar-drills.css";

/** key komponen ini = mode dan set, jadi soalnya dibuat sekali dan tidak berubah saat nilai katanya diperbarui. */
export function VocabQuiz({ mode, words, level, setNumber }: { mode: QuizMode; words: VocabWord[]; level: number; setNumber: number }) {
  const { locale } = useI18n();
  const T = VOCAB_MASTER_TEXT[locale];
  const [quiz, setQuiz] = useState(() => buildQuiz(mode, words, locale));
  const [picked, setPicked] = useState<number[]>([]);
  const [at, setAt] = useState(0);
  const [failed, setFailed] = useState(false);
  const q = quiz[at];
  const answer = picked[at];
  const missed = quiz.filter((x, i) => picked[i] !== x.answer);
  const restart = () => {
    setQuiz(buildQuiz(mode, words, locale));
    setPicked([]);
    setAt(0);
    setFailed(false);
  };
  if (!quiz.length)
    return (
      <p className="mcl-note" role="status">
        {T.quizNone}
      </p>
    );
  return (
    <div className="gd" data-testid={`vocabulary-quiz-${mode}`}>
      <p className="dk-muted">{fill(T.quizFrom, { l: level, s: pad(setNumber) })}</p>
      {q ? (
        <>
          <p className="dk-muted">{fill(T.questionOf, { n: at + 1, total: quiz.length })}</p>
          <p className="gd-ask">{mode === "reading" ? T.askReading : T.askMeaning}</p>
          <p className="gd-big" lang="ja">
            {q.word.term}
          </p>
          <div className="gd-options">
            {q.options.map((o, i) => (
              <button
                key={o}
                type="button"
                disabled={answer !== undefined}
                aria-pressed={answer === i}
                className={answer === undefined ? undefined : i === q.answer ? "is-right" : i === answer ? "is-wrong" : undefined}
                onClick={() => {
                  setPicked([...picked, i]);
                  recordAnswer(q.word, i === q.answer).catch(() => setFailed(true));
                }}
                data-right={i === q.answer || undefined}
                data-testid="vocabulary-quiz-option"
              >
                <b>{i + 1}</b> <span lang={mode === "reading" ? "ja" : undefined}>{o}</span>
              </button>
            ))}
          </div>
          <p className="gd-why" aria-live="polite" data-testid="vocabulary-quiz-why">
            {answer !== undefined && (
              <>
                <b>{answer === q.answer ? T.right : fill(T.wrong, { a: q.options[q.answer] })}</b>{" "}
                <span lang="ja">
                  {q.word.term}（{q.word.reading}）
                </span>{" "}
                {meaningOf(q.word, locale)} {isAiMeaning(q.word, locale) && <AiBadge />}
              </>
            )}
          </p>
          {answer !== undefined && (
            <div className="mcl-actions">
              <button type="button" className="dk-btn" onClick={() => setAt(at + 1)} data-testid="vocabulary-quiz-next">
                {at + 1 < quiz.length ? T.nextQuestion : T.seeResult} <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="gd-result" role="status" data-testid="vocabulary-quiz-result">
          <b>{fill(T.result, { a: quiz.length - missed.length, n: quiz.length })}</b>
          {missed.length > 0 && (
            <>
              <p>{T.resultMissed}</p>
              <ul>
                {missed.map((x) => (
                  <li key={x.word.vocabulary_id}>
                    <span lang="ja">
                      {x.word.term}（{x.word.reading}）
                    </span>{" "}
                    {meaningOf(x.word, locale)}
                  </li>
                ))}
              </ul>
            </>
          )}
          <button type="button" className="mcl-outline-btn" onClick={restart}>
            <RotateCcw className="size-4" aria-hidden /> {T.newQuiz}
          </button>
        </div>
      )}
      {failed && (
        <p className="mcl-note" role="alert">
          {T.saveFailed}
        </p>
      )}
    </div>
  );
}

const SOURCES = ["review", "set", "incorrect", "random", "favorite"] as const;
/** mine = semua kata yang disimpan siswa, dipakai Flashcard di kelas Reading (docs/115). */
export type CardSource = (typeof SOURCES)[number] | "mine";
/** Urutannya sama dengan T.grades: Lupa, Sulit, Ingat, Mudah. */
const GRADES = ["again", "hard", "good", "easy"] as const;

async function loadCards(source: CardSource, setId: string | null, level: number): Promise<VocabWord[]> {
  if (source === "mine") return (await api("/vocab/my?limit=100", wordListSchema)).items;
  if (source === "favorite") return (await api("/vocab/my?bookmarked=true&limit=100", wordListSchema)).items;
  if (source === "set" && !setId) return [];
  const query = { review: "mode=due&limit=100", set: `mode=set&limit=100&set_id=${setId}`, incorrect: "mode=incorrect&limit=50", random: `mode=random&limit=20&level=${level}` }[source];
  const { items } = await api(`/vocab/study?${query}`, studySchema);
  if (source !== "set") return items;
  // Kata yang sudah waktunya diulang lebih dulu, lalu yang baru, lalu sisanya
  const rank = (w: VocabWord) => (w.srs?.due_at ? (isReviewTime(w) ? 0 : 2) : 1);
  return [...items].sort((a, b) => rank(a) - rank(b));
}

/** Kata dibacakan suara server, atau suara perangkat kalau server sedang tidak bisa. */
function useWordVoice() {
  const voice = useRef<SenseiVoice | null>(null);
  useEffect(() => {
    void serverVoiceStatus();
    return () => voice.current?.stop();
  }, []);
  return async (text: string) => {
    const v = (voice.current ??= new SenseiVoice(() => undefined));
    v.unlock();
    if (!(await serverVoiceStatus()).available || (await v.speakServer([text])) === "failed") speakJa(text);
  };
}

/** listen = katanya didengar dulu, tulisannya baru tampil setelah kartu dibalik (kelas Choukai, docs/116). */
export function VocabCards({ setId, level, source: asked, sources = SOURCES, listen = false }: { setId: string | null; level: number; source: string | null; sources?: readonly CardSource[]; listen?: boolean }) {
  const { locale } = useI18n();
  const T = VOCAB_MASTER_TEXT[locale];
  const [source, setSource] = useState<CardSource>(sources.find((x) => x === asked) ?? (sources.includes("set") ? "set" : sources[0]));
  const [reload, setReload] = useState(0);
  const key = `${source}|${source === "set" ? setId : ""}|${source === "random" ? level : ""}|${reload}`;
  // Kartunya disimpan sekali per sesi, supaya urutannya tidak berubah setiap kali satu kartu dinilai.
  const [deck, setDeck] = useState<{ key: string; items: VocabWord[]; failed: boolean } | null>(null);
  const [at, setAt] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const say = useWordVoice();
  const [saving, setSaving] = useState<"busy" | "failed" | null>(null);
  useEffect(() => {
    let alive = true;
    const show = (items: VocabWord[], failed: boolean) => {
      if (!alive) return;
      setDeck({ key, items, failed });
      setAt(0);
      setFlipped(false);
      setSaving(null);
    };
    loadCards(source, setId, level).then(
      (items) => show(items, false),
      () => show([], true),
    );
    return () => {
      alive = false;
    };
  }, [key, source, setId, level]);
  const ready = deck?.key === key ? deck : null;
  const w = ready?.items[at] ?? null;
  const example = w?.example;
  const translation = example && (locale === "id" ? example.id || example.en : example.en || example.id);

  async function grade(g: (typeof GRADES)[number]) {
    if (!w) return;
    setSaving("busy");
    try {
      await gradeWord(w, g);
      setSaving(null);
      setAt(at + 1);
      setFlipped(false);
    } catch {
      setSaving("failed");
    }
  }

  return (
    <div className="gd" data-testid="vocabulary-cards">
      <div className="dk-roadmap-levels" role="group" aria-label={T.cardSource}>
        {sources.map((x) => (
          <button key={x} type="button" aria-pressed={source === x} className={`dk-level is-sm${source === x ? " is-on" : ""}`} onClick={() => setSource(x)} data-testid={`vocabulary-cards-${x}`}>
            {T.sources[x]}
          </button>
        ))}
      </div>
      {!ready ? (
        <div className="dk-skeleton h-48" />
      ) : w ? (
        <>
          <p className="dk-muted">
            {fill(T.cardOf, { n: at + 1, total: ready.items.length })}. {listen ? T.cardListen : T.cardAsk}
          </p>
          {listen && (
            <div className="mcl-actions">
              <button type="button" className="mcl-outline-btn" onClick={() => void say(w.term)} data-testid="vocabulary-card-listen">
                <Volume2 className="size-4" aria-hidden /> {T.listen}
              </button>
              <VoiceSources newTab />
            </div>
          )}
          <button type="button" className="gd-card" aria-pressed={flipped} onClick={() => setFlipped(!flipped)} data-testid="vocabulary-flashcard">
            {(flipped || !listen) && (
              <span className="gd-card__pattern" lang="ja">
                {w.term}
              </span>
            )}
            {flipped ? (
              <>
                <span lang="ja">{w.reading}</span>
                <b>
                  {meaningOf(w, locale)} {isAiMeaning(w, locale) && <AiBadge />}
                </b>
                {example && <span lang="ja">{example.ja}</span>}
                {translation && <span>{translation}</span>}
              </>
            ) : (
              <span>{T.cardFlip}</span>
            )}
          </button>
          {flipped && (
            <div className="gd-grades">
              {GRADES.map((g, i) => (
                <button key={g} type="button" className="mcl-outline-btn" disabled={saving === "busy"} onClick={() => void grade(g)} data-testid={`vocabulary-grade-${g}`}>
                  {T.grades[i]}
                </button>
              ))}
            </div>
          )}
          {saving === "failed" && (
            <p className="mcl-note" role="alert">
              {T.saveFailed}
            </p>
          )}
        </>
      ) : (
        <div className="gd-result" role="status" data-testid="vocabulary-cards-end">
          <b>{ready.failed ? T.failed : ready.items.length ? fill(T.cardsDone, { n: ready.items.length }) : T.cardsNone[source]}</b>
          {(ready.failed || ready.items.length > 0) && (
            <button type="button" className="mcl-outline-btn" onClick={() => setReload(reload + 1)}>
              <RotateCcw className="size-4" aria-hidden /> {T.cardsAgain}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
