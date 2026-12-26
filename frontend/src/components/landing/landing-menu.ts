// Data menu header semua halaman (docs/138). Label dan keterangan diambil dari LANDING_TEXT[locale] lewat key.
import type { LandingText } from "./landing-i18n";

export type LinkKey = keyof LandingText["links"];
export type NavKey = "home" | "program" | "features" | "community";
export type NavLink = { href: string; key: LinkKey };
/** ja = huruf di kotak panel, tanpa ja = foto Manabi Sensei. */
export type PanelLink = { href: string; key: keyof LandingText["about"]; ja?: string; isNew?: boolean };
export type NavItem = { key: NavKey; href?: string; numbered?: boolean; children?: PanelLink[] };

/** Urutan Program dan isi Fitur ditetapkan user 2026-12-26. Header dipakai di SEMUA halaman (app-shell), jadi tautan ke bagian
 * beranda memakai path absolut ("/#filosofi", bukan "#filosofi"). */
export const LANDING_MENU: NavItem[] = [
  { key: "home", href: "/" },
  {
    key: "program",
    numbered: true,
    children: [
      { href: "/course/introduce-to-japanese", key: "intro", ja: "あ" },
      { href: "/vocabulary", key: "vocab", ja: "語" },
      { href: "/kanji", key: "kanji", ja: "漢" },
      { href: "/grammar", key: "grammar", ja: "文" },
      { href: "/practice/reading", key: "reading", ja: "読" },
      { href: "/practice/choukai", key: "conversation", ja: "話" },
    ],
  },
  {
    key: "features",
    children: [
      { href: "/#jam1", key: "classroom", ja: "教" },
      { href: "/exam", key: "examRoom", ja: "試" },
      { href: "/practice/reading/library", key: "articles", ja: "記" },
      // Kartu di tab Latihan kelasnya (docs/128), bukan halaman Kosakata & Kanji lama
      { href: "/kanji/learn?tab=practice&drill=flashcard", key: "kanjiCards", ja: "字" },
      { href: "/vocabulary/learn?tab=practice&drill=flashcard", key: "vocabCards", ja: "札" },
      { href: "/tutor", key: "tutor", isNew: true },
    ],
  },
  { key: "community", href: "/#filosofi" },
];

/** Semua tujuan untuk pencarian header. Program ujian tidak ada di menu, tetapi tetap bisa dicari. */
export const ALL_LINKS: NavLink[] = [
  ...LANDING_MENU.flatMap((m) => m.children ?? []),
  { href: "/course/jlpt", key: "jlpt" },
  { href: "/course/jft", key: "jft" },
];
