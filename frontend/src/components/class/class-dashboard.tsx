"use client";

/**
 * Dashboard Smart Classroom (docs/69): halaman pertama setiap kelas sebelum masuk ruang belajar.
 * Isi: judul + tagline (sekali), strip Level/Modul/Pertemuan/Estimasi + tombol masuk, lalu Video Panduan, Analytics
 * Progress, Riwayat Belajar (kiri) dan Progress Belajar Modul, Jadwal Belajar, Ringkasan Progress Saya (kanan).
 *
 * Semua angka dari data nyata: progres dan riwayat dikirim halaman kelas, jadwal dan target dari Study Planner.
 * Data yang belum ada ditulis apa adanya, tidak pernah diisi angka contoh.
 * Semua teks hitam, merah hanya ikon/garis/tombol, hijau untuk yang sudah selesai.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Check,
  CircleCheck,
  CirclePlay,
  Clock3,
  Gauge,
  Layers,
  MonitorPlay,
  Play,
  Trophy,
} from "lucide-react";
import { SmartClassroomActions, type VirtualFocus } from "@/components/class/ai-virtual-class";
import { api } from "@/lib/api";
import { SMART_CLASSROOM, SMART_CLASSROOM_GUIDE } from "@/lib/brand-assets";
import { INTL_LOCALE, useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { guideSlots, usePageVideo } from "@/lib/page-videos";
import { hhmm, plannerSchema, type Planner } from "@/lib/planner-schemas";
import { classHistorySchema } from "@/lib/practice-schemas";

const k = (key: string) => key as I18nKey;

/** Satuan yang dihitung kelas ini. */
export type DashUnit = "meeting" | "question" | "kanji" | "word";
export type DashCount = { done: number; total: number; unit: DashUnit };
export type DashHistoryItem = {
  id: string;
  title: ReactNode;
  done: boolean;
  /** ISO atau epoch ms. null = tanggal tidak tercatat. */
  at: string | number | null;
  minutes: number | null;
  /** 0-100, null = belum ada nilai. */
  score: number | null;
  href: string;
};
export type ClassDashboardData = {
  /** Contoh "N1". null = masih dimuat atau tidak ada. */
  level: string | null;
  /** true = level JLPT (label "Level (JLPT)"). */
  jlpt?: boolean;
  module: string | null;
  meeting: string | null;
  /** Durasi materi bila tercatat (mis. audio Choukai). Tanpa ini dipakai lama sesi di Study Planner. */
  minutes?: number | null;
  moduleCount: DashCount | null;
  summary: DashCount | null;
  /** null = masih dimuat. */
  history: DashHistoryItem[] | null;
  historyError?: boolean;
  /** Rata-rata nilai 0-100. Tanpa ini dihitung dari riwayat. */
  average?: number | null;
  /** Jenis sesi Study Planner yang termasuk kelas ini. Kosong = semua. */
  planKinds?: string[];
  /** Parameter URL yang dibawa saat masuk kelas (mis. pertemuan yang tampil di dashboard). */
  enterParams?: Record<string, string>;
  /** Bagian khusus kelas di bawah kartu standar (mis. modul Kanji). enter(null) = roadmap kelas, selain itu ruang Smart Classroom. */
  extra?: (enter: EnterClass) => ReactNode;
};
export type EnterClass = (focus: VirtualFocus | null, params?: Record<string, string>) => void;

/** Parameter URL yang menunjuk langsung ke isi kelas: tautan seperti ini melewati dashboard. */
const DEEP = ["tab", "drill", "room", "lesson", "point", "char", "kanji", "set", "word", "q"];

/** Halaman kelas sedang menampilkan dashboard atau isi kelas (?view=dashboard|class). */
export function useClassView() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const v = params.get("view");
  const view: "dashboard" | "class" = v === "class" || (v !== "dashboard" && DEEP.some((x) => params.has(x))) ? "class" : "dashboard";
  const openClass = useCallback(
    (extra?: Record<string, string>) => {
      const q = new URLSearchParams(params.toString());
      for (const [a, b] of Object.entries(extra ?? {})) q.set(a, b);
      q.set("view", "class");
      router.push(`${pathname}?${q}`);
    },
    [params, pathname, router],
  );
  const openDashboard = useCallback(() => {
    const q = new URLSearchParams(params.toString());
    q.delete("tab");
    q.delete("drill");
    q.delete("room");
    q.set("view", "dashboard");
    router.replace(`${pathname}?${q}`);
  }, [params, pathname, router]);
  return { view, openClass, openDashboard };
}

/** Riwayat latihan satu kategori dan level milik akun ini (GET /practice/class-history). null = memuat. */
export function useClassHistory(category: string | null, level: number | null) {
  const { view } = useClassView();
  const key = `${category}|${level ?? ""}`;
  const [state, setState] = useState<{ key: string; items: DashHistoryItem[]; average: number | null; error: boolean } | null>(null);
  // Dimuat ulang setiap kembali ke dashboard supaya latihan yang baru selesai langsung tercatat.
  const enabled = view === "dashboard" && !!category;
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    api(`/practice/class-history?category=${category}${level ? `&level=${level}` : ""}`, classHistorySchema)
      .then(
        (r) =>
          alive &&
          setState({
            key,
            average: r.average_pct,
            error: false,
            items: r.items.map((x) => ({
              id: x.id,
              title: `${x.title} (${x.answered}/${x.total})`,
              done: x.status !== "in_progress",
              at: x.last_at,
              minutes: x.minutes,
              score: x.score_pct,
              href: `/practice/session/${x.id}`,
            })),
          }),
      )
      .catch(() => alive && setState({ key, items: [], average: null, error: true }));
    return () => {
      alive = false;
    };
  }, [enabled, category, level, key]);
  const cur = state?.key === key ? state : null;
  return { history: cur?.items ?? null, average: cur?.average ?? null, historyError: cur?.error ?? false };
}

function usePlanner() {
  const [state, setState] = useState<{ data: Planner | null; error: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    api("/planner?days=28", plannerSchema)
      .then((data) => alive && setState({ data, error: false }))
      .catch(() => alive && setState({ data: null, error: true }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

export function ClassDashboard({ data, onEnter }: { data: ClassDashboardData; onEnter: EnterClass }) {
  const { t } = useI18n();
  const planner = usePlanner();
  const session = planner?.data?.plan?.weekly_schedule.session_minutes ?? null;
  return (
    <div className="cdb" data-testid="class-dashboard">
      <AccessStrip data={data} session={session} loading={!planner} onEnter={(focus) => onEnter(focus ?? "board")} />
      <div className="cdb-grid">
        <div className="cdb-left">
          <GuideCard />
          <section className="mcl-card cdb-card cdb-analytics" aria-labelledby="cdb-analytics">
            <h3 id="cdb-analytics">
              <ChartNoAxesColumnIncreasing aria-hidden /> {t(k("classDash.analytics"))}
            </h3>
            <p>{t(k("classDash.analyticsDesc"))}</p>
            <Link href="/analytics" className="cdb-btn is-outline" data-testid="dash-analytics">
              {t(k("classDash.analyticsCta"))} <ArrowRight aria-hidden />
            </Link>
          </section>
          <HistoryCard items={data.history} error={!!data.historyError} />
        </div>
        <div className="cdb-right">
          <ProgressCard data={data} planner={planner} />
          <ScheduleCard planner={planner} kinds={data.planKinds ?? []} />
          <SummaryCard data={data} />
        </div>
      </div>
      {data.extra?.(onEnter)}
    </div>
  );
}

export function DashboardHeading() {
  const { t } = useI18n();
  return (
    <header className="cdb-heading">
      <p className="mcl-eyebrow">MANABI STUDIO</p>
      <h1>{SMART_CLASSROOM}</h1>
      <p className="cdb-tagline">{t(k("virtualClass.bannerText"))}</p>
    </header>
  );
}

function AccessStrip({ data, session, loading, onEnter }: { data: ClassDashboardData; session: number | null; loading: boolean; onEnter: (focus?: VirtualFocus) => void }) {
  const { t } = useI18n();
  const minutes = data.minutes ?? session;
  return (
    <section className="mcl-card cdb-strip" aria-label={SMART_CLASSROOM} data-testid="dash-strip">
      <dl className="cdb-facts">
        <div>
          <Gauge aria-hidden />
          <dt>{t(k(data.jlpt ? "classDash.levelJlpt" : "classDash.level"))}</dt>
          <dd>{data.level ? <span className="cdb-pill" data-testid="dash-level">{data.level}</span> : "…"}</dd>
        </div>
        <div>
          <Layers aria-hidden />
          <dt>{t(k("classDash.module"))}</dt>
          <dd data-testid="dash-module">{data.module ?? t(k("classDash.notYet"))}</dd>
        </div>
        <div>
          <CalendarDays aria-hidden />
          <dt>{t(k("classDash.meeting"))}</dt>
          <dd data-testid="dash-meeting">{data.meeting ?? t(k("classDash.notYet"))}</dd>
        </div>
        <div>
          <Clock3 aria-hidden />
          <dt>{t(k("classDash.estimate"))}</dt>
          <dd data-testid="dash-estimate">
            {minutes ? t(k(data.minutes ? "classDash.minutes" : "classDash.minutesPerSession"), { n: minutes }) : loading ? "…" : t(k("classDash.notSet"))}
          </dd>
        </div>
      </dl>
      <SmartClassroomActions onEnter={onEnter} />
    </section>
  );
}

function mmss(s: number) {
  const n = Math.round(s);
  return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
}

function GuideCard() {
  const { t } = useI18n();
  const [playing, setPlaying] = useState(false);
  const custom = usePageVideo(guideSlots(usePathname()));
  const guide = custom ? { src: custom.url, poster: custom.poster, seconds: custom.duration, sound: true } : { ...SMART_CLASSROOM_GUIDE, sound: false };
  return (
    <section className="mcl-card cdb-card cdb-guide" aria-labelledby="cdb-guide">
      <button type="button" className="cdb-thumb" onClick={() => setPlaying(true)} aria-label={t(k("classDash.guideCta"))} data-testid="dash-guide-thumb">
                {/* eslint-disable-next-line @next/next/no-img-element -- sampul video panduan, dari /public atau object storage */}
        {custom !== undefined && <img src={guide.poster} alt="" loading="lazy" />}
        <span className="cdb-play">
          <Play aria-hidden />
        </span>
        <span className="cdb-time">{mmss(guide.seconds)}</span>
      </button>
      <div>
        <h3 id="cdb-guide">
          <MonitorPlay aria-hidden /> {t(k("classDash.guide"))}
        </h3>
        <p>{t(k("classDash.guideDesc"))}</p>
        <button type="button" className="cdb-btn" onClick={() => setPlaying(true)} data-testid="dash-guide">
          {t(k("classDash.guideCta"))} <ArrowRight aria-hidden />
        </button>
      </div>
      {playing && custom !== undefined && <GuideDialog guide={guide} onClose={() => setPlaying(false)} />}
    </section>
  );
}

type Guide = { src: string; poster: string; seconds: number; /** Rekaman bawaan tidak bersuara. */ sound: boolean };

function GuideDialog({ guide, onClose }: { guide: Guide; onClose: () => void }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      className="cdb-dialog"
      aria-label={t(k("classDash.guide"))}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      data-testid="dash-guide-dialog"
    >
      <div>
        <video src={guide.src} poster={guide.poster} controls autoPlay muted={!guide.sound} playsInline onError={() => setFailed(true)} />
        {failed && <p role="alert">{t(k("classDash.guideFailed"))}</p>}
        <form method="dialog">
          <button className="mcl-outline-btn">{t(k("classShell.close"))}</button>
        </form>
      </div>
    </dialog>
  );
}

const SHORT = 3;

function HistoryCard({ items, error }: { items: DashHistoryItem[] | null; error: boolean }) {
  const { t, locale } = useI18n();
  const [all, setAll] = useState(false);
  const fmt = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric" });
  const shown = all ? (items ?? []) : (items ?? []).slice(0, SHORT);
  return (
    <section className="mcl-card cdb-card cdb-history" aria-labelledby="cdb-history" data-testid="dash-history">
      <div className="cdb-head">
        <h3 id="cdb-history">
          <Clock3 aria-hidden /> {t(k("classDash.history"))}
        </h3>
        {(items?.length ?? 0) > SHORT && (
          <button type="button" className="cdb-link" aria-expanded={all} onClick={() => setAll(!all)} data-testid="dash-history-all">
            {t(k(all ? "classDash.showLess" : "classDash.showAll"))} <ArrowRight aria-hidden />
          </button>
        )}
      </div>
      {!items ? (
        <div className="cdb-skel is-tall" aria-busy />
      ) : !items.length ? (
        <div className="cdb-empty" data-testid="dash-history-empty">
          <BookOpen aria-hidden />
          <b>{t(k(error ? "classDash.loadFailed" : "classDash.historyEmpty"))}</b>
          {!error && <p>{t(k("classDash.historyEmptyNote"))}</p>}
        </div>
      ) : (
        <ul>
          {shown.map((x) => (
            <li key={x.id} data-testid="dash-history-item">
              <span className={`cdb-state${x.done ? " is-done" : ""}`} role="img" aria-label={t(k(x.done ? "classDash.done" : "classDash.inProgress"))}>
                {x.done ? <Check aria-hidden /> : <CirclePlay aria-hidden />}
              </span>
              <b>{x.title}</b>
              <span className="cdb-meta">
                <CalendarDays aria-hidden /> {x.at ? fmt.format(new Date(x.at)) : t(k("classDash.noDate"))}
              </span>
              <span className="cdb-meta">
                {x.minutes != null && (
                  <>
                    <Clock3 aria-hidden /> {t(k("classDash.min"), { n: x.minutes })}
                  </>
                )}
              </span>
              <span className={`cdb-score${x.score == null ? " is-none" : ""}`}>
                {x.score != null ? t(k("classDash.score"), { n: x.score }) : t(k(x.done ? "classDash.noScore" : "classDash.inProgress"))}
              </span>
              <Link href={x.href} className="cdb-btn is-outline is-sm">
                {t(k("classDash.view"))} <ArrowRight aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ProgressCard({ data, planner }: { data: ClassDashboardData; planner: { data: Planner | null; error: boolean } | null }) {
  const { t, locale } = useI18n();
  const c = data.moduleCount;
  const pct = c?.total ? Math.round((c.done / c.total) * 100) : 0;
  const target = planner?.data?.plan?.ends_on ?? null;
  return (
    <section className="mcl-card cdb-card cdb-progress" aria-labelledby="cdb-progress" data-testid="dash-progress">
      <div className="cdb-head">
        <h3 id="cdb-progress">
          <ChartNoAxesColumnIncreasing aria-hidden /> {t(k("classDash.progress"))}
        </h3>
        {data.module && <span className="cdb-sub">{data.module}</span>}
      </div>
      {!c ? (
        <div className="cdb-skel" aria-busy />
      ) : (
        <div className="cdb-progress-body">
          <div className="cdb-donut" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-labelledby="cdb-progress">
            <svg viewBox="0 0 120 120" aria-hidden>
              <circle cx="60" cy="60" r="51" />
              {pct > 0 && <circle className="is-value" cx="60" cy="60" r="51" pathLength={100} strokeDasharray={`${pct} 100`} />}
            </svg>
            <span>
              <b data-testid="dash-progress-pct">{pct}%</b>
              {t(k("classDash.done"))}
            </span>
          </div>
          <ul>
            <li>
              <span className="cdb-state is-done">
                <Check aria-hidden />
              </span>
              {t(k(`classDash.unitDone.${c.unit}`), { n: c.done })}
            </li>
            <li>
              <span className="cdb-state">
                <CirclePlay aria-hidden />
              </span>
              {t(k(`classDash.unitLeft.${c.unit}`), { n: Math.max(0, c.total - c.done) })}
            </li>
            <li>
              <span className="cdb-state is-plain">
                <CalendarDays aria-hidden />
              </span>
              <span>
                {t(k("classDash.target"))}{" "}
                {!planner ? "…" : target ? (
                  <b>{new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${target}T00:00:00Z`))}</b>
                ) : (
                  t(k("classDash.notSet"))
                )}
              </span>
            </li>
          </ul>
        </div>
      )}
    </section>
  );
}

function ScheduleCard({ planner, kinds }: { planner: { data: Planner | null; error: boolean } | null; kinds: string[] }) {
  const { t, locale } = useI18n();
  const p = planner?.data;
  const items = (p?.items ?? [])
    .filter((x) => x.scheduled_for >= p!.today && (!kinds.length || kinds.includes(x.kind)))
    .sort((a, b) => a.start_at.localeCompare(b.start_at))
    .slice(0, SHORT);
  const day = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <section className="mcl-card cdb-card cdb-schedule" aria-labelledby="cdb-schedule" data-testid="dash-schedule">
      <div className="cdb-head">
        <h3 id="cdb-schedule">
          <CalendarDays aria-hidden /> {t(k("classDash.schedule"))}
        </h3>
        <Link href="/planner" className="cdb-link" data-testid="dash-calendar">
          {t(k("classDash.calendar"))} <ArrowRight aria-hidden />
        </Link>
      </div>
      {!planner ? (
        <div className="cdb-skel" aria-busy />
      ) : !items.length ? (
        <p className="cdb-note" data-testid="dash-schedule-empty">
          {t(k(planner.error ? "classDash.loadFailed" : p?.plan ? "classDash.scheduleNone" : "classDash.scheduleEmpty"))}
        </p>
      ) : (
        <ol>
          {items.map((x) => {
            const today = x.scheduled_for === p!.today;
            return (
              <li key={x.id} className={today ? "is-today" : undefined}>
                <span>{today ? t(k("classDash.today")) : day.format(new Date(`${x.scheduled_for}T00:00:00Z`))}</span>
                <Link href={x.href}>
                  <b>{x.title}</b>
                  <small>
                    {hhmm(x.start_at)} – {hhmm(x.end_at)}
                    {x.done && ` · ${t(k("classDash.done"))}`}
                  </small>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function SummaryCard({ data }: { data: ClassDashboardData }) {
  const { t } = useI18n();
  const c = data.summary;
  const scores = (data.history ?? []).flatMap((x) => (x.score == null ? [] : [x.score]));
  const average = data.average ?? (scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null);
  return (
    <section className="mcl-card cdb-card cdb-summary" aria-labelledby="cdb-summary" data-testid="dash-summary">
      <h3 id="cdb-summary">
        <ChartNoAxesColumnIncreasing aria-hidden /> {t(k("classDash.summary"))}
      </h3>
      {!c ? (
        <div className="cdb-skel" aria-busy />
      ) : (
        <dl>
          <div>
            <dt>
              <BookOpen aria-hidden /> {t(k(`classDash.unitTotal.${c.unit}`))}
            </dt>
            <dd>{c.total}</dd>
          </div>
          <div>
            <dt>
              <CircleCheck aria-hidden /> {t(k("classDash.done"))}
            </dt>
            <dd>{c.done}</dd>
          </div>
          <div>
            <dt>
              <CirclePlay aria-hidden /> {t(k("classDash.left"))}
            </dt>
            <dd>{Math.max(0, c.total - c.done)}</dd>
          </div>
          <div>
            <dt>
              <Trophy aria-hidden /> {t(k("classDash.average"))}
            </dt>
            <dd data-testid="dash-average" className={average == null ? "is-none" : "is-score"}>
              {average == null ? t(k("classDash.notEnough")) : `${average}%`}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}
