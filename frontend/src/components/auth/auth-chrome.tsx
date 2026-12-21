"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ManabiLogo } from "@/components/brand/manabi-logo";
import { GlobalHeaderControls } from "@/components/common/global-header-controls";
import { ENROLL_TEXT } from "@/lib/enroll-i18n";
import { useI18n } from "@/lib/i18n/auth-i18n";
import "@/components/program/enroll.css";

/** Baris atas halaman Login/Daftar: logo resmi (ke beranda) dan kontrol bahasa/tema. */
export function AuthTopbar() {
  const { locale } = useI18n();
  return (
    <header className="enr-auth-top">
      <ManabiLogo size="sm" tagline={false} href="/" label={ENROLL_TEXT[locale].auth.home} testId="auth-logo" />
      <GlobalHeaderControls />
    </header>
  );
}

/** Tiga langkah menjadi siswa (kolom kiri gambar acuan). Ikon merah hanya aksen, teks hitam. */
export function AuthSteps({ icons }: { icons: ReactNode[] }) {
  const { locale } = useI18n();
  const T = ENROLL_TEXT[locale].auth;
  return (
    <section className="enr-auth-steps" aria-label={T.stepsLabel} data-testid="auth-steps">
      <ol>
        {T.steps.map((s, i) => (
          <li key={s.title}>
            <span className="enr-step-icon" aria-hidden>
              {icons[i]}
            </span>
            <span>
              <strong>{s.title}</strong>
              <span>{s.body}</span>
            </span>
          </li>
        ))}
      </ol>
      <Link href="/" className="enr-auth-home">
        ← {T.home}
      </Link>
    </section>
  );
}
