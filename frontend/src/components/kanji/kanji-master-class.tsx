"use client";

/**
 * Kanji Master Class (/kanji), docs/112. Desain disetujui user 2026-12-25, identitasnya sama dengan beranda, /course/jlpt, dan
 * /course/jft: panel masuk Smart Classroom, satu akar banyak kanji, berita yang makin terbaca, contoh belajar dan latihan
 * (kanji-master-room.tsx), kanji yang perlu diulang, dan hitungan tanggal selesai. Papan hijau hanya di panel masuk (user).
 * Pelajaran berikutnya, kanji yang perlu diulang, dan sisa kanji dari data siswa. Teks di kanji-master-text.ts.
 */
import { SourceLink } from "@/components/sources/source-link";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { fill } from "@/components/course/jlpt-text";
import { PROGRAMS_HREF, PROGRAM_CRUMB } from "@/lib/course-labels";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { KANJI_MASTER_CLASS, SMART_CLASSROOM } from "@/lib/brand-assets";
import { classFrontHref } from "@/lib/practice-links";
import { MEETING_SIZE, readKanjiLevel, readLastModule, useKanjiList, useKanjiModule, useKanjiModules, useKanjiOverview } from "./kanji-eco-data";
import { KANJI_LEVELS_ASC, KANJI_UP_TO, NEWS_RUNS, newsReadable, ROOTS } from "./kanji-master-data";
import { KanjiMasterRoom } from "./kanji-master-room";
import { KANJI_MASTER_TEXT, type KanjiMasterText } from "./kanji-master-text";
import { AnimatedStrokes, StrokePaths, useStrokes } from "./kanji-strokes";
import "@/components/course/course-hub.css";
import "./kanji-master.css";

const roomHref = (p: Record<string, string | number>) => `/kanji/learn?${new URLSearchParams(Object.entries({ room: "board", ...p }).map(([a, b]) => [a, String(b)]))}`;
const frontHref = (p: Record<string, string | number> = {}) => classFrontHref("/kanji/learn", p);

type Lesson = { module: number; meeting: number; chars: { char: string; done: boolean }[]; started: boolean };

/** Pertemuan yang sedang dipelajari: modul terakhir dibuka bila belum tamat, kalau tidak modul pertama yang belum tamat. */
function useCurrentLesson() {
  const mods = useKanjiModules();
  const [last, setLast] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- penyimpanan perangkat baru bisa dibaca setelah tampil
    setLast(readLastModule());
  }, []);
  const open = mods?.data?.modules.filter((m) => m.mastered < m.size) ?? [];
  const target = open.find((m) => m.number === last) ?? open[0] ?? null;
  const detail = useKanjiModule(target?.number ?? null);
  const items = detail?.data?.items;
  const lesson = useMemo<Lesson | null>(() => {
    if (!items || !target) return null;
    const at = Math.floor(Math.max(0, items.findIndex((c) => c.status !== "mastered")) / MEETING_SIZE);
    return {
      module: target.number,
      meeting: at + 1,
      chars: items.slice(at * MEETING_SIZE, (at + 1) * MEETING_SIZE).map((c) => ({ char: c.character, done: c.status === "mastered" })),
      started: target.number > 1 || items.some((c) => c.status !== "not_started"),
    };
  }, [items, target]);
  return { lesson, failed: !!(mods?.error || detail?.error), finished: !!mods?.data?.modules.length && !open.length };
}

export function KanjiMasterClass() {
  const { locale } = useI18n();
  const T = KANJI_MASTER_TEXT[locale];
  const current = useCurrentLesson();
  return (
    <div className="jh" data-testid="kanji-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback={PROGRAMS_HREF} />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{KANJI_MASTER_CLASS}</strong>
        </nav>
      </div>
      <section aria-labelledby="km-title">
        <div className="jh-hero km-hero">
          <div>
            <h1 id="km-title" className="jh-serif">
              <span>{T.title[0]}</span> <span>{T.title[1]}</span>
            </h1>
            <p className="km-title-ja" lang="ja">
              漢字マスタークラス
            </p>
          </div>
          <p>{T.lead}</p>
        </div>
        <Door T={T} {...current} />
      </section>
      <Roots T={T} />
      <News T={T} />
      <KanjiMasterRoom T={T} />
      <Review T={T} {...current} />
      <Goal T={T} />
    </div>
  );
}

type Current = ReturnType<typeof useCurrentLesson>;

/** Panel masuk Smart Classroom (diminta user): satu-satunya papan hijau di halaman ini. */
function Door({ T, lesson, failed, finished }: Current & { T: KanjiMasterText }) {
  const todo = lesson?.chars.filter((c) => !c.done) ?? [];
  const line = lesson ? fill(T.lesson, { m: String(lesson.module).padStart(2, "0"), p: lesson.meeting }) : null;
  return (
    <div className="avr-chalk km-door" data-testid="kanji-door">
      <div>
        <h2 className="jh-serif">{SMART_CLASSROOM}</h2>
        <p>{T.doorBody}</p>
        <div className="km-door-go">
          <Link href={lesson && todo[0] ? frontHref({ module: lesson.module, char: todo[0].char }) : frontHref()} className="jh-btn is-red" data-testid="kanji-enter-room">
            {T.enter} <ArrowRight aria-hidden />
          </Link>
          <a href="#ruang">{T.look}</a>
        </div>
      </div>
      <div className="km-next" data-testid="kanji-next-lesson">
        {finished ? (
          <p>{T.allDone}</p>
        ) : failed ? (
          <p role="alert">{T.failed}</p>
        ) : lesson && line ? (
          <>
            <p>
              <b>{lesson.started ? T.next : T.first}</b>
              <br />
              {line} {todo.length < lesson.chars.length ? fill(T.left, { n: todo.length }) : T.startFrom}
            </p>
            <div className="km-next-tiles">
              {todo.slice(0, 4).map((c) => (
                <Link key={c.char} href={roomHref({ module: lesson.module, char: c.char })} aria-label={fill(T.open, { c: c.char })} lang="ja">
                  {c.char}
                </Link>
              ))}
            </div>
          </>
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

function Roots({ T }: { T: KanjiMasterText }) {
  const [at, setAt] = useState({ root: 0, kanji: 2, play: 0 });
  const root = ROOTS[at.root];
  const text = T.roots[at.root];
  const picked = root.kanji[at.kanji];
  const [, title, origin, wordMeaning] = text.kanji[at.kanji];
  const strokes = useStrokes(root.kanji.map((x) => x.char));
  const paint = (k: (typeof root.kanji)[number]) => (i: number) => (i >= k.strokes[0] && i < k.strokes[1] ? root.color : "#111");
  return (
    <section className="km-roots" aria-labelledby="km-roots-title">
      <h2 id="km-roots-title" className="jh-serif jh-h2">
        {T.rootsTitle}
      </h2>
      <div className="km-root-tabs" role="group" aria-label={T.pickRoot}>
        {ROOTS.map((x, i) => (
          <button key={x.char} type="button" aria-pressed={i === at.root} onClick={() => setAt({ root: i, kanji: i ? 1 : 2, play: at.play + 1 })} data-testid={`kanji-root-${x.char}`}>
            <span lang="ja">{x.char}</span>
            {T.roots[i].name !== x.char && <span>{T.roots[i].name}</span>}
          </button>
        ))}
      </div>
      <ol className="km-family" aria-label={T.sameRoot}>
        {root.kanji.map((x, i) => (
          <li key={x.char}>
            <button type="button" aria-pressed={i === at.kanji} aria-label={`${x.char}, ${text.kanji[i][0]}`} onClick={() => setAt({ ...at, kanji: i, play: at.play + 1 })}>
              <svg viewBox="4 4 101 101" aria-hidden>
                <StrokePaths paths={strokes[x.char]} color={paint(x)} width={5.4} />
              </svg>
              <b>{text.kanji[i][0]}</b>
              {/* Tempatnya tetap ada selama goresan dimuat, supaya barisnya tidak bergeser */}
              <small>{strokes[x.char] ? fill(T.strokes, { n: strokes[x.char]!.length }) : "\u00a0"}</small>
            </button>
          </li>
        ))}
      </ol>
      <div className="km-detail">
        <div className="km-square">
          {strokes[picked.char] === null ? (
            <p>{T.noStrokes}</p>
          ) : (
            <AnimatedStrokes key={`${picked.char}${at.play}`} paths={strokes[picked.char]} label={fill(T.strokeOrder, { c: picked.char })} color={paint(picked)} grid />
          )}
        </div>
        <div aria-live="polite" data-testid="kanji-root-detail">
          <h3 className="jh-serif">{title}</h3>
          <p>{origin}</p>
          <dl>
            <div>
              <dt>{T.reading}</dt>
              <dd lang="ja">
                <b>{picked.reading}</b>
              </dd>
            </div>
            <div>
              <dt>{T.usedIn}</dt>
              <dd>
                <b lang="ja">
                  {picked.word}（{picked.wordReading}）
                </b>{" "}
                {wordMeaning}
              </dd>
            </div>
            <div>
              <dt>Level</dt>
              <dd>
                <b>N{picked.level}</b>
              </dd>
            </div>
          </dl>
          <div className="jh-row">
            <button type="button" className="jh-btn km-btn" onClick={() => setAt({ ...at, play: at.play + 1 })}>
              {T.replay}
            </button>
            <Link href={roomHref({ char: picked.char })} className="jh-btn km-btn" data-testid="kanji-root-study">
              {fill(T.study, { c: picked.char })}
            </Link>
          </div>
        </div>
      </div>
      <p className="jh-source">
        {T.rootsNote} <SourceLink to="wiktionary" />
      </p>
    </section>
  );
}

function News({ T }: { T: KanjiMasterText }) {
  const { locale } = useI18n();
  const [level, setLevel] = useState(3);
  return (
    <section className="jh-panel is-cream km-news" aria-labelledby="km-news-title">
      <div className="jh-head">
        <h2 id="km-news-title" className="jh-serif jh-h2">
          {T.newsTitle}
        </h2>
        <p>{T.newsBody}</p>
      </div>
      <div className="km-news-body">
        <div className="km-news-levels" role="group" aria-label={T.pickLevel}>
          {KANJI_LEVELS_ASC.map((n) => (
            <button key={n} type="button" aria-pressed={n === level} onClick={() => setLevel(n)} data-testid={`kanji-news-${n}`}>
              <b>N{n}</b>
              <small>{fill(T.count, { n: KANJI_UP_TO[n].toLocaleString(INTL_LOCALE[locale]) })}</small>
              <b>{newsReadable(n)}%</b>
              <span className="jh-bar" aria-hidden>
                <i style={{ width: `${newsReadable(n)}%` }} />
              </span>
            </button>
          ))}
        </div>
        <div className="km-paper">
          <p className="km-article" lang="ja">
            {NEWS_RUNS.map((x, i) =>
              x.level !== null && x.level < level ? (
                <span key={i} className="is-hidden" aria-hidden>
                  {x.text}
                </span>
              ) : (
                <span key={i}>{x.text}</span>
              ),
            )}
          </p>
          <div className="km-paper-foot">
            <p aria-live="polite">
              <b>{fill(T.readable, { p: newsReadable(level) })}</b> {T.news[level]}
            </p>
            <Link href={frontHref({ level })} className="jh-btn is-black km-btn" data-testid="kanji-news-enter">
              {fill(T.enterLevel, { n: level })}
            </Link>
          </div>
        </div>
      </div>
      <p className="jh-source">
        {T.newsNote} <SourceLink to="berita-200131" />
      </p>
    </section>
  );
}

/** Jumlah kartu per sesi flashcard di kelas (GET /kanji-library/study). */
const SESSION_CARDS = 20;

function Review({ T, lesson, failed, finished }: Current & { T: KanjiMasterText }) {
  const overview = useKanjiOverview();
  // Flashcard di kelas berjalan per level, jadi dimulai dari level termudah yang punya kanji untuk diulang.
  const rows = (overview?.data?.levels ?? []).filter((x) => x.level >= 1 && x.review > 0).sort((a, b) => b.level - a.level);
  const total = rows.reduce((s, x) => s + x.review, 0);
  const start = rows[0] ?? null;
  const due = useKanjiList(start ? `level=${start.level}&status=review&page_size=${MEETING_SIZE}` : null);
  const next = lesson?.chars.find((c) => !c.done);
  const done = lesson?.chars.filter((c) => c.done).length ?? 0;
  return (
    <section className="jh-panel is-blue" aria-labelledby="km-review-title" data-testid="kanji-review">
      <div className="jh-head">
        <h2 id="km-review-title" className="jh-serif jh-h2">
          {T.reviewTitle}
        </h2>
        <p>{T.reviewBody}</p>
      </div>
      <div className="jh-two km-review">
        <div data-testid="kanji-current">
          <h3>{T.current}</h3>
          {lesson ? (
            <>
              <p>
                {fill(T.lesson, { m: String(lesson.module).padStart(2, "0"), p: lesson.meeting })} <b>{fill(T.doneOf, { a: done, n: lesson.chars.length })}</b>
              </p>
              <div className="km-ten">
                {lesson.chars.map((c) => {
                  const state = c.done ? "done" : c === next ? "next" : "todo";
                  return (
                    <Link key={c.char} href={roomHref({ module: lesson.module, char: c.char })} className={`is-${state}`} aria-label={`${c.char}, ${T.state[state]}`} lang="ja">
                      {c.char}
                    </Link>
                  );
                })}
              </div>
            </>
          ) : (
            <p>{finished ? T.allDone : failed ? T.failed : "…"}</p>
          )}
          <Link href={lesson && next ? frontHref({ module: lesson.module, char: next.char }) : frontHref()} className="jh-btn is-black km-btn">
            {T.resume}
          </Link>
        </div>
        <div data-testid="kanji-due">
          <h3>{T.due}</h3>
          {start ? (
            <>
              <p>
                <b>{fill(T.dueCount, { n: total })}.</b> {fill(T.dueFrom, { l: start.level })}
              </p>
              <div className="km-ten">
                {(due?.data?.items ?? []).map((c) => (
                  <Link key={c.character} href={roomHref({ char: c.character })} aria-label={fill(T.open, { c: c.character })} lang="ja">
                    {c.character}
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <p>{overview?.data ? T.dueNone : overview?.error ? T.failed : "…"}</p>
          )}
          <Link href={roomHref({ room: "practice", drill: "flashcard", ...(start ? { level: start.level, source: "due" } : { source: "new" }) })} className="jh-btn is-black km-btn" data-testid="kanji-due-go">
            {start ? fill(T.dueGo, { n: Math.min(start.review, SESSION_CARDS) }) : T.dueNew}
          </Link>
        </div>
      </div>
    </section>
  );
}

const PACES = [5, 10, 20] as const;

function Goal({ T }: { T: KanjiMasterText }) {
  const { locale } = useI18n();
  const overview = useKanjiOverview();
  const [target, setTarget] = useState<number | null>(null);
  const [pace, setPace] = useState<(typeof PACES)[number]>(10);
  const [saved, setSaved] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- level tersimpan dibaca setelah tampil
    setSaved(readKanjiLevel(false));
  }, []);
  const level = target ?? saved ?? 4;
  const mastered = (overview?.data?.levels ?? []).filter((x) => x.level >= level && x.level <= 5).reduce((s, x) => s + x.mastered, 0);
  const left = KANJI_UP_TO[level] - mastered;
  const days = Math.ceil(left / pace);
  const end = new Date();
  end.setDate(end.getDate() + days - 1);
  const iso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
  const num = (n: number) => n.toLocaleString(INTL_LOCALE[locale]);
  return (
    <section className="jh-panel is-red" aria-labelledby="km-goal-title" data-testid="kanji-goal">
      <div>
        <h2 id="km-goal-title" className="jh-serif jh-h2 is-big">
          {T.goalTitle}
        </h2>
        <p>{T.goalBody}</p>
        <div className="jh-chips is-levels" role="group" aria-label={T.target}>
          {KANJI_LEVELS_ASC.map((n) => (
            <button key={n} type="button" aria-pressed={n === level} onClick={() => setTarget(n)}>
              N{n}
            </button>
          ))}
        </div>
        <div className="jh-chips is-levels" role="group" aria-label={T.pace}>
          {PACES.map((n) => (
            <button key={n} type="button" aria-pressed={n === pace} onClick={() => setPace(n)}>
              {fill(T.perDay, { n })}
            </button>
          ))}
        </div>
      </div>
      <div className="jh-promise" aria-live="polite">
        {left > 0 ? (
          <>
            <span>{fill(T.finish, { n: num(left), l: level })}</span>
            <p className="jh-serif km-date" data-testid="kanji-finish-date">
              {end.toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" })}
            </p>
            <p className="km-date-note">
              {fill(T.days, { n: num(days) })} {T.paceNote[pace]}
            </p>
            <Link href={`/planner?${new URLSearchParams({ tab: "buat", level: String(level), exam: iso })}`} className="jh-btn is-black" data-testid="kanji-plan">
              {T.plan}
            </Link>
            <small>{T.planNote}</small>
          </>
        ) : (
          <>
            <b>{fill(T.finished, { l: level })}</b>
            <p className="km-date-note">{T.finishedSub}</p>
          </>
        )}
      </div>
    </section>
  );
}

