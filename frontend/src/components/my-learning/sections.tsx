"use client";

/** Bagian My Learning di bawah rapor: hari ini, kemampuan, sebab salah, kartu hadir, ulangan, ujian, dan rak belajar (docs/136). */
import { ArrowRight, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { CARD_KINDS, FLASHCARD_HREF } from "@/lib/flashcard-links";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { addDays, dayOf, daysBetween, EXAM_NAME, formatDay, MISS_KINDS, riser, SUBJECT_JA, weakest, type Attendance, type MissKind, type MyLearningData, type Report } from "@/lib/my-learning";
import { practiceStartHref } from "@/lib/practice-links";
import { prepClassHref, prepPageHref, type PrepAt } from "@/lib/prep-links";
import type { Category } from "@/lib/schemas";
import { clock } from "./attendance-panel";
import { PAPER_TEXT } from "./paper-text";
import { programLabel } from "./report-sheets";
import type { MyLearningText } from "./text";

type Base = { T: MyLearningText; locale: AuthLocale };
const LENGTHS = [10, 25, 45] as const;
/** Menit tiap bagian: kartu, pelajaran, soal. Bagian yang belum ada datanya memberikan menitnya ke bagian berikutnya. */
const SHARE: Record<(typeof LENGTHS)[number], number[]> = { 10: [5, 5], 25: [5, 12, 8], 45: [5, 25, 15] };

/** Tujuan soal dan kelas mengikuti program ujian siswa. */
function goalOf(data: MyLearningData): Omit<PrepAt, "cat"> {
  const jft = !data.programs.some((p) => p.program === "jlpt") && data.programs.some((p) => p.program === "jft");
  const level = Number(data.programs.find((p) => p.program === "jlpt")?.level?.slice(1)) || data.report.target_level || 5;
  return jft ? { exam: "jft", level: 5 } : { exam: "jlpt", level };
}

export function Today({ T, locale, data, today }: Base & { data: MyLearningData; today: string }) {
  const D = T.today;
  const intl = INTL_LOCALE[locale];
  const [minutes, setMinutes] = useState<(typeof LENGTHS)[number]>(25);
  const r = data.report;
  const at = goalOf(data);
  const weak = weakest(r);
  const subject = PAPER_TEXT[locale].subject;
  type Item = { text: string[]; vars: Record<string, string | number>; href: string };
  const questions: Item = weak
    ? { text: D.weak, vars: { x: subject[weak.category] }, href: prepPageHref({ ...at, cat: weak.category }, { amount: "10" }) }
    : { text: D.first, vars: {}, href: prepPageHref({ ...at, cat: "vocabulary" }, { amount: "10" }) };
  // Kartu yang lebih banyak menunggu, supaya daftar hari ini tetap punya tempat untuk pelajaran dan soal
  const kind = data.due_kanji > data.due_vocabulary ? "kanji" : "vocabulary";
  const due = data[`due_${kind}`];
  const items: Item[] = [
    ...(due ? [{ text: D.due[kind], vars: { n: due }, href: FLASHCARD_HREF[kind] }] : []),
    ...(data.last_lesson ? [{ text: D.last, vars: { x: data.last_lesson.title }, href: data.last_lesson.href }] : []),
    questions,
  ];
  const share = SHARE[minutes].slice(-items.length);
  const plan = items.slice(0, SHARE[minutes].length).map((x, i) => ({ ...x, minutes: share[i] }));
  plan[plan.length - 1].minutes += minutes - plan.reduce((n, x) => n + x.minutes, 0);
  const left = r.target_exam_date ? daysBetween(today, r.target_exam_date) : null;
  const until = data.programs.map((p) => p.expires_on);
  const day = (iso: string, month: "long" | "short" = "long") => formatDay(iso, intl, { day: "numeric", month, year: "numeric" });
  const goal = at.exam === "jft" ? "JFT" : `JLPT N${at.level}`;
  return (
    <section className="ml-today" id="hari-ini" aria-labelledby="ml-today-title" data-testid="today">
      <div className="ml-plan">
        <div className="ml-plan-head">
          <h2 id="ml-today-title" className="jh-serif jh-h2 is-small">
            {fill(D.title, { name: r.student.name.split(" ")[0] })}
          </h2>
          <div className="ml-pick" role="group" aria-label={D.time}>
            {LENGTHS.map((n) => (
              <button key={n} type="button" aria-pressed={minutes === n} onClick={() => setMinutes(n)}>
                {fill(D.minutes, { n })}
              </button>
            ))}
          </div>
        </div>
        <ol>
          {plan.map((x) => (
            <li key={x.href}>
              <strong>
                {x.minutes}
                <small>{D.unit}</small>
              </strong>
              <div>
                <b>{fill(x.text[0], x.vars)}</b>
                <p>{fill(x.text[1], x.vars)}</p>
              </div>
              <Link href={x.href}>{x.text[2]}</Link>
            </li>
          ))}
        </ol>
        <Link href={plan[0].href} className="jh-btn is-red">
          {fill(D.start, { n: minutes })}
        </Link>
      </div>
      <article className="ml-card" aria-label={D.card}>
        <header>
          <b lang="ja">学生証</b>
          {locale !== "ja" && <span>{D.card}</span>}
        </header>
        <div className="ml-card-who">
          <i aria-hidden>{[...r.student.name][0]?.toUpperCase()}</i>
          <p>
            <b className="jh-serif">{r.student.name}</b>
            {r.student.student_id && <span>{r.student.student_id}</span>}
            {data.programs[0] && <span>{fill(D.since, { x: day(data.programs[0].started_on, "short") })}</span>}
          </p>
        </div>
        <dl>
          <div>
            <dt>{D.active}</dt>
            <dd>{data.programs.filter((p) => p.status === "active").length}</dd>
          </div>
          <div>
            <dt>{D.goal}</dt>
            <dd>{r.target_level || at.exam === "jft" ? goal : D.noGoal}</dd>
          </div>
          <div>
            <dt>{D.period}</dt>
            <dd>{until.length && until.every(Boolean) ? day(until.map(String).sort().at(-1)!, "short") : D.noLimit}</dd>
          </div>
        </dl>
        <footer>
          {left !== null && left >= 0 ? (
            <>
              <strong>{left}</strong>
              <span>
                {D.left}
                <br />
                {day(r.target_exam_date!)}
              </span>
            </>
          ) : (
            <Link href="/settings" className="ml-btn">
              {D.setDate}
            </Link>
          )}
        </footer>
      </article>
    </section>
  );
}

export function Skills({ T, locale, data }: Base & { data: MyLearningData }) {
  const S = T.skills;
  const r = data.report;
  const subject = PAPER_TEXT[locale].subject;
  const weak = weakest(r);
  const up = riser(r);
  const best = data.hours.reduce<(typeof data.hours)[number] | null>((a, h) => (h.pct !== null && (a?.pct ?? -1) < h.pct ? h : a), null);
  const known = r.subjects.some((s) => s.now !== null || s.before !== null);
  return (
    <section className="jh-sec" id="kemampuan" aria-labelledby="ml-skill-title" data-testid="skills">
      <h2 id="ml-skill-title" className="jh-serif jh-h2 is-small">
        {S.title}
      </h2>
      {!known ? (
        <div className="ml-empty">
          <b>{S.empty[0]}</b>
          <p>{S.empty[1]}</p>
          <Link href={prepPageHref({ ...goalOf(data), cat: "vocabulary" }, { amount: "10" })} className="ml-btn">
            {S.first}
          </Link>
        </div>
      ) : (
        <div className="ml-skill">
          <div>
            <p className="ml-axis" aria-hidden>
              <span>0%</span>
              <span style={{ left: "80%" }}>{S.suggested}</span>
            </p>
            <ul className="ml-lines">
              {r.subjects.map((s) => (
                <li key={s.category}>
                  <b>
                    {subject[s.category]}
                    {locale !== "ja" && <span lang="ja">{SUBJECT_JA[s.category]}</span>}
                  </b>
                  <div aria-hidden>
                    <em />
                    {s.before !== null && s.now !== null && <u style={{ left: `${Math.min(s.before, s.now)}%`, width: `${Math.abs(s.now - s.before)}%` }} />}
                    {s.before !== null && <i className="is-old" style={{ left: `${s.before}%` }} />}
                    {s.now !== null && <i className={weak?.category === s.category && s.now < 80 ? "is-weak" : undefined} style={{ left: `${s.now}%` }} />}
                  </div>
                  <strong>
                    {s.now === null ? <small>{S.noAnswer}</small> : `${s.now}%`}
                    {s.before !== null && (
                      <span className="sr-only">
                        {S.before} {s.before}%
                      </span>
                    )}
                  </strong>
                </li>
              ))}
            </ul>
            <p className="ml-key">
              <span>
                <i className="is-old" /> {S.before}
              </span>
              <span>
                <i /> {S.now}
              </span>
              <span>
                <i className="is-weak" /> {S.weak}
              </span>
            </p>
          </div>
          <div className="ml-read">
            <h3>{S.read}</h3>
            <p>{weak ? [up && fill(S.up, { x: subject[up.category], n: up.gain }), weak.now < 80 ? fill(S.low, { x: subject[weak.category], n: weak.now }) : S.good].filter(Boolean).join(" ") : S.few}</p>
            <h3>{S.hours}</h3>
            <p>{best ? fill(S.best, { x: S.part[best.part] }) : S.hoursFew}</p>
            {best && (
              <ul className="ml-hours">
                {data.hours.map((h) => (
                  <li key={h.part} className={h.part === best.part ? "is-best" : undefined}>
                    <span>{S.part[h.part]}</span>
                    <span>{h.pct !== null && <i style={{ width: `${h.pct}%` }} />}</span>
                    <b>{h.pct === null ? S.noAnswer : `${h.pct}%`}</b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

const DOTS = 96;
export function Misses({ T, locale, data }: Base & { data: MyLearningData }) {
  const M = T.miss;
  const misses = data.report.misses;
  const total = misses.reduce((n, m) => n + m.count, 0);
  const [picked, setPicked] = useState<MissKind | null>(null);
  const kind = picked ?? misses.reduce((a, b) => (b.count > a.count ? b : a)).kind;
  const m = misses.find((x) => x.kind === kind)!;
  const start = misses.slice(0, misses.indexOf(m)).reduce((n, x) => n + x.count, 0);
  const scale = Math.min(1, DOTS / Math.max(1, total));
  const [name, sign, cure, action] = M.kind[kind];
  const href = kind === "blank" ? "/exam" : kind === "repeat" && m.category ? prepClassHref({ ...goalOf(data), cat: m.category }, m.category) : practiceStartHref("review", { count: 10 });
  return (
    <section className="jh-sec" id="kelemahan" aria-labelledby="ml-miss-title" data-testid="misses">
      <div className="jh-head">
        <h2 id="ml-miss-title" className="jh-serif jh-h2 is-small">
          {M.title}
        </h2>
        <p>{M.body}</p>
      </div>
      {!total ? (
        <div className="ml-empty">
          <b>{M.empty[0]}</b>
          <p>{M.empty[1]}</p>
        </div>
      ) : (
        <div className="ml-miss">
          <div>
            <h3>{fill(scale < 1 ? M.countMany : M.count, { n: total })}</h3>
            <div className="ml-ovals" aria-hidden>
              {Array.from({ length: Math.round(total * scale) }, (_, i) => (
                <i key={i} className={i >= Math.round(start * scale) && i < Math.round((start + m.count) * scale) ? "is-on" : undefined} />
              ))}
            </div>
            <ul>
              {MISS_KINDS.map((k) => (
                <li key={k}>
                  <button type="button" aria-pressed={k === kind} onClick={() => setPicked(k)} data-testid={`miss-${k}`}>
                    <b>{misses.find((x) => x.kind === k)?.count ?? 0}</b>
                    <span>{M.kind[k][0]}</span>
                    <ChevronRight aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div aria-live="polite" data-testid="miss-detail">
            <h3 className="jh-serif">{name}</h3>
            {m.count ? (
              <>
                {m.stem && (
                  <div className="ml-ex">
                    <p>
                      {M.sample}, {PAPER_TEXT[locale].subject[m.category as Category]}
                    </p>
                    <p lang="ja" className="is-stem">
                      {m.stem}
                    </p>
                    <dl>
                      <div>
                        <dt>{M.mine}</dt>
                        <dd lang={m.mine ? "ja" : undefined}>{m.mine ?? M.blank}</dd>
                      </div>
                      <div className="is-right">
                        <dt>{M.right}</dt>
                        <dd lang="ja">{m.right}</dd>
                      </div>
                    </dl>
                  </div>
                )}
                <dl className="ml-cure">
                  <div>
                    <dt>{M.sign}</dt>
                    <dd>{sign}</dd>
                  </div>
                  <div>
                    <dt>{M.cure}</dt>
                    <dd>{cure}</dd>
                  </div>
                </dl>
                <div className="jh-row">
                  <Link href={href} className="ml-btn is-red">
                    {action}
                  </Link>
                  {m.session_id && (
                    <Link href={`/${m.mock ? "mock-exam" : "practice"}/session/${m.session_id}`} className="ml-btn">
                      {M.see}
                    </Link>
                  )}
                </div>
              </>
            ) : (
              <p>{M.zero}</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

const WEEK = ["月", "火", "水", "木", "金", "土", "日"];
export function StampCard({ T, locale, report: r, attendance, today }: Base & { report: Report; attendance: Attendance | null | undefined; today: string }) {
  const D = T.days;
  const intl = INTL_LOCALE[locale];
  const [picked, setPicked] = useState<string | null>(null);
  const marks = new Map(r.days.map((d) => [d.date, d]));
  const first = dayOf(r.month);
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const time = fill(D.time, { h: Math.floor(r.minutes / 60), m: r.minutes % 60 });
  const mark = picked && marks.get(picked);
  const record = picked && attendance?.days.find((d) => d.date === picked);
  return (
    <section className="jh-sec" id="kehadiran" aria-labelledby="ml-days-title" data-testid="stamps">
      <div className="jh-head">
        <h2 id="ml-days-title" className="jh-serif jh-h2 is-small">
          {D.title}
        </h2>
        <p>{D.body}</p>
      </div>
      <div className="ml-days">
        <div className="ml-cal">
          <header>
            <b lang="ja">出席カード</b>
            <span>{formatDay(r.month, intl, { month: "long", year: "numeric" })}</span>
          </header>
          <div>
            {WEEK.map((w) => (
              <span key={w} lang="ja">
                {w}
              </span>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <i key={i} />
            ))}
            {Array.from({ length: count }, (_, i) => {
              const date = addDays(`${r.month}-01`, i);
              const m = marks.get(date);
              const size = !m ? 0 : m.minutes > 34 ? 86 : m.minutes > 21 ? 70 : 54;
              return (
                <button
                  key={date}
                  type="button"
                  aria-pressed={picked === date}
                  aria-label={`${formatDay(date, intl, { day: "numeric", month: "long" })}, ${m ? fill(D.detail, { m: m.minutes, n: m.answered }) : D.nothing}`}
                  className={date === today ? "is-today" : undefined}
                  onClick={() => setPicked(date)}
                >
                  <small>{i + 1}</small>
                  {m && (
                    <svg viewBox="0 0 40 40" style={{ height: `${size}%` }} aria-hidden>
                      <circle cx="20" cy="20" r="18" fill="none" stroke="#c71925" strokeWidth="2.6" />
                      <text x="20" y="27" textAnchor="middle" fill="#c71925" lang="ja">
                        済
                      </text>
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="ml-days-side">
          <dl>
            {[r.attendance.month, time, r.answered.toLocaleString(intl), r.streak].map((v, i) => (
              <div key={i}>
                <dd>{v}</dd>
                <dt>{D.stats[i]}</dt>
              </div>
            ))}
          </dl>
          <div className="ml-day" aria-live="polite" data-testid="stamp-detail">
            {picked ? (
              <>
                <b>{formatDay(picked, intl, { weekday: "long", day: "numeric", month: "long" })}</b>
                {mark ? (
                  <>
                    {record && attendance && record.visits.map((v) => <p key={v.start}>{fill(T.att.todayTime, { a: clock(v.start, attendance.timezone, intl), b: clock(v.end, attendance.timezone, intl) })}, {v.activities.map((a) => T.att.act[a]).join(", ")}</p>)}
                    <p>{fill(D.detail, { m: mark.minutes, n: mark.answered })}</p>
                  </>
                ) : (
                  <p>{D.nothing}</p>
                )}
              </>
            ) : (
              <p>{D.pick}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function Review({ T, locale, data }: Base & { data: MyLearningData }) {
  const V = T.review;
  const intl = INTL_LOCALE[locale];
  const r = data.report;
  const most = Math.max(1, ...data.due.map((d) => d.count));
  const all = data.due.reduce((n, d) => n + d.count, 0);
  const short = (iso: string) => formatDay(iso, intl, { day: "numeric", month: "short" });
  return (
    <div className="ml-pair" id="mulai-lupa" data-testid="review">
      <section aria-labelledby="ml-due-title">
        <h2 id="ml-due-title" className="jh-serif">
          {V.title}
        </h2>
        <p>{all ? V.body : V.none}</p>
        {all > 0 && (
          <>
            <ul className="ml-due">
              {data.due.map((d) => (
                <li key={d.date}>
                  <b>{d.count}</b>
                  <i style={{ height: `${(d.count * 100) / most}px` }} />
                  {formatDay(d.date, intl, { weekday: "short" })}
                </li>
              ))}
            </ul>
            <ul className="ml-words" lang="ja">
              {data.due_words.map((w) => (
                <li key={`${w.kind}${w.term}`}>
                  <b>{w.term}</b>
                  <span>{w.reading}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="ml-acts">
          {CARD_KINDS.map((k) => (
            <Link key={k} href={FLASHCARD_HREF[k]} className="ml-btn" data-testid={`review-${k}`}>
              {data[`due_${k}`] ? fill(V.go[k], { n: data[`due_${k}`] }) : V.open[k]}
            </Link>
          ))}
        </div>
      </section>
      <section aria-labelledby="ml-heal-title" className="is-cream">
        <h2 id="ml-heal-title" className="jh-serif">
          {V.healed}
        </h2>
        <p>{r.recovered_total ? fill(V.healedBody, { n: r.recovered_total }) : V.healedNone}</p>
        <ol>
          {r.recovered.map((x) => (
            <li key={`${x.stem}${x.right_on}`}>
              <p lang="ja">{x.stem}</p>
              <b lang="ja">{x.answer}</b>
              <p>{fill(V.when, { a: short(x.wrong_on), b: short(x.right_on) })}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

/** Ujian dengan sisa materinya. Kecepatan = materi yang sudah dipelajari dibagi hari sejak program dimulai. */
export function ExamRoad({ T, locale, data, today }: Base & { data: MyLearningData; today: string }) {
  const E = T.exam;
  const intl = INTL_LOCALE[locale];
  const r = data.report;
  const last = r.results.at(-1);
  const shown = r.results.filter((x) => x.exam === last?.exam).slice(-5);
  const program = data.programs.find((p) => ["jlpt", "jft"].includes(p.program) && p.total) ?? data.programs.find((p) => p.total);
  const days = program ? Math.max(1, daysBetween(program.started_on, today) + 1) : 1;
  const rest = program ? program.total - program.done : 0;
  const finish = program && program.done >= 20 && rest > 0 ? addDays(today, Math.min(36500, Math.ceil((rest * days) / program.done))) : null;
  const gap = finish && r.target_exam_date ? daysBetween(finish, r.target_exam_date) : null;
  const x = (i: number) => (shown.length === 1 ? 360 : 60 + (i * 600) / (shown.length - 1));
  const y = (v: number) => 20 + (100 - v) * 2;
  return (
    <section className="ml-road" id="ujian" aria-labelledby="ml-road-title" data-testid="road">
      <div>
        <h2 id="ml-road-title" className="jh-serif jh-h2 is-small">
          {E.title}
        </h2>
        <p>{shown.length ? E.body : E.none}</p>
        {shown.length > 0 && (
          <svg viewBox="0 0 720 290" role="img" aria-label={shown.map((e) => `${formatDay(e.date, intl, { day: "numeric", month: "long" })} ${e.pct}%`).join(", ")}>
            <path d="M0 220H720" stroke="#fff" strokeWidth="2" />
            <path d={`M0 ${y(80)}H720`} stroke="#f3d27a" strokeWidth="2" strokeDasharray="7 6" />
            <text x="0" y={y(80) - 12}>
              {T.skills.suggested}
            </text>
            <path d={`M${shown.map((e, i) => `${x(i)} ${y(e.pct)}`).join("L")}`} fill="none" stroke="#fff" strokeWidth="3" />
            {shown.map((e, i) => (
              <g key={i} textAnchor="middle">
                <circle cx={x(i)} cy={y(e.pct)} r="8" fill="#fff" />
                <text x={x(i)} y={e.pct < 25 ? y(e.pct) - 18 : y(e.pct) + 34} className="is-value">
                  {e.pct}%
                </text>
                <text x={x(i)} y="250">
                  {formatDay(e.date, intl, { day: "numeric", month: "short" })}
                </text>
                <text x={x(i)} y="278">
                  {e.level ? `N${e.level}` : EXAM_NAME[e.exam]}
                </text>
              </g>
            ))}
          </svg>
        )}
        <Link href="/exam" className="jh-btn">
          {E.go} <ArrowRight aria-hidden />
        </Link>
      </div>
      <div className="ml-pace">
        <h3>{E.pace}</h3>
        {finish && program ? (
          <>
            <p>{fill(E.finish, { n: rest.toLocaleString(intl), x: programLabel(locale, program) })}</p>
            <p className="jh-serif">{formatDay(finish, intl, { day: "numeric", month: "long", year: "numeric" })}</p>
            <p>{gap === null ? E.noDate : gap >= 0 ? fill(E.before, { n: gap }) : fill(E.after, { n: -gap })}</p>
          </>
        ) : (
          <p>{E.noPace}</p>
        )}
      </div>
    </section>
  );
}

export function Shelf({ T, locale, data }: Base & { data: MyLearningData }) {
  const s = data.shelf;
  const intl = INTL_LOCALE[locale];
  const rows: [number, string?][] = [[s.lessons], [s.notes, "#catatan"], [s.words, "/vocabulary/learn?tab=material"], [s.kanji, "/kanji/learn?tab=material"], [s.bookmarks, practiceStartHref("bookmark")], [data.report.simulations.total, "/exam?tab=results"]];
  return (
    <section className="jh-sec" id="rak" aria-labelledby="ml-shelf-title" data-testid="shelf">
      <div className="jh-head">
        <h2 id="ml-shelf-title" className="jh-serif jh-h2 is-small">
          {T.shelf.title}
        </h2>
        <p>{T.shelf.body}</p>
      </div>
      <ul className="ml-shelf">
        {rows.map(([n, href], i) => {
          const row = (
            <>
              <span>{T.shelf.items[i]}</span>
              <b>{n.toLocaleString(intl)}</b>
              {href && n > 0 && <ChevronRight aria-hidden />}
            </>
          );
          return <li key={T.shelf.items[i]}>{href && n > 0 ? <Link href={href}>{row}</Link> : <p>{row}</p>}</li>;
        })}
      </ul>
    </section>
  );
}
