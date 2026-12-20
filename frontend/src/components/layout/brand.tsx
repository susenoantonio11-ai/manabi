"use client";

import Link from "next/link";
import { ManabiMark } from "@/components/brand/manabi-logo";
import { useI18n } from "@/lib/i18n/auth-i18n";

/** Tagline resmi Student Portal. Baris Jepang selalu di bawahnya dengan ukuran lebih kecil. */
export const MANABI_PORTAL_TAGLINE = "Beyond Japanese, Beyond Boundaries.";
export const MANABI_PORTAL_TAGLINE_JA = "日本語のその先へ、もっと広い世界へ。";

/** Blok merah di puncak sidebar: lambang MANABI (daun + padi emas) dan wordmark MANABI. */
export function SidebarBrand() {
  const { t } = useI18n();
  return (
    <Link href="/student-portal" className="manabi-brand-block" aria-label={`MANABI. ${t("nav.toHome")}`} data-testid="sidebar-logo">
      <ManabiMark className="manabi-brand-emblem" />
      <span className="manabi-brand-word">MANABI</span>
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
