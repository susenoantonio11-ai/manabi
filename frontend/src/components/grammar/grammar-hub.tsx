"use client";

/**
 * Halaman utama Grammar (文法), /grammar. Kit "6. Grammar_Ecosystem" (01_Grammar_Hub) diseragamkan dengan
 * ekosistem Dokkai dan aturan tetap MANABI: banner pemandangan dari app-shell (SceneBanner, judul hanya di banner),
 * Back + breadcrumb, pilihan level di atas, "Why study" di bawahnya, dua kartu utama (Grammar Learning dan
 * Grammar Practice), program terarah & terjadwal (Jadwal Belajar yang sudah ada), Riwayat Belajar, progres,
 * akses cepat, tips. Semua teks hitam, merah hanya aksen, gambar tajam (srcset, tidak diperbesar), tanpa sakura.
 * Data nyata saja: Grammar Library (pola + status learner), katalog Learning Materials kategori grammar, sesi latihan.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookMarked,
  BookOpenText,
  CalendarCheck,
  ChartNoAxesColumnIncreasing,
  CircleCheck,
  Clock3,
  History,
  Lightbulb,
  Zap,
} from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { LevelBar } from "@/components/reading/dokkai-hub";
import { useCategoryMaterials, useCategorySessions } from "@/components/reading/dokkai-data";
import { STATUS_LABEL } from "@/lib/grammar-schemas";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import {
  isUnderstood,
  readGrammarLevel,
  saveGrammarLevel,
  useGrammarFacets,
  useGrammarPoints,
  type GrammarLevel,
} from "./grammar-eco-data";

const k = (key: string) => key as I18nKey;

export function GrammarHub() {
  const { t, locale } = useI18n();
  const router = useRouter();

  // Tautan lama ke satu pola (/grammar?id=… atau ?focus=…) dibuka di Grammar Learning.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const id = p.get("id") ?? p.get("focus");
    if (id) router.replace(`/grammar/learn?point=${encodeURIComponent(id)}`);
  }, [router]);

  const [level, setLevel] = useState<GrammarLevel>(0);
  useEffect(() => {
    const saved = readGrammarLevel();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan level terakhir / ?level= setelah hydration
    if (saved !== null) setLevel(saved);
  }, []);
  const pick = (l: GrammarLevel) => {
    setLevel(l);
    saveGrammarLevel(l);
  };

  const facets = useGrammarFacets();
  const catalog = useCategoryMaterials(level, "grammar");
  const sessions = useCategorySessions("grammar");
  const points = useGrammarPoints(level ? `level=${level}` : "");
  const studied = useGrammarPoints("sort=studied");

  const favorites = useGrammarPoints(`favorite=true${level ? `&level=${level}` : ""}`);

  const levelLabel = level ? `N${level}` : t(k("dokkai.all"));
  const qs = level ? `?level=${level}` : "";
  const lvRows = (facets?.data?.levels ?? []).filter((r) => r.level >= 1 && r.level <= 5);
  const sum = (f: (r: (typeof lvRows)[number]) => number) =>
    lvRows.filter((r) => !level || r.level === level).reduce((s, r) => s + f(r), 0);
  const totalPatterns = sum((r) => r.total);
  const understood = sum((r) => r.mastered + r.familiar);
  const pct = totalPatterns ? Math.round((understood / totalPatterns) * 100) : 0;
  const totalQuestions = (catalog?.items ?? []).reduce((s, m) => s + m.readingCount, 0);

  const practice = useMemo(() => {
    const s = (sessions?.items ?? []).find((x) => level === 0 || x.dokkaiLevel === level) ?? null;
    return s;
  }, [sessions, level]);

  const history = (studied?.items ?? []).filter((g) => g.state.last_studied_at && (!level || g.jlpt_level === level)).slice(0, 4);
  const next = (points?.items ?? []).filter((g) => !isUnderstood(g)).slice(0, 4);
  const meaning = (g: { meaning_id: string; meaning_en: string | null }) => (locale === "id" ? g.meaning_id : g.meaning_en || g.meaning_id);

  const patternCard = (g: NonNullable<typeof points>["items"][number], extra?: React.ReactNode) => (
    <li key={g.id}>
      <Link href={`/grammar/learn?level=${g.jlpt_level}&point=${g.id}`} className="dk-rec gr-rec">
        <span className="gr-rec__pattern" lang="ja">
          {g.pattern}
        </span>
        <span className="dk-rec__body">
          <span className="dk-tag">N{g.jlpt_level}</span>
          <b>{meaning(g)}</b>
          {extra}
        </span>
      </Link>
    </li>
  );

  return (
    <div className="mcl-scope dk-scope gr-scope" data-testid="grammar-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/course" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/">{t("reading.home")}</Link>
          <span aria-hidden>›</span>
          <Link href="/practice">Learning Center</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">
            Grammar <span lang="ja">(文法)</span>
          </strong>
        </nav>
      </div>

      <div className="gr-hero-cards">
        <article className="dk-card gr-hero" data-testid="grammar-card-learning">
          <GrammarArt kind="books" />
          <div className="gr-hero__body">
            <h2>{t(k("grammarEco.learnTitle"))}</h2>
            <p>{t(k("grammarEco.learnDesc"))}</p>
            <ul className="gr-hero__chips" aria-label={t(k("grammarEco.pickLevel"))}>
              {([5, 4, 3, 2, 1] as const).map((l) => (
                <li key={l}>
                  <Link href={`/grammar/learn?level=${l}`} className="gr-chip" data-testid={`grammar-hub-level-${l}`} onClick={() => saveGrammarLevel(l)}>
                    N{l}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/course/jft/grammar" className="gr-chip" data-testid="grammar-hub-level-jft">
                  JFT
                </Link>
              </li>
            </ul>
            <p className="gr-hero__meta">
              <BookOpenText className="size-4" aria-hidden /> {t(k("grammarEco.chipPatterns"), { n: facets ? totalPatterns : "…" })}
            </p>
          </div>
          <Link href={`/grammar/learn${qs}`} className="dk-btn gr-hero__cta" data-testid="grammar-open-learning">
            {t(k("grammarEco.learnCta"))} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </article>
        <article className="dk-card gr-hero" data-testid="grammar-card-practice">
          <GrammarArt kind="sheet" />
          <div className="gr-hero__body">
            <h2>{t(k("grammarEco.practiceTitle"))}</h2>
            <p>{t(k("grammarEco.practiceDesc"))}</p>
            <ul className="gr-hero__chips">
              <li>
                <Link href={`/grammar/practice${qs || "?level=5"}`} className="gr-chip" data-testid="grammar-hub-practice-jlpt">
                  {t(k("grammarEco.chipJlpt"))}
                </Link>
              </li>
              <li>
                <Link href="/grammar/practice?level=jft" className="gr-chip" data-testid="grammar-hub-practice-jft">
                  {t(k("grammarEco.chipJft"))}
                </Link>
              </li>
              <li>
                <Link href={`/grammar/learn${qs}${qs ? "&" : "?"}tab=practice`} className="gr-chip">
                  Drill
                </Link>
              </li>
            </ul>
            <p className="gr-hero__meta">
              <CircleCheck className="size-4" aria-hidden /> {t(k("grammarEco.chipQuestions"), { n: catalog ? totalQuestions : "…" })}
            </p>
          </div>
          <Link href={`/grammar/practice${qs}`} className="dk-btn gr-hero__cta" data-testid="grammar-open-practice">
            {t(k("grammarEco.practiceCta"))} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </article>
      </div>

      <section className="dk-card gr-plan" data-testid="grammar-plan">
        <span className="gr-plan__icon" aria-hidden>
          <CalendarCheck className="size-7" />
        </span>
        <div>
          <h2>{t(k("grammarEco.planTitle"))}</h2>
          <p>{t(k("grammarEco.planDesc"))}</p>
        </div>
        <Link href="/planner" className="mcl-outline-btn">
          {t(k("grammarEco.planCta"))} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>

      <LevelBar level={level} onPick={pick} hint={t(k("grammarEco.levelHint"))} />

      <div className="dk-grid">
        <div className="dk-main">
          <section className="dk-card dk-benefits" aria-label={t(k("grammarEco.benefitsTitle"))}>
            <h2>
              <ChartNoAxesColumnIncreasing className="size-5" aria-hidden /> {t(k("grammarEco.benefitsTitle"))}
            </h2>
            <ul>
              {["benefit1", "benefit2", "benefit3"].map((b) => (
                <li key={b}>
                  <CircleCheck className="size-5" aria-hidden /> {t(k(`grammarEco.${b}`))}
                </li>
              ))}
            </ul>
          </section>

          <section className="dk-card dk-recs" aria-labelledby="gr-history-title" data-testid="grammar-history">
            <div className="dk-section-head">
              <h2 id="gr-history-title">
                <History className="size-5" aria-hidden /> {t(k("grammarEco.historyTitle"))}
              </h2>
            </div>
            {!studied ? (
              <div className="dk-skeleton h-16" />
            ) : history.length === 0 ? (
              <p className="dk-muted" role="status">
                {t(k("grammarEco.historyEmpty"))}
              </p>
            ) : (
              <ul className="dk-rec-grid">
                {history.map((g) =>
                  patternCard(
                    g,
                    <small>
                      <Clock3 className="size-3.5" aria-hidden /> {STATUS_LABEL[g.state.status]}
                    </small>,
                  ),
                )}
              </ul>
            )}
          </section>

          <section className="dk-card dk-recs" aria-labelledby="gr-next-title" data-testid="grammar-next">
            <div className="dk-section-head">
              <h2 id="gr-next-title">
                <BookOpenText className="size-5" aria-hidden /> {t(k("grammarEco.recsTitle"))}
              </h2>
              <Link href={`/grammar/learn${qs}`} className="dk-link">
                {t(k("grammarEco.seeAll"))} <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
            {!points ? (
              <div className="dk-skeleton h-16" />
            ) : next.length === 0 ? (
              <p className="dk-muted" role="status">
                {t(k("grammarEco.recsEmpty"))}
              </p>
            ) : (
              <ul className="dk-rec-grid">{next.map((g) => patternCard(g))}</ul>
            )}
          </section>

          <section className="dk-card dk-recs" aria-labelledby="gr-fav-title" data-testid="grammar-favorites">
            <div className="dk-section-head">
              <h2 id="gr-fav-title" className="scroll-mt-28">
                <BookMarked className="size-5" aria-hidden /> {t(k("grammarEco.quickFav"))}
              </h2>
            </div>
            {!favorites ? (
              <div className="dk-skeleton h-16" />
            ) : favorites.items.length === 0 ? (
              <p className="dk-muted" role="status">
                {t(k(favorites.error ? "grammarEco.loadFailed" : "grammarEco.favEmpty"))}
              </p>
            ) : (
              <ul className="dk-rec-grid">{favorites.items.map((g) => patternCard(g))}</ul>
            )}
          </section>
        </div>

        <aside className="dk-aside">
          <section className="dk-card dk-progress" data-testid="grammar-progress">
            <div className="dk-section-head">
              <h2>
                <ChartNoAxesColumnIncreasing className="size-5" aria-hidden /> {t(k("grammarEco.progressTitle"))}
              </h2>
              <b>{levelLabel}</b>
            </div>
            {!facets ? (
              <div className="dk-skeleton h-8" />
            ) : totalPatterns ? (
              <>
                <div className="dk-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <i style={{ width: `${pct}%` }} />
                </div>
                <p className="dk-muted">{t(k("grammarEco.progressLine"), { a: understood, n: totalPatterns, pct })}</p>
              </>
            ) : (
              <p className="dk-muted">{t(k("grammarEco.progressNone"))}</p>
            )}
            {lvRows.length > 0 && (
              <ul className="gr-levels" data-testid="grammar-level-progress">
                {[...lvRows]
                  .sort((x, y) => y.level - x.level)
                  .map((r) => {
                    const p = r.total ? Math.round(((r.mastered + r.familiar) / r.total) * 100) : 0;
                    return (
                      <li key={r.level} className={level === r.level ? "is-on" : undefined}>
                        <b>N{r.level}</b>
                        <span className="dk-meter dk-meter--sm" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
                          <i style={{ width: `${p}%` }} />
                        </span>
                        <small>
                          {r.mastered + r.familiar}/{r.total}
                        </small>
                      </li>
                    );
                  })}
              </ul>
            )}
            {practice && (
              <p className="dk-muted" data-testid="grammar-practice-progress">
                {t(k("grammarEco.practiceLine"), {
                  level: `N${practice.dokkaiLevel}`,
                  a: practice.answered,
                  n: practice.total_questions,
                })}
              </p>
            )}
          </section>

          <section className="dk-card dk-quick">
            <h2>
              <Zap className="size-5" aria-hidden /> {t(k("grammarEco.quickTitle"))}
            </h2>
            <ul>
              <li>
                <Link href={practice ? `/grammar/practice?level=${practice.dokkaiLevel}` : `/grammar/practice${qs}`}>
                  <Clock3 className="size-4" aria-hidden /> <span>{t(k("grammarEco.quickLast"))}</span>{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
              <li>
                <a href="#gr-fav-title">
                  <BookMarked className="size-4" aria-hidden /> <span>{t(k("grammarEco.quickFav"))}</span>{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </a>
              </li>
              <li>
                <Link href="/analytics">
                  <History className="size-4" aria-hidden /> <span>{t(k("grammarEco.quickHistory"))}</span>{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
            </ul>
          </section>

          <section className="dk-card dk-tips">
            <h2>
              <Lightbulb className="size-5" aria-hidden /> {t(k("grammarEco.tipsTitle"))}
            </h2>
            <ul>
              {["tip1", "tip2", "tip3", "tip4"].map((x) => (
                <li key={x}>
                  <CircleCheck className="size-4" aria-hidden /> {t(k(`grammarEco.${x}`))}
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
 * Ilustrasi kartu Grammar dari HTML/CSS (bukan gambar): tetap tajam di layar HP mana pun. Gambar Dokkai tidak dipakai
 * karena bertuliskan 読解 (bacaan). Dekoratif saja (aria-hidden), tanpa angka atau data.
 */
function GrammarArt({ kind }: { kind: "books" | "sheet" }) {
  if (kind === "books")
    return (
      <div className="gr-art gr-art--books" aria-hidden>
        <span className="gr-art__book is-top">
          <span lang="ja">文法</span>
        </span>
        <span className="gr-art__book is-2" />
        <span className="gr-art__book is-3" />
        <span className="gr-art__book is-4" />
      </div>
    );
  return (
    <div className="gr-art gr-art--sheet" aria-hidden>
      <span className="gr-art__paper">
        <span className="gr-art__title" lang="ja">
          文法
        </span>
        {[1, 2, 3].map((n) => (
          <span key={n} className="gr-art__row">
            <b>{n}.</b>
            {["A", "B", "C", "D"].map((o) => (
              <span key={o} className={`gr-art__opt${n === 2 && o === "B" ? " is-on" : ""}`}>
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
