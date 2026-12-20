"use client";

import Link from "next/link";
import { ManabiMark } from "@/components/brand/manabi-logo";
import { useI18n } from "@/lib/i18n/auth-i18n";

/** Tagline resmi Student Portal. Baris Jepang selalu di bawahnya dengan ukuran lebih kecil. */
export const MANABI_PORTAL_TAGLINE = "Beyond Japanese, Beyond Boundaries.";
export const MANABI_PORTAL_TAGLINE_JA = "日本語のその先へ、もっと広い世界へ。";

/**
 * Lockup brand di puncak sidebar (MANABI_Sidebar_Refresh + permintaan antonio 20 Des 2026):
 * lambang resmi lama (kotak merah, daun putih, 学び) | garis tipis | MANABI serif kapital berjarak,
 * lalu tagline Inggris kecil dan baris Jepang yang lebih kecil lagi. Semua teks hitam.
 */
export function SidebarBrand() {
  const { t } = useI18n();
  return (
    <Link href="/student-portal" className="mnb-sb-brand" aria-label={`MANABI. ${t("nav.toHome")}`} data-testid="sidebar-logo">
      <span className="mnb-sb-brand-row">
        <ManabiMark className="mnb-sb-brand-logo" testId="sidebar-logo-mark" />
        <span className="mnb-sb-brand-divider" aria-hidden />
        <span className="mnb-sb-brand-name">MANABI</span>
      </span>
      <span className="mnb-sb-brand-tagline" data-testid="sidebar-tagline">
        <span className="mnb-sb-brand-tagline-en">{MANABI_PORTAL_TAGLINE}</span>
        <span className="mnb-sb-brand-tagline-ja" lang="ja">
          {MANABI_PORTAL_TAGLINE_JA}
        </span>
      </span>
    </Link>
  );
}

/** Lambang + MANABI ringkas di header HP/tablet (sidebar tersembunyi). */
export function HeaderBrandCompact() {
  const { t } = useI18n();
  return (
    <Link href="/student-portal" className="manabi-brand-compact lg:hidden" aria-label={`MANABI. ${t("nav.toHome")}`} data-testid="header-logo">
      <ManabiMark className="manabi-brand-compact-emblem" />
      <span>MANABI</span>
    </Link>
  );
}

/** Tagline Inggris (italic) dengan baris Jepang di bawahnya. Tidak diterjemahkan. */
export function HeaderTagline() {
  return (
    <p className="manabi-header-tagline" data-testid="header-tagline">
      <em>{MANABI_PORTAL_TAGLINE}</em>
      <small lang="ja">{MANABI_PORTAL_TAGLINE_JA}</small>
    </p>
  );
}
