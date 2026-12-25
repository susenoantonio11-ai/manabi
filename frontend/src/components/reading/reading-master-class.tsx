"use client";

/**
 * Reading Master Class (/practice/reading), docs/115. Desain dan namanya disetujui user 2026-12-25, identitasnya sama dengan
 * Kanji, Grammar, dan Vocabulary Master Class: panel masuk Smart Classroom (satu-satunya papan hijau), satu kalimat yang
 * keterangannya bisa dilepas, lima kertas dengan jawaban di satu baris, contoh belajar dan latihan (reading-master-room.tsx),
 * berita Jepang asli dan kata tersimpan milik siswa, dan hitungan jumlah huruf. Teks di reading-master-text.ts.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Plus } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassBackButton } from "@/components/class/class-shell";
import { fill } from "@/components/course/jlpt-text";
import { meaningOf } from "@/components/vocab/vocab-class-data";
import { PROGRAMS_HREF, PROGRAM_CRUMB } from "@/lib/course-labels";
import { api } from "@/lib/api";
import { READING_MASTER_CLASS, SMART_CLASSROOM } from "@/lib/brand-assets";
import { DOKKAI_NEWS } from "@/lib/dokkai-news";
import { useReadProgress } from "@/lib/dokkai-read-progress";
import { INTL_LOCALE, useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { wordListSchema, type VocabWord } from "@/lib/vocab-schemas";
import { BridgeScene } from "./bridge-scene";
import { pad, useNextReading, useSpeed } from "./reading-class-data";
import { letters, plain, say, translate, type ReadingLesson } from "./reading-lessons";
import { PAPERS, PARTS, sentenceJa, sentenceTr, type PartId, type Piece } from "./reading-master-data";
import { ReadingMasterRoom } from "./reading-master-room";
import { READING_MASTER_TEXT, type ReadingMasterText } from "./reading-master-text";
import "@/components/course/course-hub.css";
import "@/components/kanji/kanji-master.css";
import "@/components/grammar/grammar-master.css";
import "@/components/vocab/vocab-master.css";
import "./reading-master.css";

const roomHref = (p: Record<string, string | number> = {}) => `/practice/reading/class?${new URLSearchParams(Object.entries({ room: "board", ...p }).map(([a, b]) => [a, String(b)]))}`;
const lessonHref = (l: ReadingLesson) => roomHref({ level: l.level, lesson: l.id });

export function ReadingMasterClass() {
  const { locale } = useI18n();
  const T = READING_MASTER_TEXT[locale];
  const next = useNextReading();
  return (
    <div className="jh" data-testid="reading-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback={PROGRAMS_HREF} />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{READING_MASTER_CLASS}</strong>
        </nav>
      </div>
      <section aria-labelledby="rm-title">
        <div className="jh-hero km-hero">
          <div>
            <h1 id="rm-title" className="jh-serif">
              <span>{T.title[0]}</span> <span>{T.title[1]}</span>
            </h1>
            <p className="km-title-ja" lang="ja">
              読解マスタークラス
            </p>
          </div>
          <p>{T.lead}</p>
        </div>
        <Door T={T} next={next} />
      </section>
      <Core T={T} locale={locale} />
      <Papers T={T} locale={locale} />
      <ReadingMasterRoom T={T} locale={locale} />
      <News T={T} locale={locale} />
      <Goal T={T} locale={locale} level={next?.level ?? null} />
    </div>
  );
}

function Door({ T, next }: { T: ReadingMasterText; next: ReturnType<typeof useNextReading> }) {
  const lesson = next?.next;
  return (
    <div className="avr-chalk km-door" data-testid="reading-door">
      <div>
        <h2 className="jh-serif">{SMART_CLASSROOM}</h2>
        <p>{T.doorBody}</p>
        <div className="km-door-go">
          <Link href={lesson ? lessonHref(lesson) : roomHref()} className="jh-btn is-red" data-testid="reading-enter-room">
            {T.enter} <ArrowRight aria-hidden />
          </Link>
          <a href="#ruang">{T.look}</a>
        </div>
      </div>
      <div className="km-next gm-next" data-testid="reading-next-lesson">
        {lesson ? (
          <>
            <p>
              <b>{next.started ? T.next : T.first}</b>
              <br />
              {fill(next.started ? T.nextLine : T.firstLine, { l: lesson.level, s: pad(lesson.number) })}
            </p>
            <div className="km-next-tiles">
              {lesson.words.map(([word]) => (
                <Link key={word} href={lessonHref(lesson)} aria-label={fill(T.openWord, { c: word })} lang="ja" data-testid="reading-next-tile">
                  {word}
                </Link>
              ))}
            </div>
          </>
        ) : next ? (
          <p>{T.allDone}</p>
        ) : (
          <div className="km-next-tiles" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const ALL = PARTS.map((p) => p.id);
const colorOf = (id: PartId) => PARTS.find((p) => p.id === id)!.color;
const Pieces = ({ list }: { list: Piece[] }) =>
  list.map((x, i) =>
    x.part ? (
      <mark key={x.part} style={{ background: colorOf(x.part) }}>
        {x.text}
      </mark>
    ) : x.core ? (
      <u key={i}>{x.text}</u>
    ) : (
      x.text
    ),
  );

function Core({ T, locale }: { T: ReadingMasterText; locale: AuthLocale }) {
  const [on, setOn] = useState<PartId[]>(ALL);
  const ja = sentenceJa(on);
  const tr = locale === "ja" ? null : sentenceTr(on, locale === "id" ? 0 : 1);
  const text = (list: Piece[]) => list.map((x) => x.text).join("");
  const full = on.length === ALL.length;
  return (
    <section className="gm-forms" aria-labelledby="rm-core-title" data-testid="reading-core">
      <div className="jh-head">
        <h2 id="rm-core-title" className="jh-serif jh-h2">
          {T.coreTitle}
        </h2>
        <p>{T.coreBody}</p>
      </div>
      <div className="gm-verbs rm-parts" role="group" aria-label={T.coreGroup}>
        {PARTS.map((p, i) => {
          const picked = on.includes(p.id);
          return (
            <button key={p.id} type="button" aria-pressed={picked} style={picked ? { background: p.color } : undefined} onClick={() => setOn(picked ? on.filter((x) => x !== p.id) : [...on, p.id])} data-testid={`reading-part-${p.id}`}>
              {picked ? <Check aria-hidden /> : <Plus aria-hidden />}
              <span>{T.parts[i]}</span>
            </button>
          );
        })}
      </div>
      <div className="rm-bridge">
        <BridgeScene parts={on} label={fill(T.picture, { a: text(tr ?? ja) })} />
      </div>
      <div className="rm-sentence" aria-live="polite" data-testid="reading-core-sentence">
        <p lang="ja">
          <Pieces list={ja} />
        </p>
        {tr && (
          <p>
            <Pieces list={tr} />
          </p>
        )}
      </div>
      <div className="rm-core-foot">
        <p>
          <b>{fill(T.letterCount, { n: letters(text(ja)) })}</b> {on.length ? T.coreNote : T.coreOnly}
        </p>
        <button type="button" className="jh-btn km-btn" onClick={() => setOn(full ? [] : ALL)} data-testid="reading-core-all">
          {full ? T.keepCore : T.addAll}
        </button>
      </div>
    </section>
  );
}

function Papers({ T, locale }: { T: ReadingMasterText; locale: AuthLocale }) {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | "hint" | null>(null);
  const { lesson, answer, icon } = PAPERS[at];
  const [ask, hint] = T.papers[at];
  const right = picked === answer;
  const line = typeof picked === "number" ? lesson.lines[picked] : null;
  const s = lesson.source;
  return (
    <section className="jh-panel is-cream rm-papers" aria-labelledby="rm-paper-title" data-testid="reading-papers">
      <div className="jh-head">
        <h2 id="rm-paper-title" className="jh-serif jh-h2">
          {T.paperTitle}
        </h2>
        <p>{T.paperBody}</p>
      </div>
      <div className="gm-verbs rm-levels" role="group" aria-label={T.pickPaper}>
        {PAPERS.map((p, i) => (
          <button
            key={p.lesson.id}
            type="button"
            aria-pressed={i === at}
            onClick={() => {
              setAt(i);
              setPicked(null);
            }}
            data-testid={`reading-paper-${p.lesson.level}`}
          >
            <b>{`N${p.lesson.level}`}</b>
            <span>{say(p.lesson.name, locale)}</span>
          </button>
        ))}
      </div>
      <div className="rm-find">
        <div className="rm-ask">
          <div>
            <p>{T.question}</p>
            <p className="jh-serif">{ask}</p>
          </div>
          <div className="rm-verdict" aria-live="polite" data-testid="reading-paper-verdict">
            <p>{line ? (right ? T.rightLine : T.wrongLine) : picked === "hint" ? T.hint : T.pressLine}</p>
            <p>{line ? translate([line[1], line[2]], locale) : picked === "hint" ? hint : T.pressLineSub}</p>
          </div>
          <div className="rm-ask-go">
            <button type="button" className="jh-btn km-btn" onClick={() => setPicked("hint")} data-testid="reading-paper-hint">
              {T.giveHint}
            </button>
            <Link href={lessonHref(lesson)} className="jh-btn is-black km-btn" data-testid="reading-paper-enter">
              {fill(T.enterLevel, { n: lesson.level })}
            </Link>
          </div>
        </div>
        <div className={`rm-paper${s ? " is-news" : ""}`} lang="ja">
          <div>
            <svg viewBox="0 0 120 100" aria-hidden stroke="#111" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round">
              {icon.map(([color, d]) => (
                <path key={d} d={d} fill={color} />
              ))}
            </svg>
            <p>{lesson.title}</p>
          </div>
          {lesson.lines.map(([text], i) => (
            <button key={text} type="button" aria-pressed={i === picked} className={i !== picked ? undefined : right ? "is-yes" : "is-no"} onClick={() => setPicked(i)} data-right={i === answer || undefined} data-testid="reading-paper-line">
              {plain(text)}
            </button>
          ))}
        </div>
      </div>
      <p className="jh-source" data-testid="reading-paper-source">
        {s ? (
          <>
            {T.fromNews}{" "}
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.name}
            </a>
            ,{" "}
            <a href={s.licenseUrl} target="_blank" rel="noopener noreferrer">
              {s.license}
            </a>
            , {T.unchanged}
          </>
        ) : (
          T.byManabi
        )}{" "}
        {T.levelNote}
      </p>
    </section>
  );
}

const SAVED_SHOWN = 5;

/** Kata yang disimpan siswa. null = masih dimuat. */
function useSavedWords() {
  const [state, setState] = useState<{ items: VocabWord[]; total: number; failed: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    api(`/vocab/my?limit=${SAVED_SHOWN}`, wordListSchema)
      .then((r) => alive && setState({ items: r.items, total: r.total, failed: false }))
      .catch(() => alive && setState({ items: [], total: 0, failed: true }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

function News({ T, locale }: { T: ReadingMasterText; locale: AuthLocale }) {
  const { user } = useAuth();
  const read = useReadProgress(user?.id ?? null);
  const words = useSavedWords();
  const [open, setOpen] = useState<string[]>([]);
  const list = DOKKAI_NEWS.map((n) => {
    const e = read[n.id];
    const minutes = Math.min(n.minutes, Math.floor((e?.seconds ?? 0) / 60));
    return { n, minutes, seconds: e?.seconds ?? 0, done: !!e?.done, pct: e?.done ? 100 : Math.min(100, ((e?.seconds ?? 0) / (n.minutes * 60)) * 100) };
  });
  // Yang sedang dibaca dulu, lalu yang belum dibuka, lalu yang sudah selesai
  const rank = (x: (typeof list)[number]) => (x.done ? 2 : x.seconds ? 0 : 1);
  list.sort((a, b) => rank(a) - rank(b));
  const source = DOKKAI_NEWS[0].source;
  return (
    <section className="jh-panel is-blue" aria-labelledby="rm-news-title" data-testid="reading-news">
      <div className="jh-head">
        <h2 id="rm-news-title" className="jh-serif jh-h2">
          {T.newsTitle}
        </h2>
        <p>{T.newsBody}</p>
      </div>
      <div className="jh-two km-review">
        <div>
          <h3>{T.newsList}</h3>
          <p>{T.newsHelp}</p>
          <ul className="gm-rows rm-news">
            {list.map(({ n, minutes, seconds, done, pct }) => (
              <li key={n.id}>
                <Link href={`/practice/reading/library?article=${n.id}`} data-testid="reading-news-item">
                  <b lang="ja">{n.title}</b>
                  <span>{done ? T.finished : seconds ? fill(T.minutesOf, { a: minutes, n: n.minutes }) : fill(T.minutes, { n: n.minutes })}</span>
                  <span className="jh-bar" aria-hidden>
                    <i style={{ width: `${pct}%` }} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href={`/practice/reading/library?article=${list[0].n.id}`} className="jh-btn is-black km-btn" data-testid="reading-news-go">
            {list[0].seconds && !list[0].done ? T.newsResume : T.newsStart}
          </Link>
        </div>
        <div data-testid="reading-saved">
          <h3>{T.saved}</h3>
          {words?.items.length ? (
            <>
              <p>{T.savedHelp}</p>
              <ul className="gm-rows">
                {words.items.map((w) => {
                  const key = w.card_id ?? w.term;
                  const on = open.includes(key);
                  return (
                    <li key={key}>
                      <button type="button" aria-pressed={on} onClick={() => setOpen(on ? open.filter((x) => x !== key) : [...open, key])} data-testid="reading-saved-word">
                        <b lang="ja">{w.term}</b>
                        <span>{on ? `${w.reading ? `${w.reading}, ` : ""}${meaningOf(w, locale) || "…"}` : T.seeMeaning}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <Link href={roomHref({ room: "practice", drill: "flashcard", source: "mine" })} className="jh-btn is-black km-btn" data-testid="reading-saved-go">
                {T.savedGo}
              </Link>
            </>
          ) : (
            <p>{!words ? "…" : words.failed ? T.savedFailed : T.savedNone}</p>
          )}
        </div>
      </div>
      <p className="jh-source">
        {T.newsSource}{" "}
        <a href={source.licenseUrl} target="_blank" rel="noopener noreferrer">
          {source.license}
        </a>
        . {T.newsDevice}
      </p>
    </section>
  );
}

const MINUTES = [5, 10, 20];
const PACES = [100, 200, 300];
const DAYS = 90;
/** Rata-rata panjang satu berita di halaman ini. */
const NEWS_LETTERS = DOKKAI_NEWS.reduce((n, x) => n + x.chars, 0) / DOKKAI_NEWS.length;

function Goal({ T, locale, level }: { T: ReadingMasterText; locale: AuthLocale; level: number | null }) {
  const [speed] = useSpeed();
  const [minutes, setMinutes] = useState(10);
  const [picked, setPicked] = useState<number | null>(null);
  const pace = picked ?? speed?.last ?? 200;
  const total = DAYS * minutes * pace;
  const end = new Date();
  end.setDate(end.getDate() + DAYS - 1);
  const num = (n: number) => n.toLocaleString(INTL_LOCALE[locale]);
  const paces = speed && !PACES.includes(speed.last) ? [...PACES, speed.last] : PACES;
  return (
    <section className="jh-panel is-red" aria-labelledby="rm-goal-title" data-testid="reading-goal">
      <div>
        <h2 id="rm-goal-title" className="jh-serif jh-h2 is-big">
          {T.goalTitle}
        </h2>
        <p className="rm-label">{T.goalMinutes}</p>
        <div className="jh-chips is-levels" role="group" aria-label={T.goalMinutes}>
          {MINUTES.map((n) => (
            <button key={n} type="button" aria-pressed={n === minutes} onClick={() => setMinutes(n)} data-testid={`reading-minutes-${n}`}>
              {fill(T.perDay, { n })}
            </button>
          ))}
        </div>
        <p className="rm-label">{T.goalPace}</p>
        <div className="jh-chips is-levels" role="group" aria-label={T.goalPace}>
          {paces.map((n) => (
            <button key={n} type="button" aria-pressed={n === pace} onClick={() => setPicked(n)} data-testid={`reading-pace-${n}`}>
              {fill(speed?.last === n ? T.myPace : T.perMinute, { n })}
            </button>
          ))}
        </div>
      </div>
      <div className="jh-promise" aria-live="polite">
        <span suppressHydrationWarning>{fill(T.goalLead, { d: end.toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" }) })}</span>
        <p className="jh-serif km-date" data-testid="reading-goal-total">
          {fill(T.perMinute, { n: num(total) })}
        </p>
        <p className="km-date-note">
          {fill(T.goalSame, { n: num(Math.round(total / NEWS_LETTERS)) })} {T.goalUnknown}{" "}
          <Link href={roomHref({ room: "practice", drill: "speed" })} data-testid="reading-goal-measure">
            {T.goalMeasure}
          </Link>
        </p>
        <Link href={`/planner?${new URLSearchParams({ tab: "buat", ...(level ? { level: String(level) } : {}) })}`} className="jh-btn is-black" data-testid="reading-plan">
          {T.plan}
        </Link>
      </div>
    </section>
  );
}
