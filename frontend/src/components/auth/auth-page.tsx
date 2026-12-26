"use client";

import type { ReactNode } from "react";
import { HomeFooter } from "@/components/landing/home-footer";
import { LandingAccountProvider } from "@/components/landing/landing-account";
import { LandingNav } from "@/components/landing/landing-nav";
import { ClassBackButton } from "@/components/layout/page-back";
import { LandingThemeProvider, useLandingTheme } from "@/components/landing/landing-theme";
import { SenseiFloat } from "@/components/tutor/sensei-float";
import "@/components/landing/landing.css";
import "@/components/landing/home.css";
import "./entrance.css";

function Body({ children }: { children: ReactNode }) {
  const { bg } = useLandingTheme();
  return (
    <div className="lp hm" data-bg={bg} data-testid="auth-shell">
      <LandingNav />
      <div className="lp-wrap gk-back">
        <ClassBackButton fallback="/" />
      </div>
      {children}
      <HomeFooter />
      <SenseiFloat />
    </div>
  );
}

/** Login dan daftar memakai header, warna dasar, dan footer yang sama dengan beranda. */
export function AuthPage({ children }: { children: ReactNode }) {
  return (
    <LandingThemeProvider>
      <LandingAccountProvider>
        <Body>{children}</Body>
      </LandingAccountProvider>
    </LandingThemeProvider>
  );
}
