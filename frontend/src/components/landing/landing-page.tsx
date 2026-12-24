"use client";

import Link from "next/link";
import { useState } from "react";
import { ManabiLogo } from "@/components/brand/manabi-logo";
import { AUTH_LOCALE_LABELS, AUTH_LOCALES, AuthI18nProvider, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { PROGRAM_HREF, type ProgramSlug } from "@/lib/programs";
import { HOME_TEXT, type HomeText } from "./home-text";
import { LessonFive, LessonFour, LessonOne, LessonThree, LessonTwo } from "./home-lessons";
import { POSTERS } from "./home-posters";
import { LandingNav } from "./landing-nav";
import { LandingThemeProvider, useLandingTheme } from "./landing-theme";
import { journeyHref, LandingAccountProvider, useLandingAccount } from "./landing-account";
import { useLandingText } from "./use-landing-text";
import { WelcomeBack } from "./welcome-back";
import "./landing.css";
import "./home.css";

/**
 * Beranda MANABI "/" (docs/107, desain disetujui user 2026-12-25): hari pertama di kelas. Lima jam pelajaran yang langsung
 * bisa dicoba tanpa daftar, lalu kartu hadir, pilihan program, dan alasan MANABI ada. Teks di home-text.ts, isi di home-data.ts.
 */
const LESSONS = [LessonOne, LessonTwo, LessonThree, LessonFour, LessonFive];
const PROGRAMS: ProgramSlug[] = ["jlpt", "jft", "daily", "business", "kanji"];
const SKILLS = [
  { ja: "文法", key: "grammar", href: "/grammar" },
  { ja: "語彙", key: "vocab", href: "/library/vocabulary" },
  { ja: "読解", key: "reading", href: "/practice/reading" },
  { ja: "聴解", key: "choukai", href: "/practice/choukai" },
] as const;

export function LandingPage() {
  return (
    <AuthI18nProvider defaultLocale="id">
      <LandingThemeProvider>
        <LandingAccountProvider>
          <LandingBody />
        </LandingAccountProvider>
      </LandingThemeProvider>
    </AuthI18nProvider>
  );
}

function LandingBody() {
  const { T, locale, setLocale } = useLandingText();
  const { bg } = useLandingTheme();
  const acc = useLandingAccount();
  const [done, setDone] = useState<number[]>([]);
  const H = HOME_TEXT[locale];
  const start = journeyHref(acc);
  const user = acc.state === "user" ? acc.user : null;
  // Simpan bahasa aktif saat menuju login/daftar, supaya halaman berikutnya memakai bahasa yang sama.
  const keep = () => setLocale(locale);
  return (
    <div className="lp hm" data-bg={bg} data-testid="landing-page">
      <a className="lp-skip" href="#lp-main">
        {T.skip}
      </a>
      <LandingNav />

      <main id="lp-main">
        <section className="lp-wrap" id="beranda" aria-labelledby="lp-hero-title">
          <div className="hm-hero">
            {user ? (
              <WelcomeBack name={user.display_name} />
            ) : (
              <h1 id="lp-hero-title" className="hm-h1">
                {H.hero.title.map((line) => (
                  <span key={line}>{line} </span>
                ))}
              </h1>
            )}
            <div className="hm-hero-lead">
              <p>
                {!user && <b>{H.hero.lead} </b>}
                {H.hero.body}
              </p>
              {user && (
                <Link href={start} className="hm-cta" onClick={keep} data-testid="lp-hero-start">
                  {H.hero.start}
                </Link>
              )}
              <a href="#jam1" className={user ? "hm-cta is-plain" : "hm-cta"} data-testid="hm-first">
                {H.hero.first}
              </a>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- srcset manual dari ukuran asli */}
            <img
              className="hm-fuji"
              src="/home/fuji.webp"
              srcSet="/home/fuji-900.webp 900w, /home/fuji.webp 1500w"
              sizes="(max-width: 820px) 100vw, 750px"
              width={1500}
              height={1000}
              alt={H.hero.alt}
              fetchPriority="high"
              data-testid="lp-hero-image"
            />
          </div>
          <ol className="hm-days">
            {[..."聞書覚読試"].map((k, i) => (
              <li key={k}>
                <a href={`#jam${i + 1}`}>
                  <span className="hm-day-jam" lang="ja">
                    {i + 1}時間目
                  </span>
                  <span className="hm-day-kanji" lang="ja" aria-hidden>
                    {k}
                  </span>
                  <span className="hm-day-text">
                    <b>{H.names[i]}</b>
                    <span>{H.hero.days[i]}</span>
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </section>

        {LESSONS.map((Lesson, i) => (
          <Lesson key={i} H={H} id={locale === "id"} done={() => setDone((d) => (d.includes(i) ? d : [...d, i]))} />
        ))}

        <section className="lp-wrap hm-sec" aria-labelledby="hm-join">
          <div className="hm-join">
            <div>
              <h2 id="hm-join" className="hm-h2 is-big">
                {H.join.title}
              </h2>
              <p>{user ? H.join.user : H.join.guest}</p>
              <Link href={start} className="hm-cta is-white" onClick={keep} data-testid="lp-cta">
                {H.hero.start}
              </Link>
            </div>
            <div className="hm-attend">
              <p>
                <b>{H.join.card}</b>
                <b data-testid="hm-stamps">{H.join.count.replace("{n}", String(done.length))}</b>
              </p>
              <ol>
                {H.names.map((name, i) => (
                  <li key={name}>
                    <a href={`#jam${i + 1}`} aria-label={done.includes(i) ? H.join.stamped.replace("{name}", name) : name}>
                      <span className={done.includes(i) ? "is-stamped" : undefined} lang="ja">
                        {done.includes(i) ? "済" : i + 1}
                      </span>
                      {name}
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="lp-wrap hm-sec" id="program" aria-labelledby="hm-programs">
          <h2 id="hm-programs" className="hm-h2 is-big">
            {H.programs.title}
          </h2>
          <div className="hm-posters">
            {PROGRAMS.map((key) => (
              <Link key={key} href={PROGRAM_HREF[key]} data-testid={`hm-program-${key}`}>
                {POSTERS[key]}
                <b>{H.programs[key][0]}</b>
                <span>{H.programs[key][1]}</span>
              </Link>
            ))}
          </div>
          <div className="hm-skills">
            {SKILLS.map((s) => (
              <Link key={s.key} href={s.href}>
                <span lang="ja">{s.ja}</span>
                <b>{T.links[s.key]}</b>
              </Link>
            ))}
          </div>
        </section>

        <section className="lp-wrap hm-sec hm-why" id="filosofi" aria-labelledby="hm-why">
          <p className="hm-tagline" lang="ja">
            <span>日本語のその先へ、</span>
            <span>もっと広い世界へ。</span>
          </p>
          <div>
            <h2 id="hm-why">{H.why.title}</h2>
            <p>{H.why.body}</p>
          </div>
        </section>
      </main>
      <Footer H={H} locale={locale} setLocale={setLocale} />
    </div>
  );
}

/** Tautan tanpa alamat = halamannya belum ada, ditulis "Segera", bukan tautan mati. */
function Footer({ H, locale, setLocale }: { H: HomeText; locale: AuthLocale; setLocale: (l: AuthLocale) => void }) {
  const F = H.footer;
  const groups: { title: string; links: [string, string?][] }[] = [
    { title: F.program, links: PROGRAMS.map((key) => [H.programs[key][0], PROGRAM_HREF[key]]) },
    { title: F.features, links: [["Smart Classroom", "/#jam1"], ["Smart Exam Room", "/exam"], [F.writeKanji, "/kanji"], [F.wordCards, "/cards"], [F.articles, "/practice/reading"]] },
    { title: F.settings, links: [[F.account, "/settings"], [F.security, "/settings"], [F.notifications]] },
    { title: F.legal, links: [[F.privacy], [F.terms], [F.sources, "/sources"]] },
    { title: F.about, links: [[F.why, "/#filosofi"], [F.help], [F.contact]] },
  ];
  return (
    <footer className="hm-footer" data-testid="lp-footer">
      <div className="lp-wrap">
        <div className="hm-footer-top">
          <ManabiLogo size="sm" tagline testId="lp-footer-logo" />
          <p>
            {/* eslint-disable-next-line @next/next/no-img-element -- foto kecil dari /public */}
            <img src="/home/sensei.webp" alt="" width={320} height={320} loading="lazy" />
            <span>
              {F.ask}
              <Link href="/tutor">{F.askLink}</Link>
            </span>
          </p>
        </div>
        <nav className="hm-footer-links" aria-label={F.aria}>
          {groups.map((g) => (
            <div key={g.title}>
              <h3>{g.title}</h3>
              {g.links.map(([name, href]) =>
                href ? (
                  <Link key={name} href={href}>
                    {name}
                  </Link>
                ) : (
                  <span key={name}>
                    {name} <small className="lp-soon">{F.soon}</small>
                  </span>
                ),
              )}
            </div>
          ))}
        </nav>
      </div>
      <div className="hm-footer-end">
        <div className="lp-wrap">
          <span>© 2027 MANABI. All rights reserved.</span>
          <label>
            {F.language}
            <select value={locale} onChange={(e) => setLocale(e.target.value as AuthLocale)} data-testid="lp-footer-lang">
              {AUTH_LOCALES.map((l) => (
                <option key={l} value={l} lang={l}>
                  {AUTH_LOCALE_LABELS[l]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </footer>
  );
}
