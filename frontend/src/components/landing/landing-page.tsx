"use client";

import type { ReactNode } from "react";
import { AuthI18nProvider } from "@/lib/i18n/auth-i18n";
import { SenseiFloat } from "@/components/tutor/sensei-float";
import { HomeFooter } from "./home-footer";
import { journeyHref, LandingAccountProvider, useLandingAccount } from "./landing-account";
import { LandingNav } from "./landing-nav";
import { KanjiVocabulary } from "./kanji-vocabulary/kanji-vocabulary";
import { LandingThemeProvider, useLandingTheme } from "./landing-theme";
import { OffersPage } from "./offers-page";
import { PromoPage } from "./promo-page";
import { useLandingText } from "./use-landing-text";
import { WelcomeBack } from "./welcome-back";
import "./landing.css";
import "./home.css";

type Inside = { start: string; keep: () => void; welcome: ReactNode };

/**
 * Beranda MANABI "/" (docs/242, desain disetujui user 2027-01-01 17:42 WIB): halaman promosi. Isinya di promo-page.tsx.
 * Tanda #program, #paket, #jam1, #jam5, #sensei, dan #filosofi dipakai tautan di halaman lain, jangan diubah.
 */
export const LandingPage = () => <Frame testId="landing-page">{(x) => <PromoPage {...x} />}</Frame>;

/** Semua promo dan paket, dibuka dari "Lihat semua" di beranda (docs/243). */
export const OffersLanding = () => <Frame testId="offers-page">{(x) => <OffersPage start={x.start} keep={x.keep} />}</Frame>;

/** Kanji & Vocabulary Master Class, terbuka untuk semua orang (docs/244). */
export const KanjiVocabularyLanding = () => <Frame testId="kanji-vocabulary">{(x) => <KanjiVocabulary start={x.start} keep={x.keep} />}</Frame>;

type FrameProps = { testId: string; children: (x: Inside) => ReactNode };

function Frame(props: FrameProps) {
  return (
    <AuthI18nProvider defaultLocale="id">
      <LandingThemeProvider>
        <LandingAccountProvider>
          <Body {...props} />
        </LandingAccountProvider>
      </LandingThemeProvider>
    </AuthI18nProvider>
  );
}

function Body({ testId, children }: FrameProps) {
  const { T, locale, setLocale } = useLandingText();
  const { bg } = useLandingTheme();
  const acc = useLandingAccount();
  const start = journeyHref(acc);
  const user = acc.state === "user" ? acc.user : null;
  // Simpan bahasa aktif saat menuju login/daftar, supaya halaman berikutnya memakai bahasa yang sama.
  const keep = () => setLocale(locale);
  return (
    <div className="lp hm pm" data-bg={bg} data-testid={testId}>
      <a className="lp-skip" href="#lp-main">
        {T.skip}
      </a>
      <LandingNav />
      <main id="lp-main">
        {children({ start, keep, welcome: user && <WelcomeBack name={user.display_name} /> })}
      </main>
      <HomeFooter />
      <SenseiFloat />
    </div>
  );
}
