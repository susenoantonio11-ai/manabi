"use client";

/**
 * Halaman utama Kanji (漢字), /kanji: pintu masuk dengan dua kartu (Kanji Learning dan Kanji Practice) dan jadwal belajar.
 * Modul 50 kanji, asal-usul, pencarian, favorit, progres, akses cepat, dan tips pindah ke dashboard Smart Classroom
 * Kanji Learning (kanji-module-center.tsx, user 2026-12-23, docs/71). Jangan ditampilkan lagi di sini.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CalendarCheck, CircleCheck, Layers } from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { useCategoryMaterials, type DokkaiLevel } from "@/components/reading/dokkai-data";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { readKanjiLevel, readLastModule, saveKanjiLevel, useKanjiModules } from "./kanji-eco-data";

const k = (key: string) => key as I18nKey;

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

  const mods = useKanjiModules();
  const catalog = useCategoryMaterials(0, "kanji");
  const list = mods?.data ?? null;
  const totalQuestions = (catalog?.items ?? []).reduce((s, m) => s + m.readingCount, 0);
  const qs = level ? `?level=${level}` : "";
  const lastMod = last && list?.modules.find((m) => m.number === last);

  return (
    <div className="mcl-scope dk-scope gr-scope kj-scope" data-testid="kanji-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/course" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/">{t("reading.home")}</Link>
          <span aria-hidden>›</span>
          <Link href="/course">Course</Link>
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
    </div>
  );
}
