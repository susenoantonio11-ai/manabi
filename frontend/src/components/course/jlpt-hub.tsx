"use client";

/**
 * JLPT Hub (Course > JLPT, /course/jlpt). Kit MANABI_JLPT_Integration_Package (salinan di docs/design/jlpt-hub, docs/46).
 * Lapisan navigasi, perencanaan, dan evaluasi di atas modul yang sudah ada (Vocabulary, Kanji, Grammar, Reading 読解,
 * Choukai 聴解, Mock Exam). Tidak ada konten baru atau salinan soal. Semua angka dari GET /jlpt/overview (data nyata);
 * angka contoh di mockup (72%, 85%, 4 Juli 2027, dst.) tidak dipakai. Tanpa data tampil state kosong yang jujur.
 * Header, sidebar, dan shell MANABI tidak disentuh. CSS terbatas pada .jlpt-hub. Semua teks hitam, merah hanya aksen.
 */
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  CalendarDays,
  ChevronRight,
  Clock3,
  ListTree,
  PanelRightClose,
  Pencil,
} from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { ApiError, api } from "@/lib/api";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { INTL_LOCALE, useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import {
  jlptOverviewSchema,
  type JlptHistory,
  type JlptOverview,
} from "@/lib/jlpt-schemas";

const k = (key: string) => key as I18nKey;
const LEVELS = [5, 4, 3, 2, 1] as const;
const ASIDE_KEY = "manabi.jlpt.roadmapHidden";
const MODULE_JA: Record<string, string> = {
  vocabulary: "語彙",
  kanji: "漢字",
  grammar: "文法",
  reading: "読解",
  choukai: "聴解",
  mock: "模擬試験",
};
const COMP_JA: Record<string, string> = {
  moji_goi: "文字・語彙",
  grammar: "文法",
  reading: "読解",
  listening: "聴解",
};

function moduleHref(key: string, level: number) {
  switch (key) {
    case "vocabulary":
      return `/library/vocabulary?tab=jlpt&level=${level}`;
    case "kanji":
      return `/library/kanji?level=${level}`;
    case "grammar":
      return `/grammar?level=${level}`;
    case "reading":
      return `/practice/reading?level=${level}`;
    case "choukai":
      return `/practice/choukai?level=${level}`;
    default:
      return `/mock-exam?level=${level}`;
  }
}

export function JlptHub() {
  const { t, locale } = useI18n();
  const { reload } = useAuth();
  const router = useRouter();
  const sp = useSearchParams();
  const urlLevel = Number(sp.get("level"));
  const level = urlLevel >= 1 && urlLevel <= 5 ? urlLevel : null;
  const [state, setState] = useState<{
    key: string;
    data: JlptOverview | null;
    error: string | null;
  } | null>(null);
  const [tick, setTick] = useState(0);
  const [asideHidden, setAsideHidden] = useState(false);
  const [editing, setEditing] = useState(false);
  const reqKey = `${level ?? "auto"}:${tick}`;

  useEffect(() => {
    let alive = true;
    api(`/jlpt/overview${level ? `?level=${level}` : ""}`, jlptOverviewSchema)
      .then((data) => alive && setState({ key: reqKey, data, error: null }))
      .catch(
        (e) =>
          alive &&
          setState((s) => ({
            key: reqKey,
            data: s?.data ?? null,
            error:
              e instanceof ApiError ? e.message : t(k("jlptHub.loadFailed")),
          })),
      );
    return () => {
      alive = false;
    };
  }, [level, reqKey, t]);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan preferensi panel setelah hydration
      setAsideHidden(window.localStorage.getItem(ASIDE_KEY) === "1");
    } catch {
      /* storage diblokir: panel tampil */
    }
  }, []);
  const toggleAside = (next: boolean) => {
    setAsideHidden(next);
    try {
      window.localStorage.setItem(ASIDE_KEY, next ? "1" : "0");
    } catch {
      /* abaikan */
    }
  };

  const refresh = useCallback(() => setTick((x) => x + 1), []);
  const pickLevel = (lv: number) =>
    router.replace(`/course/jlpt?level=${lv}`, { scroll: false });

  const d = state?.data ?? null;
  const loading = state?.key !== reqKey;
  const intl = INTL_LOCALE[locale];
  const fmtDate = (iso: string) =>
    new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString(intl, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const fmtMonth = (iso: string) =>
    new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString(intl, {
      month: "long",
      year: "numeric",
    });
  const cur = d?.levels.find((x) => x.level === d.level) ?? null;
  const N = d ? `N${d.level}` : "";

  return (
    <div
      className="jlpt-hub mcl-scope"
      data-testid="jlpt-hub"
      aria-busy={loading}
    >
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/course" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/course">Course</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">JLPT</strong>
        </nav>
      </div>

      <header className="jlpt-heading">
        <span className="jlpt-rule" aria-hidden />
        <div>
          <h1>
            JLPT <span lang="ja">（日本語能力試験）</span>
          </h1>
          <p>{t(k("jlptHub.subtitle"))}</p>
        </div>
      </header>

      {state?.error && !d && (
        <p
          className="jlpt-card jlpt-note"
          role="alert"
          data-testid="jlpt-error"
        >
          {state.error}{" "}
          <button type="button" className="jlpt-link" onClick={refresh}>
            {t(k("jlptHub.retry"))}
          </button>
        </p>
      )}

      {d && (
        <Countdown
          d={d}
          fmtDate={fmtDate}
          onSaved={() => {
            void reload();
            refresh();
          }}
        />
      )}

      <div className={`jlpt-grid${asideHidden ? " is-aside-hidden" : ""}`}>
        <div className="jlpt-primary">
          <section
            className="jlpt-card jlpt-overview"
            data-testid="jlpt-overview"
          >
            <div className="jlpt-overview__intro">
              <h2>{t(k("jlptHub.introTitle"))}</h2>
              <p>{t(k("jlptHub.introDesc"))}</p>
            </div>
            <div className="jlpt-overview__stat" data-testid="jlpt-target">
              <div className="jlpt-title-row">
                <h3 className="jlpt-card__title">{t(k("jlptHub.target"))}</h3>
                {d && !editing && (
                  <button
                    type="button"
                    className="jlpt-icon-btn"
                    onClick={() => setEditing(true)}
                    aria-label={t(k("jlptHub.editTarget"))}
                    data-testid="jlpt-edit-target"
                  >
                    <Pencil className="size-3.5" aria-hidden />
                  </button>
                )}
              </div>
              {d && editing ? (
                <TargetForm
                  d={d}
                  onCancel={() => setEditing(false)}
                  onSaved={() => {
                    setEditing(false);
                    void reload();
                    refresh();
                  }}
                />
              ) : (
                <dl className="jlpt-kv">
                  <div>
                    <dt>{t(k("jlptHub.examLevel"))}</dt>
                    <dd data-testid="jlpt-target-level">
                      {d?.target_level
                        ? `N${d.target_level}`
                        : t(k("jlptHub.notSet"))}
                    </dd>
                  </div>
                  <div>
                    <dt>
                      <CalendarDays className="size-3.5" aria-hidden />{" "}
                      {t(k("jlptHub.examTarget"))}
                    </dt>
                    <dd data-testid="jlpt-target-date">
                      {d?.target_exam_date
                        ? fmtMonth(d.target_exam_date)
                        : t(k("jlptHub.notSet"))}
                    </dd>
                  </div>
                </dl>
              )}
            </div>
            <div className="jlpt-overview__stat" data-testid="jlpt-readiness">
              <h3 className="jlpt-card__title">
                {t(k("jlptHub.readiness"))} {d ? `(${N})` : ""}
              </h3>
              {d?.readiness.pct != null ? (
                <>
                  <div className="jlpt-readiness">
                    <strong>{Math.round(d.readiness.pct)}%</strong>
                    <span className="jlpt-status">
                      {t(
                        k(
                          d.readiness.pct >= 80
                            ? "jlptHub.ready"
                            : d.readiness.pct >= 60
                              ? "jlptHub.improve"
                              : "jlptHub.needWork",
                        ),
                      )}
                    </span>
                  </div>
                  <Bar
                    pct={d.readiness.pct}
                    label={t(k("jlptHub.readiness"))}
                  />
                  <p className="jlpt-fine">
                    {t(k("jlptHub.readinessNote"), { n: d.readiness.answered })}
                  </p>
                </>
              ) : (
                <>
                  <p className="jlpt-empty-strong">
                    {t(k("jlptHub.readinessEmpty"))}
                  </p>
                  {d && (
                    <p className="jlpt-fine">
                      {t(k("jlptHub.readinessNeed"), {
                        n: d.readiness.answered,
                        min: d.readiness.min_answers,
                        level: N,
                      })}
                    </p>
                  )}
                </>
              )}
            </div>
          </section>

          <section className="jlpt-card" aria-labelledby="jlpt-levels-title">
            <div className="jlpt-title-row">
              <h2 id="jlpt-levels-title" className="jlpt-card__title">
                {t(k("jlptHub.pickLevel"))}
              </h2>
              {asideHidden && (
                <button
                  type="button"
                  className="mcl-outline-btn"
                  onClick={() => toggleAside(false)}
                  data-testid="jlpt-aside-show"
                >
                  <ListTree className="size-4" aria-hidden />
                  {t(k("jlptHub.showRoadmap"))}
                </button>
              )}
            </div>
            <div
              className="jlpt-levels"
              role="radiogroup"
              aria-label={t(k("jlptHub.pickLevel"))}
            >
              {LEVELS.map((lv) => {
                const c = d?.levels.find((x) => x.level === lv);
                const active = d?.level === lv;
                return (
                  <button
                    key={lv}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`jlpt-level${active ? " is-active" : ""}`}
                    onClick={() => pickLevel(lv)}
                    data-testid={`jlpt-level-${lv}`}
                  >
                    <span className="jlpt-level__name">
                      N{lv} <ChevronRight className="size-4" aria-hidden />
                    </span>
                    <span className="jlpt-level__difficulty">
                      {t(k(`jlptHub.lv${lv}`))}
                    </span>
                    <span className="jlpt-level__count">
                      {c
                        ? t(k("jlptHub.materialsCount"), { n: c.materials })
                        : "–"}
                    </span>
                    <span className="jlpt-level__meta">
                      <span>{t(k("jlptHub.progress"))}</span>
                      <b>
                        {c?.progress_pct != null
                          ? `${Math.round(c.progress_pct)}%`
                          : "–"}
                      </b>
                    </span>
                    <Bar pct={c?.progress_pct ?? 0} label={`N${lv}`} />
                  </button>
                );
              })}
            </div>
            <p className="jlpt-fine">{t(k("jlptHub.levelNote"))}</p>
          </section>

          <section
            className="jlpt-card"
            aria-labelledby="jlpt-modules-title"
            data-testid="jlpt-modules"
          >
            <h2 id="jlpt-modules-title" className="jlpt-card__title">
              {t(k("jlptHub.modules"), { level: N })}
            </h2>
            <p className="jlpt-sub">
              {t(k("jlptHub.modulesDesc"), { level: N })}
            </p>
            <div className="jlpt-modules">
              {(d?.modules ?? []).map((m) => (
                <Link
                  key={m.key}
                  href={moduleHref(m.key, d!.level)}
                  className="jlpt-module"
                  data-testid={`jlpt-module-${m.key}`}
                >
                  <span className="jlpt-module__head">
                    <strong>
                      {t(k(`jlptHub.mod.${m.key}`))}{" "}
                      <span lang="ja">（{MODULE_JA[m.key]}）</span>
                    </strong>
                    <ChevronRight className="size-4 shrink-0" aria-hidden />
                  </span>
                  <span className="jlpt-module__desc">
                    {t(k(`jlptHub.modDesc.${m.key}`), { level: N })}
                  </span>
                  <small>{moduleStat(m, t)}</small>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {!asideHidden && (
          <aside
            className="jlpt-aside"
            aria-label={t(k("jlptHub.roadmap"))}
            data-testid="jlpt-aside"
          >
            <div className="jlpt-aside__head">
              <span>{t(k("jlptHub.roadmap"))}</span>
              <button
                type="button"
                className="mcl-text-btn"
                onClick={() => toggleAside(true)}
                data-testid="jlpt-aside-hide"
              >
                <PanelRightClose className="size-3.5" aria-hidden />
                {t(k("jlptHub.hide"))}
              </button>
            </div>

            <section className="jlpt-card" data-testid="jlpt-competency">
              <h2 className="jlpt-card__title">
                {t(k("jlptHub.competency"), { level: N })}
              </h2>
              <div className="jlpt-competency">
                {(d?.competency ?? []).map((c) => (
                  <div
                    key={c.key}
                    className="jlpt-competency__row"
                    title={t(k("jlptHub.answeredOf"), {
                      ok: c.correct,
                      n: c.answered,
                    })}
                  >
                    <span>
                      {t(k(`jlptHub.comp.${c.key}`))}{" "}
                      <span lang="ja">({COMP_JA[c.key]})</span>
                    </span>
                    <Bar
                      pct={c.accuracy_pct ?? 0}
                      label={t(k(`jlptHub.comp.${c.key}`))}
                    />
                    <b>
                      {c.accuracy_pct != null
                        ? `${Math.round(c.accuracy_pct)}%`
                        : "–"}
                    </b>
                  </div>
                ))}
              </div>
              {d && d.competency.every((c) => c.answered === 0) && (
                <p className="jlpt-fine">
                  {t(k("jlptHub.competencyEmpty"), { level: N })}
                </p>
              )}
            </section>

            <section className="jlpt-card" data-testid="jlpt-last">
              <div className="jlpt-title-row">
                <h2 className="jlpt-card__title">{t(k("jlptHub.last"))}</h2>
                {d?.last_activity && (
                  <Link href={d.last_activity.href} className="jlpt-link">
                    {t(
                      k(
                        d.last_activity.status === "in_progress"
                          ? "jlptHub.continue"
                          : "jlptHub.view",
                      ),
                    )}{" "}
                    <ChevronRight className="size-3.5" aria-hidden />
                  </Link>
                )}
              </div>
              {d?.last_activity ? (
                <LastActivity h={d.last_activity} intl={intl} />
              ) : (
                <p className="jlpt-note">{t(k("jlptHub.lastEmpty"))}</p>
              )}
            </section>

            <section className="jlpt-card" data-testid="jlpt-history">
              <div className="jlpt-title-row">
                <h2 className="jlpt-card__title">{t(k("jlptHub.history"))}</h2>
                <Link href="/analytics" className="jlpt-link">
                  {t(k("jlptHub.seeAll"))}{" "}
                  <ChevronRight className="size-3.5" aria-hidden />
                </Link>
              </div>
              {d?.history.length ? (
                <ul className="jlpt-activity">
                  {d.history.map((h) => (
                    <li key={h.id}>
                      <Link href={h.href} className="jlpt-activity__row">
                        <span className="jlpt-level-tag">
                          {h.level ? `N${h.level}` : "–"}
                        </span>
                        <span className="min-w-0 truncate">
                          {localizeTitle(h.title)}
                        </span>
                        <span className="jlpt-activity__date">
                          {new Date(h.started_at).toLocaleDateString(intl, {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                        <b>
                          {h.score_pct != null
                            ? `${Math.round(h.score_pct)}%`
                            : t(k("jlptHub.inProgress"))}
                        </b>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="jlpt-note">{t(k("jlptHub.historyEmpty"))}</p>
              )}
            </section>

            <section className="jlpt-card" data-testid="jlpt-sensei">
              <h2 className="jlpt-card__title">{t(k("jlptHub.sensei"))}</h2>
              <div className="jlpt-recommendation">
                <Image
                  src={MANABI_SENSEI.icon}
                  alt="Manabi Sensei"
                  width={44}
                  height={44}
                  className="jlpt-sensei-icon"
                />
                <p>{d ? recommendationText(d, t) : "…"}</p>
              </div>
              <Link href="/tutor" className="jlpt-link jlpt-link--block">
                {t(k("jlptHub.askSensei"))}{" "}
                <ChevronRight className="size-3.5" aria-hidden />
              </Link>
            </section>
          </aside>
        )}
      </div>
      {cur === null && loading && (
        <p className="sr-only">{t(k("jlptHub.loading"))}</p>
      )}
    </div>
  );
}

type T = ReturnType<typeof useI18n>["t"];

function moduleStat(m: JlptOverview["modules"][number], t: T) {
  if (m.key === "mock")
    return m.done
      ? t(k("jlptHub.stat.mockDone"), { n: m.done })
      : t(k("jlptHub.stat.mockNone"));
  if (!m.total) return t(k("jlptHub.stat.empty"));
  if (m.key === "reading") return t(k("jlptHub.stat.reading"), { n: m.total });
  if (m.key === "choukai") return t(k("jlptHub.stat.choukai"), { n: m.total });
  return t(k("jlptHub.stat.mastered"), { done: m.done ?? 0, n: m.total });
}

function recommendationText(d: JlptOverview, t: T) {
  const name = (key: string) =>
    `${t(k(`jlptHub.comp.${key}`))} (${COMP_JA[key]})`;
  const r = d.recommendation;
  const level = `N${d.level}`;
  if (r.weakest.length)
    return t(k("jlptHub.rec.weak"), {
      skills: r.weakest.map(name).join(t(k("jlptHub.and"))),
      level,
    });
  if (r.untouched.length)
    return t(k("jlptHub.rec.untouched"), {
      skills: r.untouched.map(name).join(", "),
      level,
    });
  if (r.status === "on_track") return t(k("jlptHub.rec.onTrack"), { level });
  if (r.status === "no_content")
    return t(k("jlptHub.rec.noContent"), { level });
  return t(k("jlptHub.rec.start"), { level });
}

function Bar({ pct, label }: { pct: number; label: string }) {
  const v = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <span
      className="jlpt-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
    >
      <i style={{ width: `${v}%` }} />
    </span>
  );
}

/** Hitung mundur dari tanggal yang dipilih pengguna sendiri. Tombol membuka kalender (date picker) dan langsung menyimpan. */
function Countdown({
  d,
  fmtDate,
  onSaved,
}: {
  d: JlptOverview;
  fmtDate: (iso: string) => string;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const c = d.countdown;
  const label = t(k("jlptHub.cd.defaultLabel"));
  let title: string;
  let sub: string;
  if (c.status === "upcoming") {
    title = t(k("jlptHub.cd.upcoming"), { n: c.days_left ?? 0, label });
    sub = c.milestone
      ? t(k("jlptHub.cd.milestone"), { n: c.milestone })
      : t(k("jlptHub.cd.prepare"));
  } else if (c.status === "today") {
    title = t(k("jlptHub.cd.today"), { label });
    sub = t(k("jlptHub.cd.todaySub"));
  } else if (c.status === "past") {
    title = t(k("jlptHub.cd.past"), { date: fmtDate(c.exam_date!) });
    sub = t(k("jlptHub.cd.pastSub"));
  } else {
    title = t(k("jlptHub.cd.unset"));
    sub = t(k("jlptHub.cd.unsetSub"));
  }
  const openPicker = () => {
    const el = picker.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
      el.click();
    }
  };
  const save = async (value: string) => {
    if (!value) return;
    setBusy(true);
    try {
      await api("/users/me/settings", null, {
        method: "PATCH",
        body: { target_exam_date: value },
      });
      toast.success(t(k("jlptHub.saved")));
      onSaved();
    } catch (e) {
      toast.error(
        e instanceof ApiError ? e.message : t(k("jlptHub.saveFailed")),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section
      className={`jlpt-countdown is-${c.status}`}
      data-testid="jlpt-countdown"
      data-status={c.status}
    >
      <div className="jlpt-countdown__message">
        <CalendarDays className="jlpt-countdown__mark" aria-hidden />
        <div>
          <h2>{title}</h2>
          <p>{sub}</p>
          {c.exam_date && (
            <p className="jlpt-fine">{t(k("jlptHub.cd.srcUser"))}</p>
          )}
        </div>
      </div>
      {c.exam_date && c.status !== "past" && (
        <div className="jlpt-countdown__date">
          <span>
            <CalendarDays className="size-3.5" aria-hidden />{" "}
            {t(k("jlptHub.cd.dateLabel"))}
          </span>
          <strong data-testid="jlpt-exam-date">{fmtDate(c.exam_date)}</strong>
        </div>
      )}
      <div className="jlpt-countdown__actions">
        <span className="jlpt-picker">
          <button
            type="button"
            className="jlpt-button"
            onClick={openPicker}
            disabled={busy}
            data-testid="jlpt-set-date"
          >
            <CalendarDays className="size-4" aria-hidden />
            {t(k(c.exam_date ? "jlptHub.cd.changeDate" : "jlptHub.cd.setDate"))}
          </button>
          <input
            ref={picker}
            type="date"
            className="jlpt-picker__input"
            tabIndex={-1}
            aria-label={t(k("jlptHub.examDate"))}
            min={d.today}
            key={c.exam_date ?? "none"}
            defaultValue={c.exam_date ?? ""}
            onChange={(e) => void save(e.target.value)}
            data-testid="jlpt-date-picker"
          />
        </span>
        {c.status === "upcoming" && (
          <Link href="/planner" className="jlpt-link" data-testid="jlpt-plan">
            {t(k(d.has_plan ? "jlptHub.cd.plan" : "jlptHub.cd.makePlan"))}{" "}
            <ChevronRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>
    </section>
  );
}

function TargetForm({
  d,
  onCancel,
  onSaved,
}: {
  d: JlptOverview;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const [lv, setLv] = useState<string>(
    d.target_level ? String(d.target_level) : "",
  );
  const [date, setDate] = useState<string>(d.target_exam_date ?? "");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api("/users/me/settings", null, {
        method: "PATCH",
        body: {
          target_jlpt_level: lv ? Number(lv) : null,
          target_exam_date: date || null,
        },
      });
      toast.success(t(k("jlptHub.saved")));
      onSaved();
    } catch (e) {
      toast.error(
        e instanceof ApiError ? e.message : t(k("jlptHub.saveFailed")),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="jlpt-form"
      data-testid="jlpt-target-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label>
        <span>{t(k("jlptHub.examLevel"))}</span>
        <select
          value={lv}
          onChange={(e) => setLv(e.target.value)}
          data-testid="jlpt-target-level-input"
        >
          <option value="">{t(k("jlptHub.notSet"))}</option>
          {LEVELS.map((x) => (
            <option key={x} value={x}>
              N{x}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{t(k("jlptHub.examDate"))}</span>
        <input
          type="date"
          value={date}
          min={d.today}
          onChange={(e) => setDate(e.target.value)}
          data-testid="jlpt-target-date-input"
        />
      </label>
      <p className="jlpt-fine">{t(k("jlptHub.dateHint"))}</p>
      <div className="jlpt-form__actions">
        <button type="button" className="mcl-outline-btn" onClick={onCancel}>
          {t(k("jlptHub.cancel"))}
        </button>
        <button
          type="submit"
          className="jlpt-button"
          disabled={busy}
          data-testid="jlpt-target-save"
        >
          {t(k("jlptHub.save"))}
        </button>
      </div>
    </form>
  );
}

function LastActivity({ h, intl }: { h: JlptHistory; intl: string }) {
  const { t } = useI18n();
  const pct = h.score_pct ?? (h.total ? (h.answered * 100) / h.total : 0);
  const R = 24;
  const C = 2 * Math.PI * R;
  return (
    <div className="jlpt-last">
      <div className="min-w-0">
        <p className="jlpt-last__title">
          <span className="jlpt-level-tag">
            {h.level ? `N${h.level}` : "–"}
          </span>
          <span className="truncate">{localizeTitle(h.title)}</span>
        </p>
        <p className="jlpt-last__meta">
          <span>
            <CalendarDays className="size-3.5" aria-hidden />
            {new Date(h.started_at).toLocaleString(intl, {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
          <span>
            <Clock3 className="size-3.5" aria-hidden />
            {h.duration_s != null
              ? t(k("jlptHub.duration"), {
                  n: Math.max(1, Math.round(h.duration_s / 60)),
                })
              : t(k("jlptHub.answeredProgress"), { a: h.answered, n: h.total })}
          </span>
        </p>
      </div>
      <svg
        className="jlpt-ring"
        viewBox="0 0 60 60"
        role="img"
        aria-label={`${Math.round(pct)}%`}
      >
        <circle cx="30" cy="30" r={R} className="jlpt-ring__track" />
        <circle
          cx="30"
          cy="30"
          r={R}
          className="jlpt-ring__value"
          strokeDasharray={`${(C * Math.min(100, pct)) / 100} ${C}`}
          transform="rotate(-90 30 30)"
        />
        <text x="30" y="34" textAnchor="middle">
          {Math.round(pct)}%
        </text>
      </svg>
    </div>
  );
}
