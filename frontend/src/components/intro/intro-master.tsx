"use client";

/**
 * Halaman utama Introduce to Japanese (/course/introduce-to-japanese), docs/117. Desain disetujui user 2026-12-25, identitasnya
 * sama dengan Kanji Master Class: panel masuk Smart Classroom (satu-satunya papan hijau), nama siswa dalam katakana, jalan
 * delapan toko, contoh belajar dan latihan (intro-room.tsx), huruf kembar, dan hitungan tanggal selesai.
 * Angka siswa hanya dari catatan di perangkat ini. Belum ada = contoh yang ditandai.
 */
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassBackButton } from "@/components/layout/page-back";
import { fill } from "@/components/course/jlpt-text";
import { SourceLink } from "@/components/sources/source-link";
import { VoiceSources } from "@/components/sources/voice-sources";
import { SMART_CLASSROOM } from "@/lib/brand-assets";
import { COURSE_LABEL_JFT, COURSE_LABEL_JFT_JA, COURSE_LABEL_JLPT, COURSE_LABEL_JLPT_JA, PROGRAMS_HREF, PROGRAM_CRUMB } from "@/lib/course-labels";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { classFrontHref, introRoomHref } from "@/lib/practice-links";
import { BASE_TABLE, LESSONS, opensAt, PAIRS, romajiOf, SAMPLE_LESSON, SAMPLE_NAMES, SAMPLE_REVIEW, SAMPLE_UNSEEN, SHOPS, strokesOf, type PairId } from "./intro-data";
import { glyphOf, Guides, PlayIcon, SoundFailed } from "./intro-exercises";
import { HIRAGANA_LESSONS, type Script } from "@/lib/intro-curriculum";
import { dueLetters, hasProgress, letterStatus, missedLetters, nextLesson, resumeAt, useIntroProgress, type Progress } from "./intro-progress";
import { IntroRoom } from "./intro-room";
import { hasClip, kanaClip, useIntroSound, wordClip, type IntroSound } from "./intro-sound";
import { IntroStreet } from "./intro-street";
import { INTRO_TEXT, type IntroText } from "./intro-text";
import { prepHref } from "@/lib/exam-room";
import { nameRomaji, nameToKana, type NamePart } from "./name-kana";
import "@/components/course/course-hub.css";
import "@/components/kanji/kanji-master.css";
import "./intro-master.css";

type Common = { T: IntroText; sound: IntroSound };

export function IntroMaster() {
  const { locale } = useI18n();
  const { user } = useAuth();
  const T = INTRO_TEXT[locale];
  const sound = useIntroSound();
  const { p, now } = useIntroProgress(user?.id);
  const common = { T, sound };
  return (
    <div className="jh" data-testid="intro-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback={PROGRAMS_HREF} />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">Introduce to Japanese</strong>
        </nav>
      </div>
      <section aria-labelledby="im-title">
        <div className="jh-hero km-hero">
          <div>
            <h1 id="im-title" className="jh-serif">
              <span>{T.title[0]}</span> <span>{T.title[1]}</span>
            </h1>
            <p className="km-title-ja" lang="ja">
              日本語入門
            </p>
          </div>
          <p>{T.lead}</p>
        </div>
        <Door {...common} p={p} />
      </section>
      <Name {...common} first={user?.display_name.trim().split(/\s+/)[0] ?? ""} />
      <Street {...common} p={p} />
      <IntroRoom {...common} />
      <Twins {...common} p={p} now={now} />
      <Goal T={T} />
    </div>
  );
}

function Door({ T, sound, p }: Common & { p: Progress }) {
  const own = hasProgress(p);
  const next = nextLesson(p);
  const lesson = next ?? LESSONS[0];
  const all = lesson.rows.flat();
  const line = !own ? T.firstLesson : !next ? T.allDone : fill(T.nextLesson, { s: T[lesson.script], n: lesson.number, a: all[0].kana, b: all[all.length - 1].kana });
  return (
    <div className="avr-chalk km-door" data-testid="intro-door">
      <div>
        <h2 className="jh-serif">{SMART_CLASSROOM}</h2>
        <p>{T.doorBody}</p>
        <div className="km-door-go">
          <Link href={classFrontHref("/course/introduce-to-japanese/class", { lesson: (next ?? resumeAt(p, true) ?? lesson).id })} className="jh-btn is-red" data-testid="intro-enter-room">
            {T.enter} <ArrowRight aria-hidden />
          </Link>
          <a href="#ruang">{T.look}</a>
        </div>
      </div>
      <div className="km-next" data-testid="intro-next-lesson">
        <p>
          <b>{own ? T.next : T.first}</b>
          <br />
          {line}
        </p>
        <div className="km-next-tiles im-door-tiles">
          {lesson.rows[0].map((x) => (
            <button key={x.kana} type="button" aria-label={`${T.play} ${x.romaji}`} data-playing={sound.now === `door-${x.romaji}`} onClick={() => sound.toggle(`door-${x.romaji}`, [kanaClip(x)])} data-testid={`intro-door-${x.romaji}`}>
              <span lang="ja">{x.kana}</span>
              <small>{x.romaji}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const NAME_MAX = 12;
const DEFAULT_NAME = "Rizki";

function whyOf(T: IntroText, x: NamePart) {
  const text = x.kind === "p" && x.source !== x.romaji ? T.nameFar : T.nameWhy[x.kind];
  return fill(text, { k: x.kana, r: x.romaji, s: x.source });
}

function Name({ T, sound, first }: Common & { first: string }) {
  const { locale } = useI18n();
  const [typed, setTyped] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const [run, setRun] = useState(0);
  const name = typed ?? (first.length <= NAME_MAX && nameToKana(first).length ? first : DEFAULT_NAME);
  const shown = name.trim();
  const parts = nameToKana(name);
  const picked = parts[Math.min(at, parts.length - 1)];
  const sample = SAMPLE_NAMES.findIndex((n) => n.toLowerCase() === shown.toLowerCase());
  const clips = sample >= 0 ? [`n${sample}`] : parts.map((x) => x.romaji).filter(hasClip);
  const change = (value: string) => {
    sound.stop();
    setTyped(value);
    setAt(0);
    setRun(run + 1);
  };
  const before = parts.map((_, i) => parts.slice(0, i).reduce((n, x) => n + glyphOf(x.kana).length, 0));
  const speaking = sound.now === "name";
  return (
    <section className="im-name" aria-labelledby="im-name-title" data-testid="intro-name">
      <div className="jh-head">
        <h2 id="im-name-title" className="jh-serif jh-h2">
          {T.nameTitle}
        </h2>
        <p>{T.nameBody}</p>
      </div>
      <div className="im-name-form">
        <label htmlFor="im-name-input">{T.nameLabel}</label>
        <input id="im-name-input" type="text" maxLength={NAME_MAX} autoComplete="off" spellCheck={false} value={name} onChange={(e) => change(e.target.value)} data-testid="intro-name-input" />
        <div className="im-tabs" role="group" aria-label={T.nameSamples}>
          {SAMPLE_NAMES.map((n, i) => (
            <button key={n} type="button" aria-pressed={i === sample} onClick={() => change(n)} data-testid={`intro-name-${n}`}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="im-name-work">
        <div className="im-name-cells">
          {parts.map((x, i) => {
            const count = [...x.kana].length;
            return (
              <button
                key={i}
                type="button"
                style={{ "--n": count } as CSSProperties}
                aria-pressed={x === picked}
                aria-label={fill(T.nameCell, { k: x.kana, r: x.romaji || T.pause })}
                onClick={() => {
                  setAt(i);
                  if (hasClip(x.romaji)) sound.toggle(`cell-${i}`, [x.romaji]);
                }}
                data-testid="intro-name-cell"
              >
                <span>{x.source || "\u00a0"}</span>
                <svg viewBox={`0 0 ${count * 109} 109`} aria-hidden>
                  <Guides count={count} />
                  <g key={run}>
                    {glyphOf(x.kana).map((s, j) => (
                      <path key={j} className="km-stroke is-drawn" d={s.d} transform={`translate(${s.x} 0)`} stroke="#111" strokeWidth="5.4" pathLength={1} style={{ animationDelay: `${((before[i] + j) * 0.26).toFixed(2)}s` }} />
                    ))}
                  </g>
                </svg>
                <b>{x.romaji || T.pause}</b>
              </button>
            );
          })}
        </div>
        <div className="im-name-side">
          <p aria-live="polite" data-testid="intro-name-why">
            {picked ? whyOf(T, picked) : T.nameEmpty}
          </p>
          {picked && (
            <div>
              <p>{T.firstSentence}</p>
              <p className="im-sentence" lang="ja" data-testid="intro-name-sentence">
                わたしは <mark>{parts.map((x) => x.kana).join("")}</mark> です。
              </p>
              <p>
                <span translate="no">Watashi wa {nameRomaji(parts)} desu.</span> {locale !== "ja" && fill(T.iAm, { n: shown })}
              </p>
            </div>
          )}
          <div className="im-row">
            <button type="button" className="jh-btn is-black km-btn" disabled={!clips.length} onClick={() => sound.toggle("name", clips)} data-testid="intro-name-play">
              {speaking ? T.stop : T.hearName}
            </button>
            <button type="button" className="jh-btn km-btn" disabled={!picked} onClick={() => setRun(run + 1)} data-testid="intro-name-again">
              {T.rewrite}
            </button>
          </div>
          <SoundFailed T={T} sound={sound} />
        </div>
      </div>
      <p className="jh-source">{T.nameNote}</p>
    </section>
  );
}

/** Pertemuan hiragana terakhir yang selesai berurutan dari awal. */
const reached = (p: Progress) => {
  const gap = HIRAGANA_LESSONS.findIndex((l) => !p.done.includes(l.id));
  return gap < 0 ? HIRAGANA_LESSONS.length : gap;
};

function Street({ T, sound, p }: Common & { p: Progress }) {
  const { locale } = useI18n();
  const [chosen, setChosen] = useState<number | null>(null);
  const [at, setAt] = useState(2);
  const lesson = chosen ?? (hasProgress(p) ? Math.max(1, reached(p)) : SAMPLE_LESSON);
  const shop = SHOPS[at];
  const needs = opensAt(shop);
  const open = needs <= lesson;
  const clip = wordClip(shop.word);
  const [meaning, note] = T.shops[at];
  const missing = new Intl.ListFormat(INTL_LOCALE[locale]).format([...shop.word].filter((_, i) => shop.lessons[i] > lesson));
  return (
    <section className="jh-panel is-cream im-street-panel" aria-labelledby="im-street-title">
      <div className="jh-head">
        <h2 id="im-street-title" className="jh-serif jh-h2">
          {T.streetTitle}
        </h2>
        <p>{T.streetBody}</p>
      </div>
      <p aria-live="polite" data-testid="intro-street-reads">
        <b>{fill(T.afterLesson, { n: lesson })}</b>
        {T.reads[lesson - 1]}
      </p>
      <div className="im-tabs is-lessons" role="group" aria-label={T.pickLesson}>
        {T.reads.map((_, i) => (
          <button key={i} type="button" aria-pressed={i + 1 === lesson} aria-label={fill(T.lessonN, { n: i + 1 })} onClick={() => setChosen(i + 1)} data-testid={`intro-street-${i + 1}`}>
            {i + 1}
          </button>
        ))}
      </div>
      <IntroStreet
        lesson={lesson}
        picked={at}
        label={(w, isOpen) => fill(isOpen ? T.shopOpen : T.shopShut, { w })}
        onPick={(i, isOpen) => {
          setAt(i);
          const c = wordClip(SHOPS[i].word);
          if (isOpen && sound.now !== c) sound.toggle(c);
        }}
      />
      <div className="im-shop" data-testid="intro-shop-detail">
        <div>
          {open && (
            <button type="button" className="im-play" data-playing={sound.now === clip} aria-label={`${sound.now === clip ? T.stop : T.play} ${shop.romaji}`} onClick={() => sound.toggle(clip)} data-testid="intro-shop-play">
              <PlayIcon on={sound.now === clip} />
            </button>
          )}
          <p>
            <b lang="ja">{shop.word}</b>
            {open ? `${shop.romaji}, ${meaning}` : T.shopUnread}
          </p>
        </div>
        <p aria-live="polite">
          {open ? note : fill(T.shopMissing, { k: missing, n: needs })} {fill(T.shopCount, { n: SHOPS.filter((s) => opensAt(s) <= lesson).length })}
        </p>
        <Link href={introRoomHref({ lesson: HIRAGANA_LESSONS[needs - 1].id })} className="jh-btn is-black km-btn" data-testid="intro-shop-start">
          {fill(T.startLesson, { n: needs })}
        </Link>
      </div>
      <SoundFailed T={T} sound={sound} />
      <p className="jh-source">
        {T.streetNote} <VoiceSources />
      </p>
    </section>
  );
}

const PAIRS_SHOWN = 4;

function Twins({ T, sound, p, now }: Common & { p: Progress; now: number }) {
  const [script, setScript] = useState<Script>("hiragana");
  const [pairId, setPairId] = useState<PairId | null>(null);
  const own = hasProgress(p);
  const missed = missedLetters(p);
  const due = dueLetters(p, now);
  const known = letterStatus(p);
  const status = own ? known : (c: string) => (SAMPLE_REVIEW.includes(c) ? "review" : script === "katakana" || SAMPLE_UNSEEN.includes(c) ? "new" : "known");
  const table = BASE_TABLE[script].map((c) => ({ ...c, status: status(c.kana) }));
  const legend = T.legendN.split("|");
  const kinds = ["known", "review", "new"] as const;
  const mine = PAIRS.filter((x) => x.kana.some((c) => missed.includes(c)));
  const pairs = (mine.length ? mine : PAIRS).slice(0, PAIRS_SHOWN);
  const pair = pairs.find((x) => x.id === pairId) ?? pairs[0];
  const alone = missed.filter((c) => !pairs.some((x) => (x.kana as readonly string[]).includes(c)));
  const again = missed.length ? { cards: "missed", n: missed.length } : due.length ? { cards: "due", n: due.length } : null;
  return (
    <section className="jh-panel is-blue" aria-labelledby="im-twin-title" data-testid="intro-twins" data-own={own}>
      <div className="jh-head">
        <h2 id="im-twin-title" className="jh-serif jh-h2">
          {T.twinTitle}
        </h2>
        <p>{T.twinBody}</p>
      </div>
      <div className="jh-two km-review">
        <div>
          <h3>{T.table[script]}</h3>
          <p>{T.tableBody}</p>
          <div className="im-tabs is-two" role="group" aria-label={T.pickScript}>
            {(["hiragana", "katakana"] as const).map((s) => (
              <button key={s} type="button" aria-pressed={s === script} onClick={() => setScript(s)} data-testid={`intro-table-${s}`}>
                {T[s]}
              </button>
            ))}
          </div>
          <div className="im-table">
            {table.map((c) => (
              <button key={c.kana} type="button" className={`is-${c.status}`} style={{ gridColumn: c.x, gridRow: c.y }} aria-label={`${romajiOf(c.kana)}, ${T.legend[c.status]}`} onClick={() => sound.toggle(`table-${c.kana}`, [romajiOf(c.kana)])} data-testid={`intro-cell-${romajiOf(c.kana)}`}>
                <span lang="ja">{c.kana}</span>
              </button>
            ))}
          </div>
          <p className="im-legend" data-testid="intro-legend">
            {kinds.map((k, i) => (
              <span key={k}>
                <i className={`is-${k}`} aria-hidden />
                {fill(legend[i], { ["abc"[i]]: table.filter((c) => c.status === k).length })}
              </span>
            ))}
          </p>
          <Link href={classFrontHref("/course/introduce-to-japanese/class", { lesson: (nextLesson(p) ?? LESSONS[0]).id })} className="jh-btn is-black km-btn">
            {T.resume}
          </Link>
        </div>
        <div>
          <h3>{T.repeatToday}</h3>
          <p>{mine.length ? T.repeatOwn : own && !missed.length ? T.repeatNone : T.repeatSample}</p>
          <div className="im-tabs is-four" role="group" aria-label={T.pickPair}>
            {pairs.map((x) => (
              <button key={x.id} type="button" aria-pressed={x === pair} aria-label={fill(T.pairLabel, { a: romajiOf(x.kana[0]), b: romajiOf(x.kana[1]) })} onClick={() => setPairId(x.id)} data-testid={`intro-pair-${x.id}`}>
                <span lang="ja">{x.kana.join(" ")}</span>
              </button>
            ))}
          </div>
          <div className="im-pair" data-testid="intro-pair">
            {pair.kana.map((c, i) => (
              <button key={c} type="button" aria-label={`${T.play} ${romajiOf(c)}`} onClick={() => sound.toggle(`pair-${c}`, [romajiOf(c)])} data-testid={`intro-pair-play-${i}`}>
                <svg viewBox="4 4 101 101" aria-hidden>
                  {pair.mark && <circle cx={pair.mark[0]} cy={pair.mark[1]} r={pair.mark[2]} fill={i ? "#f3d27a" : "#fff"} stroke="#111" strokeWidth="1.2" strokeDasharray={i ? undefined : "3 3"} />}
                  {strokesOf(c).map((d, j) => (
                    <path key={j} className="km-stroke" d={d} stroke="#111" strokeWidth="5.6" />
                  ))}
                </svg>
                <b>{romajiOf(c)}</b>
              </button>
            ))}
          </div>
          <p className="im-pair-why" aria-live="polite">
            {T.pairs[pair.id]}
          </p>
          {alone.length > 0 && (
            <p data-testid="intro-alone">
              {T.alsoRepeat} <b lang="ja">{alone.join(" ")}</b>
            </p>
          )}
          <Link href={introRoomHref({ room: "practice", drill: "cards", ...(again && { cards: again.cards }) })} className="jh-btn is-black km-btn" data-testid="intro-repeat">
            {again ? fill(T.repeatN, { n: again.n }) : T.toClass.cards}
          </Link>
        </div>
      </div>
      <SoundFailed T={T} sound={sound} />
      <p className="jh-source" data-testid="intro-review-note">
        {own ? T.reviewOwn : T.reviewSample} <SourceLink to="kanjivg" />
      </p>
    </section>
  );
}

const PACE = [3, 5, 10] as const;
const LETTERS = 46;

function Goal({ T }: { T: IntroText }) {
  const { locale } = useI18n();
  const [pace, setPace] = useState<(typeof PACE)[number]>(5);
  const [target, setTarget] = useState(1);
  const total = LETTERS * (target + 1);
  const days = Math.ceil(total / pace);
  const end = new Date();
  end.setDate(end.getDate() + days - 1);
  const iso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
  const ja = locale === "ja";
  return (
    <section className="jh-panel is-red" aria-labelledby="im-goal-title" data-testid="intro-goal">
      <div>
        <h2 id="im-goal-title" className="jh-serif jh-h2 is-big">
          {T.goalTitle}
        </h2>
        <p className="im-goal-label">{T.goalPace}</p>
        <div className="jh-chips is-levels" role="group" aria-label={T.goalPace}>
          {PACE.map((n) => (
            <button key={n} type="button" aria-pressed={n === pace} onClick={() => setPace(n)} data-testid={`intro-pace-${n}`}>
              {fill(T.letters, { n })}
            </button>
          ))}
        </div>
        <p className="im-goal-label">{T.goalTarget}</p>
        <div className="jh-chips is-levels" role="group" aria-label={T.goalTarget}>
          {T.targets.map((name, i) => (
            <button key={name} type="button" aria-pressed={i === target} onClick={() => setTarget(i)} data-testid={`intro-target-${i}`}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="jh-promise" aria-live="polite">
        <span>{fill(T.goalBy, { n: total })}</span>
        <p className="jh-serif km-date" data-testid="intro-date" data-days={days}>
          {end.toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" })}
        </p>
        <p className="km-date-note im-goal-note">
          {fill(T.goalDays, { n: days })} <Link href="/course/jft">{ja ? COURSE_LABEL_JFT_JA : COURSE_LABEL_JFT}</Link> {T.goalOr} <Link href={prepHref(5)}>{ja ? COURSE_LABEL_JLPT_JA : COURSE_LABEL_JLPT} N5</Link>
          {T.goalEnd}
        </p>
        <Link href={`/planner?${new URLSearchParams({ tab: "buat", level: "5", exam: iso })}`} className="jh-btn is-black" data-testid="intro-plan">
          {T.plan}
        </Link>
      </div>
    </section>
  );
}
