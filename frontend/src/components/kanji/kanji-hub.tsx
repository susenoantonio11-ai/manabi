"use client";

/**
 * Halaman utama Kanji (漢字), /kanji. Kit "MANABI_Kanji_Ecosystem" (01_Kanji_Hub) diseragamkan dengan ekosistem
 * Grammar/Dokkai dan aturan tetap MANABI: banner pemandangan dari app-shell (judul hanya di banner), Back + breadcrumb,
 * dua kartu utama (Kanji Learning dan Kanji Practice), program terarah & terjadwal (Jadwal Belajar yang sudah ada),
 * fitur Asal-usul Kanji, daftar modul 50 kanji (mudah -> sulit), progres per level, akses cepat ke Kanji Library.
 * Semua teks hitam, merah hanya aksen, gambar tajam (srcset, tidak diperbesar), tanpa sakura.
 * Data nyata: /kanji-library/modules, /kanji-library/overview, katalog Learning Materials kategori kanji.
 */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookMarked,
  BookOpenText,
  CalendarCheck,
  ChartNoAxesColumnIncreasing,
  CircleCheck,
  Layers,
  Library,
  Lightbulb,
  ListOrdered,
  PenLine,
  Sprout,
  Zap,
} from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { LevelBar } from "@/components/reading/dokkai-hub";
import { useCategoryMaterials, type DokkaiLevel } from "@/components/reading/dokkai-data";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { moduleLevels } from "@/lib/kanji-library-schemas";
import { KanjiOrigin } from "./kanji-origin";
import { readKanjiLevel, readLastModule, saveKanjiLevel, useKanjiModules, useKanjiOverview } from "./kanji-eco-data";

const k = (key: string) => key as I18nKey;
/** Contoh fitur asal-usul di hub: 森 (hutan) = tiga 木 (pohon), seperti contoh dari user. Data tetap dari API. */
const ORIGIN_SAMPLE = "森";

/** Ilustrasi kartu dari aset kit user, dipotong pada ukuran asli (2x) + setengahnya (1x), tidak pernah diperbesar. */
function KanjiArt({ name, w, h }: { name: "book" | "sho"; w: number; h: number }) {
  const half = Math.round(w / 2);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- aset statis /public dengan srcset 1x/2x eksplisit
    <img
      src={`/kanji/${name}.webp`}
      srcSet={`/kanji/${name}-1x.webp ${half}w, /kanji/${name}.webp ${w}w`}
      sizes={`${half}px`}
      width={w}
      height={h}
      alt=""
      aria-hidden
      className="kj-art"
      style={{ maxWidth: half }}
      decoding="async"
      draggable={false}
    />
  );
}

export function KanjiHub() {
  const { t } = useI18n();
  const [level, setLevel] = useState<DokkaiLevel>(0);
  const [last, setLast] = useState<number | null>(null);
  useEffect(() => {
    const saved = readKanjiLevel();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- level dan modul terakhir dibaca setelah hydration
    if (saved !== null) setLevel(saved);
    setLast(readLastModule());
  }, []);
  const pick = (l: DokkaiLevel) => {
    setLevel(l);
    saveKanjiLevel(l);
  };

  const mods = useKanjiModules();
  const overview = useKanjiOverview();
  const catalog = useCategoryMaterials(0, "kanji");
  const list = mods?.data ?? null;
  const shown = useMemo(() => (list?.modules ?? []).filter((m) => !level || m.levels.includes(level)), [list, level]);
  const totalQuestions = (catalog?.items ?? []).reduce((s, m) => s + m.readingCount, 0);
  const qs = level ? `?level=${level}` : "";
  const lvRows = (overview?.data?.levels ?? []).filter((r) => r.level >= 1 && r.level <= 5).sort((a, b) => b.level - a.level);
  const lvSel = lvRows.filter((r) => !level || r.level === level);
  const total = lvSel.reduce((s, r) => s + r.total, 0);
  const mastered = lvSel.reduce((s, r) => s + r.mastered, 0);
  const pct = total ? Math.round((mastered / total) * 100) : 0;
  const lastMod = last && list?.modules.find((m) => m.number === last);

  return (
    <div className="mcl-scope dk-scope gr-scope kj-scope" data-testid="kanji-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/course" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/student-portal">{t("reading.home")}</Link>
          <span aria-hidden>›</span>
          <Link href="/practice">Learning Center</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">
            Kanji <span lang="ja">(漢字)</span>
          </strong>
        </nav>
      </div>

      <div className="gr-hero-cards">
        <article className="dk-card gr-hero kj-hero" data-testid="kanji-card-learning">
          <div className="kj-hero__art">
            <KanjiArt name="book" w={284} h={184} />
          </div>
          <div className="gr-hero__body">
            <h2>{t(k("kanjiEco.learnTitle"))}</h2>
            <p>{t(k("kanjiEco.learnDesc"))}</p>
            <ul className="gr-hero__chips" aria-label={t(k("kanjiEco.pickLevel"))}>
              {([5, 4, 3, 2, 1] as const).map((l) => (
                <li key={l}>
                  <Link href={`/kanji/learn?level=${l}`} className="gr-chip" data-testid={`kanji-hub-level-${l}`} onClick={() => saveKanjiLevel(l)}>
                    N{l}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="gr-hero__meta">
              <Layers className="size-4" aria-hidden />{" "}
              {list ? t(k("kanjiEco.chipModules"), { m: list.modules.length, n: list.total.toLocaleString("id-ID") }) : "…"}
            </p>
          </div>
          <Link href={lastMod ? `/kanji/learn?module=${lastMod.number}` : `/kanji/learn${qs}`} className="dk-btn gr-hero__cta" data-testid="kanji-open-learning">
            {lastMod ? t(k("kanjiEco.continueModule"), { n: String(lastMod.number).padStart(2, "0") }) : t(k("kanjiEco.learnCta"))}{" "}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </article>
        <article className="dk-card gr-hero kj-hero" data-testid="kanji-card-practice">
          <div className="kj-hero__art">
            <KanjiArt name="sho" w={314} h={184} />
          </div>
          <div className="gr-hero__body">
            <h2>{t(k("kanjiEco.practiceTitle"))}</h2>
            <p>{t(k("kanjiEco.practiceDesc"))}</p>
            <ul className="gr-hero__chips">
              <li>
                <Link href={`/kanji/practice${qs || "?level=5"}`} className="gr-chip" data-testid="kanji-hub-practice-jlpt">
                  JLPT
                </Link>
              </li>
              <li>
                <Link href="/kanji/practice?level=jft" className="gr-chip" data-testid="kanji-hub-practice-jft">
                  JFT
                </Link>
              </li>
              <li>
                <Link href={`/kanji/learn${qs}${qs ? "&" : "?"}tab=practice`} className="gr-chip" data-testid="kanji-hub-drill">
                  Drill
                </Link>
              </li>
            </ul>
            <p className="gr-hero__meta">
              <CircleCheck className="size-4" aria-hidden /> {t(k("kanjiEco.chipQuestions"), { n: catalog ? totalQuestions : "…" })}
            </p>
          </div>
          <Link href={`/kanji/practice${qs || "?level=5"}`} className="dk-btn gr-hero__cta" data-testid="kanji-open-practice">
            {t(k("kanjiEco.practiceCta"))} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </article>
      </div>

      <section className="dk-card gr-plan" data-testid="kanji-plan">
        <span className="gr-plan__icon" aria-hidden>
          <CalendarCheck className="size-7" />
        </span>
        <div>
          <h2>{t(k("kanjiEco.planTitle"))}</h2>
          <p>{t(k("kanjiEco.planDesc"))}</p>
        </div>
        <Link href="/planner" className="mcl-outline-btn">
          {t(k("kanjiEco.planCta"))} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>

      <LevelBar level={level} onPick={pick} hint={t(k("kanjiEco.levelHint"))} />

      <div className="dk-grid">
        <div className="dk-main">
          <section className="dk-card kj-feature" data-testid="kanji-origin-feature">
            <div className="dk-section-head">
              <h2>
                <Sprout className="size-5" aria-hidden /> {t(k("kanjiEco.featureTitle"))}
              </h2>
              <Link href={`/kanji/learn?char=${encodeURIComponent(ORIGIN_SAMPLE)}`} className="dk-link">
                {t(k("kanjiEco.featureOpen"), { char: ORIGIN_SAMPLE })} <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            <p className="dk-muted">{t(k("kanjiEco.featureDesc"))}</p>
            <div className="kj-feature__demo">
              <span className="kj-feature__char" lang="ja">
                {ORIGIN_SAMPLE}
              </span>
              <KanjiOrigin char={ORIGIN_SAMPLE} compact />
            </div>
          </section>

          <section className="dk-card dk-recs" aria-labelledby="kj-mod-title" data-testid="kanji-modules">
            <div className="dk-section-head">
              <h2 id="kj-mod-title">
                <ListOrdered className="size-5" aria-hidden /> {t(k("kanjiEco.modulesTitle"))}
              </h2>
              <Link href={`/library/kanji${qs}`} className="dk-link">
                {t(k("kanjiEco.openLibrary"))} <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            {list && <p className="dk-muted">{list.order_note}</p>}
            {!mods ? (
              <div className="dk-skeleton h-24" />
            ) : mods.error ? (
              <p className="mcl-note" role="status">
                {t(k("kanjiEco.loadFailed"))}
              </p>
            ) : shown.length === 0 ? (
              <p className="mcl-note" role="status">
                {t(k("kanjiEco.modulesEmpty"))}
              </p>
            ) : (
              <ul className="kj-modules">
                {shown.map((m) => {
                  const p = m.size ? Math.round((m.mastered / m.size) * 100) : 0;
                  return (
                    <li key={m.number}>
                      <Link href={`/kanji/learn?module=${m.number}`} className="kj-module" data-testid="kanji-module-card">
                        <span className="kj-module__head">
                          <b>{t(k("kanjiEco.moduleN"), { n: String(m.number).padStart(2, "0") })}</b>
                          <span className="dk-tag">{moduleLevels(m.levels)}</span>
                        </span>
                        <span className="kj-module__chars" lang="ja">
                          {m.preview.join(" ")}
                        </span>
                        <span className="dk-meter dk-meter--sm" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
                          <i style={{ width: `${p}%` }} />
                        </span>
                        <small>{t(k("kanjiEco.moduleMeta"), { size: m.size, a: m.mastered, b: m.learning + m.review })}</small>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="dk-aside">
          <section className="dk-card dk-progress" data-testid="kanji-progress">
            <div className="dk-section-head">
              <h2>
                <ChartNoAxesColumnIncreasing className="size-5" aria-hidden /> {t(k("kanjiEco.progressTitle"))}
              </h2>
              <b>{level ? `N${level}` : t(k("dokkai.all"))}</b>
            </div>
            {!overview ? (
              <div className="dk-skeleton h-8" />
            ) : total ? (
              <>
                <div className="dk-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <i style={{ width: `${pct}%` }} />
                </div>
                <p className="dk-muted">{t(k("kanjiEco.progressLine"), { a: mastered, n: total, pct })}</p>
                <ul className="gr-levels">
                  {lvRows.map((r) => {
                    const p = r.total ? Math.round((r.mastered / r.total) * 100) : 0;
                    return (
                      <li key={r.level} className={level === r.level ? "is-on" : undefined}>
                        <b>N{r.level}</b>
                        <span className="dk-meter dk-meter--sm" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
                          <i style={{ width: `${p}%` }} />
                        </span>
                        <small>
                          {r.mastered}/{r.total}
                        </small>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <p className="dk-muted">{t(k("kanjiEco.loadFailed"))}</p>
            )}
            {overview?.data && <p className="dk-muted kj-note">{overview.data.level_note}</p>}
          </section>

          <section className="dk-card dk-quick">
            <h2>
              <Zap className="size-5" aria-hidden /> {t(k("kanjiEco.quickTitle"))}
            </h2>
            <ul>
              <li>
                <Link href={`/library/kanji${qs}`}>
                  <Library className="size-4" aria-hidden /> <span>{t(k("kanjiEco.quickLibrary"))}</span> <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
              <li>
                <Link href={`/library/kanji?view=flashcard${level ? `&level=${level}` : ""}`}>
                  <BookOpenText className="size-4" aria-hidden /> <span>{t(k("kanjiEco.quickFlash"))}</span> <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
              <li>
                <Link href={`/library/kanji?view=writing${level ? `&level=${level}` : ""}`}>
                  <PenLine className="size-4" aria-hidden /> <span>{t(k("kanjiEco.quickWriting"))}</span> <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
              <li>
                <Link href={`/library/kanji?bm=1${level ? `&level=${level}` : ""}`}>
                  <BookMarked className="size-4" aria-hidden /> <span>{t(k("kanjiEco.quickBookmarks"))}</span> <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
            </ul>
          </section>

          <section className="dk-card dk-tips">
            <h2>
              <Lightbulb className="size-5" aria-hidden /> {t(k("kanjiEco.tipsTitle"))}
            </h2>
            <ul>
              {["tip1", "tip2", "tip3", "tip4"].map((x) => (
                <li key={x}>
                  <CircleCheck className="size-4" aria-hidden /> {t(k(`kanjiEco.${x}`))}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
