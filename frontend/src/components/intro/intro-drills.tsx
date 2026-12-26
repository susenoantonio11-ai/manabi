"use client";

/** Tab Latihan kelas Introduce to Japanese untuk huruf di pertemuan yang sedang dibuka (docs/117, docs/128). Jawabannya mengisi catatan huruf. */
import { useMemo, useState } from "react";
import type { VirtualBoard } from "@/components/class/class-lesson";
import { MaterialPractice } from "@/components/class/material-practice/material-practice";
import { shuffled, type LocalItem, type PracticeMode } from "@/components/class/material-practice/practice-model";
import { formsOf, PRACTICE_WORDS } from "@/components/class/material-practice/practice-words";
import { fill } from "@/components/course/jlpt-text";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { ClassLesson, ExampleWord, Kana } from "@/lib/intro-curriculum";
import { LESSONS, lookAlikes, syllables, uniqueSounds } from "./intro-data";
import { bookClip, type PackLetters } from "./class-pack";
import { DAY_TEXT, forms, type DayText } from "./day-text";
import { Cards, meaningOf, tilesOf } from "./intro-exercises";
import { dueLetters, missedLetters, type Grade, type Progress } from "./intro-progress";
import { hasClip, kanaClip, useIntroSound, wordClip } from "./intro-sound";
import { INTRO_TEXT, type IntroText } from "./intro-text";
import "./intro-master.css";

const OTHER = ["due", "missed"] as const;
export const introMaterial = (id: string) => `intro:${id}`;
type Props = {
  lesson: ClassLesson;
  /** Isi bukunya, null bila paketnya belum ada. */
  part: PackLetters | null;
  board: VirtualBoard | null;
  drill: string | null;
  cards: string | null;
  onChange: (patch: { drill?: string; cards: string | null }) => void;
  progress: Progress;
  now: number;
  ready: boolean;
  onAnswer: (kana: string, right: boolean) => void;
  onGrade: (kana: string, grade: Grade) => void;
  onFinish: (score: number, total: number) => void;
};

/** Tiga pengecoh dari huruf lain di pertemuan ini. Huruf yang bunyinya sama tidak ikut. */
const others = (x: Kana, pool: Kana[], n: number) => shuffled(pool.filter((y) => y.romaji !== x.romaji)).slice(0, n);

export function IntroDrills({ lesson, part, board, drill, cards, onChange, progress, now, ready, onAnswer, onGrade, onFinish }: Props) {
  const { locale } = useI18n();
  const T = INTRO_TEXT[locale];
  const W = PRACTICE_WORDS[locale];
  const I = W.intro;
  const D = DAY_TEXT[locale];
  const letters = useMemo(() => lesson.rows.flat(), [lesson]);
  const words = useMemo(() => lesson.examples.filter((w) => !w.word.includes(" ")), [lesson]);

  const made = useMemo(() => {
    const pool = uniqueSounds(letters);
    // Kata ikut huruf pertama pertemuan ini yang dipakainya, jadi memilih sebagian huruf juga memilih katanya
    const chipOf = (w: ExampleWord) => letters.find((x) => w.word.includes(x.kana))?.kana;
    const listed = words.map((w) => ({ w, chip: chipOf(w) }));
    const word = ({ w, chip }: (typeof listed)[number]) => ({ chip, full: w.word, reading: w.romaji, meaning: meaningOf(w, locale), ...(hasClip(wordClip(w)) ? { after: `intro:${wordClip(w)}` } : {}) });
    const sound = (x: Kana) => (hasClip(kanaClip(x)) ? { after: `intro:${kanaClip(x)}` } : {});
    const letter = (x: Kana) => ({ chip: x.kana, full: x.kana, ...(x.romaji !== "-" && { reading: x.romaji }), ...sound(x) });
    const known = LESSONS.slice(0, LESSONS.findIndex((l) => l.id === lesson.id) + 1).filter((l) => l.script === lesson.script).flatMap((l) => l.rows.flat());
    // っ dan ー tidak punya bacaan sendiri, jadi tidak ditanyakan bacaannya
    const quiz = letters.filter((x) => x.romaji !== "-").flatMap((x): LocalItem[] => {
      const wrong = others(x, pool, 3);
      return [
        { ...letter(x), id: `sound:${x.kana}`, form: "sound", ask: I.askSound, stem: x.kana, big: true, options: [x.romaji, ...wrong.map((y) => y.romaji)], answer: 0 },
        { ...letter(x), id: `letter:${x.kana}`, form: "letter", ask: I.askLetter, stem: x.romaji, big: true, options: [x.kana, ...wrong.map((y) => y.kana)], answer: 0, optionsJa: true },
      ];
    });
    const lines = part?.talk ?? [];
    const talk = lines.length > 2 ? lines.filter((x, i) => lines.findIndex((y) => y[1] === x[1]) === i) : [];
    const listen: LocalItem[] = [
      ...pool.filter((x) => hasClip(kanaClip(x))).map((x) => ({ ...letter(x), id: `listen:${x.kana}`, form: "letter", ask: I.askWord, listen: `intro:${kanaClip(x)}`, options: [x.kana, ...others(x, pool, 3).map((y) => y.kana)], answer: 0, optionsJa: true })),
      ...listed
        .filter(({ w }) => hasClip(wordClip(w)) && words.length > 2)
        .map((x) => ({ ...word(x), id: `listen:${x.w.word}`, form: "word", ask: I.askWord, listen: `intro:${wordClip(x.w)}`, options: [x.w.word, ...shuffled(words.filter((y) => y !== x.w)).slice(0, 3).map((y) => y.word)], answer: 0, optionsJa: true })),
      ...talk.map((x, i) => {
        const wrong = shuffled(talk.filter((y) => y !== x && y[2] !== x[2])).slice(0, 2);
        return { id: `line:${lesson.id}:${i}`, form: "line", ask: D.askHeard, listen: `intro:${bookClip(part!.day, `d${part!.from[2] + part!.talk.indexOf(x)}`)}`, options: [x, ...wrong].map((y) => y[1]), optionSub: [x, ...wrong].map((y) => y[2]), answer: 0, optionsJa: true, full: x[1], meaning: x[2] };
      }),
    ];
    const arrange = listed
      .filter(({ w }) => [...w.word].length > 1)
      .flatMap((x): LocalItem[] => {
        const board = (p: Parameters<NonNullable<LocalItem["custom"]>>[0], meaning: string | null) => <ArrangeWord {...p} T={T} word={x.w} letters={letters} meaning={meaning} />;
        const base = word(x);
        return [
          { ...base, id: `arrange:${x.w.word}`, form: "meaning", ask: T.arrangeAsk, custom: (p: Parameters<typeof board>[0]) => board(p, meaningOf(x.w, locale)) },
          ...(base.after ? [{ ...base, id: `hear:${x.w.word}`, form: "sound", ask: I.arrangeHear, listen: base.after, custom: (p: Parameters<typeof board>[0]) => board(p, null) }] : []),
        ];
      });
    const deck: LocalItem[] = [
      ...letters.map((x) => ({ id: `card:${x.kana}`, form: "letter", chip: x.kana, ask: "", front: <span lang="ja">{x.kana}</span>, back: <b translate="no">{x.romaji === "-" ? "…" : x.romaji}</b>, ...sound(x) })),
      ...listed.map((x) => ({ id: `card:${x.w.word}`, form: "word", chip: x.chip, ask: "", front: <span lang="ja">{x.w.word}</span>, back: <><span translate="no">{x.w.romaji}</span><b>{meaningOf(x.w, locale)}</b></>, after: word(x).after })),
    ];
    const care: LocalItem[] = [
      ...listed.flatMap((x): LocalItem[] => {
        const parts = syllables(x.w.word);
        const at = parts.findIndex((s) => letters.some((l) => l.kana === s));
        if (at < 0 || parts.length < 2) return [];
        const wrong = lookAlikes(parts[at], known, 3);
        return [{ ...word(x), id: `missing:${x.w.word}`, form: "missing", ask: D.askMissing, stem: parts.map((s, i) => (i === at ? "＿" : s)).join(""), big: true, stemSub: meaningOf(x.w, locale), options: [parts[at], ...wrong], answer: 0, optionsJa: true }];
      }),
      ...letters
        .filter((x) => [...x.kana].length === 1 && known.length > 4)
        .map((x): LocalItem => ({ id: `find:${x.kana}`, form: "find", chip: x.kana, ask: D.askFind, stem: x.kana, big: true, ...sound(x), custom: (p) => <FindLetter {...p} D={D} letter={x.kana} others={lookAlikes(x.kana, known.filter((y) => [...y.kana].length === 1), 3)} /> })),
      ...listed.map((x): LocalItem => {
        const n = syllables(x.w.word).length;
        return { ...word(x), id: `beats:${x.w.word}`, form: "beats", ask: D.askBeats, stem: x.w.word, big: true, options: (n < 3 ? [1, 2, 3, 4] : [n - 2, n - 1, n, n + 1]).map(String), answer: n < 3 ? n - 1 : 2, fixed: true, why: D.beatsWhy };
      }),
    ];
    return { quiz, listen, arrange, care, deck };
  }, [letters, words, locale, T, I, D, lesson, part]);

  // Yang dicatat hanya hurufnya, bukan kata yang memakainya
  const noteLetter = (x: LocalItem, right: boolean) => x.full === x.chip && x.chip && onAnswer(x.chip, right);
  const other = OTHER.find((x) => x === cards) ?? null;
  const modes: PracticeMode[] = [
    { id: "quiz", testId: "intro-drill-quiz", kind: "local", name: T.act.quiz, seconds: 8, forms: formsOf(I.quiz), items: made.quiz, onAnswer: noteLetter, onFinish },
    { id: "listen", testId: "intro-drill-listen", kind: "local", name: T.act.listen, seconds: 10, forms: [...formsOf(I.listen), ...(part && part.talk.length > 2 ? forms([D.lineForm]) : [])], items: made.listen, onAnswer: noteLetter },
    { id: "arrange", testId: "intro-drill-arrange", kind: "local", name: T.act.arrange, seconds: 15, forms: formsOf(I.arrange), items: made.arrange },
    { id: "care", testId: "intro-drill-care", kind: "local", name: D.care, seconds: 12, forms: forms(D.careForms), items: made.care },
    {
      id: "cards",
      testId: "intro-drill-cards",
      kind: "local",
      unit: "card",
      name: T.act.cards,
      seconds: 6,
      forms: formsOf(I.card),
      items: made.deck,
      onAnswer: (x, right) => x.form === "letter" && onGrade(x.chip!, right ? 2 : 0),
      more: { label: W.moreCards, open: !!other, onOpen: (open) => onChange({ drill: "cards", cards: open ? "due" : null }), node: ready && <OtherCards T={T} source={other ?? "due"} progress={progress} now={now} onSource={(x) => onChange({ drill: "cards", cards: x })} onGrade={onGrade} /> },
    },
  ];
  return (
    <div data-testid="intro-practice">
      <MaterialPractice
        key={lesson.id}
        material={introMaterial(lesson.id)}
        title={letters.length > 5 ? `${letters[0].kana}〜${letters[letters.length - 1].kana}` : letters.map((x) => x.kana).join("")}
        label={lesson.range}
        level={5}
        modes={modes}
        mode={drill ?? "quiz"}
        onMode={(x) => onChange({ drill: x, cards: null })}
        chips={{ label: I.chips, all: letters.map((x) => x.kana) }}
        board={board}
        voices
      />
    </div>
  );
}

/** Huruf dari pertemuan lain: yang jadwalnya hari ini, dan yang masih salah. */
function OtherCards({ T, source, progress, now, onSource, onGrade }: { T: IntroText; source: (typeof OTHER)[number]; progress: Progress; now: number; onSource: (x: string) => void; onGrade: (kana: string, grade: Grade) => void }) {
  const { locale } = useI18n();
  const sound = useIntroSound();
  const all = LESSONS.flatMap((l) => l.rows.flat());
  const kana = source === "due" ? dueLetters(progress, now) : missedLetters(progress);
  return (
    <div className="im-drill">
      <div className="im-tabs" role="group" aria-label={T.cardSource}>
        {OTHER.map((x) => (
          <button key={x} type="button" aria-pressed={source === x} onClick={() => onSource(x)} data-testid={`intro-cards-${x}`}>
            {T.cardSources[x]}
          </button>
        ))}
      </div>
      <Cards key={source} T={T} sound={sound} letters={kana.flatMap((c) => all.find((x) => x.kana === c) ?? [])} words={LESSONS.flatMap((l) => l.examples)} locale={locale} none={T.cardsNone[source]} onGrade={onGrade} />
    </div>
  );
}

const GRID = 30;
/** Mencari satu huruf di antara huruf yang mirip. Dinilai saat semuanya ditemukan, atau saat menekan huruf lain. */
function FindLetter({ D, letter, others, done, answered }: { D: DayText; letter: string; others: string[]; done: (right: boolean) => void; answered: boolean }) {
  const [grid] = useState(() => {
    const count = 7 + Math.floor(Math.random() * 3);
    return shuffled(Array.from({ length: GRID }, (_, i) => (i < count ? letter : others[i % others.length])));
  });
  const [found, setFound] = useState<number[]>([]);
  const total = grid.filter((c) => c === letter).length;
  const right = found.filter((i) => grid[i] === letter).length;
  return (
    <div className="im-ex" data-testid="intro-find">
      <div className="im-find" lang="ja">
        {grid.map((c, i) => (
          <button
            key={i}
            type="button"
            disabled={answered || found.includes(i)}
            className={(found.includes(i) || answered) && c === letter ? "is-right" : found.includes(i) ? "is-wrong" : undefined}
            onClick={() => {
              setFound([...found, i]);
              if (c !== letter) done(false);
              else if (right + 1 === total) done(true);
            }}
            data-testid="intro-find-letter"
          >
            {c}
          </button>
        ))}
      </div>
      <p aria-live="polite">{answered && right < total ? D.findWrong : fill(D.findLeft, { n: total - right })}</p>
    </div>
  );
}

/** Menyusun satu kata dari kotak huruf. Dinilai begitu semua kotaknya terisi. */
function ArrangeWord({ T, word, letters, meaning, done, answered }: { T: IntroText; word: ExampleWord; letters: Kana[]; meaning: string | null; done: (right: boolean) => void; answered: boolean }) {
  const [tiles] = useState(() => tilesOf(word.word, letters));
  const [placed, setPlaced] = useState<number[]>([]);
  const size = [...word.word].length;
  return (
    <div className="im-ex" data-testid="intro-arrange">
      {meaning && (
        <p className="im-arrange-meaning">
          <b>{meaning}</b>
        </p>
      )}
      <div className="im-line" role="group" aria-label={T.arrangeHint} lang="ja" data-testid="intro-arrange-line">
        {placed.map((i) => (
          <button key={i} type="button" disabled={answered} onClick={() => setPlaced(placed.filter((x) => x !== i))}>
            {tiles[i]}
          </button>
        ))}
      </div>
      <div className="im-tiles" lang="ja">
        {tiles.map((c, i) => (
          <button
            key={i}
            type="button"
            disabled={answered || placed.includes(i)}
            onClick={() => {
              const next = [...placed, i];
              setPlaced(next);
              if (next.length === size) done(next.map((x) => tiles[x]).join("") === word.word);
            }}
            data-testid="intro-tile"
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}
