"use client";

/**
 * Halaman Kanji & Vocabulary Master Class (docs/244, disetujui user 2027-01-02 07:11 WIB, lebih ramping dari gambarnya). Kanji dan
 * kosakata satu program dengan dua jalur. Ruang kelasnya tetap /kanji/learn dan /vocabulary/learn. Harga hanya dari server.
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/layout/page-back";
import { SourceLink } from "@/components/sources/source-link";
import { KANJI_VOCABULARY_CLASS } from "@/lib/brand-assets";
import { CLASS_DOORS } from "@/lib/class-doors";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { speakJa } from "@/lib/ja-voice";
import { Checks, Head, Icon, PriceText } from "../promo-bits";
import { usePromoPrices } from "../promo-facts";
import { useLandingText } from "../use-landing-text";
import { ART, FIRST_KANJI, FIRST_WORDS, LEVELS, PAGES, QUESTIONS, TOTAL, TRACK_KANJI, lessonsOf, strokesOf } from "./kv-data";
import { KV_TEXT, type KvText } from "./kv-text";
import { useStrokes } from "./use-strokes";
import "../promo.css";
import "../offers.css";
import "./kanji-vocabulary.css";

const AT = { id: 0, en: 1, ja: 2 } as const;
type Props = { T: KvText; at: 0 | 1 | 2 };
const KANJI_ROOM = CLASS_DOORS["/kanji"];
const WORD_ROOM = CLASS_DOORS["/vocabulary"];

const Ruby = ({ w, k }: { w: ReactNode; k: string }) =>
  k ? (
    <ruby>
      {w}
      <rt>{k}</rt>
    </ruby>
  ) : (
    w
  );
/** *kata* ditulis dengan huruf Jepang. */
const Mixed = ({ of }: { of: string }) =>
  of.split("*").map((x, i) =>
    i % 2 ? (
      <b key={i} lang="ja">
        {x}
      </b>
    ) : (
      x
    ),
  );

/** Kanji yang ditulis useStrokes. Selama belum digerakkan, seluruh goresannya terlihat. */
function Written({ c, numbers = false }: { c: string; numbers?: boolean }) {
  const s = strokesOf(c);
  return (
    <svg key={c} className="kv-str" viewBox="0 0 109 109" role="img" aria-label={c}>
      <path className="is-grid" d="M0 54.5H109M54.5 0V109" />
      {s.d.map((d) => (
        <path key={d} className="is-ghost" d={d} />
      ))}
      {s.d.map((d) => (
        <path key={d} className="is-ink" d={d} pathLength={1} />
      ))}
      {numbers &&
        s.l.map(([x, y], i) => (
          <text key={i} x={x} y={y} aria-hidden>
            {i + 1}
          </text>
        ))}
      <circle className="is-pen" r={3.6} />
    </svg>
  );
}

function Book({ T, at }: Props) {
  const B = T.book;
  const [i, setI] = useState(0);
  const page = PAGES[i];
  const { box, paused, setPaused, seek } = useStrokes(page.c, {
    hold: 4,
    count: (x, n) => fill(B.count, { x, n }),
    loop: () => setI((x) => (x + 1) % PAGES.length),
  });
  const n = strokesOf(page.c).d.length;
  const name = B[paused ? "play" : "pause"];
  return (
    <div className="kv-side" ref={box}>
      <div className="kv-book" role="group" aria-label={B.label} data-testid="kv-book" data-kanji={page.c}>
        <div className="kv-page is-kanji">
          <p className="kv-top">
            <b>{page.mean[at]}</b>
            <span>{B.sub}</span>
          </p>
          <div className="kv-write">
            <Written c={page.c} numbers />
            <dl>
              <dt>{B.sound}</dt>
              <dd lang="ja">{page.on}</dd>
              <dt>{B.strokes}</dt>
              <dd>{n}</dd>
              <dt>{B.level}</dt>
              <dd>N{page.level}</dd>
            </dl>
          </div>
          <p className="kv-count">{fill(B.count, { x: n, n })}</p>
          <p className="kv-from">
            {page.from.map(([c, mean], k) => (
              <span key={c}>
                {k > 0 && <i>+</i>}
                {page.from.length > 1 && <b lang="ja">{c}</b>}
                {mean[at]}
              </span>
            ))}
            {page.from.length > 1 && (
              <span>
                <i>=</i>
                <b lang="ja">{page.old ? `${page.old} → ${page.c}` : page.c}</b>
              </span>
            )}
          </p>
        </div>
        <ol className="kv-page is-words">
          {page.words.map(([art, word, kana, c, mean, means]) => (
            <li key={word}>
              <svg viewBox="0 0 120 100" aria-hidden>
                {ART[art].map(([color, d]) => (
                  <path key={d} d={d} fill={color} />
                ))}
              </svg>
              <p lang="ja">
                <Ruby
                  w={[...word].map((x, k) => (x === page.c ? <b key={k}>{x}</b> : x))}
                  k={kana}
                />
              </p>
              <div>
                <b>{means[at]}</b>
                <span>
                  <em lang="ja">{c}</em> {mean[at]}
                </span>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="kv-pick">
        <div role="group" aria-label={B.pick}>
          {PAGES.map((p, k) => (
            <button
              key={p.c}
              type="button"
              lang="ja"
              aria-pressed={k === i}
              onClick={() => {
                setI(k);
                seek(0);
              }}
              data-testid={`kv-pick-${k}`}
            >
              {p.c}
            </button>
          ))}
        </div>
        <button type="button" className="pm-pause" onClick={() => setPaused(!paused)} data-testid="kv-book-pause">
          <Icon name={paused ? "play" : "pause"} />
          {name}
        </button>
      </div>
    </div>
  );
}

function Levels({ T, at }: Props) {
  const L = T.levels;
  const [n, setN] = useState(5);
  const [pace, setPace] = useState(1);
  const { locale } = useLandingText();
  const num = (x: number) => x.toLocaleString(locale === "id" ? "id-ID" : "en-US");
  const level = LEVELS.find((x) => x.n === n)!;
  const name = `N${n}`;
  return (
    <section className="lp-wrap" id="level" aria-labelledby="kv-t-levels">
      <Head id="kv-t-levels" title={L.title} body={L.body}>
        <p className="pm-count">
          <b>{num(TOTAL.kanji)}</b> {L.kanji} <b>{num(TOTAL.words)}</b> {L.words}
        </p>
      </Head>
      <div className="pm-card kv-levels">
        <div className="kv-rail">
          {LEVELS.map((x) => (
            <button key={x.n} type="button" aria-pressed={x.n === n} onClick={() => setN(x.n)} data-testid={`kv-level-${x.n}`}>
              <b>N{x.n}</b>
              <span>
                {num(x.kanji)} {L.kanji}
                <br />
                {num(x.words)} {L.words}
              </span>
              <em>{fill(L.lessons, { n: lessonsOf(x) })}</em>
            </button>
          ))}
        </div>
        <div>
          <p className="kv-cap">
            <b>{fill(L.firstKanji, { l: name })}</b>
            <Link href={`${KANJI_ROOM}?level=${n}`} className="pm-line-link" aria-label={`${L.open}: ${T.kanjiRoom} ${name}`} data-testid="kv-open-kanji">
              {L.open}
            </Link>
          </p>
          <ol className="is-kanji" data-testid="kv-first-kanji">
            {FIRST_KANJI[n].map(([c, kana, ...mean]) => (
              <li key={c}>
                <b lang="ja">{c}</b>
                <span lang={at === 2 ? "ja" : undefined}>{at === 2 ? kana : mean[at]}</span>
              </li>
            ))}
          </ol>
          <p className="kv-cap">
            <b>{fill(L.firstWords, { l: name })}</b>
            <Link href={`${WORD_ROOM}?level=${n}`} className="pm-line-link" aria-label={`${L.open}: ${T.wordRoom} ${name}`} data-testid="kv-open-words">
              {L.open}
            </Link>
          </p>
          <ol className="is-words" data-testid="kv-first-words">
            {FIRST_WORDS[n].map(([w, kana, ...mean]) => (
              <li key={w}>
                <b lang="ja">
                  <Ruby w={w} k={kana} />
                </b>
                {at !== 2 && <span>{mean[at]}</span>}
              </li>
            ))}
          </ol>
          <div className="kv-pace">
            <p id="kv-pace">{L.pace}</p>
            <div role="group" aria-labelledby="kv-pace">
              {[1, 2, 3].map((x) => (
                <button key={x} type="button" aria-pressed={x === pace} onClick={() => setPace(x)} data-testid={`kv-pace-${x}`}>
                  {x}
                </button>
              ))}
            </div>
            <p aria-live="polite" data-testid="kv-days">
              {fill(L.done, { l: name })} <b>{fill(L.days, { n: Math.ceil(lessonsOf(level) / pace) })}</b>
            </p>
          </div>
        </div>
      </div>
      <p className="pm-note">
        {L.note} <SourceLink to="level" />
      </p>
    </section>
  );
}

const Match = ({ rows, ja }: { rows: [string, string, boolean][]; ja?: boolean }) => (
  <dl className="kv-match">
    {rows.map(([a, b, right]) => (
      <div key={a}>
        <dt lang="ja">{a}</dt>
        <dd lang={ja ? "ja" : undefined} className={right ? "is-right" : undefined}>
          {b}
        </dd>
      </div>
    ))}
  </dl>
);
const Sum = ({ of }: { of: [string, string][] }) => (
  <p className="kv-sum">
    {of.map(([c, mean]) => (
      <span key={c}>
        <b lang="ja">{c}</b>
        {mean}
      </span>
    ))}
  </p>
);

function Writing({ T }: { T: KvText }) {
  const { box, paused, setPaused } = useStrokes(TRACK_KANJI, { hold: 2.5, count: (x, n) => fill(T.book.count, { x, n }) });
  const n = strokesOf(TRACK_KANJI).d.length;
  return (
    <div className="kv-writing" ref={box} data-testid="kv-writing">
      <Written c={TRACK_KANJI} />
      <p className="kv-count">{fill(T.book.count, { x: n, n })}</p>
      <button type="button" onClick={() => setPaused(!paused)} aria-label={`${T.book[paused ? "play" : "pause"]}: ${TRACK_KANJI}`} data-testid="kv-writing-pause">
        <Icon name={paused ? "play" : "pause"} />
      </button>
    </div>
  );
}

const KANJI_STEPS = ["見る", "書く", "字源", "ことば", "勝負"];
const WORD_STEPS = ["意味", "漢字", "例文", "使う", "勝負"];

function Track({ title, signs, names, children }: { title: string[]; signs: string[]; names: string[]; children: ReactNode[] }) {
  return (
    <div className="kv-track">
      <div>
        <h3>{title[0]}</h3>
        <p>{title[1]}</p>
      </div>
      <ol>
        {signs.map((s, i) => (
          <li key={s}>
            <h4>
              <b lang="ja">{s}</b>
              {names[i] !== s && names[i]}
            </h4>
            <div>{children[i]}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Tracks({ T }: { T: KvText }) {
  const X = T.tracks;
  return (
    <section className="lp-wrap" id="jalur" aria-labelledby="kv-t-tracks">
      <Head id="kv-t-tracks" title={X.title} body={X.body} />
      <div className="pm-card">
        <Track title={X.kanji} signs={KANJI_STEPS} names={X.kanjiSteps}>
          {[
            <p key="see">
              <b className="kv-big" lang="ja">
                約
              </b>
              <span lang="ja">ヤク</span>, {X.yaku}
            </p>,
            <Writing key="write" T={T} />,
            <Sum key="from" of={[["糸", X.thread], ["勺", X.sound]]} />,
            <p key="words" className="kv-chips is-tall" lang="ja">
              {[["約束", "やくそく"], ["予約", "よやく"], ["節約", "せつやく"]].map(([w, k]) => (
                <span key={w} className={w === "予約" ? "is-next" : undefined}>
                  <Ruby w={w} k={k} />
                </span>
              ))}
            </p>,
            <Match key="match" ja rows={[["約束", "やくそく", true], ["予約", "よやく", true], ["節約", "せつやく", false]]} />,
          ]}
        </Track>
        <Track title={X.words} signs={WORD_STEPS} names={X.wordSteps}>
          {[
            <div key="mean">
              <b className="kv-big" lang="ja">
                <Ruby w="予約" k="よやく" />
              </b>
              <p>{X.booking}</p>
              <button type="button" className="kv-say" onClick={() => speakJa("予約")} aria-label={`${X.listen}: 予約`}>
                <Icon name="say" />
                {X.listen}
              </button>
            </div>,
            <Sum key="kanji" of={[["予", X.before], ["約", X.promise]]} />,
            <div key="sentence">
              <p className="kv-sen" lang="ja">
                レストランを<mark>予約</mark>しました。
              </p>
              <p>{X.sentence}</p>
            </div>,
            <div key="use">
              <p className="kv-sen" lang="ja">
                予約を（　　）。
              </p>
              <p className="kv-chips" lang="ja">
                <span className="is-right">取る</span>
                <span>着る</span>
                <span>飲む</span>
              </p>
            </div>,
            <Match key="match" rows={[["予約", X.booking, true], ["約束", X.promise, true], ["予定", X.plan, false]]} />,
          ]}
        </Track>
      </div>
      <p className="pm-note">
        <SourceLink to="kanjivg" />
      </p>
    </section>
  );
}

/** Letak hari ulangan pada garisnya (%). */
const SPOTS = [0, 13, 33, 61, 100];

function Memo({ T }: { T: KvText }) {
  const M = T.memo;
  const { T: L } = useLandingText();
  return (
    <section className="lp-wrap" id="ulang" aria-labelledby="kv-t-memo">
      <Head id="kv-t-memo" title={M.title} body={M.body} />
      <div className="kv-memo">
        <div className="pm-card kv-time">
          <h3>{M.card}</h3>
          <ol>
            {SPOTS.map((x, i) => (
              <li key={x} style={{ left: `${x}%` }}>
                <i />
                <b>{M.days[i]}</b>
                <span>{M.what[i]}</span>
              </li>
            ))}
          </ol>
          <p>{M.own}</p>
        </div>
        {(
          [
            ["映", L.links.kanjiCards, M.kanji, "/kanji/flashcard"],
            ["映画", L.links.vocabCards, M.words, "/vocabulary/flashcard"],
          ] as const
        ).map(([sign, name, body, href]) => (
          <div key={href} className="pm-card kv-card">
            <p lang="ja" aria-hidden>
              {sign}
            </p>
            <div>
              <h3>{name}</h3>
              <p>{body}</p>
              <Link href={href} className="pm-line-link" aria-label={`${M.open}: ${name}`}>
                {M.open}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Exam({ T }: { T: KvText }) {
  const E = T.exam;
  const [kind, setKind] = useState(2);
  const [mine, setMine] = useState<number | null>(null);
  const q = QUESTIONS[kind];
  const done = mine !== null;
  return (
    <section className="lp-wrap" id="ujian" aria-labelledby="kv-t-exam">
      <Head id="kv-t-exam" title={E.title} body={E.body} />
      <div className="pm-card kv-exam">
        <div className="kv-rail">
          {QUESTIONS.map((x, i) => (
            <button
              key={x.kind}
              type="button"
              aria-pressed={i === kind}
              onClick={() => {
                setKind(i);
                setMine(null);
              }}
              data-testid={`kv-kind-${i}`}
            >
              <b lang="ja">{x.kind}</b>
              <span>{E.kinds[i]}</span>
            </button>
          ))}
        </div>
        <div>
          <p className="kv-cap">
            <b>{E.sample}</b>
            <span>{E.made}</span>
          </p>
          <p className="pm-q" lang="ja">
            {q.ask.split("_").map((x, i) => (i % 2 ? <u key={i}>{x}</u> : x))}
          </p>
          <div className="pm-options" lang="ja">
            {q.options.map((o, i) => (
              <button key={o} type="button" aria-disabled={done} className={done && i === q.right ? "is-right" : i === mine ? "is-wrong" : undefined} onClick={() => done || setMine(i)} data-testid={`kv-option-${i}`}>
                <i>{i + 1}</i>
                {o}
              </button>
            ))}
          </div>
        </div>
        <div aria-live="polite" data-testid="kv-why">
          {done ? (
            <>
              <h3>
                <Mixed of={E.why[kind][0]} />
              </h3>
              <p>
                {mine === q.right ? E.right : fill(E.wrong, { n: q.right + 1 })} <Mixed of={E.why[kind][1]} />
              </p>
            </>
          ) : (
            <p>{E.wait}</p>
          )}
        </div>
      </div>
    </section>
  );
}

function Close({ T, start, keep }: { T: KvText; start: string; keep: () => void }) {
  const C = T.close;
  const { T: L, locale } = useLandingText();
  const { classPrice } = usePromoPrices(locale);
  const num = (x: number) => x.toLocaleString(locale === "id" ? "id-ID" : "en-US");
  return (
    <section className="lp-wrap" aria-labelledby="kv-t-close">
      <div className="pm-card pm-close kv-close">
        <div>
          <h2 id="kv-t-close" className="pm-brush">
            {C.title.map((x) => (
              <span key={x}>{x} </span>
            ))}
          </h2>
          <p>{C.body}</p>
          <Rooms T={T} />
        </div>
        <article className="po-ticket" data-testid="kv-ticket">
          <div>
            <small>{C.tag}</small>
            <h3>{L.links.kanji ?? KANJI_VOCABULARY_CLASS}</h3>
            <Checks items={C.items.map((x) => fill(x, { k: num(TOTAL.kanji), w: num(TOTAL.words) }))} />
          </div>
          <div>
            <span>{C.price}</span>
            <p className="pm-price">
              <PriceText of={classPrice} />
            </p>
            <Link href={start} className="pm-go" onClick={keep} data-testid="kv-take">
              {C.take}
            </Link>
            <Link href="/promo" className="pm-line-link" onClick={keep}>
              {C.all}
            </Link>
          </div>
        </article>
      </div>
    </section>
  );
}

const Rooms = ({ T, id }: { T: KvText; id?: string }) => (
  <div className="pm-buttons">
    <Link href={KANJI_ROOM} className="pm-go" data-testid={id && `${id}-kanji`}>
      {T.kanjiRoom}
      <Icon name="arrow" />
    </Link>
    <Link href={WORD_ROOM} className="pm-dark" data-testid={id && `${id}-words`}>
      {T.wordRoom}
      <Icon name="arrow" />
    </Link>
  </div>
);

export function KanjiVocabulary({ start, keep }: { start: string; keep: () => void }) {
  const { locale } = useLandingText();
  const T = KV_TEXT[locale];
  const at = AT[locale];
  return (
    <div className="kv">
      <section className="kv-hero" aria-labelledby="kv-title">
        <div className="lp-wrap">
          <div className="kv-intro">
            <ClassBackButton fallback={PROGRAMS_HREF} />
            <h1 id="kv-title" className="pm-brush">
              {T.title.map((x) => (
                <span key={x}>{x} </span>
              ))}
            </h1>
            <p>{T.body}</p>
            <Rooms T={T} id="kv-go" />
            <small>
              {T.sample}{" "}
              <Link href="/promo" className="pm-line-link" onClick={keep}>
                {T.packages}
              </Link>
            </small>
          </div>
          <Book T={T} at={at} />
        </div>
      </section>
      <Levels T={T} at={at} />
      <Tracks T={T} />
      <Memo T={T} />
      <Exam T={T} />
      <Close T={T} start={start} keep={keep} />
    </div>
  );
}
