"use client";

/**
 * Halaman depan Smart Classroom (docs/121): papan pembuka, waktu belajar hari ini, buku catatan, sisa pertemuan modul, dan
 * tanggal selesai. Semua angka dari data siswa, yang belum ada ditulis apa adanya. Hanya SATU papan hijau di halaman ini.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { SMART_CLASSROOM_GUIDE } from "@/lib/brand-assets";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { guideSlots, usePageVideo } from "@/lib/page-videos";
import { plannerSchema } from "@/lib/planner-schemas";
import { fill } from "@/components/course/jlpt-text";
import { STEP_JA } from "@/components/class/class-lesson";
import { BoardEdge } from "@/components/class/class-board";
import type { ClassDashboardData, EnterClass } from "@/components/class/class-dashboard";
import { NotePage, useCourseNotes, type Note } from "@/components/class/class-notes";
import { ringBell } from "@/components/class/class-voice";
import { CLASSROOM_TEXT, type ClassroomText } from "@/components/class/classroom-text";
import "@/components/course/course-hub.css";

const CLASSES = [
  { id: "intro", ja: "文字", href: "/course/introduce-to-japanese/class" },
  { id: "kanji", ja: "漢字", href: "/kanji/learn" },
  { id: "vocabulary", ja: "語彙", href: "/vocabulary/learn" },
  { id: "grammar", ja: "文法", href: "/grammar/learn" },
  { id: "reading", ja: "読解", href: "/practice/reading/class" },
  { id: "choukai", ja: "聴解", href: "/practice/choukai/learning/class" },
] as const;
const JFT_CLASSES = CLASSES.filter((c) => c.id !== "intro");

type PlanKey = keyof ClassroomText["plan"];
const PLAN_JA: Record<PlanKey, string> = { ...STEP_JA, video: "先生", ask: "質問" };
const PLAN_COLOR: Record<PlanKey, [fill: string, ink: string]> = {
  goal: ["#f3d27a", "#111"],
  video: ["#c71925", "#fff"],
  form: ["#1c3f73", "#fff"],
  scene: ["#7fb2dd", "#111"],
  try: ["#1f5f46", "#fff"],
  ask: ["#111111", "#fff"],
  close: ["#e8a27c", "#111"],
};
const PLANS: Record<10 | 25 | 45, [PlanKey, number][]> = {
  10: [["goal", 1], ["form", 3], ["try", 4], ["close", 2]],
  25: [["goal", 1], ["video", 2], ["form", 5], ["scene", 5], ["try", 9], ["close", 3]],
  45: [["goal", 2], ["video", 3], ["form", 8], ["scene", 7], ["try", 15], ["ask", 5], ["close", 5]],
};
const LENGTHS = [10, 25, 45] as const;
const HOURS = ["05:00", "06:00", "07:00", "12:00", "15:00", "18:00", "19:00", "20:00", "21:00", "22:00"];
const TIMES = [2, 3, 5, 6] as const;
const two = (n: number) => String(n).padStart(2, "0");
const clockAt = (hhmm: string, plus: number) => {
  const [h, m] = hhmm.split(":").map(Number);
  const at = h * 60 + m + plus;
  return `${two(Math.floor(at / 60) % 24)}:${two(at % 60)}`;
};

export function ClassFront({
  data,
  hub,
  ready,
  date,
  name,
  addMaterial,
  tools,
  onEnter,
}: {
  data: ClassDashboardData;
  /** Nama program kelas ini, mis. "Grammar Master Class". */
  hub: string;
  /** Pelajaran ini sudah punya pembahasan Sensei. */
  ready: boolean;
  date: string;
  /** Nama siswa dalam katakana untuk 日直. Kosong = belum diketahui. */
  name: string;
  addMaterial: ReactNode;
  tools: ReactNode;
  onEnter: EnterClass;
}) {
  const { locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const [guide, setGuide] = useState(false);
  const [session, setSession] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    api("/planner?days=1", plannerSchema)
      .then((p) => alive && setSession(p.plan?.weekly_schedule.session_minutes ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const { next, moduleCount: count } = data;
  const scores = (data.history ?? []).flatMap((x) => (x.score == null ? [] : [x.score]));
  const average = data.average ?? (scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null);
  const minutes = data.minutes ?? session;
  const left = count ? Math.max(0, count.total - count.done) : 0;
  const meetings = count?.unit === "meeting";
  const jft = data.course.startsWith("jft-");
  const classes = jft ? JFT_CLASSES : CLASSES;
  const start = (n: number) => onEnter("board", { ...data.enterParams, minutes: String(n) });

  return (
    <div className="jh scr scr-front" data-testid="class-dashboard">
      <section aria-labelledby="scr-title">
        <div className="scr-hero">
          <div>
            <h1 id="scr-title" className="jh-serif">
              <span>Smart</span> <span>Classroom</span>
            </h1>
            <p className="scr-jp" lang="ja">
              スマートクラスルーム
            </p>
          </div>
          <p>{T.lead}</p>
        </div>
        <div className="scr-line">
          <span data-testid="dash-progress">
            <b>
              {hub}
              {data.module && `, ${data.module}`}.
            </b>{" "}
            {count && count.total > 0 && (average == null ? fill(T.doneOf, { a: count.done, n: count.total }) : fill(T.doneOfWithAverage, { a: count.done, n: count.total, s: average }))}
          </span>
          <span>
            <button type="button" onClick={() => onEnter("roadmap", data.enterParams)} data-testid="dash-open-class">
              {T.roadmap}
            </button>
            <button type="button" onClick={() => setGuide(true)} data-testid="dash-guide">
              {T.guide}
            </button>
            <Link href="/analytics" data-testid="dash-analytics">
              {T.analytics}
            </Link>
            {addMaterial}
          </span>
        </div>
        <nav className="scr-classes" aria-label={T.pickClass} style={{ "--n": classes.length } as React.CSSProperties}>
          {classes.map((c) => {
            const here = data.course === (jft ? `jft-${c.id}` : c.id);
            return (
              <Link key={c.id} href={jft ? `/course/jft/${c.id}` : c.href} className="scr-pick" aria-current={here ? "page" : undefined} data-testid={`class-pick-${c.id}`}>
                {T.classes[c.id]}{" "}
                <span className="scr-jp" lang="ja">
                  {c.ja}
                </span>
              </Link>
            );
          })}
        </nav>

        <section className="avr-chalk scr-door" aria-label={T.boardToday} data-testid="dash-strip">
          <div>
            <p data-testid="dash-meeting">{next?.n ? fill(T.nextLesson, { n: next.n }) : T.nextLessonPlain}</p>
            {next ? (
              <>
                <p className={`scr-big scr-jp${next.ja.length > 14 ? " is-long" : ""}`} lang="ja">
                  {next.ja}
                </p>
                <p>
                  <span className="scr-goal" lang="ja">
                    今日のめあて
                  </span>
                </p>
                <p className="scr-aim">{next.goal}</p>
              </>
            ) : (
              <p className="scr-aim">{next === undefined ? T.loading : T.noLesson}</p>
            )}
            <button type="button" className="scr-enter" onClick={() => onEnter("board", data.enterParams)} data-testid="virtual-class-enter">
              {T.enter}
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          </div>
          <dl className="scr-facts">
            {data.level && (
              <div>
                <dt>{data.jlpt ? T.level : T.levelPlain}</dt>
                <dd data-testid="dash-level">{data.level}</dd>
              </div>
            )}
            {data.module && (
              <div>
                <dt>{T.module}</dt>
                <dd data-testid="dash-module">{data.module}</dd>
              </div>
            )}
            {minutes != null && minutes > 0 && (
              <div>
                <dt>{T.time}</dt>
                <dd data-testid="dash-estimate">{fill(T.minutes, { n: minutes })}</dd>
              </div>
            )}
            {data.steps && (
              <div>
                <dt>{T.boardFeature}</dt>
                <dd lang="ja">
                  {data.steps.split(" ").map((s, i) => (
                    <span key={i} className="scr-step">{`${s} `}</span>
                  ))}
                </dd>
              </div>
            )}
          </dl>
          <BoardEdge date={date} name={name} />
        </section>
        {tools}
        {name && (
          <p className="scr-duty">
            <span className="scr-jp" lang="ja">
              日直
            </span>{" "}
            {T.dutyNote}
          </p>
        )}
      </section>

      <TimePlan T={T} ready={ready} onStart={start} />
      <Notebook T={T} data={data} />

      {count && data.lessons.length > 0 && (
        <section className="scr-sec" aria-labelledby="scr-left" data-testid="dash-lessons">
          <div className="scr-two">
            <h2 id="scr-left" className="jh-serif jh-h2">
              {left ? fill(T.left[count.unit], { n: T.numbers[left] ?? left }) : T.allDone}
            </h2>
            <p>{fill(meetings ? T.leftLead : T.leftLeadQ, { m: data.module ?? hub, n: count.total, a: count.done })}</p>
          </div>
          <ol className="scr-lessons">
            {data.lessons.map((x) => (
              <li key={x.id}>
                <Link href={x.href} className={x.done ? "is-done" : x.now ? "is-now" : undefined} data-testid="dash-lesson">
                  <span>
                    <b>{x.n}</b>
                    <span>{x.done ? T.done : x.now ? T.now : ""}</span>
                  </span>
                  <span className="scr-jp" lang="ja">
                    {x.ja}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {data.extra && <div className="mcl-scope scr-extra">{data.extra(onEnter)}</div>}
      {meetings && left > 0 && <GoalCard T={T} left={left} module={data.module ?? hub} level={data.jlpt ? data.level : null} />}
      {guide && <GuideDialog onClose={() => setGuide(false)} />}
    </div>
  );
}

function TimePlan({ T, ready, onStart }: { T: ClassroomText; ready: boolean; onStart: (minutes: number) => void }) {
  const [length, setLength] = useState<(typeof LENGTHS)[number]>(25);
  const [soon] = useState(() => {
    const d = new Date();
    d.setMinutes(Math.ceil((d.getMinutes() + 1) / 5) * 5);
    return `${two(d.getHours())}:${two(d.getMinutes())}`;
  });
  const [from, setFrom] = useState(soon);
  const parts = useMemo(() => {
    const plan = PLANS[length];
    // Belum ada pembahasan Sensei: menitnya dipakai untuk latihan
    const video = ready ? 0 : (plan.find(([x]) => x === "video")?.[1] ?? 0);
    const point = (minute: number, r: number) => [200 + r * Math.sin((minute * Math.PI) / 30), 200 - r * Math.cos((minute * Math.PI) / 30)].map((x) => x.toFixed(1));
    const used = plan.filter(([x]) => ready || x !== "video").map(([id, m]) => ({ id, n: id === "try" ? m + video : m }));
    return used.map(({ id, n }, i) => {
      const a = used.slice(0, i).reduce((sum, x) => sum + x.n, 0);
      const b = a + n;
      const [x1, y1] = point(a, 146);
      const [x2, y2] = point(b, 146);
      const [tx, ty] = point((a + b) / 2, n < 3 ? 124 : 100);
      return { id, n, d: `M200 200L${x1} ${y1}A146 146 0 ${n > 30 ? 1 : 0} 1 ${x2} ${y2}z`, tx, ty: Number(ty) + (n < 3 ? 5 : 8) };
    });
  }, [length, ready]);
  const numbers = Array.from({ length: 12 }, (_, i) => ({ n: i ? i * 5 : 60, x: 200 + 169 * Math.sin((i * Math.PI) / 6), y: 208 - 169 * Math.cos((i * Math.PI) / 6) }));
  const hand = [200 + 146 * Math.sin((length * Math.PI) / 30), 200 - 146 * Math.cos((length * Math.PI) / 30)];
  return (
    <section className="scr-sec" aria-labelledby="scr-time" data-testid="dash-time">
      <div className="scr-panelbox is-cream">
        <div className="scr-two">
          <h2 id="scr-time" className="jh-serif jh-h2">
            {T.timeTitle}
          </h2>
          <p>{T.timeLead}</p>
        </div>
        <div className="scr-clock">
          <svg viewBox="0 0 400 400" role="img" aria-label={fill(T.clockLabel, { n: length, list: parts.map((p) => `${T.plan[p.id]} ${p.n}`).join(", ") })}>
            <circle cx="200" cy="200" r="190" fill="#fff" stroke="#111" strokeWidth="4" />
            {parts.map((p) => (
              <path key={p.id} d={p.d} fill={PLAN_COLOR[p.id][0]} stroke="#fff" strokeWidth="3" />
            ))}
            {numbers.map((x) => (
              <text key={x.n} className="is-num" x={x.x.toFixed(1)} y={x.y.toFixed(1)} fontSize="23" fill="#111">
                {x.n}
              </text>
            ))}
            {parts.map((p) => (
              <text key={p.id} x={p.tx} y={p.ty} fontSize={p.n < 3 ? 15 : 23} fill={PLAN_COLOR[p.id][1]}>
                {p.n}
              </text>
            ))}
            <path d={`M200 200L${hand[0].toFixed(1)} ${hand[1].toFixed(1)}`} stroke="#111" strokeWidth="8" strokeLinecap="round" />
            <circle cx="200" cy="200" r="13" fill="#111" />
          </svg>
          <div>
            <div className="scr-lengths" role="group" aria-label={T.timePick}>
              {LENGTHS.map((n) => (
                <button key={n} type="button" className="scr-pick" aria-pressed={n === length} onClick={() => setLength(n)} data-testid={`time-${n}`}>
                  {fill(T.minutes, { n })}
                </button>
              ))}
            </div>
            <ol className="scr-plan">
              {parts.map((p) => (
                <li key={p.id}>
                  <i style={{ background: PLAN_COLOR[p.id][0] }} aria-hidden />
                  <span className="scr-jp" lang="ja">
                    {PLAN_JA[p.id]}
                  </span>
                  <span>{T.plan[p.id]}</span>
                  <b>{fill(T.minutes, { n: p.n })}</b>
                </li>
              ))}
            </ol>
            <div className="scr-spread">
              <label>
                {T.start}
                <select value={from} onChange={(e) => setFrom(e.target.value)}>
                  {[...new Set([soon, ...HOURS])].sort().map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </select>
              </label>
              <p>
                {T.end} <b className="jh-serif">{clockAt(from, length)}</b>
              </p>
            </div>
          </div>
        </div>
        <div className="scr-spread is-foot">
          <p aria-live="polite">{T.planNote[length]}</p>
          <span>
            <button type="button" className="scr-btn is-line" onClick={ringBell} data-testid="time-bell">
              {T.bell}
            </button>
            <button type="button" className="scr-btn" onClick={() => onStart(length)} data-testid="time-start">
              {fill(T.startNow, { n: length })}
            </button>
          </span>
        </div>
      </div>
    </section>
  );
}

function Notebook({ T, data }: { T: ClassroomText; data: ClassDashboardData }) {
  const { locale } = useI18n();
  const notes = useCourseNotes(data.course, true);
  const [key, setKey] = useState<string | null>(null);
  const items = notes?.items ?? [];
  const note: Note | null = items.find((x) => x.lesson_key === key) ?? items[0] ?? null;
  const day = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long" });
  return (
    <section className="scr-sec" aria-labelledby="scr-notes" data-testid="dash-notes">
      <div className="scr-panelbox is-blue">
        <div className="scr-two">
          <h2 id="scr-notes" className="jh-serif jh-h2">
            {T.notesTitle}
          </h2>
          <p>{T.notesLead}</p>
        </div>
        {!notes ? (
          <p aria-busy className="scr-history">
            …
          </p>
        ) : note ? (
          <div className="scr-notes">
            <div className="scr-notelist" role="group" aria-label={T.notesList}>
              {items.map((x) => (
                <button key={x.lesson_key} type="button" aria-pressed={x === note} onClick={() => setKey(x.lesson_key)} data-testid="note-row">
                  <span className="scr-jp" lang="ja">
                    {x.title}
                  </span>
                  <small>{day.format(new Date(x.finished_at ?? x.updated_at))}</small>
                  <b>{x.finished_at ? T.done : T.going}</b>
                </button>
              ))}
            </div>
            <NotePage title={note.title} page={note.page} date={note.finished_at ?? note.updated_at} finished={!!note.finished_at}>
              <div className="scr-actions">
                <Link href={note.href} className="scr-btn" data-testid="note-open">
                  {T.reopen}
                </Link>
                {note.page.wrong.length > 0 && (
                  <Link href={`${note.href}${note.href.includes("?") ? "&" : "?"}step=try`} className="scr-btn is-line" data-testid="note-redo">
                    {fill(T.redo, { n: note.page.wrong.length })}
                  </Link>
                )}
              </div>
            </NotePage>
          </div>
        ) : (
          <div className="scr-notes" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
            <article className="scr-book" data-testid="notes-empty">
              <h3>{notes.error ? T.notesFailed : T.notesEmpty}</h3>
              {!notes.error && <p className="scr-book-mean">{T.notesEmptyBody}</p>}
            </article>
          </div>
        )}
        <History T={T} data={data} />
      </div>
    </section>
  );
}

const SHORT = 3;
function History({ T, data }: { T: ClassroomText; data: ClassDashboardData }) {
  const { locale } = useI18n();
  const [all, setAll] = useState(false);
  const items = data.history;
  const day = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="scr-history" data-testid="dash-history">
      <h3>{T.history}</h3>
      {!items ? (
        <p aria-busy>…</p>
      ) : !items.length ? (
        <p data-testid="dash-history-empty">{data.historyError ? T.historyFailed : T.historyEmpty}</p>
      ) : (
        <>
          <ul>
            {(all ? items : items.slice(0, SHORT)).map((x) => (
              <li key={x.id} data-testid="dash-history-item">
                <b>{x.title}</b>
                <span>{x.at ? day.format(new Date(x.at)) : ""}</span>
                <span>{x.score != null ? fill(T.score, { n: x.score }) : x.done ? T.done : T.going}</span>
                <Link href={x.href}>{T.view}</Link>
              </li>
            ))}
          </ul>
          {items.length > SHORT && (
            <button type="button" aria-expanded={all} onClick={() => setAll(!all)} data-testid="dash-history-all">
              {all ? T.showLess : T.showAll}
            </button>
          )}
        </>
      )}
    </div>
  );
}

function GoalCard({ T, left, module, level }: { T: ClassroomText; left: number; module: string; level: string | null }) {
  const { locale } = useI18n();
  const [times, setTimes] = useState<(typeof TIMES)[number]>(3);
  const [today] = useState(() => new Date());
  const end = new Date(today);
  end.setDate(end.getDate() + Math.ceil((left * 7) / times));
  const iso = `${end.getFullYear()}-${two(end.getMonth() + 1)}-${two(end.getDate())}`;
  const lv = level && /^N[1-5]$/.test(level) ? level.slice(1) : null;
  return (
    <section className="scr-sec" aria-labelledby="scr-when" style={{ paddingBottom: 84 }} data-testid="dash-goal">
      <div className="scr-panelbox is-red">
        <div>
          <h2 id="scr-when" className="jh-serif jh-h2">
            {T.goalTitle}
          </h2>
          <p>{T.goalAsk}</p>
          <div className="scr-times" role="group" aria-label={T.goalAsk}>
            {TIMES.map((n) => (
              <button key={n} type="button" aria-pressed={n === times} onClick={() => setTimes(n)} data-testid={`goal-${n}`}>
                {fill(T.times, { n })}
              </button>
            ))}
          </div>
        </div>
        <div className="scr-ticket" aria-live="polite">
          <p>{fill(T.goalLast, { m: module })}</p>
          <p className="jh-serif" data-testid="goal-date">
            {new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" }).format(end)}
          </p>
          <p>{fill(T.goalNote, { n: left, k: times })}</p>
          <Link href={`/planner?${new URLSearchParams({ tab: "buat", ...(lv ? { level: lv } : {}), exam: iso })}`} className="scr-btn is-full" data-testid="goal-save">
            {T.goalSave}
          </Link>
        </div>
      </div>
    </section>
  );
}

function GuideDialog({ onClose }: { onClose: () => void }) {
  const { t, locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const custom = usePageVideo(guideSlots(usePathname()));
  const [failed, setFailed] = useState(false);
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      className="scr-guide"
      aria-label={T.guide}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      data-testid="dash-guide-dialog"
    >
      {custom !== undefined && (
        // Rekaman bawaan tidak bersuara
        <video src={custom?.url ?? SMART_CLASSROOM_GUIDE.src} poster={custom?.poster ?? SMART_CLASSROOM_GUIDE.poster} controls autoPlay muted={!custom} playsInline onError={() => setFailed(true)} />
      )}
      {failed && <p role="alert">{t("classDash.guideFailed")}</p>}
      <form method="dialog">
        <button className="scr-small">{T.close}</button>
      </form>
    </dialog>
  );
}
