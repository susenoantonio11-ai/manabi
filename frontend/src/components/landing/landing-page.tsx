"use client";

import { AuthI18nProvider } from "@/lib/i18n/auth-i18n";
import { SenseiFloat } from "@/components/tutor/sensei-float";
import { HomeFooter } from "./home-footer";
import { journeyHref, LandingAccountProvider, useLandingAccount } from "./landing-account";
import { LandingNav } from "./landing-nav";
import { LandingThemeProvider, useLandingTheme } from "./landing-theme";
import { PromoPage } from "./promo-page";
import { useLandingText } from "./use-landing-text";
import { WelcomeBack } from "./welcome-back";
import "./landing.css";
import "./home.css";

/**
 * Beranda MANABI "/" (docs/242, desain disetujui user 2027-01-01 17:42 WIB): halaman promosi. Isinya di promo-page.tsx.
 * Tanda #program, #paket, #jam1, #jam5, #sensei, dan #filosofi dipakai tautan di halaman lain, jangan diubah.
 */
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
  const start = journeyHref(acc);
  const user = acc.state === "user" ? acc.user : null;
  // Simpan bahasa aktif saat menuju login/daftar, supaya halaman berikutnya memakai bahasa yang sama.
  const keep = () => setLocale(locale);
  return (
    <div className="lp hm pm" data-bg={bg} data-testid="landing-page">
      <a className="lp-skip" href="#lp-main">
        {T.skip}
      </a>
      <LandingNav />
      <main id="lp-main">
        <PromoPage start={start} keep={keep} welcome={user && <WelcomeBack name={user.display_name} />} />
      </main>
      <HomeFooter />
      <SenseiFloat />
    </div>
  );
}
