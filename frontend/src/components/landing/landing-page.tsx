"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Box,
  CalendarDays,
  ChartColumnIncreasing,
  ChevronDown,
  CircleCheck,
  ClipboardList,
  Crown,
  Flame,
  GraduationCap,
  Play,
  Search,
  Star,
  Target,
  UsersRound,
} from "lucide-react";
import { ManabiLogo } from "@/components/brand/manabi-logo";
import { AUTH_LOCALE_LABELS, AUTH_LOCALES, AuthI18nProvider, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { MomijiBranch, PagodaWatercolor, SocialIcons } from "./landing-art";
import { ExamDemo } from "./exam-demo";
import { LandingNav } from "./landing-nav";
import { LANDING_MENU } from "./landing-menu";
import { MAPLE_PATH, MAPLE_STEM, MAPLE_VEINS } from "./maple-leaf";
import { SenseiWithNameTag } from "./sensei-name-tag";
import { TestimonialCarousel } from "./testimonial-carousel";
import { useLandingText } from "./use-landing-text";
import "./landing.css";

/**
 * Landing page publik MANABI ("/") untuk pengunjung yang belum login, docs/56.
 * Revisi 2026-12-21 (user): selain lambang dan foto pemandangan, desain harus 100% mengikuti mockup
 * "MANABI Japanese Learning Platform Showcase" + "MANABI Autumn Japanese Learning UI".
 * - Foto pemandangan "Serene Autumn Garden Retreat" (2172x724) tampil UTUH tanpa crop, srcset, tidak diperbesar.
 * - Gambar kartu = ilustrasi dari user (public/landing/<nama>-{640,960,full}.webp), utuh tanpa crop.
 * - Teks hitam (rule 1): judul yang merah di mockup dibuat hitam, merah tetap sebagai aksen.
 * - Testimoni mockup adalah contoh: kartu diberi label "Contoh", tidak ada nama asli palsu.
 * - Semua teks mengikuti language switcher global (ID/EN/JA, landing-i18n.ts). Default landing "id" bila pengunjung
 *   belum memilih bahasa; saat menuju login/daftar, bahasa aktif disimpan supaya halaman berikutnya sama.
 */

const HERO_SRC = "/landing/autumn-garden-retreat";
const CTA_SRC = "/landing/autumn-journey";
const HERO_SRCSET = [720, 1086, 1600, 2172].map((w) => `${HERO_SRC}-${w}.webp ${w}w`).join(", ");

/** Ukuran asli tiap ilustrasi kartu dari user. */
const ART = {
  kanji: [1536, 1024],
  grammar: [1536, 1024],
  vocabulary: [1536, 1024],
  reading: [1536, 1024],
  choukai: [1536, 1024],
  jlpt: [1672, 941],
  "daily-japanese": [1671, 941],
  jft: [1671, 941],
  "business-japanese": [1671, 941],
  "tim-sensei": [1672, 941],
} as const;
type ArtName = keyof typeof ART;

/** Gambar utuh (tanpa crop): srcset 640/960/asli, tidak pernah diperbesar melewati ukuran asli. */
function CardImage({ name, alt, sizes, className }: { name: ArtName; alt: string; sizes: string; className?: string }) {
  const [w, h] = ART[name];
  const base = `/landing/${name}`;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- srcset manual dari ukuran asli
    <img
      className={className}
      src={`${base}-960.webp`}
      srcSet={`${base}-640.webp 640w, ${base}-960.webp 960w, ${base}-full.webp ${w}w`}
      sizes={sizes}
      width={w}
      height={h}
      alt={alt}
      loading="lazy"
      decoding="async"
    />
  );
}

function MapleSymbol() {
  return (
    <svg width="0" height="0" className="lp-sr-svg" aria-hidden focusable="false">
      <symbol id="lp-maple" viewBox="0 0 100 100">
        <path d={MAPLE_STEM} fill="currentColor" opacity="0.85" />
        <path d={MAPLE_PATH} fill="currentColor" />
        <path d={MAPLE_VEINS} fill="none" stroke="#fff" strokeOpacity="0.38" strokeWidth="1.4" strokeLinecap="round" />
      </symbol>
    </svg>
  );
}

function Title({ id, title, sub, crown = false }: { id: string; title: string; sub?: string; crown?: boolean }) {
  return (
    <div className="lp-title">
      {crown ? <Crown className="lp-title-crown" aria-hidden /> : <span className="lp-title-bar" aria-hidden />}
      <div>
        <h2 id={id}>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
    </div>
  );
}

const PROGRAMS: { key: "kanji" | "grammar" | "vocab" | "reading" | "choukai"; art: ArtName; href: string }[] = [
  { key: "kanji", art: "kanji", href: "/kanji" },
  { key: "grammar", art: "grammar", href: "/grammar" },
  { key: "vocab", art: "vocabulary", href: "/library/vocabulary" },
  { key: "reading", art: "reading", href: "/practice/reading" },
  { key: "choukai", art: "choukai", href: "/practice/choukai" },
];

type BadgeKey = "popular" | "recommended" | "new" | "top";
const FEATURED: { key: "jlpt" | "daily" | "jft" | "business" | "kanji"; art: ArtName; badge?: { key: BadgeKey; tone: "red" | "gold" | "blue"; flame?: boolean }; href: string }[] = [
  { key: "jlpt", art: "jlpt", badge: { key: "popular", tone: "red", flame: true }, href: "/course/jlpt" },
  { key: "daily", art: "daily-japanese", badge: { key: "recommended", tone: "gold" }, href: "/practice/choukai/learning" },
  { key: "jft", art: "jft", badge: { key: "new", tone: "blue" }, href: "/course/jft" },
  { key: "business", art: "business-japanese", href: "/practice/choukai/learning" },
  { key: "kanji", art: "kanji", badge: { key: "top", tone: "gold" }, href: "/kanji" },
];

const EXAM_ICONS = [Box, ClipboardList, ChartColumnIncreasing];
const BENEFIT_ICONS = [GraduationCap, Target, Bot, UsersRound, ChartColumnIncreasing, CalendarDays];

/** Halaman yang belum ada ditampilkan sebagai teks biasa (bukan tautan mati). */
const ABOUT_LINKS: { key: "profile" | "team" | "contact" | "privacy" | "terms"; href?: string }[] = [
  { key: "profile" },
  { key: "team", href: "#pendamping" },
  { key: "contact" },
  { key: "privacy" },
  { key: "terms" },
];

export function LandingPage() {
  return (
    <AuthI18nProvider defaultLocale="id">
      <LandingBody />
    </AuthI18nProvider>
  );
}

function LandingBody() {
  const { T, locale, setLocale } = useLandingText();
  const features = LANDING_MENU.find((m) => m.key === "features")?.children ?? [];
  // Simpan bahasa aktif saat menuju login/daftar, supaya halaman berikutnya memakai bahasa yang sama.
  const keep = () => setLocale(locale);
  return (
    <div className="lp" data-testid="landing-page">
      <MapleSymbol />
      <a className="lp-skip" href="#lp-main">
        {T.skip}
      </a>
      <LandingNav />

      <main id="lp-main">
        {/* ============ HERO ============ */}
        <section className="lp-hero" id="beranda" aria-labelledby="lp-hero-title">
          <MomijiBranch className="lp-hero-branch" />
          <span className="lp-seigaiha lp-hero-wave" aria-hidden />
          <div className="lp-wrap lp-hero-inner">
            <div className="lp-hero-media">
              {/* eslint-disable-next-line @next/next/no-img-element -- srcset manual dari ukuran asli, tanpa crop/upscale */}
              <img
                src={`${HERO_SRC}-1600.webp`}
                srcSet={HERO_SRCSET}
                sizes="(min-width: 1180px) min(64vw, 792px), 100vw"
                width={2172}
                height={724}
                alt={T.hero.alt}
                fetchPriority="high"
                decoding="async"
                data-testid="lp-hero-image"
              />
            </div>
            <div className="lp-hero-text">
              <p className="lp-eyebrow">{T.hero.eyebrow}</p>
              <h1 id="lp-hero-title">
                {T.hero.title}
                {locale === "ja" ? "" : " "}
                <span className="lp-accent-word">{T.hero.accent}</span>
              </h1>
              <p className="lp-hero-sub">
                {T.hero.sub}
              </p>
              <div className="lp-actions">
                <Link href="/register" className="lp-btn lp-btn-red" data-testid="lp-hero-start" onClick={keep}>
                  {T.hero.start} <ArrowRight className="size-4" aria-hidden />
                </Link>
                <a href="#program" className="lp-btn lp-btn-outline">
                  <Play className="lp-play-icon" aria-hidden /> {T.hero.guide}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ============ PROGRAM BELAJAR UTAMA ============ */}
        <section className="lp-section lp-wrap lp-has-branch" id="program" aria-labelledby="lp-program-title">
          <MomijiBranch className="lp-section-branch" flip />
          <Title id="lp-program-title" title={T.program.title} sub={T.program.sub} />
          <div className="lp-program-grid">
            {PROGRAMS.map((p) => (
              <Link key={p.key} href={p.href} className={`lp-program lp-tone-${p.key}`} data-testid={`lp-program-${p.key}`}>
                <CardImage name={p.art} alt={T.program[p.key].alt} className="lp-program-img" sizes="(min-width: 1100px) 230px, (min-width: 720px) 31vw, 46vw" />
                <span className="lp-program-title">{T.links[p.key]}</span>
                <span className="lp-program-body">{T.program[p.key].body}</span>
                <span className="lp-arrow" aria-hidden>
                  <ArrowRight />
                </span>
                <span className="lp-seigaiha lp-card-wave" aria-hidden />
              </Link>
            ))}
          </div>
        </section>

        {/* ============ マナビ先生 + TIM SENSEI ============ */}
        <section className="lp-section lp-wrap lp-support" id="pendamping" aria-label={T.support.aria}>
          <article className="lp-support-card lp-support-ai" data-testid="lp-sensei-card">
            <MomijiBranch className="lp-support-branch" />
            <span className="lp-seigaiha lp-card-wave" aria-hidden />
            <SenseiWithNameTag className="lp-sensei-figure" ariaLabel={T.support.nameTag} />
            <div className="lp-support-copy">
              <span className="lp-chip is-red">{T.support.aiChip}</span>
              <h2 lang="ja" className="lp-support-title">
                マナビ先生
              </h2>
              <p className="lp-strong">{T.support.aiLead}</p>
              <ul className="lp-checks">
                {T.support.aiPoints.map((x) => (
                  <li key={x}><CircleCheck aria-hidden /> {x}</li>
                ))}
              </ul>
            </div>
          </article>
          <article className="lp-support-card lp-support-team" data-testid="lp-team-card">
            <CardImage name="tim-sensei" alt={T.support.teamAlt} className="lp-team-img" sizes="(min-width: 900px) 300px, 92vw" />
            <div className="lp-support-copy">
              <span className="lp-chip is-blue">
                <Search aria-hidden /> {T.support.teamChip}
              </span>
              <h2 className="lp-support-title">{T.support.teamTitle}</h2>
              <p className="lp-strong">{T.support.teamLead}</p>
              <ul className="lp-checks is-blue">
                {T.support.teamPoints.map((x) => (
                  <li key={x}><CircleCheck aria-hidden /> {x}</li>
                ))}
              </ul>
            </div>
          </article>
        </section>

        {/* ============ SIMULASI UJIAN ============ */}
        <section className="lp-section lp-wrap lp-exam-row" id="simulasi" aria-labelledby="lp-exam-title">
          <div className="lp-exam-card">
            <PagodaWatercolor className="lp-exam-pagoda" />
            <span className="lp-seigaiha lp-card-wave" aria-hidden />
            <Title id="lp-exam-title" title={T.links.jlpt} sub={T.exam.sub} />
            <ul className="lp-exam-points">
              {T.exam.points.map((pt, i) => {
                const Icon = EXAM_ICONS[i];
                return (
                  <li key={pt.title}>
                    <span className="lp-icon-ring"><Icon aria-hidden /></span>
                    <span><b>{pt.title}</b>{pt.body}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <ExamDemo />
        </section>

        {/* ============ PROGRAM UNGGULAN ============ */}
        <section className="lp-section lp-wrap" id="unggulan" aria-labelledby="lp-featured-title">
          <Title
            id="lp-featured-title"
            crown
            title={T.featured.title}
            sub={T.featured.sub}
          />
          <div className="lp-featured-grid">
            {FEATURED.map((f) => (
              <Link key={f.key} href={f.href} className="lp-featured" data-testid={`lp-featured-${f.key}`}>
                <span className="lp-featured-media">
                  <CardImage name={f.art} alt={T.featured[f.key].alt} className="lp-featured-img" sizes="(min-width: 1180px) 230px, (min-width: 760px) 31vw, 92vw" />
                  {f.badge && (
                    <span className={`lp-badge is-${f.badge.tone}`}>
                      {f.badge.flame ? <Flame aria-hidden /> : <Star aria-hidden />} {T.featured.badges[f.badge.key]}
                    </span>
                  )}
                </span>
                <span className="lp-featured-head">
                  <span className="lp-featured-title">{T.featured[f.key].title}</span>
                  <span className="lp-arrow is-inline" aria-hidden>
                    <ArrowRight />
                  </span>
                </span>
                <span className="lp-featured-body">{T.featured[f.key].body}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* ============ KEUNGGULAN ============ */}
        <section className="lp-section lp-wrap" id="keunggulan" aria-labelledby="lp-benefit-title">
          <div className="lp-benefits">
            <Title id="lp-benefit-title" title={T.benefits.title} sub={T.benefits.sub} />
            <ul className="lp-benefit-list">
              {T.benefits.items.map((b, i) => {
                const Icon = BENEFIT_ICONS[i];
                return (
                <li key={b.title} className="lp-benefit">
                  <Icon className="lp-benefit-icon" aria-hidden />
                  <span className="lp-benefit-title">{b.title}</span>
                  <span className="lp-benefit-body">{b.body}</span>
                </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* ============ TESTIMONI ============ */}
        <section className="lp-section lp-wrap" id="testimoni" aria-labelledby="lp-testi-title">
          <Title id="lp-testi-title" title={T.testi.title} sub={T.testi.sub} />
          <TestimonialCarousel />
        </section>

        {/* ============ CTA ============ */}
        <section className="lp-wrap lp-cta-wrap" aria-labelledby="lp-cta-title">
          <h2 id="lp-cta-title" className="sr-only">
            {T.cta.title}
          </h2>
          {/* Banner "Autumn Journey Through Japan" dari user: utuh tanpa crop, srcset, tidak diperbesar.
              Teks dan tombol di dalam gambar; seluruh banner adalah tautan ke pendaftaran. */}
          <Link href="/register" className="lp-cta-banner" onClick={keep} aria-label={`${T.cta.button}: ${T.cta.body}`} data-testid="lp-cta-banner">
            {/* eslint-disable-next-line @next/next/no-img-element -- srcset manual dari ukuran asli */}
            <img
              src={`${CTA_SRC}-1085.webp`}
              srcSet={[1085, 1600, 2170].map((w) => `${CTA_SRC}-${w}.webp ${w}w`).join(", ")}
              sizes="(min-width: 1180px) 1085px, calc(100vw - 2rem)"
              width={2170}
              height={725}
              alt=""
              loading="lazy"
              decoding="async"
            />
          </Link>
          {/* HP: teks di dalam banner terlalu kecil, jadi pesan dan tombolnya ditampilkan lagi di bawah banner */}
          <div className="lp-cta-mobile">
            <p className="lp-cta-mobile-title">{T.cta.title}</p>
            <p>{T.cta.body}</p>
            <Link href="/register" className="lp-btn lp-btn-red" onClick={keep}>
              {T.cta.button} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      {/* ============ FOOTER ============ */}
      <footer className="lp-footer" data-testid="lp-footer">
        <div className="lp-wrap lp-footer-grid">
          <div className="lp-footer-brand">
            <ManabiLogo size="sm" tagline testId="lp-footer-logo" />
            <p lang="ja" className="lp-footer-motto">学び続ける、成長する。</p>
            <SocialIcons className="lp-social" label={T.footer.social} />
          </div>
          <div>
            <h3>{T.footer.programs}</h3>
            {PROGRAMS.map((p) => (
              <Link key={p.key} href={p.href}>{T.links[p.key]}</Link>
            ))}
          </div>
          <div>
            <h3>{T.footer.featured}</h3>
            {FEATURED.map((f) => (
              <Link key={f.key} href={f.href}>{T.featured[f.key].title}</Link>
            ))}
          </div>
          <div>
            <h3>{T.footer.features}</h3>
            {features.map((f) => (
              <Link key={f.href} href={f.href}>{T.links[f.key]}</Link>
            ))}
          </div>
          <div>
            <h3>{T.footer.about}</h3>
            {ABOUT_LINKS.map((a) =>
              a.href ? (
                <a key={a.key} href={a.href}>{T.footer.aboutLinks[a.key]}</a>
              ) : (
                <span key={a.key} title={T.footer.soon}>{T.footer.aboutLinks[a.key]}</span>
              ),
            )}
          </div>
        </div>
        <div className="lp-wrap lp-copyright">
          <span>{T.footer.rights}</span>
          <label className="lp-footer-lang">
            <b>{T.footer.language}</b>
            <select value={locale} onChange={(e) => setLocale(e.target.value as AuthLocale)} data-testid="lp-footer-lang">
              {AUTH_LOCALES.map((l) => (
                <option key={l} value={l} lang={l}>
                  {AUTH_LOCALE_LABELS[l]}
                </option>
              ))}
            </select>
            <ChevronDown className="size-4" aria-hidden />
          </label>
        </div>
      </footer>
    </div>
  );
}
