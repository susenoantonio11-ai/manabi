"use client";

/**
 * Choukai Learning (/practice/choukai/learning), paket ~/Downloads/MANABI_Choukai_Learning_Package (user 2026-12-21,
 * docs/54). Pusat listening PRAKTIS: enam kategori (Daily Conversation, Situational Listening, Workplace Japanese,
 * Video Listening, Practical Japanese, Listening Practice). Listening JLPT TIDAK tampil di sini; paket JLPT ada di area
 * JLPT (/course/jlpt/choukai).
 *
 * Diseragamkan dengan aturan tetap MANABI (aturan menang atas mockup): judul hanya di SceneBanner app-shell, Back +
 * breadcrumb, semua teks hitam, merah hanya aksen, ilustrasi HTML/CSS (tajam di HP, tanpa foto/stok, tanpa sakura),
 * satu grid 1rem. Data nyata saja: paket listening yang dipublish (GET /choukai/catalog) yang memuat nama kategori di
 * metadata, dan sesi Learning/Exam Mode learner (GET /choukai/exams/{id}/attempts). Tanpa angka contoh mockup.
 * Learner hanya memutar dan belajar; upload/edit/publish tetap di Content Studio (admin, dijaga backend).
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  BarChart3,
  BookOpenText,
  Building2,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Coffee,
  Headphones,
  Layers,
  ListChecks,
  MonitorPlay,
  Play,
  Search,
  Settings2,
  ShoppingBag,
  TrainFront,
} from "lucide-react";
import { z } from "zod";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassBackButton } from "@/components/class/class-shell";
import { api } from "@/lib/api";
import {
  CHOUKAI_CATEGORIES,
  CHOUKAI_STAGES,
  categoryOf,
  choukaiCategory,
  stageOf,
  type ChoukaiCategory,
  type ChoukaiCategoryId,
  type ChoukaiStage,
} from "@/lib/choukai-categories";
import { CHOUKAI_ADMIN, attemptSummarySchema, type AttemptSummary, type CatalogItem } from "@/lib/choukai-schemas";
import { COURSE_LABEL_JLPT, PROGRAM_CRUMB } from "@/lib/course-labels";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { choukaiLearnClass, inBand, minutesOf, useChoukaiCatalog, type DurationBand } from "./choukai-eco-data";

type Tab = "overview" | "materials" | "progress" | "history";
const TABS: Tab[] = ["overview", "materials", "progress", "history"];

type Item = CatalogItem & { category: ChoukaiCategory };
type Activity = { item: Item; attempt: AttemptSummary; at: string };

const CATEGORY_ICON: Record<ChoukaiCategoryId, typeof Coffee> = {
  daily: Coffee,
  situational: TrainFront,
  workplace: Building2,
  video: MonitorPlay,
  practical: ShoppingBag,
  practice: AudioLines,
};

/** Selesai = Exam Mode pernah dikumpulkan, atau sesi Learning Mode menjawab semua soal. */
const isDone = (m: Item, atts: AttemptSummary[]) =>
  m.exam_attempts > 0 || atts.some((a) => a.mode === "learning" && a.total_questions > 0 && a.answered >= a.total_questions);

export function ChoukaiLearningCenter() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tabParam = params.get("tab") as Tab | null;
  // ?view=history dari tautan lama Choukai Hub
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : params.get("view") === "history" ? "history" : "overview";
  const cat = choukaiCategory(params.get("cat"))?.id ?? "";
  const stage = (CHOUKAI_STAGES.find((s) => s.id === params.get("stage"))?.id ?? "") as ChoukaiStage | "";
  const [q, setQ] = useState("");
  const [band, setBand] = useState<DurationBand>("");

  const setParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    next.delete("view");
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const s = next.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  const catalog = useChoukaiCatalog();
  const items = useMemo<Item[] | null>(() => {
    if (!catalog) return null;
    return catalog.items.flatMap((m) => {
      const c = categoryOf(m);
      return c ? [{ ...m, category: c }] : [];
    });
  }, [catalog]);
  const jlptCount = catalog ? catalog.items.length - (items?.length ?? 0) : 0;

  // Sesi Learning/Exam Mode learner per paket (untuk progres, lanjutkan belajar, aktivitas terbaru).
  const [attempts, setAttempts] = useState<Record<string, AttemptSummary[]> | null>(null);
  const startedIds = useMemo(
    () => (items ?? []).filter((m) => m.exam_attempts > 0 || m.exam_in_progress || m.learning_in_progress).map((m) => m.id),
    [items],
  );
  useEffect(() => {
    if (!items) return;
    let alive = true;
    // Sesi selesai: GET /attempts (hanya yang sudah dikumpulkan). Sesi Learning Mode yang masih berjalan dibaca lewat
    // POST /attempts {mode: learning, restart: false}: backend MENGEMBALIKAN sesi berjalan itu tanpa membuat sesi baru
    // (hanya dipanggil bila katalog menyatakan learning_in_progress).
    const byId = new Map((items ?? []).map((m) => [m.id, m]));
    Promise.all(
      startedIds.map(async (id) => {
        const done = await api(`/choukai/exams/${id}/attempts`, z.array(attemptSummarySchema)).catch(() => [] as AttemptSummary[]);
        const running = byId.get(id)?.learning_in_progress
          ? await api(`/choukai/exams/${id}/attempts`, attemptSummarySchema, {
              method: "POST",
              body: { mode: "learning", restart: false },
            }).catch(() => null)
          : null;
        return [id, running && running.status === "in_progress" ? [running, ...done] : done] as const;
      }),
    ).then((pairs) => alive && setAttempts(Object.fromEntries(pairs)));
    return () => {
      alive = false;
    };
  }, [items, startedIds]);

  const attsOf = (id: string) => attempts?.[id] ?? [];
  const all = items ?? [];
  const done = all.filter((m) => isDone(m, attsOf(m.id)));
  const donePct = all.length ? Math.round((done.length / all.length) * 100) : 0;
  const continuing = all
    .map((m) => ({ m, a: attsOf(m.id).find((x) => x.mode === "learning" && x.status === "in_progress") }))
    .filter((x): x is { m: Item; a: AttemptSummary } => !!x.a && !isDone(x.m, attsOf(x.m.id)));
  const activity: Activity[] = all
    .flatMap((m) => attsOf(m.id).map((a) => ({ item: m, attempt: a, at: a.submitted_at ?? a.started_at })))
    .sort((x, y) => y.at.localeCompare(x.at));
  const recommended = all.filter((m) => !startedIds.includes(m.id)).slice(0, 3);

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale === "ja" ? "ja-JP" : locale === "en" ? "en-GB" : "id-ID", {
      day: "numeric",
      month: "short",
    });

  const filtered = all.filter((m) => {
    const needle = q.trim().toLowerCase();
    return (
      (!cat || m.category.id === cat) &&
      (!stage || stageOf(m.jlpt_level)?.id === stage) &&
      inBand(m.total_duration, band) &&
      (!needle ||
        m.title.toLowerCase().includes(needle) ||
        (m.description ?? "").toLowerCase().includes(needle) ||
        (m.source_label ?? "").toLowerCase().includes(needle))
    );
  });

  const countIn = (c: ChoukaiCategoryId) => all.filter((m) => m.category.id === c).length;
  const openCategory = (c: ChoukaiCategoryId) => setParams({ tab: "materials", cat: c });
  const openStage = (s: ChoukaiStage) => setParams({ tab: "materials", stage: s === stage ? null : s });

  const materialCard = (m: Item, extra?: React.ReactNode) => {
    const Icon = CATEGORY_ICON[m.category.id];
    const mins = minutesOf(m.total_duration);
    return (
      <li key={m.id}>
        <Link href={choukaiLearnClass(m.id)} className="ckl-mat" data-testid="ckl-material">
          <span className={`ckl-mat__art ckl-art--${m.category.id}`} aria-hidden>
            <Icon className="size-7" strokeWidth={1.7} />
            {mins && (
              <span className="ckl-mat__dur">
                <Play className="size-3" /> {t("lst.minutes", { n: mins })}
              </span>
            )}
          </span>
          <span className="ckl-mat__body">
            <b>{m.title}</b>
            {m.description && <small className="ckl-mat__desc">{m.description}</small>}
            <span className="ckl-mat__tags">
              {stageOf(m.jlpt_level) && <span className="dk-tag">{t(`ckl.stage.${stageOf(m.jlpt_level)!.id}`)}</span>}
              <span className="ckl-pill">{m.category.name}</span>
            </span>
            {extra}
          </span>
          <span className="ckl-play" aria-hidden>
            <Play className="size-4" />
          </span>
        </Link>
      </li>
    );
  };

  const emptyNote = (
    <div className="dk-empty" role="status" data-testid="ckl-empty">
      <p className="m-0">
        <b>{t("ckl.emptyTitle")}</b>
      </p>
      <p className="m-0 mt-1">{t("ckl.emptyBody")}</p>
      {user?.role === "admin" && (
        <p className="m-0 mt-2">
          {t("ckl.adminHint")}{" "}
          <Link href={CHOUKAI_ADMIN} className="dk-link">
            <Settings2 className="size-3.5" aria-hidden /> Content Studio
          </Link>
        </p>
      )}
      {jlptCount > 0 && (
        <p className="m-0 mt-2">
          {t("ckl.jlptMoved", { n: jlptCount })}{" "}
          <Link href="/course/jlpt/choukai" className="dk-link" data-testid="ckl-jlpt-link">
            {COURSE_LABEL_JLPT} <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </p>
      )}
    </div>
  );

  const progressCard = (
    <section className="dk-card ckl-progress" data-testid="ckl-progress">
      <div className="dk-section-head">
        <h2>
          <BarChart3 className="size-5" aria-hidden /> {t("ckl.progressTitle")}
        </h2>
      </div>
      {!items || (startedIds.length > 0 && !attempts) ? (
        <div className="dk-skeleton h-20" />
      ) : all.length === 0 ? (
        <p className="dk-muted">{t("ckl.progressNone")}</p>
      ) : (
        <div className="ckl-ring-row">
          <span
            className="ckl-ring"
            style={{ ["--p" as string]: `${donePct}` }}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={donePct}
            aria-label={t("ckl.progressTitle")}
          >
            <b>{donePct}%</b>
          </span>
          <p>
            {t("ckl.doneLabel")}
            <b>{t("ckl.doneLine", { a: done.length, n: all.length })}</b>
          </p>
        </div>
      )}
    </section>
  );

  const continueCard = (
    <section className="dk-card" data-testid="ckl-continue">
      <div className="dk-section-head">
        <h2>
          <Play className="size-5" aria-hidden /> {t("ckl.continueTitle")}
        </h2>
      </div>
      {!items || (startedIds.length > 0 && !attempts) ? (
        <div className="dk-skeleton h-16" />
      ) : continuing.length === 0 ? (
        <p className="dk-muted">{t("ckl.continueNone")}</p>
      ) : (
        <ul className="ckl-list">
          {continuing.slice(0, 3).map(({ m, a }) => {
            const p = a.total_questions ? Math.round((a.answered / a.total_questions) * 100) : 0;
            return (
              <li key={m.id}>
                <Link href={choukaiLearnClass(m.id, a.current_question_id)} className="ckl-row">
                  <span className={`ckl-row__icon ckl-art--${m.category.id}`} aria-hidden>
                    <Headphones className="size-4" />
                  </span>
                  <span className="ckl-row__body">
                    <b>{m.title}</b>
                    <small>{m.category.name}</small>
                    <span className="ckl-bar">
                      <span className="dk-meter dk-meter--sm">
                        <i style={{ width: `${p}%` }} />
                      </span>
                      <small>{p}%</small>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  const activityList = (limit?: number) =>
    activity.length === 0 ? (
      <p className="dk-muted">{t("ckl.activityNone")}</p>
    ) : (
      <ul className="ckl-list" data-testid="ckl-activity">
        {(limit ? activity.slice(0, limit) : activity).map(({ item: m, attempt: a, at }) => {
          const finished = a.status === "submitted" || (a.total_questions > 0 && a.answered >= a.total_questions);
          return (
            <li key={a.id}>
              <Link href={choukaiLearnClass(m.id)} className="ckl-row">
                <span className="ckl-row__icon" aria-hidden>
                  <Headphones className="size-4" />
                </span>
                <span className="ckl-row__body">
                  <b>{m.title}</b>
                  <small>
                    {a.mode === "exam" ? "Exam Mode" : "Learning Mode"} ·{" "}
                    {finished ? t("ckl.statusDone") : t("ckl.statusProgress", { a: a.answered, n: a.total_questions })} ·{" "}
                    {fmtDate(at)}
                  </small>
                </span>
                {finished ? (
                  <CheckCircle2 className="ckl-row__state size-5" aria-label={t("ckl.statusDone")} />
                ) : (
                  <CircleDashed className="ckl-row__state size-5" aria-hidden />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    );

  return (
    <div className="mcl-scope dk-scope ck-scope ckl-scope" data-testid="choukai-learning">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/practice/choukai" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
          <span aria-hidden>›</span>
          <Link href="/practice/choukai">
            Choukai <span lang="ja">(聴解)</span>
          </Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">Choukai Learning</strong>
        </nav>
      </div>

      <div className="ckl-tabs" role="tablist" aria-label="Choukai Learning">
        {TABS.map((x) => (
          <button
            key={x}
            type="button"
            role="tab"
            aria-selected={tab === x}
            className={tab === x ? "is-on" : undefined}
            onClick={() => setParams({ tab: x === "overview" ? null : x })}
            data-testid={`ckl-tab-${x}`}
          >
            {t(`ckl.tab.${x}`)}
          </button>
        ))}
      </div>

      <div className="dk-grid">
        <div className="dk-main">
          {tab === "overview" && (
            <>
              <section className="dk-card ckl-intro" data-testid="ckl-intro">
                <div className="ckl-intro__text">
                  <span className="dk-tag" lang="ja">
                    聴解
                  </span>
                  <h2>Listen, Understand, and Communicate.</h2>
                  <p>{t("ckl.introBody")}</p>
                  <button type="button" className="dk-btn" onClick={() => setParams({ tab: "materials" })} data-testid="ckl-start">
                    <Play className="size-4" aria-hidden /> {t("ckl.start")} <ArrowRight className="size-4" aria-hidden />
                  </button>
                </div>
                <div className="ckl-intro__art" aria-hidden>
                  <Headphones className="ckl-intro__phones" strokeWidth={1.5} />
                  <span className="ck-art__wave">
                    {[0.5, 0.9, 0.6, 1, 0.7, 0.4, 0.8, 0.55, 0.9, 0.5].map((h, i) => (
                      <i key={i} style={{ height: `${h * 2.2}rem` }} />
                    ))}
                  </span>
                </div>
                <ul className="ckl-intro__features">
                  {(
                    [
                      [AudioLines, "f1"],
                      [Layers, "f2"],
                      [ListChecks, "f3"],
                      [BarChart3, "f4"],
                    ] as const
                  ).map(([Icon, k]) => (
                    <li key={k}>
                      <span aria-hidden>
                        <Icon className="size-5" />
                      </span>
                      {t(`ckl.feature.${k}`)}
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-labelledby="ckl-cat-title" data-testid="ckl-categories">
                <h2 id="ckl-cat-title" className="ckl-heading">
                  {t("ckl.categoriesTitle")}
                </h2>
                <ul className="ckl-cats">
                  {CHOUKAI_CATEGORIES.map((c) => {
                    const Icon = CATEGORY_ICON[c.id];
                    const n = items ? countIn(c.id) : null;
                    return (
                      <li key={c.id}>
                        <button type="button" className="ckl-cat" onClick={() => openCategory(c.id)} data-testid={`ckl-cat-${c.id}`}>
                          <span className={`ckl-cat__art ckl-art--${c.id}`} aria-hidden>
                            <Icon className="size-9" strokeWidth={1.5} />
                          </span>
                          <span className="ckl-cat__body">
                            <b>{c.name}</b>
                            <span lang="ja" className="ckl-cat__ja">
                              {c.ja}
                            </span>
                            <small>{t(`ckl.cat.${c.id}`)}</small>
                            <small className="ckl-cat__count">
                              {n == null ? "…" : n ? t("ckl.materialsN", { n }) : t("ckl.materialsNone")}
                            </small>
                          </span>
                          <span className="ckl-chev" aria-hidden>
                            <ArrowRight className="size-4" />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <section aria-labelledby="ckl-stage-title">
                <h2 id="ckl-stage-title" className="ckl-heading">
                  {t("ckl.stageTitle")}
                </h2>
                <ul className="ckl-stages">
                  {CHOUKAI_STAGES.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        className={stage === s.id ? "ckl-stage is-on" : "ckl-stage"}
                        onClick={() => openStage(s.id)}
                        data-testid={`ckl-stage-${s.id}`}
                      >
                        <BarChart3 className="size-5" aria-hidden />
                        <span>
                          <b>{t(`ckl.stage.${s.id}`)}</b>
                          <small>{s.range}</small>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="dk-muted ckl-note">{t("ckl.stageNote")}</p>
              </section>

              <section aria-labelledby="ckl-rec-title" data-testid="ckl-recs">
                <div className="dk-section-head">
                  <h2 id="ckl-rec-title" className="ckl-heading m-0">
                    {t("ckl.recsTitle")}
                  </h2>
                  <button type="button" className="dk-link" onClick={() => setParams({ tab: "materials" })}>
                    {t("ckl.seeAll")} <ArrowRight className="size-3.5" aria-hidden />
                  </button>
                </div>
                {!items ? (
                  <div className="dk-skeleton h-24" />
                ) : catalog?.error ? (
                  <p className="dk-empty" role="alert">
                    {t("lst.loadFailed")}
                  </p>
                ) : all.length === 0 ? (
                  emptyNote
                ) : recommended.length === 0 ? (
                  <p className="dk-muted">{t("ckl.recsAllStarted")}</p>
                ) : (
                  <ul className="ckl-mats">{recommended.map((m) => materialCard(m))}</ul>
                )}
              </section>

              <IntroCourseLink />
            </>
          )}

          {tab === "materials" && (
            <section className="dk-card" data-testid="ckl-materials">
              <div className="dk-section-head">
                <h2>
                  <BookOpenText className="size-5" aria-hidden /> {t("ckl.materialsTitle")}
                </h2>
                <span className="dk-count">{items ? t("lst.total", { n: filtered.length }) : "…"}</span>
              </div>
              <div className="ckl-filters">
                <label className="dk-search">
                  <Search className="size-4" aria-hidden />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder={t("ckl.searchPh")}
                    aria-label={t("ckl.searchPh")}
                    data-testid="ckl-search"
                  />
                </label>
                <select
                  className="ck-select"
                  aria-label={t("ckl.category")}
                  value={cat}
                  onChange={(e) => setParams({ cat: e.target.value || null })}
                  data-testid="ckl-filter-cat"
                >
                  <option value="">{t("ckl.allCategories")}</option>
                  {CHOUKAI_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.ja})
                    </option>
                  ))}
                </select>
                <select
                  className="ck-select"
                  aria-label={t("ckl.stageTitle")}
                  value={stage}
                  onChange={(e) => setParams({ stage: e.target.value || null })}
                  data-testid="ckl-filter-stage"
                >
                  <option value="">{t("ckl.allStages")}</option>
                  {CHOUKAI_STAGES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {t(`ckl.stage.${s.id}`)} ({s.range})
                    </option>
                  ))}
                </select>
                <select
                  className="ck-select"
                  aria-label={t("choukaiEco.duration")}
                  value={band}
                  onChange={(e) => setBand(e.target.value as DurationBand)}
                  data-testid="ckl-filter-duration"
                >
                  <option value="">{t("choukaiEco.allDurations")}</option>
                  <option value="short">{t("choukaiEco.durShort")}</option>
                  <option value="medium">{t("choukaiEco.durMedium")}</option>
                  <option value="long">{t("choukaiEco.durLong")}</option>
                </select>
              </div>
              {!items ? (
                <div className="dk-skeleton h-40" />
              ) : all.length === 0 ? (
                emptyNote
              ) : filtered.length === 0 ? (
                <p className="dk-empty" role="status" data-testid="ckl-filter-empty">
                  {cat && countIn(cat as ChoukaiCategoryId) === 0
                    ? t("ckl.catEmpty", { name: choukaiCategory(cat)!.name })
                    : t("ckl.filterEmpty")}
                </p>
              ) : (
                <ul className="ckl-mats is-list">
                  {filtered.map((m) =>
                    materialCard(
                      m,
                      <small className="ckl-mat__meta">
                        <Clock3 className="size-3.5" aria-hidden />{" "}
                        {t("choukaiEco.sourceMetaShort", { mondai: m.mondai_count, total: m.question_count })}
                        {m.source_label ? ` · ${m.source_label}` : ""}
                      </small>,
                    ),
                  )}
                </ul>
              )}
            </section>
          )}

          {tab === "progress" && (
            <section className="dk-card" data-testid="ckl-progress-tab">
              <div className="dk-section-head">
                <h2>
                  <BarChart3 className="size-5" aria-hidden /> {t("ckl.byCategory")}
                </h2>
              </div>
              {!items || (startedIds.length > 0 && !attempts) ? (
                <div className="dk-skeleton h-40" />
              ) : (
                <ul className="ckl-catprog">
                  {CHOUKAI_CATEGORIES.map((c) => {
                    const mine = all.filter((m) => m.category.id === c.id);
                    const d = mine.filter((m) => isDone(m, attsOf(m.id))).length;
                    const p = mine.length ? Math.round((d / mine.length) * 100) : 0;
                    return (
                      <li key={c.id}>
                        <span>
                          <b>{c.name}</b> <span lang="ja">{c.ja}</span>
                        </span>
                        <span className="dk-meter dk-meter--sm">
                          <i style={{ width: `${p}%` }} />
                        </span>
                        <small>{mine.length ? t("ckl.doneLine", { a: d, n: mine.length }) : t("ckl.materialsNone")}</small>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {tab === "history" && (
            <section className="dk-card" data-testid="ckl-history">
              <div className="dk-section-head">
                <h2>
                  <Clock3 className="size-5" aria-hidden /> {t("ckl.historyTitle")}
                </h2>
              </div>
              {!items || (startedIds.length > 0 && !attempts) ? <div className="dk-skeleton h-40" /> : activityList()}
            </section>
          )}
        </div>

        <aside className="dk-aside">
          {progressCard}
          {continueCard}
          <section className="dk-card" data-testid="ckl-recent">
            <div className="dk-section-head">
              <h2>
                <Clock3 className="size-5" aria-hidden /> {t("ckl.activityTitle")}
              </h2>
            </div>
            {!items || (startedIds.length > 0 && !attempts) ? <div className="dk-skeleton h-16" /> : activityList(3)}
          </section>
          <section className="dk-card ckl-boost">
            <h2>{t("ckl.boostTitle")}</h2>
            <span className="ck-art__wave" aria-hidden>
              {[0.3, 0.6, 0.4, 0.8, 0.5, 0.9, 0.4, 0.7, 0.3, 0.6, 0.45, 0.8].map((h, i) => (
                <i key={i} style={{ height: `${h * 1.6}rem` }} />
              ))}
            </span>
            <button type="button" className="mcl-outline-btn" onClick={() => setParams({ tab: "materials" })}>
              {t("ckl.boostCta")} <ArrowRight className="size-4" aria-hidden />
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}

/** Tautan ke modul NYATA kursus Introduce to Japanese (lib/intro-curriculum.ts, modul m1 Dasar & Budaya Jepang). */
function IntroCourseLink() {
  const { t } = useI18n();
  return (
    <section className="dk-card ckl-course" data-testid="ckl-intro-course">
      <div>
        <h2>
          <BookOpenText className="size-5" aria-hidden /> {t("ckl.courseTitle")}
        </h2>
        <p className="dk-muted">{t("ckl.courseBody")}</p>
      </div>
      <Link href="/course/introduce-to-japanese" className="mcl-outline-btn" data-testid="ckl-intro-course-link">
        Introduce to Japanese <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}
