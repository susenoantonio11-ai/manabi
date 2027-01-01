"use client";

/** Pilihan alat Ruang Belajar, diingat di perangkat (docs/127). */
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";

/** Ukuran huruf yang berganti setiap tombolnya ditekan. Besarnya di prep-neon.css (--fz). */
export const SIZES = { m: { next: "l", cls: "", label: "" }, l: { next: "xl", cls: "is-large", label: "125%" }, xl: { next: "m", cls: "is-xlarge", label: "150%" } } as const;
export type TextSize = keyof typeof SIZES;
export type Prefs = { furigana: boolean; translate: boolean; red: boolean; size: TextSize; speed: number; lang: string };
const KEY = "manabi.study.prefs";

export function usePrefs() {
  const { locale } = useI18n();
  const [saved, setSaved] = useState<Partial<Prefs>>({});
  useEffect(() => {
    const load = () => {
      try {
        setSaved(JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>);
      } catch {
        /* localStorage diblokir atau isinya rusak: pilihan awal */
      }
    };
    load();
    // Pilihan yang diubah di satu tempat langsung berlaku di tempat lain pada halaman yang sama
    window.addEventListener(KEY, load);
    return () => window.removeEventListener(KEY, load);
  }, []);
  // Bahasa terjemahan mengikuti bahasa situs sampai siswa memilih sendiri
  const lang = TRANSLATE_LANGS.some((x) => x.code === saved.lang) ? saved.lang! : locale;
  const prefs: Prefs = { furigana: saved.furigana ?? true, translate: saved.translate ?? false, red: saved.red ?? false, size: saved.size && saved.size in SIZES ? saved.size : "m", speed: saved.speed || 1, lang };
  const update = (p: Partial<Prefs>) => {
    const next = { ...saved, ...p };
    setSaved(next);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(KEY));
    } catch {
      /* localStorage diblokir: berlaku sampai halaman ditutup */
    }
  };
  return [prefs, update] as const;
}
