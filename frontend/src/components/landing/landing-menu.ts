// Data menu landing page (dipakai header dan footer). Label diambil dari LANDING_TEXT[locale] lewat key.
import type { LandingText } from "./landing-i18n";

export type LinkKey = keyof LandingText["links"];
export type NavKey = "home" | "program" | "exam" | "features" | "community";
export type NavLink = { href: string; key: LinkKey };
export type NavItem = { key: NavKey; href?: string; children?: NavLink[] };

/** Menu landing page (mockup user): Beranda, Program ▾, Simulasi Ujian, Fitur ▾, Tsunagu. Semua tautan ke route asli. Header ini juga dipakai di SEMUA halaman aplikasi (app-shell, user 2026-12-21), jadi
 * tautan memakai path absolut ("/#simulasi", bukan "#simulasi"). */
export const LANDING_MENU: NavItem[] = [
  { key: "home", href: "/" },
  {
    key: "program",
    // Menu Materi dihapus dari header (user 2026-12-21); isinya pindah ke sini, program/course lebih dulu.
    children: [
      { href: "/course", key: "course" },
      { href: "/course/introduce-to-japanese", key: "intro" },
      { href: "/course/jlpt", key: "jlpt" },
      { href: "/course/jft", key: "jft" },
      { href: "/kanji", key: "kanji" },
      { href: "/grammar", key: "grammar" },
      { href: "/library/vocabulary", key: "vocab" },
      { href: "/practice/reading", key: "reading" },
      { href: "/practice/choukai", key: "choukai" },
      { href: "/library/kanji", key: "kanjiLib" },
      { href: "/grammar/library", key: "grammarLib" },
    ],
  },
  { key: "exam", href: "/#simulasi" },
  {
    key: "features",
    children: [
      { href: "/mock-exam", key: "mock" },
      { href: "/exam", key: "examClass" },
      { href: "/planner", key: "planner" },
      { href: "/analytics", key: "analytics" },
      { href: "/practice", key: "practice" },
      { href: "/tutor", key: "tutor" },
      { href: "/media", key: "mediaLib" },
    ],
  },
  { key: "community", href: "/#testimoni" },
];

export const ALL_LINKS: NavLink[] = LANDING_MENU.flatMap((m) => m.children ?? []);
