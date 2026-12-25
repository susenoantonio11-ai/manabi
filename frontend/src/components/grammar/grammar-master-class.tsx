"use client";

/**
 * Grammar Master Class (/grammar), docs/113. Desain disetujui user 2026-12-25, identitasnya sama dengan Kanji Master Class:
 * panel masuk Smart Classroom (satu-satunya papan hijau), satu bentuk banyak kalimat, satu maksud lima cara bicara, contoh
 * belajar dan latihan (grammar-master-room.tsx), pola yang perlu diulang, dan hitungan tanggal selesai.
 * Pelajaran berikutnya, pola yang perlu diulang, dan sisa pola dari data siswa. Teks di grammar-master-text.ts.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { fill } from "@/components/course/jlpt-text";
import { PROGRAMS_HREF, PROGRAM_CRUMB } from "@/lib/course-labels";
import { GRAMMAR_MASTER_CLASS, SMART_CLASSROOM } from "@/lib/brand-assets";
import type { GrammarItem } from "@/lib/grammar-schemas";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { classFrontHref } from "@/lib/practice-links";
import { groupByCategory, isDue, isUnderstood, readGrammarLevel, useGrammarDetail, useGrammarPoints } from "./grammar-eco-data";
import { FORMS, LEVELS_ASC, PATTERNS_UP_TO, REASONS, VERBS } from "./grammar-master-data";
import { GrammarMasterRoom } from "./grammar-master-room";
import { GRAMMAR_MASTER_TEXT, type GrammarMasterText } from "./grammar-master-text";
import "@/components/course/course-hub.css";
import "@/components/kanji/kanji-master.css";
import "./grammar-master.css";

const roomHref = (p: Record<string, string | number>) => `/grammar/learn?${new URLSearchParams(Object.entries({ room: "board", ...p }).map(([a, b]) => [a, String(b)]))}`;
const frontHref = (p: Record<string, string | number> = {}) => classFrontHref("/grammar/learn", p);
const pointHref = (g: GrammarItem) => roomHref({ level: g.jlpt_level, point: g.id });

type Lesson = { level: number; group: { index: number; name: string; items: GrammarItem[] }; next: GrammarItem };

/** Modul yang sedang dipelajari: level tersimpan bila belum tamat, kalau tidak level termudah yang masih punya pola baru. */
function currentLesson(items: GrammarItem[], saved: number | null): Lesson | null {
  const open = (l: number) => items.some((g) => g.jlpt_level === l && !isUnderstood(g));
  const level = saved && open(saved) ? saved : LEVELS_ASC.find(open);
  if (!level) return null;
  for (const group of groupByCategory(items.filter((g) => g.jlpt_level === level))) {
    const next = group.items.find((g) => !isUnderstood(g));
    if (next) return { level, group, next };
  }
  return null;
}

function useLessons() {
  const points = useGrammarPoints("");
  const [saved, setSaved] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- penyimpanan perangkat baru bisa dibaca setelah tampil
    setSaved(readGrammarLevel(false));
  }, []);
  const lesson = currentLesson(points?.items ?? [], saved);
  return { items: points && !points.error ? points.items : null, failed: !!points?.error, lesson, saved };
}
type Lessons = ReturnType<typeof useLessons>;

export function GrammarMasterClass() {
  const { locale } = useI18n();
  const T = GRAMMAR_MASTER_TEXT[locale];
  const lessons = useLessons();
  const gap = locale === "ja" ? "" : " ";
  return (
    <div className="jh" data-testid="grammar-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback={PROGRAMS_HREF} />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{GRAMMAR_MASTER_CLASS}</strong>
        </nav>
      </div>
      <section aria-labelledby="gm-title">
        <div className="jh-hero km-hero">
          <div>
            <h1 id="gm-title" className="jh-serif">
              <span>{T.title[0]}</span> <span>{T.title[1]}</span>
            </h1>
            <p className="km-title-ja" lang="ja">
              文法マスタークラス
            </p>
          </div>
          <p>
            {T.lead[0]}
            {gap}
            <span lang="ja">書く</span>
            {gap}
            {T.lead[1]}
            {gap}
            <span lang="ja">書いて</span>
            {T.lead[2]}
          </p>
        </div>
        <Door T={T} {...lessons} />
      </section>
      <Forms T={T} />
      <Reasons T={T} />
      <GrammarMasterRoom T={T} />
      <Review T={T} {...lessons} />
      <Goal T={T} {...lessons} />
    </div>
  );
}

/** Kenapa belum ada pelajaran: gagal dimuat, belum ada pola sama sekali, atau semuanya sudah dipahami. */
const reason = (T: GrammarMasterText, { items, failed }: Pick<Lessons, "items" | "failed">) => (failed ? T.failed : !items ? "…" : items.length ? T.allDone : T.noPatterns);

function Door({ T, items, failed, lesson }: Lessons & { T: GrammarMasterText }) {
  const todo = lesson?.group.items.filter((g) => !isUnderstood(g)) ?? [];
  const started = !!items?.some((g) => g.state.status !== "new");
  const partly = !!lesson && todo.length < lesson.group.items.length;
  return (
    <div className="avr-chalk km-door" data-testid="grammar-door">
      <div>
        <h2 className="jh-serif">{SMART_CLASSROOM}</h2>
        <p>{T.doorBody}</p>
        <div className="km-door-go">
          <Link href={lesson ? frontHref({ level: lesson.next.jlpt_level, point: lesson.next.id }) : frontHref()} className="jh-btn is-red" data-testid="grammar-enter-room">
            {T.enter} <ArrowRight aria-hidden />
          </Link>
          <a href="#ruang">{T.look}</a>
        </div>
      </div>
      <div className="km-next gm-next" data-testid="grammar-next-lesson">
        {lesson ? (
          <>
            <p>
              <b>{started ? T.next : T.first}</b>
              <br />
              {fill(partly ? T.left : T.startFrom, { l: lesson.level, n: todo.length })}
            </p>
            <div className="km-next-tiles">
              {todo.slice(0, 3).map((g) => (
                <Link key={g.id} href={pointHref(g)} aria-label={fill(T.open, { c: g.pattern })} lang="ja" data-testid="grammar-next-tile">
                  {g.pattern}
                </Link>
              ))}
              <Link href={roomHref({ room: "practice", level: lesson.level, point: lesson.next.id })}>{T.practice}</Link>
            </div>
          </>
        ) : items || failed ? (
          <p role={failed ? "alert" : undefined}>{reason(T, { items, failed })}</p>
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

function Forms({ T }: { T: GrammarMasterText }) {
  const { locale } = useI18n();
  const [at, setAt] = useState({ verb: 2, form: 0, pattern: 2 });
  const verb = VERBS[at.verb];
  const form = FORMS[at.form];
  const shown = verb[form.key];
  const stem = (cut?: boolean) => (cut ? shown.slice(0, -1) : shown);
  const picked = form.patterns[at.pattern];
  const [, sentence, use] = T.forms[at.form].patterns[at.pattern];
  const paint = { background: form.color };
  return (
    <section className="gm-forms" aria-labelledby="gm-forms-title">
      <div className="jh-head">
        <h2 id="gm-forms-title" className="jh-serif jh-h2">
          {T.formTitle}
        </h2>
        <p>{T.formBody}</p>
      </div>
      <div className="gm-verbs" role="group" aria-label={T.pickVerb}>
        {VERBS.map((v, i) => (
          <button key={v.dict} type="button" aria-pressed={i === at.verb} onClick={() => setAt({ ...at, verb: i })} data-testid={`grammar-verb-${i}`}>
            <b lang="ja">{v.dict}</b>
            {/* する tidak punya kanji, jadi cara bacanya tidak perlu diulang di versi Jepang */}
            {T.verbs[i].name !== v.dict && <span>{T.verbs[i].name}</span>}
          </button>
        ))}
      </div>
      <div className="km-root-tabs gm-form-tabs" role="group" aria-label={T.pickForm}>
        {FORMS.map((f, i) => (
          <button key={f.key} type="button" aria-pressed={i === at.form} onClick={() => setAt({ ...at, form: i, pattern: 0 })} data-testid={`grammar-form-${f.key}`}>
            <mark lang="ja" style={{ background: f.color }}>
              {verb[f.key]}
              {f.key === "masu" && "ます"}
            </mark>
            <span>{T.forms[i].name}</span>
          </button>
        ))}
      </div>
      <ol className="km-family gm-patterns" aria-label={T.sameForm}>
        {form.patterns.map((p, i) => (
          <li key={p.end}>
            <button type="button" aria-pressed={i === at.pattern} onClick={() => setAt({ ...at, pattern: i })} data-testid={`grammar-pattern-${i}`}>
              <span lang="ja">
                <mark style={paint}>{stem(p.cut)}</mark>
                <span>{p.end}</span>
              </span>
              <b>{T.forms[at.form].patterns[i][0]}</b>
            </button>
          </li>
        ))}
      </ol>
      <div className="gm-detail">
        <div className="gm-change" role="img" aria-label={fill(T.becomes, { a: verb.dict, b: shown })}>
          <span lang="ja">{verb.dict}</span>
          <ArrowDown aria-hidden />
          <mark lang="ja" style={paint}>
            {shown}
          </mark>
        </div>
        <div aria-live="polite" data-testid="grammar-form-detail">
          <p className="gm-sentence" lang="ja">
            {verb.object}
            <mark style={paint}>{stem(picked.cut)}</mark>
            {picked.end}
            {picked.tail}。
          </p>
          {locale !== "ja" && <p className="gm-translation">{fill(sentence, T.verbs[at.verb].parts)}</p>}
          <p className="gm-use">{use}</p>
          <dl>
            <div>
              <dt>{T.formula}</dt>
              <dd lang="ja">{picked.formula}</dd>
            </div>
            <div>
              <dt>Level</dt>
              <dd>N{picked.level}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}

function Reasons({ T }: { T: GrammarMasterText }) {
  const [level, setLevel] = useState(3);
  const r = REASONS[level];
  const [use, sentence, note] = T.reasons[level];
  return (
    <section className="jh-panel is-cream gm-reasons" aria-labelledby="gm-reasons-title">
      <div className="jh-head">
        <h2 id="gm-reasons-title" className="jh-serif jh-h2">
          {T.levelTitle}
        </h2>
        <p>{T.levelBody}</p>
      </div>
      <div className="km-news-body">
        <div className="km-news-levels gm-levels" role="group" aria-label={T.pickLevel}>
          {LEVELS_ASC.map((n) => (
            <button key={n} type="button" aria-pressed={n === level} onClick={() => setLevel(n)} data-testid={`grammar-reason-${n}`}>
              <b>N{n}</b>
              <b lang="ja">{REASONS[n].pattern}</b>
              <small>{T.reasons[n][0]}</small>
            </button>
          ))}
        </div>
        <div className="km-paper">
          <div aria-live="polite" data-testid="grammar-reason-detail">
            <p>{fill(T.usedFor, { a: use })}</p>
            <p className="gm-reason" lang="ja">
              {r.before}
              <mark>{r.mark}</mark>
              {r.after}
            </p>
            <p lang="ja">{r.kana}</p>
            {sentence && <p className="gm-translation">{sentence}</p>}
          </div>
          <div className="km-paper-foot">
            <p>{note}</p>
            <Link href={frontHref({ level })} className="jh-btn is-black km-btn" data-testid="grammar-reason-enter">
              {fill(T.enterLevel, { n: level })}
            </Link>
          </div>
        </div>
      </div>
      <p className="jh-source">{T.levelNote}</p>
    </section>
  );
}

/** Baris yang tampil di "Sedang dipelajari": pola berikutnya di tengah, sebagian yang sudah dipahami di atasnya. */
const ROWS = 5;
const PAIRS = 2;

function Review({ T, items, failed, lesson }: Lessons & { T: GrammarMasterText }) {
  const due = (items ?? []).filter((g) => isDue(g)).sort((a, b) => (a.state.last_studied_at ?? "").localeCompare(b.state.last_studied_at ?? ""));
  const list = lesson?.group.items ?? [];
  const from = lesson ? Math.max(0, Math.min(list.indexOf(lesson.next) - 2, list.length - ROWS)) : 0;
  return (
    <section className="jh-panel is-blue" aria-labelledby="gm-review-title" data-testid="grammar-review">
      <div className="jh-head">
        <h2 id="gm-review-title" className="jh-serif jh-h2">
          {T.reviewTitle}
        </h2>
        <p>{T.reviewBody}</p>
      </div>
      <div className="jh-two km-review">
        <div data-testid="grammar-current">
          <h3>{T.current}</h3>
          {lesson ? (
            <>
              <p>
                N{lesson.level}, {lesson.group.name || T.otherGroup}. <b>{fill(T.doneOf, { a: list.filter(isUnderstood).length, n: list.length })}</b>
              </p>
              <ul className="gm-rows">
                {list.slice(from, from + ROWS).map((g) => {
                  const state = isUnderstood(g) ? "done" : g === lesson.next ? "next" : "todo";
                  return (
                    <li key={g.id}>
                      <Link href={pointHref(g)} className={`is-${state}`}>
                        <b lang="ja">{g.pattern}</b>
                        <span>{T.state[state]}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p>{reason(T, { items, failed })}</p>
          )}
          <Link href={lesson ? frontHref({ level: lesson.next.jlpt_level, point: lesson.next.id }) : frontHref()} className="jh-btn is-black km-btn">
            {T.resume}
          </Link>
        </div>
        <div data-testid="grammar-due">
          <h3>{T.due}</h3>
          {due.length ? (
            <>
              <p>
                {T.dueBody} <b>{fill(T.dueCount, { n: due.length })}.</b>
              </p>
              <div className="gm-pairs">
                {due.slice(0, PAIRS).map((g) => (
                  <Pair key={g.id} g={g} items={items ?? []} />
                ))}
              </div>
            </>
          ) : (
            <p>{failed ? T.failed : items ? T.dueNone : "…"}</p>
          )}
          <Link
            href={roomHref({ room: "practice", drill: "flashcard", ...(due.length ? { source: "review" } : lesson ? { level: lesson.level } : {}) })}
            className="jh-btn is-black km-btn"
            data-testid="grammar-due-go"
          >
            {due.length ? fill(T.dueGo, { n: due.length }) : T.dueNew}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Pola yang perlu diulang dan pola miripnya. Catatan bedanya hanya tersedia dalam bahasa Indonesia. */
function Pair({ g, items }: { g: GrammarItem; items: GrammarItem[] }) {
  const { locale } = useI18n();
  const { detail } = useGrammarDetail(g.id);
  const like = detail?.data?.similar[0];
  const known = like && items.find((x) => x.pattern === like.pattern);
  const meaning = (x: GrammarItem) => (locale === "id" ? x.meaning_id : x.meaning_en || x.meaning_id);
  const note = like && (locale === "id" ? like.difference_id : known && meaning(known));
  return (
    <div className="gm-pair" data-testid="grammar-pair">
      <Link href={pointHref(g)}>
        <b lang="ja">{g.pattern}</b>
        <span>{meaning(g)}</span>
      </Link>
      {like && (
        <div>
          <b lang="ja">{like.pattern}</b>
          {note && <span>{note}</span>}
        </div>
      )}
    </div>
  );
}

const PACES = [1, 2, 3] as const;

function Goal({ T, items, saved }: Lessons & { T: GrammarMasterText }) {
  const { locale } = useI18n();
  const [target, setTarget] = useState<number | null>(null);
  const [pace, setPace] = useState<(typeof PACES)[number]>(2);
  const level = target ?? saved ?? 4;
  const left = PATTERNS_UP_TO[level] - (items ?? []).filter((g) => g.jlpt_level >= level && isUnderstood(g)).length;
  const days = Math.ceil(left / pace);
  const end = new Date();
  end.setDate(end.getDate() + days - 1);
  const iso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
  const num = (n: number) => n.toLocaleString(INTL_LOCALE[locale]);
  return (
    <section className="jh-panel is-red" aria-labelledby="gm-goal-title" data-testid="grammar-goal">
      <div>
        <h2 id="gm-goal-title" className="jh-serif jh-h2 is-big">
          {T.goalTitle}
        </h2>
        <p>{T.goalBody}</p>
        <div className="jh-chips is-levels" role="group" aria-label={T.target}>
          {LEVELS_ASC.map((n) => (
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
            <p className="jh-serif km-date" data-testid="grammar-finish-date">
              {end.toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" })}
            </p>
            <p className="km-date-note">
              {fill(T.days, { n: num(days) })} {T.estimate}
            </p>
            <Link href={`/planner?${new URLSearchParams({ tab: "buat", level: String(level), exam: iso })}`} className="jh-btn is-black" data-testid="grammar-plan">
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
