// Data menu landing page (dipakai header dan footer). Label diambil dari LANDING_TEXT[locale] lewat key.
import type { LandingText } from "./landing-i18n";

export type LinkKey = keyof LandingText["links"];
export type NavKey = "home" | "program" | "exam" | "features" | "community" | "about";
export type NavLink = { href: string; key: LinkKey };
export type NavItem = { key: NavKey; href?: string; children?: NavLink[] };

/** Menu landing page (mockup user): Beranda, Program ▾, Simulasi Ujian, Fitur ▾, Tsunagu. Semua tautan ke route asli. Header ini juga dipakai di SEMUA halaman aplikasi (app-shell, user 2026-12-21), jadi
 * tautan memakai path absolut ("/#filosofi", bukan "#filosofi"). */
export const LANDING_MENU: NavItem[] = [
  { key: "home", href: "/" },
  {
    key: "program",
    // Menu Materi dihapus dari header (user 2026-12-21); isinya pindah ke sini, program/course lebih dulu.
    children: [
      { href: "/course/introduce-to-japanese", key: "intro" },
      { href: "/course/jlpt", key: "jlpt" },
      { href: "/course/jft", key: "jft" },
      { href: "/kanji", key: "kanji" },
      { href: "/grammar", key: "grammar" },
      { href: "/vocabulary", key: "vocab" },
      { href: "/practice/reading", key: "reading" },
      { href: "/practice/choukai", key: "choukai" },
    ],
  },
  { key: "exam", href: "/exam" },
  {
    key: "features",
    children: [
      { href: "/planner", key: "planner" },
      { href: "/analytics", key: "analytics" },
      { href: "/tutor", key: "tutor" },
      { href: "/media", key: "mediaLib" },
    ],
  },
  { key: "community", href: "/#filosofi" },
  {
    // About MANABI kembali ke header karena bagian Kurikulum (user 2026-12-26, docs/138)
    key: "about",
    children: [
      { href: "/about/kurikulum", key: "curriculum" },
      { href: "/#filosofi", key: "why" },
      { href: "/sources", key: "sources" },
    ],
  },
];

/** Semua tujuan untuk pencarian header, termasuk Exam Simulation yang tidak punya submenu. */
export const ALL_LINKS: NavLink[] = [...LANDING_MENU.flatMap((m) => m.children ?? []), { href: "/exam", key: "examRoom" }];
