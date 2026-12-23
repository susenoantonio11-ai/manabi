"use client";

/**
 * Halaman utama Choukai (聴解), /practice/choukai. Kit "5.Choukai_Studio_End_to_End_Design_Code_Prompt"
 * (01_Choukai_Studio_Landing) diseragamkan dengan ekosistem Dokkai dan Grammar serta aturan tetap MANABI: banner
 * pemandangan dari app-shell (SceneBanner, judul hanya di banner), Back + breadcrumb, dua kartu utama (Choukai Learning
 * dan Choukai Practice), Manfaat Belajar Choukai, pilihan level, Riwayat, rekomendasi, progres, akses cepat, tips.
 * Semua teks hitam, merah hanya aksen, ilustrasi HTML/CSS (tajam di HP), tanpa sakura.
 * Data nyata saja: katalog paket listening yang dipublish (Choukai Learning), katalog Learning Materials kategori
 * listening dan sesi latihan learner (Choukai Practice).
 */
import Link from "next/link";
import { SenseiLessonStrip } from "@/components/lesson/sensei-lesson-strip";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpenText,
  CalendarCheck,
  ChartNoAxesColumnIncreasing,
  CircleCheck,
  Clock3,
  Headphones,
  History,
  Library,
  Lightbulb,
  ListOrdered,
  Zap,
} from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { LevelBar } from "@/components/reading/dokkai-hub";
import { useCategoryMaterials, useCategorySessions } from "@/components/reading/dokkai-data";
import { CHOUKAI_CATEGORIES, isPractical } from "@/lib/choukai-categories";
import type { CatalogItem } from "@/lib/choukai-schemas";
import { useI18n } from "@/lib/i18n/auth-i18n";
import {
  choukaiLearnClass,
  isStarted,
  minutesOf,
  readChoukaiLevel,
  saveChoukaiLevel,
  useChoukaiCatalog,
  type ChoukaiLevel,
} from "./choukai-eco-data";

const pct = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);

export function ChoukaiHub() {
  const { t } = useI18n();
  const router = useRouter();

  // Tautan lama Listening Studio (/practice/choukai?material=ID, paket JLPT) diteruskan ke daftar paket JLPT.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("material")) router.replace(`/course/jlpt/choukai?${p}`);
  }, [router]);

  const [level, setLevel] = useState<ChoukaiLevel>(0);
  useEffect(() => {
    const saved = readChoukaiLevel();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan level terakhir / ?level= setelah hydration
    if (saved !== null) setLevel(saved);
  }, []);
  const pick = (l: ChoukaiLevel) => {
    setLevel(l);
    saveChoukaiLevel(l);
  };

  const catalog = useChoukaiCatalog();
  const practiceMats = useCategoryMaterials(level, "listening");
  const sessions = useCategorySessions("listening");

  const qs = level ? `?level=${level}` : "";
  const inLevel = (m: CatalogItem) => !level || m.jlpt_level === level;
  // Choukai Learning = paket listening praktis (enam kategori, docs/54). Paket JLPT ada di /course/jlpt/choukai.
  const learnItems = (catalog?.items ?? []).filter(isPractical);
  const packages = learnItems.filter(inLevel);
  const started = packages.filter(isStarted);
  const fresh = packages.filter((m) => !isStarted(m)).slice(0, 4);
  const totalPackages = catalog ? learnItems.length : null;
  const jlptPackages = catalog ? catalog.items.length - learnItems.length : null;
  const practiceQuestions = (practiceMats?.items ?? []).reduce((s, m) => s + m.readingCount, 0);
  const examsDone = packages.reduce((s, m) => s + m.exam_attempts, 0);
  const best = packages.reduce<number | null>(
    (b, m) => (m.best_exam_accuracy == null ? b : Math.max(b ?? 0, m.best_exam_accuracy)),
    null,
  );
  const startedPct = packages.length ? Math.round((started.length / packages.length) * 100) : 0;
  const practice = useMemo(
    () => (sessions?.items ?? []).find((x) => level === 0 || x.dokkaiLevel === level) ?? null,
    [sessions, level],
  );

  const packageCard = (m: CatalogItem, extra?: React.ReactNode) => (
    <li key={m.id}>
      <Link href={choukaiLearnClass(m.id)} className="dk-rec ck-rec" data-testid="choukai-hub-package">
        <span className="ck-rec__art" aria-hidden>
          <Headphones className="size-7" />
          <span lang="ja">聴解</span>
        </span>
        <span className="dk-rec__body">
          <span className="dk-tag">{m.jlpt_level ? `N${m.jlpt_level}` : "–"}</span>
          <b>{m.title}</b>
          <small>
            <Clock3 className="size-3.5" aria-hidden />{" "}
            {minutesOf(m.total_duration) ? t("lst.minutes", { n: minutesOf(m.total_duration)! }) : "–"} ·{" "}
            {t("lst.questions", { n: m.question_count })}
          </small>
          {extra}
        </span>
      </Link>
    </li>
  );

  return (
    <div className="mcl-scope dk-scope gr-scope ck-scope" data-testid="choukai-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/course" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/">{t("reading.home")}</Link>
          <span aria-hidden>›</span>
          <Link href="/course">Course</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">
            Choukai <span lang="ja">(聴解)</span>
          </strong>
        </nav>
      </div>

      <div className="gr-hero-cards">
        <article className="dk-card gr-hero" data-testid="choukai-card-learning">
          <ChoukaiArt kind="headphones" />
          <div className="gr-hero__body">
            <h2>{t("choukaiEco.learnTitle")}</h2>
            <p>{t("choukaiEco.learnDesc")}</p>
            <ul className="gr-hero__chips" aria-label={t("ckl.categoriesTitle")}>
              {CHOUKAI_CATEGORIES.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/practice/choukai/learning?tab=materials&cat=${c.id}`}
                    className="gr-chip"
                    data-testid={`choukai-hub-cat-${c.id}`}
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="gr-hero__meta">
              <Headphones className="size-4" aria-hidden /> {t("choukaiEco.chipPackages", { n: totalPackages ?? "…" })}
            </p>
          </div>
          <Link href={`/practice/choukai/learning${qs}`} className="dk-btn gr-hero__cta" data-testid="choukai-open-learning">
            {t("choukaiEco.learnCta")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </article>
        <article className="dk-card gr-hero" data-testid="choukai-card-practice">
          <ChoukaiArt kind="sheet" />
          <div className="gr-hero__body">
            <h2>{t("choukaiEco.practiceTitle")}</h2>
            <p>{t("choukaiEco.practiceDesc")}</p>
            <ul className="gr-hero__chips">
              <li>
                <Link href={`/course/jlpt/choukai${qs}`} className="gr-chip" data-testid="choukai-hub-jlpt-packages">
                  {t("ckl.jlptListTitle")}
                  {jlptPackages ? ` (${jlptPackages})` : ""}
                </Link>
              </li>
              <li>
                <Link href={`/practice/choukai/practice${qs || "?level=5"}`} className="gr-chip" data-testid="choukai-hub-practice-jlpt">
                  {t("choukaiEco.chipJlpt")}
                </Link>
              </li>
              <li>
                <Link href="/practice/choukai/practice?level=jft" className="gr-chip" data-testid="choukai-hub-practice-jft">
                  {t("choukaiEco.chipJft")}
                </Link>
              </li>
              <li>
                <Link href={`/practice/choukai/practice${qs || "?level=5"}&tab=practice`} className="gr-chip">
                  {t("choukaiEco.chipEval")}
                </Link>
              </li>
            </ul>
            <p className="gr-hero__meta">
              <CircleCheck className="size-4" aria-hidden />{" "}
              {t("choukaiEco.chipQuestions", { n: practiceMats ? practiceQuestions : "…" })}
            </p>
          </div>
          <Link href={`/practice/choukai/practice${qs}`} className="dk-btn gr-hero__cta" data-testid="choukai-open-practice">
            {t("choukaiEco.practiceCta")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </article>
      </div>

      <section className="dk-card dk-benefits ck-benefits" aria-labelledby="ck-benefits-title" data-testid="choukai-benefits">
        <h2 id="ck-benefits-title">
          <ChartNoAxesColumnIncreasing className="size-5" aria-hidden /> {t("choukaiEco.benefitsTitle")}
        </h2>
        <ul>
          {(["benefit1", "benefit2", "benefit3"] as const).map((b) => (
            <li key={b}>
              <CircleCheck className="size-5" aria-hidden /> {t(`choukaiEco.${b}`)}
            </li>
          ))}
        </ul>
      </section>

      <LevelBar level={level} onPick={pick} hint={t("choukaiEco.levelHint")} />

      <SenseiLessonStrip program="jlpt" kinds={["listening", "conversation"]} />

      <div className="dk-grid">
        <div className="dk-main">
          <section className="dk-card dk-recs" aria-labelledby="ck-history-title" data-testid="choukai-history">
            <div className="dk-section-head">
              <h2 id="ck-history-title">
                <History className="size-5" aria-hidden /> {t("choukaiEco.historyTitle")}
              </h2>
              <Link href="/practice/choukai/learning?view=history" className="dk-link">
                {t("choukaiEco.seeAll")} <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            {!catalog ? (
              <div className="dk-skeleton h-16" />
            ) : started.length === 0 && !practice ? (
              <p className="dk-muted" role="status">
                {t("choukaiEco.historyEmpty")}
              </p>
            ) : (
              <ul className="dk-rec-grid">
                {started.slice(0, practice ? 3 : 4).map((m) =>
                  packageCard(
                    m,
                    <small>
                      {m.exam_attempts > 0
                        ? t("lst.progress", { n: m.exam_attempts, last: pct(m.last_exam_accuracy), best: pct(m.best_exam_accuracy) })
                        : t("choukai.learningInProgress")}
                    </small>,
                  ),
                )}
                {practice && (
                  <li>
                    <Link href={`/practice/choukai/practice?level=${practice.dokkaiLevel}`} className="dk-rec ck-rec">
                      <span className="ck-rec__art is-sheet" aria-hidden>
                        <ListOrdered className="size-7" />
                        <span lang="ja">問題</span>
                      </span>
                      <span className="dk-rec__body">
                        <span className="dk-tag">N{practice.dokkaiLevel}</span>
                        <b>{t("choukaiEco.practiceTitle")}</b>
                        <small>
                          {t("choukaiEco.practiceLine", {
                            level: `N${practice.dokkaiLevel}`,
                            a: practice.answered,
                            n: practice.total_questions,
                          })}
                        </small>
                      </span>
                    </Link>
                  </li>
                )}
              </ul>
            )}
          </section>

          <section className="dk-card dk-recs" aria-labelledby="ck-recs-title" data-testid="choukai-recs">
            <div className="dk-section-head">
              <h2 id="ck-recs-title">
                <BookOpenText className="size-5" aria-hidden /> {t("choukaiEco.recsTitle")}
              </h2>
              <Link href={`/practice/choukai/learning${qs}`} className="dk-link">
                {t("choukaiEco.seeLibrary")} <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            {!catalog ? (
              <div className="dk-skeleton h-16" />
            ) : fresh.length === 0 ? (
              <p className="dk-muted" role="status">
                {catalog.error ? t("lst.loadFailed") : packages.length ? t("choukaiEco.recsAllStarted") : t("choukaiEco.recsEmpty")}
              </p>
            ) : (
              <ul className="dk-rec-grid">{fresh.map((m) => packageCard(m))}</ul>
            )}
          </section>
        </div>

        <aside className="dk-aside">
          <section className="dk-card dk-progress" data-testid="choukai-progress">
            <div className="dk-section-head">
              <h2>
                <ChartNoAxesColumnIncreasing className="size-5" aria-hidden /> {t("choukaiEco.progressTitle")}
              </h2>
              <b>{level ? `N${level}` : t("dokkai.all")}</b>
            </div>
            {!catalog ? (
              <div className="dk-skeleton h-8" />
            ) : packages.length ? (
              <>
                <div className="dk-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={startedPct}>
                  <i style={{ width: `${startedPct}%` }} />
                </div>
                <p className="dk-muted">
                  {t("choukaiEco.progressLine", { a: started.length, n: packages.length, pct: startedPct })}
                </p>
                <p className="dk-muted">{t("choukaiEco.examLine", { n: examsDone, best: pct(best) })}</p>
              </>
            ) : (
              <p className="dk-muted">{t("choukaiEco.progressNone")}</p>
            )}
            {practice && (
              <p className="dk-muted" data-testid="choukai-practice-progress">
                {t("choukaiEco.practiceLine", {
                  level: `N${practice.dokkaiLevel}`,
                  a: practice.answered,
                  n: practice.total_questions,
                })}
              </p>
            )}
          </section>

          <section className="dk-card dk-quick">
            <h2>
              <Zap className="size-5" aria-hidden /> {t("choukaiEco.quickTitle")}
            </h2>
            <ul>
              <li>
                <Link href={practice ? `/practice/choukai/practice?level=${practice.dokkaiLevel}` : `/practice/choukai/practice${qs}`}>
                  <Clock3 className="size-4" aria-hidden /> <span>{t("choukaiEco.quickLast")}</span>{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
              <li>
                <Link href={`/practice/choukai/learning${qs}`}>
                  <Library className="size-4" aria-hidden /> <span>{t("choukaiEco.quickLibrary")}</span>{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
              <li>
                <Link href="/planner">
                  <CalendarCheck className="size-4" aria-hidden /> <span>{t("choukaiEco.quickPlan")}</span>{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
              <li>
                <Link href="/analytics">
                  <History className="size-4" aria-hidden /> <span>{t("choukaiEco.quickHistory")}</span>{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
            </ul>
          </section>

          <section className="dk-card dk-tips">
            <h2>
              <Lightbulb className="size-5" aria-hidden /> {t("choukaiEco.tipsTitle")}
            </h2>
            <ul>
              {(["tip1", "tip2", "tip3", "tip4"] as const).map((x) => (
                <li key={x}>
                  <CircleCheck className="size-4" aria-hidden /> {t(`choukaiEco.${x}`)}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

/**
 * Ilustrasi kartu Choukai dari HTML/CSS (bukan gambar): tetap tajam di layar HP mana pun. Foto mockup tidak dipakai
 * (gambar kit diperbesar dan berisi sakura/pagoda di luar aset resmi). Dekoratif saja, tanpa angka atau data.
 */
function ChoukaiArt({ kind }: { kind: "headphones" | "sheet" }) {
  if (kind === "headphones")
    return (
      <div className="gr-art ck-art ck-art--phones" aria-hidden>
        <Headphones className="ck-art__phones" strokeWidth={1.6} />
        <span className="ck-art__wave">
          {[0.5, 0.9, 0.6, 1, 0.7, 0.4, 0.8, 0.55].map((h, i) => (
            <i key={i} style={{ height: `${h * 2.2}rem` }} />
          ))}
        </span>
        <span className="ck-art__label" lang="ja">
          聴解
        </span>
      </div>
    );
  return (
    <div className="gr-art gr-art--sheet" aria-hidden>
      <span className="gr-art__paper">
        <span className="gr-art__title" lang="ja">
          聴解問題
        </span>
        {[1, 2, 3].map((n) => (
          <span key={n} className="gr-art__row">
            <b>{n}番</b>
            {["1", "2", "3", "4"].map((o) => (
              <span key={o} className={`gr-art__opt${n === 2 && o === "2" ? " is-on" : ""}`}>
                <i />
                {o}
              </span>
            ))}
          </span>
        ))}
      </span>
      <span className="gr-art__pencil" />
    </div>
  );
}
