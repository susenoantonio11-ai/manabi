"use client";

/** Kertas rapor bulanan, dua halaman A4 (docs/136). Satu rapor untuk semua program: program, tanggal mulai, dan nilainya dari data siswa. */
import type { ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { ManabiMark } from "@/components/brand/manabi-logo";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { dayOf, daysBetween, EXAM_NAME, formatDay, MIN_MARK, MISS_KINDS, riser, SUBJECT_JA, weakest, type Report } from "@/lib/my-learning";
import { PROGRAM_TEXT, type ProgramSlug } from "@/lib/programs";
import { Change, kanjiDigits, kanjiNumber, Mark, markOf, Qr, Sheet } from "./paper";
import { PAPER_TEXT, type PaperText } from "./paper-text";
import "./paper.css";

export const programLabel = (locale: AuthLocale, p: { program: string; level: string | null }) => `${PROGRAM_TEXT[locale][p.program as ProgramSlug]?.name ?? p.program}${p.level ? ` ${p.level}` : ""}`;
const DOTS = 34;

type Props = { report: Report; lang: AuthLocale; share?: { code: string; qr: string } | null };

function useParts({ report: r, lang }: Props) {
  const T = PAPER_TEXT[lang];
  const intl = INTL_LOCALE[lang];
  const day = (iso: string) => formatDay(iso, intl, { day: "numeric", month: "long", year: "numeric" });
  const name = r.student.name.split(" ")[0];
  return { r, T, intl, day, name };
}

function Section({ ja, title, note }: { ja: string; title?: string; note?: ReactNode }) {
  return (
    <h2 className="mlp-sb">
      <b lang="ja">{ja}</b>
      {title && <span>{title}</span>}
      {note && <i>{note}</i>}
    </h2>
  );
}

function Page({ props, page, children }: { props: Props; page: 1 | 2; children: ReactNode }) {
  const { r, T, day } = useParts(props);
  const [year, month] = r.month.split("-");
  return (
    <Sheet label={`${T.title} ${r.student.name}, ${fill(T.page, { a: page })}`} lang={props.lang}>
      <div className="mlp-in">
        <div className="mlp-main">
          <header className="mlp-head">
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG statis */}
            <img src="/brand/manabi-primary-logo.svg" alt="MANABI" />
            <p>
              <b>{T.title}</b>
              {fill(T.period, { a: day(r.starts_on), b: day(r.ends_on) })}
              <br />
              {fill(T.page, { a: page })}
            </p>
          </header>
          {children}
        </div>
        <div className="mlp-side" lang="ja">
          <h1>学習成績表</h1>
          <div>
            <p>
              {kanjiDigits(year)}年{kanjiNumber(Number(month))}月
            </p>
            <ManabiMark />
          </div>
        </div>
      </div>
    </Sheet>
  );
}

function comment(r: Report, T: PaperText, name: string) {
  if (!r.attendance.month) return fill(T.say.empty, { name });
  const up = riser(r);
  const weak = weakest(r);
  return [
    up && fill(T.say.up, { x: T.subject[up.category], n: up.gain }),
    fill(T.say.days, { name, n: r.attendance.month }),
    r.streak > 2 && fill(T.say.streak, { n: r.streak }),
    weak && (weak.now < 80 ? fill(T.say.weak, { x: T.subject[weak.category], n: weak.now }) : T.say.good),
    T.say.family,
  ]
    .filter(Boolean)
    .join(T.sum === "合計" ? "" : " ");
}

export function ReportFront(props: Props) {
  const { r, T, intl, day, name } = useParts(props);
  const { share, lang } = props;
  const minutes = new Map(r.days.map((d) => [d.date, d.minutes]));
  const days = new Date(Date.UTC(dayOf(r.month).getUTCFullYear(), dayOf(r.month).getUTCMonth() + 1, 0)).getUTCDate();
  const goal = [r.target_level && `JLPT N${r.target_level}`, r.target_exam_date && day(r.target_exam_date)].filter(Boolean).join(", ");
  const program = r.programs[0] && programLabel(lang, r.programs[0]);
  const C = T.counts;
  const total = (key: "quizzes" | "simulations") => ({ unit: C.times, note: r[key].rate === null ? fill(C.monthTimes, { n: r[key].month }) : fill(C.monthRate, { n: r[key].month, p: r[key].rate }) });
  const totals = [
    { key: "attendance", unit: C.days, note: fill(C.monthDays, { n: r.attendance.month }) },
    { key: "tasks", unit: r.tasks.of ? fill(C.of, { n: r.tasks.of }) : "", note: r.tasks.of ? fill(C.monthOf, { a: r.tasks.month, b: r.tasks.month_of ?? 0 }) : C.noPlan },
    { key: "quizzes", ...total("quizzes") },
    { key: "simulations", ...total("simulations") },
  ] as const;
  return (
    <Page props={props} page={1}>
      <dl className="mlp-id">
        <div className="is-name">
          <dt>{T.id.name}</dt>
          <dd>{r.student.name}</dd>
        </div>
        <div>
          <dt>{T.id.studentId}</dt>
          <dd>{r.student.student_id ?? T.none}</dd>
        </div>
        <div>
          <dt>{T.id.goal}</dt>
          <dd>{goal || T.none}</dd>
        </div>
        <div>
          <dt>{T.id.program}</dt>
          <dd>{program ? (r.programs.length > 1 ? fill(T.more, { x: program, n: r.programs.length - 1 }) : program) : T.none}</dd>
        </div>
        <div>
          <dt>{T.id.since}</dt>
          <dd>{r.programs[0] ? day(r.programs[0].started_on) : r.since ? day(r.since) : T.none}</dd>
        </div>
        <div>
          <dt>{T.id.issued}</dt>
          <dd>{day(r.ends_on)}</dd>
        </div>
      </dl>

      <Section ja="学習の記録" title={T.results} />
      <table className="mlp-grades">
        <colgroup>
          {[17, 11.5, 11, 12, 12.5, 25, 11].map((w, i) => (
            <col key={i} style={{ width: `${w}%` }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {T.columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {r.subjects.map((s) => (
            <tr key={s.category}>
              <th scope="row">
                <b>{T.subject[s.category]}</b>
                {lang !== "ja" && <span lang="ja">{SUBJECT_JA[s.category]}</span>}
              </th>
              <td>{s.lessons}</td>
              <td>{s.answered}</td>
              <td>{s.before === null ? "" : `${s.before}%`}</td>
              <td className="is-now">{s.now === null ? "" : `${s.now}%`}</td>
              <td>
                <Change before={s.before} now={s.now} />
              </td>
              <td>{s.now !== null && s.answered >= MIN_MARK && <Mark kind={markOf(s.now)} size={34} label={T.legend[["flower", "circle", "triangle"].indexOf(markOf(s.now))][0]} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mlp-legend">
        {(["flower", "circle", "triangle"] as const).map((kind, i) => (
          <span key={kind}>
            <Mark kind={kind} size={20} />
            {T.legend[i][0]}
          </span>
        ))}
        <span>{T.minMark}</span>
      </p>

      <Section ja="これまでの記録" title={T.totals} note={r.since && fill(T.sinceDay, { x: day(r.since) })} />
      <ul className="mlp-totals">
        {totals.map((x) => (
          <li key={x.key}>
            <b>{C[x.key]}</b>
            <p>
              <strong>{r[x.key].total}</strong> {x.unit}
            </p>
            <small>{x.note}</small>
          </li>
        ))}
      </ul>

      <Section ja="出席の記録" title={T.days[0]} note={T.days[1]} />
      <div className="mlp-days">
        <ol>
          {Array.from({ length: 33 }, (_, i) => {
            const m = i < days ? minutes.get(`${r.month}-${String(i + 1).padStart(2, "0")}`) : undefined;
            const size = m === undefined ? 0 : m > 34 ? 26 : m > 21 ? 22 : 18;
            return (
              <li key={i}>
                {i < days && <small>{i + 1}</small>}
                {size > 0 && (
                  <i lang="ja" style={{ width: size, height: size, fontSize: Math.round(size * 0.52) }}>
                    済
                  </i>
                )}
              </li>
            );
          })}
        </ol>
        <dl>
          {(
            [
              [T.stats.days, r.attendance.month],
              [T.stats.time, fill(T.hours, { h: Math.floor(r.minutes / 60), m: r.minutes % 60 })],
              [T.stats.answered, r.answered.toLocaleString(intl)],
              [T.stats.streak, r.streak],
            ] as const
          ).map(([a, b]) => (
            <div key={a}>
              <dt>{a}</dt>
              <dd>{b}</dd>
            </div>
          ))}
        </dl>
      </div>

      <Section ja="所見" title={T.comment[0] && fill(T.comment[0], { x: name })} note={T.comment[1]} />
      <p className="mlp-comment">{comment(r, T, name)}</p>

      <div className="mlp-sign">
        {T.sign.map((x) => (
          <div key={x}>
            <b>{x}</b>
            <span>{T.date}</span>
          </div>
        ))}
      </div>
      <div className={share ? "mlp-code" : "mlp-code is-plain"}>
        {share && <Qr code={share.qr} label={T.verify} />}
        <p>
          {share && (
            <>
              <b>
                {T.code} {share.code}
              </b>
              <br />
              {T.verify}{" "}
            </>
          )}
          {T.official}
        </p>
      </div>
    </Page>
  );
}

function MockChart({ report: r, T, intl }: { report: Report; T: PaperText; intl: string }) {
  const last = r.results.at(-1);
  if (!last) return <p className="mlp-none">{T.noMock}</p>;
  const shown = r.results.filter((x) => x.exam === last.exam).slice(-5);
  const x = (i: number) => (shown.length === 1 ? 145 : 30 + (i * 230) / (shown.length - 1));
  const y = (v: number) => 12 + (100 - v) * 1.2;
  const label = (e: (typeof shown)[number]) => (e.level ? `N${e.level}` : EXAM_NAME[e.exam]);
  return (
    <>
      <svg viewBox="0 0 290 164" role="img" aria-label={shown.map((e) => `${label(e)} ${e.pct}%`).join(", ")}>
        <path d="M4 132H286" stroke="#111" strokeWidth="1.2" />
        <path d={`M4 ${y(80)}H286`} stroke="#111" strokeWidth="1.3" strokeDasharray="4 3" />
        <text x="4" y={y(80) - 6} className="is-line">
          {T.suggested}
        </text>
        <path d={`M${shown.map((e, i) => `${x(i)} ${y(e.pct)}`).join("L")}`} fill="none" stroke="#1c3f73" strokeWidth="2.4" />
        {shown.map((e, i) => (
          <g key={i} textAnchor="middle">
            <circle cx={x(i)} cy={y(e.pct)} r="5" fill="#1c3f73" />
            <text x={x(i)} y={e.pct < 20 ? y(e.pct) - 10 : y(e.pct) + 20} className="is-value">
              {e.pct}%
            </text>
            <text x={x(i)} y="147">
              {formatDay(e.date, intl, { day: "numeric", month: "short" })}
            </text>
            <text x={x(i)} y="161">
              {label(e)}
            </text>
          </g>
        ))}
      </svg>
      <p>{T.mockNote}</p>
    </>
  );
}

export function ReportBack(props: Props) {
  const { r, T, intl, day } = useParts(props);
  const misses = r.misses.reduce((n, m) => n + m.count, 0);
  const most = Math.max(DOTS, ...r.misses.map((m) => m.count));
  const weak = weakest(r);
  const goals = [
    weak && (weak.now < 80 ? fill(T.goal.weak, { x: T.subject[weak.category], a: weak.now, b: weak.now < 60 ? 60 : 80 }) : T.goal.keep),
    fill(T.goal.days, { n: Math.min(26, Math.max(8, r.attendance.month + 3)) }),
    r.tasks.of ? T.goal.tasks : T.goal.plan,
  ].filter((x) => x !== null);
  const sum = (key: "days" | "quizzes" | "simulations") => r[({ days: "attendance", quizzes: "quizzes", simulations: "simulations" } as const)[key]].total;
  const left = r.target_exam_date ? daysBetween(r.ends_on, r.target_exam_date) : 0;
  const C = T.counts;
  return (
    <Page props={props} page={2}>
      <Section ja="できるようになったこと" title={T.recovered[0]} note={T.recovered[1]} />
      {r.recovered.length ? (
        <ul className="mlp-can">
          {r.recovered.map((x) => (
            <li key={`${x.stem}${x.right_on}`}>
              <b>
                {T.subject[x.category]}, {formatDay(x.right_on, intl, { day: "numeric", month: "short" })}
              </b>
              <p lang="ja">{x.stem}</p>
              <strong lang="ja">{x.answer}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mlp-none">{T.noRecovered}</p>
      )}

      <Section ja="間違いの理由" title={T.misses} note={fill(T.missNote, { n: misses })} />
      <ol className="mlp-misses">
        {MISS_KINDS.map((kind) => {
          const count = r.misses.find((m) => m.kind === kind)?.count ?? 0;
          const dots = Math.ceil((count * DOTS) / most);
          return (
            <li key={kind}>
              <strong>{count}</strong>
              <b>{T.miss[kind][0]}</b>
              <p>
                <svg width="351" height="14" viewBox="0 0 351 14" aria-hidden>
                  {Array.from({ length: dots }, (_, i) => (
                    <ellipse key={i} cx={5.2 + i * 10.3} cy="7" rx="3.4" ry="5.3" fill="#c71925" />
                  ))}
                </svg>
                {T.miss[kind][1]}
              </p>
            </li>
          );
        })}
      </ol>

      <div className="mlp-two">
        <div className="mlp-mock">
          <Section ja="模擬試験" title={T.mock} />
          <MockChart report={r} T={T} intl={intl} />
        </div>
        <div>
          <Section ja="来月の目標" title={T.goals} />
          <ul className="mlp-goals">
            {goals.map((g) => (
              <li key={g}>
                <i />
                {g}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <Section ja="月ごとの記録" title={T.history} />
      <table className="mlp-table is-months">
        <colgroup>
          <col style={{ width: "28%" }} />
        </colgroup>
        <thead>
          <tr>
            <td />
            {r.history.map((h) => (
              <th key={h.month} scope="col">
                {formatDay(h.month, intl, { month: "short" })}
              </th>
            ))}
            <th scope="col">{T.sum}</th>
          </tr>
        </thead>
        <tbody>
          {(
            [
              [C.attendance, (h) => h.days, sum("days")],
              [C.tasks, (h) => `${h.tasks_done}/${h.tasks}`, `${r.tasks.total}/${r.tasks.of ?? 0}`],
              [C.quizzes, (h) => h.quizzes, sum("quizzes")],
              [C.simulations, (h) => h.simulations, sum("simulations")],
            ] as [string, (h: Report["history"][number]) => string | number, string | number][]
          ).map(([label, get, all]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {r.history.map((h) => (
                <td key={h.month}>{get(h)}</td>
              ))}
              <td>{all}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <Section ja="受講プログラム" title={T.programs} />
      <table className="mlp-table">
        <colgroup>
          <col style={{ width: "46%" }} />
          <col style={{ width: "26%" }} />
          <col style={{ width: "28%" }} />
        </colgroup>
        <thead>
          <tr>
            {T.programColumns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {r.programs.map((p) => (
            <tr key={`${p.program}${p.level}${p.started_on}`}>
              <th scope="row">{programLabel(props.lang, p)}</th>
              <td>{day(p.started_on)}</td>
              <td>{p.total ? fill(T.progress, { a: p.done.toLocaleString(intl), b: p.total.toLocaleString(intl) }) : T.none}</td>
            </tr>
          ))}
          {!r.programs.length && (
            <tr>
              <td colSpan={3}>{T.none}</td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="mlp-foot">
        {r.target_exam_date && left > 0 && `${fill(T.exam, { d: day(r.target_exam_date), n: left })} `}
        {T.estimate} {T.official}
      </p>
    </Page>
  );
}
