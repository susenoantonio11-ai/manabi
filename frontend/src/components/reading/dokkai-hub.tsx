"use client";

/**
 * Halaman utama Dokkai (読解), /practice/reading. Desain: paket MANABI_Dokkai_Complete_Package_v2
 * (01_Dokkai_Main_Dashboard) dengan aturan tetap MANABI: banner pemandangan dari app-shell (SceneBanner),
 * Back + breadcrumb, semua teks hitam, merah hanya aksen, momiji bukan sakura. Hub tanpa kartu chat マナビ先生
 * (user 2026-12-21, chat ada di halaman kelas lewat alat Chat). "Why study Dokkai" tepat di bawah pilihan level,
 * "Reading History" = bacaan berita yang belum selesai (lib/dokkai-read-progress.ts).
 * Data nyata saja: katalog Learning Materials (kategori reading) dan sesi latihan learner.
 */
import Link from "next/link";
import { SenseiLessonStrip } from "@/components/lesson/sensei-lesson-strip";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookMarked,
  BookOpenText,
  ChartNoAxesColumnIncreasing,
  CircleCheck,
  Clock3,
  FileText,
  History,
  Lightbulb,
  Newspaper,
  PencilLine,
  SlidersHorizontal,
  UsersRound,
  Zap,
} from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { DOKKAI_NEWS } from "@/lib/dokkai-news";
import { useReadProgress } from "@/lib/dokkai-read-progress";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { DOKKAI_THUMBS, DokkaiImg } from "./dokkai-images";
import {
  DOKKAI_LEVELS,
  readSavedLevel,
  saveLevel,
  useDokkaiSessions,
  useReadingMaterials,
  type DokkaiLevel,
} from "./dokkai-data";

const k = (key: string) => key as I18nKey;

export function LevelBar({
  level,
  onPick,
  allowAll = true,
  hint,
}: {
  level: DokkaiLevel;
  onPick: (l: DokkaiLevel) => void;
  allowAll?: boolean;
  hint?: string;
}) {
  const { t } = useI18n();
  const opts: DokkaiLevel[] = allowAll
    ? [0, ...DOKKAI_LEVELS]
    : [...DOKKAI_LEVELS];
  return (
    <div className="dk-card dk-levelbar" data-testid="dokkai-levels">
      <div className="dk-levelbar__label">
        <SlidersHorizontal className="size-5" aria-hidden />
        <b>{t(k("dokkai.pickLevel"))}</b>
      </div>
      <div
        className="dk-levels"
        role="radiogroup"
        aria-label={t(k("dokkai.pickLevel"))}
      >
        {opts.map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={level === l}
            className={`dk-level${level === l ? " is-on" : ""}`}
            onClick={() => onPick(l)}
            data-testid={`dokkai-level-${l}`}
          >
            {l === 0 ? t(k("dokkai.all")) : `N${l}`}
          </button>
        ))}
      </div>
      {hint && (
        <p className="dk-levelbar__hint">
          <BookOpenText className="size-5" aria-hidden />
          <span>{hint}</span>
        </p>
      )}
    </div>
  );
}

export function DokkaiHub() {
  const { t } = useI18n();
  const [level, setLevel] = useState<DokkaiLevel>(0);
  useEffect(() => {
    const saved = readSavedLevel();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan level terakhir / ?level= setelah hydration
    if (saved !== null) setLevel(saved);
  }, []);
  const pick = (l: DokkaiLevel) => {
    setLevel(l);
    saveLevel(l);
  };

  const catalog = useReadingMaterials(level);
  const sessions = useDokkaiSessions();
  const materials = catalog?.items ?? [];
  const totalQuestions = materials.reduce((s, m) => s + m.readingCount, 0);
  const qs = level ? `?level=${level}` : "";

  // Progres: sesi Dokkai terbaru pada level terpilih (Semua = sesi terbaru di level mana pun).
  const progress = useMemo(() => {
    const list = sessions?.items ?? [];
    const s = list.find((x) => level === 0 || x.dokkaiLevel === level) ?? null;
    if (!s) return null;
    const pct = s.total_questions
      ? Math.round((s.answered / s.total_questions) * 100)
      : 0;
    return { s, pct };
  }, [sessions, level]);

  const levelLabel = level ? `N${level}` : t(k("dokkai.all"));

  // Reading History: berita yang sudah mulai dibaca (minimal 30 detik) tapi belum selesai, terbaru dulu.
  const { user } = useAuth();
  const reads = useReadProgress(user?.id ? String(user.id) : null);
  const unfinished = DOKKAI_NEWS.map((n, i) => ({ n, i, r: reads[n.id] }))
    .filter((x) => x.r && !x.r.done && x.r.seconds >= 30)
    .sort((a, b) => b.r.updatedAt - a.r.updatedAt)
    .slice(0, 4);

  return (
    <div className="mcl-scope dk-scope" data-testid="reading-page">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/course" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/">{t("reading.home")}</Link>
          <span aria-hidden>›</span>
          <Link href="/course">Course</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">
            Dokkai <span lang="ja">(読解)</span>
          </strong>
        </nav>
      </div>

      <LevelBar level={level} onPick={pick} hint={t(k("dokkai.levelHint"))} />

      <section
        className="dk-card dk-benefits"
        aria-label={t(k("dokkai.benefitsTitle"))}
      >
        <h2>
          <ChartNoAxesColumnIncreasing className="size-5" aria-hidden />{" "}
          {t(k("dokkai.benefitsTitle"))}
        </h2>
        <ul>
          {["benefit1", "benefit2", "benefit3"].map((b) => (
            <li key={b}>
              <CircleCheck className="size-5" aria-hidden />{" "}
              {t(k(`dokkai.${b}`))}
            </li>
          ))}
        </ul>
      </section>

      <SenseiLessonStrip program="jlpt" kinds={["reading"]} />

      <div className="dk-grid">
        <div className="dk-main">
          <div className="dk-features">
            <article
              className="dk-card dk-feature"
              data-testid="dokkai-card-articles"
            >
              <DokkaiImg
                name="newspaper"
                className="dk-feature__img"
                priority
              />
              <div className="dk-feature__body">
                <h2>
                  <Newspaper className="size-6" aria-hidden />{" "}
                  {t(k("dokkai.articlesTitle"))}
                </h2>
                <p>{t(k("dokkai.articlesDesc"))}</p>
                <ul className="dk-chips">
                  <li>
                    <FileText className="size-3.5" aria-hidden />{" "}
                    {t(k("dokkai.chipMaterials"), {
                      n: catalog ? materials.length : "…",
                    })}
                  </li>
                  <li>
                    <BookOpenText className="size-3.5" aria-hidden />{" "}
                    {levelLabel}
                  </li>
                </ul>
                <Link
                  href={`/practice/reading/library${qs}`}
                  className="dk-btn"
                  data-testid="dokkai-open-library"
                >
                  {t(k("dokkai.articlesCta"))}{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </article>
            <article
              className="dk-card dk-feature"
              data-testid="dokkai-card-practice"
            >
              <DokkaiImg
                name="reading-sheet"
                className="dk-feature__img"
                priority
              />
              <div className="dk-feature__body">
                <h2>
                  <PencilLine className="size-6" aria-hidden />{" "}
                  {t(k("dokkai.practiceTitle"))}
                </h2>
                <p>{t(k("dokkai.practiceDesc"))}</p>
                <ul className="dk-chips">
                  <li>
                    <CircleCheck className="size-3.5" aria-hidden />{" "}
                    {t(k("dokkai.chipQuestions"), {
                      n: catalog ? totalQuestions : "…",
                    })}
                  </li>
                  <li>
                    <Lightbulb className="size-3.5" aria-hidden />{" "}
                    {t(k("dokkai.chipExplain"))}
                  </li>
                </ul>
                <Link
                  href={`/practice/reading/class${qs}`}
                  className="dk-btn"
                  data-testid="dokkai-open-class"
                >
                  {t(k("dokkai.practiceCta"))}{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </article>
          </div>

          <section className="dk-card dk-recs" aria-labelledby="dk-latest-title" data-testid="dokkai-latest">
            <div className="dk-section-head">
              <h2 id="dk-latest-title">
                <History className="size-5" aria-hidden /> {t(k("dokkai.latestTitle"))}
              </h2>
            </div>
            {unfinished.length === 0 ? (
              <p className="dk-muted" role="status" data-testid="dokkai-latest-empty">
                {t(k("dokkai.latestEmpty"))}
              </p>
            ) : (
              <ul className="dk-rec-grid">
                {unfinished.map(({ n, i, r }) => {
                  const pct = Math.min(100, Math.round((r.seconds / (n.minutes * 60)) * 100));
                  return (
                    <li key={n.id}>
                      <Link
                        href={`/practice/reading/library?article=${n.id}`}
                        className="dk-rec"
                        aria-label={`${t(k("dokkai.latestContinue"))}: ${n.title}`}
                      >
                        <DokkaiImg name={DOKKAI_THUMBS[i % DOKKAI_THUMBS.length]} className="dk-rec__img" />
                        <span className="dk-rec__body">
                          <span className="dk-tag">{t(k("dokkai.newsTag"))}</span>
                          <b lang="ja">{n.title}</b>
                          <span className="dk-meter dk-meter--sm" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                            <i style={{ width: `${pct}%` }} />
                          </span>
                          <small>
                            <Clock3 className="size-3.5" aria-hidden />{" "}
                            {t(k("dokkai.latestProgress"), { a: Math.floor(r.seconds / 60), b: n.minutes })}
                          </small>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="dk-card dk-recs" aria-labelledby="dk-recs-title">
            <div className="dk-section-head">
              <h2 id="dk-recs-title">
                <BookOpenText className="size-5" aria-hidden />{" "}
                {t(k("dokkai.recsTitle"))}
              </h2>
              <Link href="/practice/reading/library" className="dk-link">
                {t(k("dokkai.seeAll"))}{" "}
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            <ul className="dk-rec-grid" data-testid="reading-list">
              {DOKKAI_NEWS.slice(0, 4).map((n, i) => (
                <li key={n.id}>
                  <Link href={`/practice/reading/library?article=${n.id}`} className="dk-rec">
                    <DokkaiImg name={DOKKAI_THUMBS[i % DOKKAI_THUMBS.length]} className="dk-rec__img" />
                    <span className="dk-rec__body">
                      <span className="dk-tag">{t(k("dokkai.newsTag"))}</span>
                      <b lang="ja">{n.title}</b>
                      <small>
                        <FileText className="size-3.5" aria-hidden /> {t(k("dokkai.minutes"), { n: n.minutes })}
                      </small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

        </div>

        <aside className="dk-aside">
          <section
            className="dk-card dk-progress"
            data-testid="dokkai-progress"
          >
            <div className="dk-section-head">
              <h2>
                <ChartNoAxesColumnIncreasing className="size-5" aria-hidden />{" "}
                {t(k("dokkai.progressTitle"))}
              </h2>
              {progress && <b>N{progress.s.dokkaiLevel}</b>}
            </div>
            {!sessions ? (
              <div className="dk-skeleton h-8" />
            ) : progress ? (
              <>
                <div
                  className="dk-meter"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress.pct}
                >
                  <i style={{ width: `${progress.pct}%` }} />
                </div>
                <p className="dk-muted">
                  {t(k("dokkai.progressLine"), {
                    a: progress.s.answered,
                    n: progress.s.total_questions,
                    pct: progress.pct,
                  })}
                </p>
              </>
            ) : (
              <p className="dk-muted">{t(k("dokkai.progressNone"))}</p>
            )}
          </section>

          <section className="dk-card dk-quick">
            <h2>
              <Zap className="size-5" aria-hidden /> {t(k("dokkai.quickTitle"))}
            </h2>
            <ul>
              <li>
                <Link
                  href={
                    progress
                      ? `/practice/reading/class?level=${progress.s.dokkaiLevel}`
                      : `/practice/reading/class${qs}`
                  }
                >
                  <Clock3 className="size-4" aria-hidden />{" "}
                  <span>{t(k("dokkai.quickLast"))}</span>{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
              <li>
                <Link
                  href={`/practice/start?mode=bookmark&category=reading${level ? `&level=${level}` : ""}`}
                >
                  <BookMarked className="size-4" aria-hidden />{" "}
                  <span>{t(k("dokkai.quickSaved"))}</span>{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
              <li>
                <Link href="/analytics">
                  <History className="size-4" aria-hidden />{" "}
                  <span>{t(k("dokkai.quickHistory"))}</span>{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
              <li>
                <Link href={`/practice/reading/class${qs}`}>
                  <UsersRound className="size-4" aria-hidden />{" "}
                  <span>{t(k("dokkai.quickClass"))}</span>{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
            </ul>
          </section>

          <section className="dk-card dk-tips">
            <h2>
              <Lightbulb className="size-5" aria-hidden />{" "}
              {t(k("dokkai.tipsTitle"))}
            </h2>
            <ul>
              {["tip1", "tip2", "tip3", "tip4"].map((x) => (
                <li key={x}>
                  <CircleCheck className="size-4" aria-hidden />{" "}
                  {t(k(`dokkai.${x}`))}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
