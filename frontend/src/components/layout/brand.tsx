"use client";

import { ManabiLogo } from "@/components/brand/manabi-logo";
import { useI18n } from "@/lib/i18n/auth-i18n";

/** Tagline resmi Student Portal. Baris Jepang selalu di bawahnya dengan ukuran lebih kecil. */
export const MANABI_PORTAL_TAGLINE = "Beyond Japanese, Beyond Boundaries.";
export const MANABI_PORTAL_TAGLINE_JA = "日本語のその先へ、もっと広い世界へ。";

/**
 * Identitas di header: lambang resmi MANABI (komponen logo tunggal, tidak diubah) lalu garis pemisah
 * dan tagline Inggris (italic) dengan baris Jepang di bawahnya. Tagline tidak diterjemahkan.
 */
export function BrandHeader() {
  const { t } = useI18n();
  return (
    <div className="manabi-header-brand">
      <ManabiLogo size="sm" href="/student-portal" label={`MANABI, 学び続ける、成長する. ${t("nav.toHome")}`} testId="header-logo" />
      <span className="manabi-header-divider" aria-hidden />
      <p className="manabi-header-tagline" data-testid="header-tagline">
        <em>{MANABI_PORTAL_TAGLINE}</em>
        <small lang="ja">{MANABI_PORTAL_TAGLINE_JA}</small>
      </p>
    </div>
  );
}
