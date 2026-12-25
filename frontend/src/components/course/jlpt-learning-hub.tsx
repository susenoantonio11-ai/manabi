"use client";

/**
 * Persiapan & Simulasi Ujian JLPT (/course/jlpt), docs/109. Desain disetujui user 2026-12-25, mengikuti identitas beranda:
 * lima kotak level 始 歩 登 望 頂, kemampuan dan enam bekal per level, video Smart Exam Room, hasil simulasi yang memberi
 * langkah belajar, lalu tujuan yang menjadi rencana belajar. Semua angka hanya dari GET /jlpt/overview dan simulasi
 * terakhir milik siswa. Teks di jlpt-text.ts.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, Play } from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { EXAM_VIDEO } from "@/components/landing/home-data";
import { HOME_TEXT } from "@/components/landing/home-text";
import { api } from "@/lib/api";
import { COURSE_LABEL_JLPT } from "@/lib/course-labels";
import { SMART_EXAM_ROOM, examSetupHref, isFinished, sessionScore } from "@/lib/exam-room";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { JLPT_LEVELS, JLPT_MODULES, jlptLevelHref } from "@/lib/jlpt-landing";
import { jlptOverviewSchema, type JlptOverview } from "@/lib/jlpt-schemas";
import { usePageVideo } from "@/lib/page-videos";
import { practiceStartHref } from "@/lib/practice-links";
import { sessionBriefSchema, sessionSchema, type PracticeSession } from "@/lib/practice-schemas";
import { JLPT_TEXT, fill, type JlptCategory, type JlptGoal, type JlptText } from "./jlpt-text";
import "./jlpt-learning-hub.css";

const N = (level: number) => `N${level}`;
const pctOf = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);

export function JlptLearningHub() {
  const { locale } = useI18n();
  const T = JLPT_TEXT[locale];
  const [data, setData] = useState<Record<number, JlptOverview>>({});
  const [first, setFirst] = useState<JlptOverview | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  // Tanpa pilihan, server memakai level target siswa (belum ada target = N5)
  const level = picked ?? first?.level ?? 5;
  useEffect(() => {
    let alive = true;
    api(picked ? `/jlpt/overview?level=${picked}` : "/jlpt/overview", jlptOverviewSchema)
      .then((d) => {
        if (!alive) return;
        setData((x) => ({ ...x, [d.level]: d }));
        setFirst((x) => x ?? d);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [picked, tick]);
  return (
    <div className="jh" data-testid="jlpt-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/course" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/course">Course</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{COURSE_LABEL_JLPT}</strong>
        </nav>
      </div>
      <section aria-labelledby="jh-title">
        <div className="jh-hero">
          <h1 id="jh-title" className="jh-serif">
            <span>{T.title[0]}</span> <span>{T.title[1]}</span>
          </h1>
          <div>
            <p>
              <b>{T.leadBold}</b> {T.lead}
            </p>
            <div className="jh-row">
              <Link href={jlptLevelHref(level)} className="jh-btn is-red" data-testid="jlpt-start">
                {T.start}
              </Link>
              <a href="#level" className="jh-btn" data-testid="jlpt-find">
                {T.find}
              </a>
            </div>
          </div>
        </div>
        <Levels T={T} level={level} pick={setPicked} levels={first?.levels} />
        {failed && (
          <p className="jh-error" role="alert" data-testid="jlpt-error">
            {T.failed}{" "}
            <button type="button" onClick={() => setTick((x) => x + 1)}>
              {T.retry}
            </button>
          </p>
        )}
      </section>
      <Ability T={T} level={level} data={data[level]} />
      <ExamRoom T={T} />
      <Result T={T} level={level} />
      <Goal T={T} overview={first} />
    </div>
  );
}

const STEP_KANJI = ["始", "歩", "登", "望", "頂"];

function Levels({ T, level, pick, levels }: { T: JlptText; level: number; pick: (l: number) => void; levels?: JlptOverview["levels"] }) {
  const state = (lv: number) => {
    const c = levels?.find((x) => x.level === lv);
    if (!c) return "–";
    // Dibulatkan ke bawah supaya "Sudah dikuasai" hanya muncul saat benar-benar selesai
    const pct = Math.floor(c.progress_pct ?? 0);
    return pct >= 100 ? T.mastered : pct > 0 ? fill(T.progress, { n: pct }) : T.fresh;
  };
  return (
    <ol className="jh-levels" aria-label={T.levels}>
      {JLPT_LEVELS.map((lv, i) => (
        <li key={lv}>
          <button type="button" aria-pressed={lv === level} onClick={() => pick(lv)} data-testid={`jlpt-level-${lv}`}>
            <span className="jh-lv-n">{N(lv)}</span>
            <span className="jh-lv-k" lang="ja" aria-hidden>
              {STEP_KANJI[i]}
            </span>
            <span className="jh-lv-t">
              <b>{T.steps[i]}</b>
              <span>{T.names[i]}</span>
              <span data-testid={`jlpt-state-${lv}`}>{state(lv)}</span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

/** Kemampuan di level terpilih dan enam pintu ke modul MANABI yang sudah ada. */
function Ability({ T, level, data }: { T: JlptText; level: number; data?: JlptOverview }) {
  const i = JLPT_LEVELS.indexOf(level);
  const stat = (key: string): { pct?: number; text: string } => {
    const m = data?.modules.find((x) => x.key === key);
    if (!m) return { text: "–" };
    if (key === "mock") return { text: m.done ? fill(T.mocks, { n: m.done }) : T.noMock };
    if (!m.total) return { text: T.empty };
    if (m.done == null) return { text: fill(key === "reading" ? T.reading : T.listening, { n: m.total }) };
    const pct = pctOf(m.done, m.total);
    return { pct, text: `${pct}%` };
  };
  return (
    <section id="level" className="jh-panel is-cream" aria-labelledby="jh-ability" aria-busy={!data}>
      <div className="jh-two">
        <div>
          <h2 id="jh-ability" className="jh-serif jh-h2">
            {fill(T.can, { level: N(level) })}
          </h2>
          <dl className="jh-can">
            {([["読", T.readTitle, T.read[i]], ["聞", T.hearTitle, T.hear[i]]] as const).map(([ja, name, text]) => (
              <div key={ja}>
                <span lang="ja" aria-hidden>
                  {ja}
                </span>
                <dt>{name}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h3 className="jh-h3">{fill(T.modules, { level: N(level) })}</h3>
          <div className="jh-mods" data-testid="jlpt-modules">
            {JLPT_MODULES.map((m) => {
              const s = stat(m.key);
              return (
                <Link key={m.key} href={m.href(level)} data-testid={`jlpt-mod-${m.key}`}>
                  <span lang="ja">{m.short}</span>
                  <b>{T.mod[m.key === "choukai" ? "listening" : m.key]}</b>
                  {s.pct != null && (
                    <span className="jh-bar" aria-hidden>
                      <i style={{ width: `${s.pct}%` }} />
                    </span>
                  )}
                  <span className={s.pct != null ? "jh-val" : "jh-val is-text"}>{s.text}</span>
                  <ChevronRight aria-hidden />
                </Link>
              );
            })}
          </div>
          <Link href={jlptLevelHref(level)} className="jh-btn is-black" data-testid="jlpt-learn">
            {fill(T.learn, { level: N(level) })}
          </Link>
        </div>
      </div>
      <p className="jh-source">
        {T.source[0]} <a href="https://www.jlpt.jp/e/about/levelsummary.html">jlpt.jp</a>
        {T.source[1]}
      </p>
    </section>
  );
}

/** Video diputar di tempat sampulnya dan baru dimuat setelah ditekan. */
function ExamRoom({ T }: { T: JlptText }) {
  const { locale } = useI18n();
  const custom = usePageVideo(["jlpt-demo"]);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const stop = () => {
    setPlaying(false);
    // Tombol baru muncul lagi setelah render
    requestAnimationFrame(() => btn.current?.focus({ preventScroll: true }));
  };
  return (
    <section className="jh-sec" aria-labelledby="jh-room">
      <div className="jh-head">
        <h2 id="jh-room" className="jh-serif jh-h2">
          {SMART_EXAM_ROOM}
        </h2>
        <p>{T.roomBody}</p>
      </div>
      <div className="jh-video" data-testid="jlpt-demo">
        {/* eslint-disable-next-line @next/next/no-img-element -- srcset manual dari /public, sampul pengganti dari penyimpanan */}
        <img src={custom?.poster ?? EXAM_VIDEO.poster} srcSet={custom ? undefined : EXAM_VIDEO.posterSet} sizes="(max-width: 1440px) 100vw, 1392px" width={1920} height={1080} alt={custom ? "" : T.poster} loading="lazy" />
        {playing ? (
          <video
            src={custom?.url ?? EXAM_VIDEO.src}
            controls
            autoPlay
            playsInline
            aria-label={T.video}
            onEnded={stop}
            onError={() => {
              setFailed(true);
              stop();
            }}
            data-testid="jlpt-demo-video"
          />
        ) : (
          <button
            ref={btn}
            type="button"
            className="jh-play"
            disabled={custom === undefined}
            onClick={() => {
              setFailed(false);
              setPlaying(true);
            }}
            data-testid="jlpt-demo-play"
          >
            <span>
              <Play aria-hidden />
            </span>
            {T.play}
          </button>
        )}
      </div>
      {failed && (
        <p className="jh-error" role="alert">
          {T.videoFailed}
        </p>
      )}
      <p className="jh-note" data-testid="jlpt-note">
        {HOME_TEXT[locale].exam.note}
      </p>
      <ul className="jh-features" data-testid="jlpt-features">
        {T.features.map(([name, text]) => (
          <li key={name}>
            <b>{name}</b>
            {text}
          </li>
        ))}
      </ul>
      <Link href="/exam" className="jh-btn is-red" data-testid="jlpt-enter-exam-room">
        {T.enter}
      </Link>
    </section>
  );
}

const PARTS: { key: JlptCategory; ja: string; mark: string; study: (lv: number) => string; drill: (lv: number) => string }[] = [
  { key: "kanji", ja: "漢字", mark: "書", study: (lv) => `/kanji/learn?level=${lv}`, drill: (lv) => `/kanji/practice?level=${lv}` },
  { key: "vocabulary", ja: "語彙", mark: "覚", study: (lv) => `/library/vocabulary?tab=jlpt&level=${lv}`, drill: (lv) => practiceStartHref("learning", { category: "vocabulary", level: lv }) },
  { key: "grammar", ja: "文法", mark: "学", study: (lv) => `/grammar/learn?level=${lv}`, drill: (lv) => `/grammar/practice?level=${lv}` },
  { key: "reading", ja: "読解", mark: "読", study: () => "/practice/reading/library", drill: (lv) => `/practice/reading/class?level=${lv}` },
  { key: "listening", ja: "聴解", mark: "聞", study: (lv) => `/course/jlpt/choukai?level=${lv}`, drill: (lv) => `/practice/choukai/practice?level=${lv}` },
];

/** Simulasi JLPT terakhir milik siswa. undefined = masih dimuat, null = belum ada atau gagal dimuat. */
function useLastMock() {
  const [last, setLast] = useState<PracticeSession | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    api("/practice/sessions?limit=100", sessionBriefSchema.array())
      .then((all) => {
        const at = (s: (typeof all)[number]) => s.submitted_at ?? s.started_at;
        const mock = all.filter((s) => s.mode === "mock" && s.estimated_result?.level && isFinished(s)).sort((a, b) => at(b).localeCompare(at(a)))[0];
        return mock ? api(`/practice/sessions/${mock.id}`, sessionSchema) : null;
      })
      .catch(() => null)
      .then((s) => alive && setLast(s));
    return () => {
      alive = false;
    };
  }, []);
  return last;
}

function Result({ T, level }: { T: JlptText; level: number }) {
  const { locale } = useI18n();
  const last = useLastMock();
  const [picked, setPicked] = useState<JlptCategory | null>(null);
  const est = last?.estimated_result;
  const score = last && sessionScore(last);
  const lv = est?.level ?? level;
  const got = (key: JlptCategory) => {
    const rows = last?.breakdown?.filter((b) => b.category === key) ?? [];
    const n = rows.reduce((a, b) => a + b.total, 0);
    const c = rows.reduce((a, b) => a + b.correct, 0);
    return n ? { n, c, pct: pctOf(c, n) } : null;
  };
  const rows = PARTS.map((p) => ({ ...p, got: got(p.key) }));
  // Bagian terlemah terbuka lebih dulu, tanpa hasil = Kanji
  const weakest = rows.filter((r) => r.got).sort((a, b) => a.got!.pct - b.got!.pct)[0] ?? rows[0];
  const cur = rows.find((r) => r.key === picked) ?? weakest;
  const vars = { level: N(lv), part: T.mod[cur.key] };
  const tip = !cur.got ? T.tip.none : cur.got.pct >= 80 ? T.tip.strong : cur.got.pct >= 60 ? T.tip.good : T.tip.weak;
  const wrong = !!last && !!cur.got && cur.got.c < cur.got.n;
  const steps = [
    wrong ? { mark: "見", text: T.review, href: `/mock-exam/session/${last.id}` } : { mark: cur.mark, text: T.study[cur.key], href: cur.study(lv) },
    { mark: "練", text: T.drill[cur.key], href: cur.drill(lv) },
    { mark: "試", text: last ? T.again : T.first, href: examSetupHref("jlpt", { level: lv }) },
  ];
  return (
    <section className="jh-panel is-blue" aria-labelledby="jh-result" aria-busy={last === undefined} data-testid="jlpt-result">
      <div className="jh-head">
        <h2 id="jh-result" className="jh-serif jh-h2 is-small">
          {T.resultTitle}
        </h2>
        <p>{T.resultBody}</p>
      </div>
      <div className="jh-two">
        <div>
          <div className="jh-score">
            <svg viewBox="0 0 120 120" aria-hidden>
              <circle cx="60" cy="60" r="55" strokeWidth="6" />
              <circle cx="60" cy="60" r="47" strokeWidth="2" />
              <text x="60" y="75" textAnchor="middle">
                {est?.verdict === "pass" ? "合格" : N(lv)}
              </text>
            </svg>
            {last && score ? (
              <p>
                <b>{fill(T.latest, { level: N(lv), date: new Date(last.submitted_at ?? last.started_at).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" }) })}</b>
                <span className="jh-big" data-testid="jlpt-score">
                  {score.value} <small>/ {score.max}</small>
                </span>
                {est?.verdict && fill(T.verdict[est.verdict], { n: est.pass_total ?? est.official_pass_total })}
              </p>
            ) : (
              <p data-testid="jlpt-no-result">
                <b>{last === undefined ? "–" : T.noResult}</b>
                {last === null && <span>{T.noResultBody}</span>}
              </p>
            )}
          </div>
          <div className="jh-parts" role="group" aria-label={T.parts}>
            {rows.map((r) => (
              <button key={r.key} type="button" aria-pressed={r.key === cur.key} onClick={() => setPicked(r.key)} data-testid={`jlpt-part-${r.key}`}>
                <span lang="ja">{r.ja}</span>
                <b>{T.mod[r.key]}</b>
                <b>{r.got ? `${r.got.pct}%` : "–"}</b>
                <span className={r.got && r.got.pct >= 70 ? "jh-bar is-ink" : "jh-bar"} aria-hidden>
                  <i style={{ width: `${r.got?.pct ?? 0}%` }} />
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="jh-card" aria-live="polite" data-testid="jlpt-steps">
          <h3 className="jh-serif">{fill(tip, vars)}</h3>
          <p>{cur.got ? fill(T.tipBody, cur.got) : T.tipNone[cur.key]}</p>
          {steps.map((s) => (
            <Link key={s.href} href={s.href}>
              <span lang="ja" aria-hidden>
                {s.mark}
              </span>
              <span>
                <b>{fill(s.text[0], vars)}</b>
                {s.text[1]}
              </span>
              <ChevronRight aria-hidden />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const GOALS: JlptGoal[] = ["work", "study", "live", "culture"];
const GOAL_KEY = "manabi.jlpt.goal";

/** Tujuan disimpan di perangkat, level dan tanggalnya diteruskan ke Study Planner. */
function Goal({ T, overview }: { T: JlptText; overview: JlptOverview | null }) {
  const [goal, setGoal] = useState<JlptGoal>("work");
  const [target, setTarget] = useState<number | null>(null);
  const [date, setDate] = useState<string | null>(null);
  useEffect(() => {
    try {
      const saved = GOALS.find((g) => g === window.localStorage.getItem(GOAL_KEY));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- penyimpanan perangkat baru bisa dibaca setelah tampil
      if (saved) setGoal(saved);
    } catch {
      // penyimpanan diblokir: pilihan berlaku sampai halaman ditutup
    }
  }, []);
  const lv = target ?? overview?.target_level ?? 5;
  const day = date ?? overview?.target_exam_date ?? "";
  const plan = new URLSearchParams({ tab: "buat", level: String(lv), ...(day && { exam: day }) });
  const choose = (g: JlptGoal) => {
    setGoal(g);
    try {
      window.localStorage.setItem(GOAL_KEY, g);
    } catch {
      // abaikan
    }
  };
  return (
    <section className="jh-panel is-red" aria-labelledby="jh-goal" data-testid="jlpt-goal">
      <div>
        <h2 id="jh-goal" className="jh-serif jh-h2 is-big">
          {T.goalTitle}
        </h2>
        <p>{T.goalBody}</p>
        <div className="jh-chips" role="group" aria-label={T.goalGroup}>
          {GOALS.map((g) => (
            <button key={g} type="button" aria-pressed={g === goal} onClick={() => choose(g)}>
              {T.goals[g]}
            </button>
          ))}
        </div>
        <div className="jh-chips is-levels" role="group" aria-label={T.targetGroup}>
          {JLPT_LEVELS.map((x) => (
            <button key={x} type="button" aria-pressed={x === lv} onClick={() => setTarget(x)}>
              {N(x)}
            </button>
          ))}
        </div>
      </div>
      <div className="jh-promise">
        <b>{T.promise}</b>
        <p className="jh-serif" data-testid="jlpt-promise">
          {fill(T.sentence[goal], { level: N(lv) })}
        </p>
        <label htmlFor="jh-date">{T.date}</label>
        <input id="jh-date" type="date" min={overview?.today} value={day} onChange={(e) => setDate(e.target.value)} />
        <Link href={`/planner?${plan}`} className="jh-btn is-black" data-testid="jlpt-plan">
          {T.plan}
        </Link>
      </div>
    </section>
  );
}
