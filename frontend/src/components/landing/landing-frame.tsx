"use client";

import type { ReactNode } from "react";
import { AuthI18nProvider } from "@/lib/i18n/auth-i18n";
import { SenseiFloat } from "@/components/tutor/sensei-float";
import { HomeFooter } from "./home-footer";
import { journeyHref, LandingAccountProvider, useLandingAccount } from "./landing-account";
import { LandingNav } from "./landing-nav";
import { LandingThemeProvider, useLandingTheme } from "./landing-theme";
import { useLandingText } from "./use-landing-text";
import { WelcomeBack } from "./welcome-back";
import "./landing.css";
import "./home.css";

type Inside = { start: string; keep: () => void; welcome: ReactNode };
type FrameProps = { testId: string; children: (x: Inside) => ReactNode };

/** Panel atas, bagian bawah, dan chat Sensei yang sama untuk beranda dan halaman program yang terbuka. */
export function Frame(props: FrameProps) {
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
