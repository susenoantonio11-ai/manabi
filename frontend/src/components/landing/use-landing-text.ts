"use client";

import { useI18n } from "@/lib/i18n/auth-i18n";
import { LANDING_TEXT } from "./landing-i18n";

/** Teks landing sesuai bahasa aktif dari language switcher global (localStorage "manabi.locale"). */
export function useLandingText() {
  const { locale, setLocale } = useI18n();
  return { T: LANDING_TEXT[locale], locale, setLocale };
}
