"use client";

import Link from "next/link";
import {
  ArrowRight, Award, Bot, CalendarDays, ChartColumn, ChevronRight, CircleCheck, CircleDot, CircleDashed, Gamepad2, GraduationCap,
  Info, BookOpen, ListChecks, Loader2, Play, Sparkles, SquareCheckBig, UserRound, Zap, type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import {
  ALL_GROUPS, accuracyPct, CATEGORIES, EXAM_TYPE_JA, EXAM_TYPES, examSetupHref, groupCategories, isFinished, LEVELS, MIN_MOCK_QUESTIONS, mockPlan, SCALES,
  sessionHref, sessionScore, type ExamType, type Scale,
} from "@/lib/exam-room";
import { INTL_LOCALE, useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import { hhmm, type Planner } from "@/lib/planner-schemas";
import type { SessionBrief } from "@/lib/practice-schemas";
import type { Category } from "@/lib/schemas";
import { useExamSettings, useJftPool, useMockAvailability, useQuestionPool, useStartExam, type RoomData, type useExamAccess } from "./use-exam";

const k = (s: string) => s as I18nKey;
type Access = ReturnType<typeof useExamAccess>;
/** Halaman belajar per kategori, tujuan Study Recommendation. */
const CATEGORY_HREF: Record<Category, string> = {
  vocabulary: "/library/vocabulary",
  kanji: "/kanji",
  grammar: "/grammar",
  reading: "/practice/reading",
  listening: "/practice/choukai",
};
const CATEGORY_JA: Record<Category, string> = { vocabulary: "語彙", kanji: "漢字", grammar: "文法", reading: "読解", listening: "聴解" };

/** Ikon daun momiji (bukan sakura) untuk simulasi JLPT. */
const MOMIJI = "M12 2l1.8 3.6 2-.9-.8 4.6 2.5-2.2.6 1.4 3-.5-1 3.1 1.9 1-4.6 3.9.6 1.9-5.3-.7.2 5h-1.8l.2-5-5.3.7.6-1.9L2 12.1l1.9-1-1-3.1 3 .5.6-1.4L9 9.3l-.8-4.6 2 .9z";

export function ExamDashboard({ access, data }: { access: Access; data: RoomData }) {
  return (
    <div className="exr-dash">
      <div className="exr-top">
        <Hero gateHref={access.access || access.loading ? null : access.gateHref} />
        <QuickExam access={access} />
      </div>
      <div className="exr-left">
        <ChooseExam />
        <div className="exr-pair">
          <Scheduled access={access} planner={data.planner} />
          <Radar access={access} planner={data.planner} />
        </div>
      </div>
      <aside className="exr-right">
        <Progress access={access} data={data} />
        <LastResult access={access} sessions={data.sessions} />
        <SmartFeatures data={data} />
      </aside>
    </div>
  );
}

// ------------------------------------------------------------------ kartu Take a Simulation Exam

/** Gambar user utuh ("Probability-Based Simulation Exam UI"). Tombol dan kartu di dalam gambar bisa diklik lewat area transparan. */
function Hero({ gateHref }: { gateHref: string | null }) {
  const { t } = useI18n();
  const start = gateHref ?? "/exam?tab=mock";
  const chips = ["format", "mode", "scoring", "pattern", "analysis"] as const;
  return (
    <section className="exr-hero" aria-label="Take a Simulation Exam" data-testid="exam-hero">
      <div className="exr-hero__art">
        {/* eslint-disable-next-line @next/next/no-img-element -- srcset manual, gambar tidak pernah diperbesar */}
        <img
          src="/exam/take-simulation-exam-1200.webp"
          srcSet="/exam/take-simulation-exam-860.webp 860w, /exam/take-simulation-exam-1200.webp 1200w, /exam/take-simulation-exam-1718.webp 1718w"
          sizes="(min-width: 1200px) 800px, (min-width: 760px) 68vw, calc(100vw - 2rem)"
          width={1718}
          height={755}
          alt={t("examRoom.heroAlt")}
          fetchPriority="high"
        />
        <Link href={start} className="exr-hot is-start" aria-label={t("examRoom.startExam")} data-testid="exam-hero-start" />
        <Link href={start} className="exr-hot is-screen" tabIndex={-1} aria-hidden />
        {EXAM_TYPES.map((x) => (
          <Link key={x} href={examSetupHref(x)} className={`exr-hot is-${x}`} tabIndex={-1} aria-hidden />
        ))}
      </div>
      {/* Ponsel: tulisan di dalam gambar terlalu kecil, jadi isi dan tombolnya diulang sebagai teks */}
      <div className="exr-hero__phone">
        <ul>
          {chips.map((c) => (
            <li key={c}>{t(k(`examRoom.chip.${c}`))}</li>
          ))}
        </ul>
        <Link href={start} className="exr-btn">
          <Play aria-hidden /> {t("examRoom.startExam")} <ArrowRight aria-hidden />
        </Link>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ Quick Exam

const QUIZ_COUNTS = [10, 20, 30];

function QuickExam({ access }: { access: Access }) {
  const { t } = useI18n();
  const [settings] = useExamSettings();
  const [picked, setPicked] = useState<{ type?: ExamType; level?: number; mode?: string }>({});
  const type = picked.type ?? settings.type;
  const level = picked.level ?? settings.level;
  const on = access.access;
  const jft = useJftPool(on && type === "jft");
  const modes = jft?.room ? ["timed"] : type === "jlpt" ? Object.keys(SCALES) : type === "quiz" ? QUIZ_COUNTS.map(String) : ["timed", "free"];
  const fallback = type === "jlpt" ? settings.scale : modes[0];
  const mode = picked.mode && modes.includes(picked.mode) ? picked.mode : fallback;
  const { busy, start } = useStartExam();

  const unverified = settings.unverified;
  const cats = groupCategories(ALL_GROUPS);
  const scope = { level, include_unverified_keys: unverified };
  const mock = useMockAvailability(on && type === "jlpt" ? scope : null);
  const filters = { categories: [], level, include_unverified_keys: unverified };
  const pool = useQuestionPool(on && (type === "class" || type === "quiz") ? filters : null);

  const source = type === "jlpt" ? mock : type === "jft" ? jft : pool;
  const wanted = type === "quiz" ? Number(mode) : settings.count;
  const ready = type === "jlpt" ? (mock ? mockPlan(mock, cats, mode as Scale, null).total : 0) : type === "jft" && jft?.room ? jft.total : Math.min(wanted, type === "jft" ? (jft?.total ?? 0) : (pool ?? 0));
  const enough = ready >= (type === "jlpt" ? MIN_MOCK_QUESTIONS : 1);
  const minutes = mode === "timed" ? settings.minutes || 30 : 0;

  function go() {
    if (type === "jlpt") return start({ type, body: { ...scope, categories: cats, scale: mode as Scale, ai_analysis: settings.aiAnalysis } });
    if (type === "jft") return jft && start({ type, pool: jft, categories: CATEGORIES.filter((c) => jft.counts[c]), count: wanted, minutes, unverified });
    return start({ type, filters, count: wanted, minutes });
  }
  const modeLabel = (m: string) =>
    type === "jft" && jft?.room ? t("examRoom.timed", { n: jft.room.minutes }) : type === "jlpt" ? t(k(`mock.scale_${m}`)) : type === "quiz" ? t("mock.docQuestions", { n: m }) : m === "timed" ? t("examRoom.timed", { n: settings.minutes || 30 }) : t("examRoom.untimed");

  return (
    <section className="mcl-card exr-card exr-quick" aria-labelledby="exr-quick" data-testid="quick-exam">
      <CardTitle id="exr-quick" icon={Zap} sub={t("examRoom.quickSub")}>
        {t("examRoom.quick")}
      </CardTitle>
      <div className="exr-field">
        <label htmlFor="quick-type">{t("examRoom.type")}</label>
        <NativeSelect id="quick-type" value={type} onChange={(e) => setPicked({ level: picked.level, type: e.target.value as ExamType })}>
          {EXAM_TYPES.map((x) => (
            <option key={x} value={x}>
              {t(k(`examRoom.types.${x}`))}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="exr-two">
        <div className="exr-field">
          <label htmlFor="quick-level">{t("mock.colLevel")}</label>
          <NativeSelect id="quick-level" value={type === "jft" ? "jft" : level} disabled={type === "jft"} onChange={(e) => setPicked({ ...picked, level: Number(e.target.value) })}>
            {type === "jft" ? (
              <option value="jft">A2</option>
            ) : (
              LEVELS.map((l) => (
                <option key={l} value={l}>
                  N{l}
                </option>
              ))
            )}
          </NativeSelect>
        </div>
        <div className="exr-field">
          <label htmlFor="quick-mode">{t("examRoom.mode")}</label>
          <NativeSelect id="quick-mode" value={mode} onChange={(e) => setPicked({ ...picked, mode: e.target.value })}>
            {modes.map((m) => (
              <option key={m} value={m}>
                {modeLabel(m)}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <p className="exr-quick__note" aria-live="polite" data-testid="quick-ready">
        {!on ? t("examRoom.gateNote") : source === undefined ? t("practice.poolLoading") : source === null ? t("practice.poolError") : enough ? t("examRoom.ready", { n: ready }) : t("examRoom.notEnough", { n: ready })}
      </p>
      {on || access.loading ? (
        <button type="button" className="exr-btn" onClick={go} disabled={busy || !source || !enough} data-testid="quick-start">
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Play aria-hidden />} {t("examRoom.startNow")}
        </button>
      ) : (
        <Link href={access.gateHref} className="exr-btn" data-testid="quick-start">
          <Play aria-hidden /> {t("examRoom.startNow")}
        </Link>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ Choose Your Exam

const TYPE_ICON: Record<ExamType, LucideIcon | null> = { jlpt: null, jft: UserRound, class: GraduationCap, quiz: Gamepad2 };

export function ChooseExam() {
  const { t } = useI18n();
  return (
    <section className="mcl-card exr-card" aria-labelledby="exr-choose">
      <CardTitle id="exr-choose" icon={SquareCheckBig}>
        {t("examRoom.choose")}
      </CardTitle>
      <div className="exr-types">
        {EXAM_TYPES.map((x) => {
          const Icon = TYPE_ICON[x];
          return (
            <Link key={x} href={examSetupHref(x)} className={`exr-type is-${x}`} data-testid={`exam-type-${x}`}>
              <span className="exr-type__icon">{Icon ? <Icon aria-hidden /> : <svg viewBox="0 0 24 24" aria-hidden><path d={MOMIJI} fill="currentColor" /></svg>}</span>
              <span className="exr-type__text">
                <b>{t(k(`examRoom.types.${x}`))}</b>
                <small lang="ja">{EXAM_TYPE_JA[x]}</small>
              </span>
              <ChevronRight aria-hidden />
              {(x === "jlpt" || x === "jft") && <em>{t("examRoom.practiceOnly")}</em>}
            </Link>
          );
        })}
      </div>
      <p className="exr-notice" role="note">
        <Info aria-hidden />
        <span>
          <b>{t("examRoom.important")}</b> {t("examRoom.notice")}
        </span>
      </p>
    </section>
  );
}

// ------------------------------------------------------------------ Scheduled Exams

function Scheduled({ access, planner }: { access: Access; planner: RoomData["planner"] }) {
  const { t, locale } = useI18n();
  const fmt = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const items = planner ? upcomingExams(planner) : [];
  return (
    <section className="mcl-card exr-card" aria-labelledby="exr-sched" data-testid="scheduled-exams">
      <CardTitle id="exr-sched" icon={CalendarDays} link={{ href: "/planner", label: t("mock.seeAll") }}>
        {t("examRoom.scheduled")}
      </CardTitle>
      <Body access={access} value={planner} empty={!items.length} emptyText={t("examRoom.scheduledEmpty")} action={{ href: "/planner", label: t("examRoom.makePlan") }}>
        <div className="exr-scroll">
          <table className="exr-table">
            <thead>
              <tr>
                <th>{t("examRoom.exam")}</th>
                <th className="is-wide">{t("mock.colLevel")}</th>
                <th>{t("examRoom.schedule")}</th>
                <th>{t("mock.colStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {items.slice(0, 4).map((x) => (
                <tr key={x.id}>
                  <td>
                    <Link href={examSetupHref("jlpt", { level: planner?.plan?.weekly_schedule.jlpt_level })}>
                      <b>{localizeTitle(x.title)}</b>
                    </Link>
                  </td>
                  <td className="is-wide">N{planner?.plan?.weekly_schedule.jlpt_level}</td>
                  <td className="is-nowrap">
                    {fmt.format(new Date(`${x.scheduled_for}T00:00:00Z`))} {hhmm(x.start_at)}
                  </td>
                  <td>
                    <span className="exr-pill is-blue">{t(x.scheduled_for === planner?.today ? "examRoom.today" : "examRoom.upcoming")}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Body>
    </section>
  );
}
const upcomingExams = (p: Planner) => p.items.filter((x) => x.kind === "mock_exam" && !x.done && x.scheduled_for >= p.today);

// ------------------------------------------------------------------ Exam Analytics

const AXES: Category[] = ["vocabulary", "grammar", "reading", "listening", "kanji"];
const R = 72;
const point = (i: number, r: number) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / AXES.length;
  return [160 + r * Math.cos(a), 122 + r * Math.sin(a)] as const;
};
const polygon = (r: (i: number) => number) => AXES.map((_, i) => point(i, r(i)).map((v) => v.toFixed(1)).join(",")).join(" ");
const LABEL_AT: [x: number, y: number, anchor: "start" | "middle" | "end"][] = [[160, 14, "middle"], [236, 88, "start"], [212, 182, "start"], [108, 182, "end"], [84, 88, "end"]];

function Radar({ access, planner }: { access: Access; planner: RoomData["planner"] }) {
  const { t } = useI18n();
  const acc = new Map(planner?.summary.accuracy.map((a) => [a.category, a.accuracy_pct]));
  const values = AXES.map((c) => acc.get(c) ?? null);
  const text = (i: number) => (values[i] === null ? t("examRoom.noData") : `${Math.round(values[i])}%`);
  return (
    <section className="mcl-card exr-card" aria-labelledby="exr-radar" data-testid="exam-analytics">
      <CardTitle id="exr-radar" icon={ChartColumn} link={{ href: "/analytics", label: t("examRoom.viewReport") }}>
        {t("examRoom.analytics")}
      </CardTitle>
      <Body access={access} value={planner} empty={values.every((v) => v === null)} emptyText={t("examRoom.analyticsEmpty")}>
        <svg viewBox="0 0 320 222" className="exr-radar" role="img" aria-label={AXES.map((c, i) => `${t(k(`practice.cat_${c}`))} ${text(i)}`).join(", ")}>
          {[1, 0.75, 0.5, 0.25].map((f) => (
            <polygon key={f} className="is-grid" points={polygon(() => R * f)} />
          ))}
          {AXES.map((c, i) => {
            const [x, y] = point(i, R);
            return <line key={c} className="is-grid" x1={160} y1={122} x2={x} y2={y} />;
          })}
          <polygon className="is-area" points={polygon((i) => (R * (values[i] ?? 0)) / 100)} />
          {AXES.map((c, i) => {
            const [x, y] = point(i, (R * (values[i] ?? 0)) / 100);
            const [lx, ly, anchor] = LABEL_AT[i];
            return (
              <g key={c}>
                {values[i] !== null && <circle cx={x} cy={y} r={3.5} />}
                <text x={lx} y={ly} textAnchor={anchor}>
                  {t(k(`practice.cat_${c}`))} <tspan lang="ja">{CATEGORY_JA[c]}</tspan>
                  <tspan className="is-value" x={lx} dy={16}>
                    {text(i)}
                  </tspan>
                </text>
              </g>
            );
          })}
        </svg>
        <p className="exr-foot">{t("examRoom.analyticsNote")}</p>
      </Body>
    </section>
  );
}

// ------------------------------------------------------------------ kolom kanan

function Progress({ access, data }: { access: Access; data: RoomData }) {
  const { t } = useI18n();
  const done = data.sessions?.filter(isFinished).length ?? 0;
  const doing = data.sessions?.filter((s) => s.status === "in_progress").length ?? 0;
  const planned = data.planner ? upcomingExams(data.planner).length : 0;
  const total = done + doing + planned;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const rows: [string, LucideIcon, number][] = [["completed", CircleCheck, done], ["inProgress", CircleDot, doing], ["notStarted", CircleDashed, planned]];
  return (
    <section className="mcl-card exr-card" aria-labelledby="exr-progress" data-testid="exam-progress">
      <CardTitle id="exr-progress" icon={ListChecks}>
        {t("examRoom.progress")}
      </CardTitle>
      <Body access={access} value={data.sessions}>
        <div className="exr-progress">
          <div className="exr-donut" style={{ "--p": pct } as React.CSSProperties} role="img" aria-label={`${pct}%`}>
            <b>{pct}%</b>
          </div>
          <dl>
            {rows.map(([key, Icon, n]) => (
              <div key={key}>
                <dt>
                  <Icon className={`is-${key}`} aria-hidden /> {t(k(`examRoom.${key}`))}
                </dt>
                <dd data-testid={`progress-${key}`}>{n}</dd>
              </div>
            ))}
          </dl>
        </div>
        <MoreLink href="/exam?tab=results">{t("examRoom.viewDetails")}</MoreLink>
      </Body>
    </section>
  );
}

export function Verdict({ s }: { s: SessionBrief }) {
  const { t } = useI18n();
  const v = s.estimated_result?.verdict;
  if (v === "pass") return <span className="exr-pill is-pass" lang="ja" title={t("mock.v_pass")}>合格</span>;
  if (v === "fail") return <span className="exr-pill is-fail" lang="ja" title={t("mock.v_fail")}>不合格</span>;
  return <span className="exr-pill">{t(k(`practice.status_${s.status}`))}</span>;
}

function LastResult({ access, sessions }: { access: Access; sessions: RoomData["sessions"] }) {
  const { t, locale } = useI18n();
  const at = (s: SessionBrief) => s.submitted_at ?? s.started_at;
  const last = sessions?.filter(isFinished).sort((a, b) => at(b).localeCompare(at(a)))[0];
  const score = last && sessionScore(last);
  const acc = last && accuracyPct(last);
  return (
    <section className="mcl-card exr-card" aria-labelledby="exr-last" data-testid="last-result">
      <CardTitle id="exr-last" icon={Award}>
        {t("examRoom.lastResult")}
      </CardTitle>
      <Body access={access} value={sessions} empty={!last} emptyText={t("examRoom.lastEmpty")}>
        {last && (
          <>
            <div className="exr-last">
              <div>
                <b>{localizeTitle(last.title)}</b>
                <p>
                  {t(score?.estimate ? "examRoom.scoreEstimate" : "examRoom.score")} <b>{score ? `${score.value} / ${score.max}` : "-"}</b>
                </p>
                <small>
                  {acc != null && `${t("examRoom.accuracy")} ${acc.toLocaleString(INTL_LOCALE[locale])}% · `}
                  {new Date(at(last)).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric" })}
                </small>
              </div>
              <Verdict s={last} />
            </div>
            <MoreLink href={sessionHref(last)}>{t("examRoom.viewResult")}</MoreLink>
          </>
        )}
      </Body>
    </section>
  );
}

function SmartFeatures({ data }: { data: RoomData }) {
  const { t } = useI18n();
  const mock = data.sessions?.find((s) => s.mode === "mock" && isFinished(s));
  const weakest = data.planner?.summary.accuracy.filter((a) => a.accuracy_pct !== null).sort((a, b) => (a.accuracy_pct ?? 0) - (b.accuracy_pct ?? 0))[0]?.category as Category | undefined;
  const items: { key: string; icon: LucideIcon; href: string; body: string }[] = [
    { key: "review", icon: Bot, href: mock ? `${sessionHref(mock)}#analisis` : "/exam?tab=results", body: t("examRoom.feature.reviewBody") },
    { key: "weak", icon: ChartColumn, href: "/analytics", body: t("examRoom.feature.weakBody") },
    {
      key: "study",
      icon: BookOpen,
      href: weakest ? CATEGORY_HREF[weakest] : "/course",
      body: weakest ? t("examRoom.feature.studyWeakest", { name: t(k(`practice.cat_${weakest}`)) }) : t("examRoom.feature.studyBody"),
    },
  ];
  return (
    <section className="mcl-card exr-card exr-smart" aria-labelledby="exr-smart">
      <CardTitle id="exr-smart" icon={Sparkles}>
        {t("examRoom.smart")}
      </CardTitle>
      {items.map((x) => (
        <Link key={x.key} href={x.href} className="exr-feature" data-testid={`smart-${x.key}`}>
          <span>
            <x.icon aria-hidden />
          </span>
          <span>
            <b>{t(k(`examRoom.feature.${x.key}`))}</b>
            <small>{x.body}</small>
          </span>
          <ChevronRight aria-hidden />
        </Link>
      ))}
    </section>
  );
}

// ------------------------------------------------------------------ bagian bersama

export function CardTitle({ id, icon: Icon, sub, link, children }: { id: string; icon: LucideIcon; sub?: string; link?: { href: string; label: string }; children: ReactNode }) {
  return (
    <div className="exr-title">
      <Icon aria-hidden />
      <div>
        <h2 id={id}>{children}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {link && <MoreLink href={link.href}>{link.label}</MoreLink>}
    </div>
  );
}

function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="exr-more">
      {children} <ArrowRight aria-hidden />
    </Link>
  );
}

/** Isi kartu: tamu, memuat, gagal, kosong, atau data. Tidak pernah memakai angka contoh. */
function Body({ access, value, empty, emptyText, action, children }: { access: Access; value: unknown; empty?: boolean; emptyText?: string; action?: { href: string; label: string }; children: ReactNode }) {
  const { t } = useI18n();
  if (!access.access && !access.loading)
    return (
      <div className="exr-empty">
        <p>{t("examRoom.gateNote")}</p>
        <MoreLink href={access.gateHref}>{t(access.signedIn ? "examRoom.gateContinue" : "examRoom.gateLogin")}</MoreLink>
      </div>
    );
  if (value === undefined) return <div className="exr-skel" aria-busy />;
  if (value === null) return <p className="exr-empty">{t("mock.histError")}</p>;
  if (empty)
    return (
      <div className="exr-empty">
        <p>{emptyText}</p>
        {action && <MoreLink href={action.href}>{action.label}</MoreLink>}
      </div>
    );
  return children;
}
