"use client";

/** Bagian bawah halaman, sama di beranda dan halaman yang mengikuti identitas beranda (docs/107, docs/109). Tautan tanpa alamat = halamannya belum ada, ditulis "Segera". */
import Link from "next/link";
import { ManabiLogo } from "@/components/brand/manabi-logo";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { AUTH_LOCALE_LABELS, AUTH_LOCALES, useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { SMART_CLASSROOM_HREF } from "@/lib/practice-links";
import { PROGRAM_HREF, type ProgramSlug } from "@/lib/programs";
import { HOME_TEXT } from "./home-text";
import "./landing.css";
import "./home.css";

const PROGRAMS: ProgramSlug[] = ["jlpt", "jft", "daily", "business", "kanji"];

export function HomeFooter() {
  const { locale, setLocale } = useI18n();
  const H = HOME_TEXT[locale];
  const F = H.footer;
  const groups: { title: string; links: [string, string?][] }[] = [
    { title: F.program, links: PROGRAMS.map((key) => [H.programs[key], PROGRAM_HREF[key]]) },
    { title: F.features, links: [["Smart Classroom", SMART_CLASSROOM_HREF], ["Smart Exam Room", "/exam"], [F.writeKanji, "/kanji"], [F.articles, "/practice/reading/library"]] },
    { title: F.settings, links: [[F.account, "/settings"], [F.security, "/settings"], [F.notifications]] },
    { title: F.legal, links: [[F.privacy], [F.terms], [F.sources, "/sources"]] },
    { title: F.about, links: [[F.curriculum, "/about/kurikulum"], [F.why, "/#filosofi"], [F.help], [F.contact]] },
  ];
  return (
    <footer className="hm-footer" data-testid="lp-footer">
      <div className="lp-wrap">
        <div className="hm-footer-top">
          <ManabiLogo size="sm" tagline testId="lp-footer-logo" />
          <p>
            {/* eslint-disable-next-line @next/next/no-img-element -- foto kecil dari /public */}
            <img src={MANABI_SENSEI.icon} alt="" width={MANABI_SENSEI.iconSize} height={MANABI_SENSEI.iconSize} loading="lazy" />
            <span>
              <span className="hm-footer-ask">{F.ask}</span>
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
