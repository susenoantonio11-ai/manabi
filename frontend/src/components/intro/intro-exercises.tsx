"use client";

/**
 * Pelajaran dan latihan huruf (docs/117), dipakai di tiga tempat: contoh di halaman utama, papan Huruf Interaktif, dan tab
 * Latihan kelas. Tampilannya .im-ex di intro-master.css. Suara hanya saat ditekan, jawaban dicatat lewat onAnswer.
 */
import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Play, Square } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { ExampleWord, Kana } from "@/lib/intro-curriculum";
import { BEATS, GREETINGS, shuffle, strokesOf, uniqueSounds } from "./intro-data";
import type { Grade } from "./intro-progress";
import { hasClip, kanaClip, wordClip, type IntroSound } from "./intro-sound";
import type { IntroText } from "./intro-text";

type Common = { T: IntroText; sound: IntroSound };
type OnAnswer = (kana: string, right: boolean) => void;
export const meaningOf = (w: { id: string; en: string }, locale: AuthLocale) => (locale === "id" ? w.id : w.en);

const BOX = 109; // sisi kotak KanjiVG
const INK = ["#1c3f73", "#b3620f", "#1f5f46", "#8c5a2b"];

/** Goresan satu suku kata, juga yang ditulis dengan dua huruf (きゃ). x = geseran hurufnya. */
export const glyphOf = (kana: string) => [...kana].flatMap((c, i) => strokesOf(c).map((d) => ({ d, x: i * BOX })));

/** Garis bantu merah bata di tengah tiap kotak huruf. */
export function Guides({ count }: { count: number }) {
  return <path d={Array.from({ length: count }, (_, i) => `M${54.5 + i * BOX} 0v${BOX}M${i * BOX} 54.5h${BOX}`).join("")} stroke="#cf6a4a" strokeWidth="0.6" strokeDasharray="3 3" fill="none" />;
}

export function SoundFailed({ T, sound }: Common) {
  return sound.failed ? (
    <p className="im-failed" role="alert">
      {T.failed}
    </p>
  ) : null;
}

export function PlayIcon({ on }: { on: boolean }) {
  const Icon = on ? Square : Play;
  return <Icon aria-hidden fill="currentColor" />;
}

/** Tulis: contoh urutan goresan di kiri, kertas untuk ditulisi di kanan. */
export function WritePad({ T, sound, letters }: Common & { letters: Kana[] }) {
  const [at, setAt] = useState(0);
  const [run, setRun] = useState(0);
  const [lines, setLines] = useState<string[]>([]);
  const drawing = useRef(false);
  const letter = letters[at];
  const clip = kanaClip(letter);
  const glyph = glyphOf(letter.kana);
  const count = [...letter.kana].length;
  const box = `0 0 ${count * BOX} ${BOX}`;
  const total = glyph.length;
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return `${(((e.clientX - r.left) / r.width) * count * BOX).toFixed(1)} ${(((e.clientY - r.top) / r.height) * BOX).toFixed(1)}`;
  };
  const lift = () => {
    drawing.current = false;
  };
  return (
    <div className="im-ex">
      <div className="im-tabs is-letters" translate="no" role="group" aria-label={T.pickLetter}>
        {letters.map((x, i) => (
          <button
            key={x.kana}
            type="button"
            aria-pressed={i === at}
            aria-label={fill(T.letterN, { r: x.romaji })}
            onClick={() => {
              setAt(i);
              setRun(run + 1);
              setLines([]);
              if (hasClip(kanaClip(x)) && sound.now !== kanaClip(x)) sound.toggle(kanaClip(x));
            }}
            data-testid={`intro-write-${x.romaji}`}
          >
            <span lang="ja">{x.kana}</span> {x.romaji}
          </button>
        ))}
      </div>
      <div className="im-write">
        <div>
          <p>
            <b>{T.model}</b>, {fill(T.modelN, { n: total })}
          </p>
          <svg className="im-sheet" viewBox={box} role="img" aria-label={fill(T.modelAlt, { k: letter.kana })} data-testid="intro-model">
            <Guides count={count} />
            <g key={`${letter.kana}${run}`}>
              {glyph.map((s, i) => (
                <path key={i} className="km-stroke is-drawn" d={s.d} transform={`translate(${s.x} 0)`} stroke={INK[i % INK.length]} strokeWidth="5.6" pathLength={1} style={{ animationDuration: "0.8s", animationDelay: `${(i * 0.95 + 0.2).toFixed(2)}s` }} />
              ))}
            </g>
            {glyph.map((s, i) => {
              const [x, y] = (s.d.match(/^M\s*([\d.-]+)[\s,]*([\d.-]+)/) ?? ["", "0", "0"]).slice(1).map(Number);
              const cx = Math.max(7, x - 7) + s.x;
              const cy = Math.max(7, y - 5);
              return (
                <g key={i}>
                  <circle cx={cx} cy={cy} r="5" fill="#fff" stroke={INK[i % INK.length]} strokeWidth="1.2" />
                  <text x={cx} y={cy + 2.5} textAnchor="middle" fontWeight="700" fontSize="7" fill="#111">
                    {i + 1}
                  </text>
                </g>
              );
            })}
          </svg>
          <div className="im-row">
            <button type="button" className="im-btn" onClick={() => setRun(run + 1)} data-testid="intro-replay">
              {T.replay}
            </button>
            <button type="button" className="im-btn" disabled={!hasClip(clip)} onClick={() => sound.toggle(clip)} data-testid="intro-hear">
              {sound.now === clip ? T.stop : T.hear}
            </button>
          </div>
        </div>
        <div>
          <p>
            <b>{T.yourTurn}</b>, {T.writeOver}
          </p>
          <svg
            className="im-sheet is-paper"
            viewBox={box}
            role="img"
            aria-label={fill(T.paperAlt, { k: letter.kana })}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              drawing.current = true;
              const p = point(e);
              setLines((all) => [...all, `M${p}L${p}`]);
            }}
            onPointerMove={(e) => {
              if (!drawing.current) return;
              const p = point(e);
              setLines((all) => [...all.slice(0, -1), `${all[all.length - 1]}L${p}`]);
            }}
            onPointerUp={lift}
            onPointerCancel={lift}
            data-testid="intro-paper"
          >
            <Guides count={count} />
            {glyph.map((s, i) => (
              <path key={i} className="km-stroke" d={s.d} transform={`translate(${s.x} 0)`} stroke="#dcdfe3" strokeWidth="7" />
            ))}
            {lines.map((d, i) => (
              <path key={i} className="km-stroke" d={d} stroke="#111" strokeWidth="5" />
            ))}
          </svg>
          <div className="im-row">
            <button type="button" className="im-btn is-main" onClick={() => setLines([])} data-testid="intro-erase">
              {T.erase}
            </button>
            <span aria-live="polite" data-testid="intro-write-say">
              {!lines.length ? T.useFinger : fill(lines.length < total ? T.strokeOf : lines.length === total ? T.strokeRight : T.strokeMany, { a: lines.length, n: total })}
            </span>
          </div>
        </div>
      </div>
      <SoundFailed T={T} sound={sound} />
    </div>
  );
}

/** Bunyi: tiap huruf ditekan untuk didengar. plus = konsonan yang ditambahkan ke baris vokal di atasnya. */
export function Sounds({ T, sound, rows, plus }: Common & { rows: Kana[][]; plus?: string }) {
  return (
    <div className="im-ex">
      <p>{plus ? T.addK : T.tapLetter}</p>
      {rows.map((row, i) => (
        <div key={i} className="im-keys" translate="no">
          {plus && i === 1 && row.map((x) => <i key={x.kana} aria-hidden>+ {plus}</i>)}
          {row.map((x) => (
            <button key={x.kana} type="button" disabled={!hasClip(kanaClip(x))} data-playing={sound.now === kanaClip(x)} onClick={() => sound.toggle(kanaClip(x))} data-testid={`intro-sound-${x.romaji}`}>
              <b lang="ja">{x.kana}</b>
              <span>{x.romaji}</span>
            </button>
          ))}
        </div>
      ))}
      <SoundFailed T={T} sound={sound} />
    </div>
  );
}

export function Words({ T, sound, words, locale, lead }: Common & { words: readonly ExampleWord[]; locale: AuthLocale; lead: string }) {
  return (
    <div className="im-ex">
      <p>{lead}</p>
      <div className="im-list is-words">
        {words.map((w) => {
          const clip = wordClip(w);
          return (
            <button key={w.word} type="button" data-playing={sound.now === clip} onClick={() => sound.toggle(clip)} data-testid="intro-word">
              <PlayIcon on={sound.now === clip} />
              <b lang="ja">{w.word}</b>
              <span translate="no">{w.romaji}</span>
              <strong>{meaningOf(w, locale)}</strong>
            </button>
          );
        })}
      </div>
      <SoundFailed T={T} sound={sound} />
    </div>
  );
}

export function Beats({ T, sound }: Common) {
  const [at, setAt] = useState(0);
  const pair = BEATS[at];
  return (
    <div className="im-ex">
      <p>{T.beatAsk}</p>
      <div className="im-tabs is-three" role="group" aria-label={T.pickPair}>
        {T.beatPairs.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={i === at}
            onClick={() => {
              sound.stop();
              setAt(i);
            }}
            data-testid={`intro-beat-${i}`}
          >
            {name}
          </button>
        ))}
      </div>
      {[pair.a, pair.b].map(([kana, romaji, clip], row) => (
        <div key={clip} className="im-beat">
          <button type="button" className="im-play" data-playing={sound.now === clip} aria-label={`${sound.now === clip ? T.stop : T.play} ${romaji}`} onClick={() => sound.toggle(clip)} data-testid={`intro-beat-play-${row}`}>
            <PlayIcon on={sound.now === clip} />
          </button>
          <div>
            <div lang="ja">
              {[...kana].map((c, i) => (
                <span key={i} className={row === 1 && i === pair.extra ? "is-extra" : undefined}>
                  {c}
                </span>
              ))}
            </div>
            <p>
              <b translate="no">{romaji}</b>, {T.beats[at][row]}
            </p>
          </div>
        </div>
      ))}
      <SoundFailed T={T} sound={sound} />
    </div>
  );
}

export function Greetings({ T, sound }: Common) {
  return (
    <div className="im-ex">
      <p>{T.greetAsk}</p>
      <div className="im-list is-greetings">
        {GREETINGS.map((g, i) => (
          <button key={g.clip} type="button" data-playing={sound.now === g.clip} onClick={() => sound.toggle(g.clip)} data-testid={`intro-greet-${i}`}>
            <PlayIcon on={sound.now === g.clip} />
            <span>
              <b lang="ja">{g.ja}</b>
              <small translate="no">{g.romaji}</small>
            </span>
            <span>{T.greetings[i]}</span>
          </button>
        ))}
      </div>
      <SoundFailed T={T} sound={sound} />
    </div>
  );
}

function Foot({ say, next, onNext, testId }: { say: ReactNode; next?: string; onNext?: () => void; testId: string }) {
  return (
    <div className="im-foot">
      <p aria-live="polite" data-testid={`${testId}-say`}>
        {say}
      </p>
      {next && (
        <button type="button" className="im-btn" onClick={onNext} data-testid={`${testId}-next`}>
          {next}
        </button>
      )}
    </div>
  );
}

/** Soal pilihan ganda: tiap huruf sekali, urutan dan pilihannya diacak saat latihan dimulai. */
const deckOf = (letters: Kana[], choices: number) => {
  const pool = uniqueSounds(letters);
  return shuffle(letters).map((q) => ({ q, options: shuffle([q, ...shuffle(pool.filter((x) => x.romaji !== q.romaji)).slice(0, choices - 1)]) }));
};

/** Tebak huruf, satu putaran untuk semua huruf. Nilainya masuk Riwayat Belajar lewat onFinish. */
export function Guess({ T, sound, letters, onAnswer, onFinish }: Common & { letters: Kana[]; onAnswer?: OnAnswer; onFinish?: (score: number, total: number) => void }) {
  const [deck, setDeck] = useState(() => deckOf(letters, 4));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const total = deck.length;
  if (at >= total)
    return (
      <div className="im-ex im-result" data-testid="quiz-result">
        <b>
          {score} / {total}
        </b>
        <button
          type="button"
          className="im-btn is-main"
          onClick={() => {
            setDeck(deckOf(letters, 4));
            setAt(0);
            setScore(0);
          }}
          data-testid="quiz-again"
        >
          {T.again}
        </button>
      </div>
    );
  const { q, options } = deck[at];
  const right = picked === q.romaji;
  return (
    <div className="im-ex" data-testid="quiz">
      <p>
        {T.quizAsk} {at + 1} / {total}
      </p>
      <p className="im-huge" lang="ja" data-testid="quiz-kana">
        {q.kana}
      </p>
      <div className="im-options" translate="no">
        {options.map((o) => (
          <button
            key={o.romaji}
            type="button"
            disabled={!!picked}
            className={picked && o.romaji === q.romaji ? "is-right" : o.romaji === picked ? "is-wrong" : undefined}
            onClick={() => {
              const ok = o.romaji === q.romaji;
              setPicked(o.romaji);
              if (ok) setScore(score + 1);
              onAnswer?.(q.kana, ok);
              sound.toggle(kanaClip(q));
            }}
            data-testid="quiz-option"
          >
            {o.romaji}
          </button>
        ))}
      </div>
      <Foot
        testId="quiz"
        say={picked === null ? T.pickOne : fill(right ? T.quizRight : T.quizWrong, { k: q.kana, r: q.romaji })}
        next={picked === null ? undefined : T.nextLetter}
        onNext={() => {
          sound.stop();
          setPicked(null);
          if (at + 1 === total) onFinish?.(score, total);
          setAt(at + 1);
        }}
      />
      <SoundFailed T={T} sound={sound} />
    </div>
  );
}

/** Dengar dan pilih. Boleh mencoba lagi, tetapi yang dicatat hanya jawaban pertama. */
export function ListenPick({ T, sound, letters, onAnswer }: Common & { letters: Kana[]; onAnswer?: OnAnswer }) {
  const [deck, setDeck] = useState(() => deckOf(uniqueSounds(letters), 5));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<Kana | null>(null);
  const { q, options } = deck[at];
  const series = `listen-${q.romaji}`;
  const right = picked?.kana === q.kana;
  return (
    <div className="im-ex" data-testid="intro-listen" data-answer={q.kana}>
      <p>{T.listenAsk}</p>
      <div className="im-row">
        <button type="button" className="im-play" data-playing={sound.now === series} aria-label={sound.now === series ? T.stop : T.playSound} onClick={() => sound.toggle(series, [kanaClip(q)])} data-testid="intro-listen-play">
          <PlayIcon on={sound.now === series} />
        </button>
        <b>{T.playSound}</b>
      </div>
      <div className="im-options is-five" lang="ja">
        {options.map((o) => (
          <button
            key={o.kana}
            type="button"
            disabled={right}
            aria-pressed={picked?.kana === o.kana}
            className={picked?.kana !== o.kana ? undefined : right ? "is-right" : "is-wrong"}
            onClick={() => {
              if (!picked) onAnswer?.(q.kana, o.kana === q.kana);
              setPicked(o);
            }}
            data-testid="intro-listen-option"
          >
            {o.kana}
          </button>
        ))}
      </div>
      <Foot
        testId="intro-listen"
        say={picked === null ? T.listenHint : fill(right ? T.listenRight : T.listenWrong, { k: picked.kana, r: picked.romaji })}
        next={T.nextSound}
        onNext={() => {
          sound.stop();
          setPicked(null);
          if (at + 1 < deck.length) return setAt(at + 1);
          setDeck(deckOf(uniqueSounds(letters), 5));
          setAt(0);
        }}
      />
      <SoundFailed T={T} sound={sound} />
    </div>
  );
}

const TILES = 5;
export const tilesOf = (word: string, letters: Kana[]) => {
  const own = [...word];
  const other = shuffle(letters.map((x) => x.kana).filter((c) => [...c].length === 1 && !own.includes(c)));
  return shuffle([...own, ...other.slice(0, Math.max(1, TILES - own.length))]);
};

export function Arrange({ T, sound, words, letters, locale }: Common & { words: readonly ExampleWord[]; letters: Kana[]; locale: AuthLocale }) {
  // Kata satu huruf dan kalimat dengan spasi tidak bisa disusun
  const [list] = useState(() => shuffle(words.filter((w) => [...w.word].length > 1 && !w.word.includes(" "))));
  const [at, setAt] = useState(0);
  const [tiles, setTiles] = useState(() => tilesOf(list[0].word, letters));
  const [placed, setPlaced] = useState<number[]>([]);
  const w = list[at];
  const made = placed.map((i) => tiles[i]).join("");
  const missing = [...w.word].length - placed.length;
  const say = !placed.length ? T.arrangeHint : missing > 0 ? fill(T.arrangeMore, { n: missing }) : made === w.word ? fill(T.arrangeRight, { k: w.word, m: meaningOf(w, locale) }) : T.arrangeWrong;
  return (
    <div className="im-ex" data-testid="intro-arrange" data-answer={w.word}>
      <p>
        {T.arrangeAsk} <b>{meaningOf(w, locale)}</b>
      </p>
      <div className="im-line" role="group" aria-label={fill(T.yourWord, { k: made || T.empty })} lang="ja" data-testid="intro-arrange-line">
        {placed.map((i) => (
          <button key={i} type="button" onClick={() => setPlaced(placed.filter((x) => x !== i))}>
            {tiles[i]}
          </button>
        ))}
      </div>
      <div className="im-tiles" lang="ja">
        {tiles.map((c, i) => (
          <button
            key={i}
            type="button"
            disabled={placed.includes(i) || missing <= 0}
            onClick={() => {
              const next = [...placed, i];
              setPlaced(next);
              if (next.map((x) => tiles[x]).join("") === w.word) sound.toggle(wordClip(w));
            }}
            data-testid="intro-tile"
          >
            {c}
          </button>
        ))}
      </div>
      <Foot
        testId="intro-arrange"
        say={say}
        next={T.nextWord}
        onNext={() => {
          const next = (at + 1) % list.length;
          sound.stop();
          setAt(next);
          setTiles(tilesOf(list[next].word, letters));
          setPlaced([]);
        }}
      />
      <SoundFailed T={T} sound={sound} />
    </div>
  );
}

/** Kartu huruf. Menilai kartu menentukan hari huruf itu muncul lagi (intro-progress.ts). */
export function Cards({ T, sound, letters, words, locale, none, onGrade }: Common & { letters: Kana[]; words: readonly ExampleWord[]; locale: AuthLocale; none: string; onGrade?: (kana: string, grade: Grade) => void }) {
  // Urutannya tetap selama latihan walau penilaian mengubah jadwal
  const [deck, setDeck] = useState(() => shuffle(letters));
  const [at, setAt] = useState(0);
  const [flipped, setFlipped] = useState(false);
  if (!deck.length)
    return (
      <p className="im-ex" data-testid="intro-cards-none">
        {none}
      </p>
    );
  if (at >= deck.length)
    return (
      <div className="im-ex im-result" data-testid="intro-cards-done">
        <b>{fill(T.cardsDone, { n: deck.length })}</b>
        <button
          type="button"
          className="im-btn is-main"
          onClick={() => {
            setDeck(shuffle(deck));
            setAt(0);
          }}
        >
          {T.again}
        </button>
      </div>
    );
  const x = deck[at];
  const example = words.find((w) => w.word.includes(x.kana));
  return (
    <div className="im-ex" data-testid="intro-cards">
      <p>
        {T.cardAsk} {fill(T.cardOf, { n: at + 1, total: deck.length })}
      </p>
      <button
        type="button"
        className="im-card"
        aria-label={flipped ? undefined : fill(T.cardFlip, { k: x.kana })}
        onClick={() => {
          setFlipped(!flipped);
          if (!flipped) sound.toggle(`card-${x.romaji}`, [kanaClip(x)]);
        }}
        data-testid="intro-card"
      >
        {flipped ? (
          <>
            <b translate="no">{x.romaji}</b>
            {example && (
              <span>
                <span lang="ja">{example.word}</span>, {example.romaji}, {meaningOf(example, locale)}
              </span>
            )}
          </>
        ) : (
          <span className="im-huge" lang="ja">
            {x.kana}
          </span>
        )}
      </button>
      <div className="im-grades">
        {T.grades.map((g, i) => (
          <button
            key={g}
            type="button"
            className="im-btn"
            onClick={() => {
              sound.stop();
              onGrade?.(x.kana, i as Grade);
              setFlipped(false);
              setAt(at + 1);
            }}
            data-testid={`intro-grade-${i}`}
          >
            {g}
          </button>
        ))}
      </div>
      <SoundFailed T={T} sound={sound} />
    </div>
  );
}
