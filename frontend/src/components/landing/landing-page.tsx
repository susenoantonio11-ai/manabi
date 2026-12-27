"use client";

import { AuthI18nProvider } from "@/lib/i18n/auth-i18n";
import { SenseiFloat } from "@/components/tutor/sensei-float";
import { HomeFooter } from "./home-footer";
import { HomeBoard, HomeClasses, HomeClosing, HomeExam, HomeHero, HomeSensei, HomeTime } from "./home-sections";
import { HOME_TEXT } from "./home-text";
import { journeyHref, LandingAccountProvider, useLandingAccount } from "./landing-account";
import { LandingNav } from "./landing-nav";
import { LandingThemeProvider, useLandingTheme } from "./landing-theme";
import { useLandingText } from "./use-landing-text";
import { WelcomeBack } from "./welcome-back";
import "./landing.css";
import "./home.css";

/**
 * Beranda MANABI "/" (docs/159, desain disetujui user 2026-12-27 18:51 WIB): kota dengan shinkansen dan animasi Smart Classroom,
 * delapan program, papan tulis yang bisa dicoba, menit belajar, contoh soal dan kartu ujian, tanya Sensei, alasan MANABI ada, penutup.
 * Tanda #program, #jam1, #jam5, dan #filosofi dipakai tautan di halaman lain, jangan diubah.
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
  const H = HOME_TEXT[locale];
  const start = journeyHref(acc);
  const user = acc.state === "user" ? acc.user : null;
  // Simpan bahasa aktif saat menuju login/daftar, supaya halaman berikutnya memakai bahasa yang sama.
  const keep = () => setLocale(locale);
  return (
    <div className="lp hm ht" data-bg={bg} data-testid="landing-page">
      <a className="lp-skip" href="#lp-main">
        {T.skip}
      </a>
      <LandingNav />
      <main id="lp-main">
        <HomeHero H={H} start={start} keep={keep} welcome={user && <WelcomeBack name={user.display_name} />} />
        <HomeClasses H={H} />
        <HomeBoard H={H} />
        <HomeTime H={H} />
        <HomeExam H={H} keep={keep} />
        <HomeSensei H={H} />
        <section className="lp-wrap ht-why-manabi" id="filosofi" aria-labelledby="ht-t-why">
          <p lang="ja">
            <span>日本語のその先へ、</span>
            <span>もっと広い世界へ。</span>
          </p>
          <div>
            <h2 id="ht-t-why">{H.why.title}</h2>
            <p>{H.why.body}</p>
          </div>
        </section>
        <HomeClosing H={H} start={start} keep={keep} />
      </main>
      <HomeFooter />
      <SenseiFloat />
    </div>
  );
}
