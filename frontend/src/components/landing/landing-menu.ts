// Data menu header semua halaman (docs/138). Label dan keterangan diambil dari LANDING_TEXT[locale] lewat key.
import { SMART_CLASSROOM_HREF } from "@/lib/practice-links";
import type { LandingText } from "./landing-i18n";

export type LinkKey = keyof LandingText["links"];
export type NavLink = { href: string; key: LinkKey };
/** ja = huruf di kotak panel, tanpa ja = foto Manabi Sensei. bg = warna kotaknya, sama dengan kartu kelas di beranda. */
export type PanelLink = { href: string; key: keyof LandingText["about"]; bg: string; ja?: string; isNew?: boolean };

/** Isi panel Jelajahi. Urutan Program dan isi Fitur ditetapkan user 2026-12-26. Header dipakai di SEMUA halaman (app-shell),
 * jadi tautan ke bagian beranda memakai path absolut ("/#filosofi", bukan "#filosofi"). */
export const PROGRAM_LINKS: PanelLink[] = [
  { href: "/course/introduce-to-japanese", key: "intro", bg: "#ff9e8a", ja: "あ" },
  { href: "/vocabulary", key: "vocab", bg: "#7fd0c4", ja: "語" },
  { href: "/kanji", key: "kanji", bg: "#ffd257", ja: "漢" },
  { href: "/grammar", key: "grammar", bg: "#c3bdf8", ja: "文" },
  { href: "/practice/reading", key: "reading", bg: "#9fd0f7", ja: "読" },
  { href: "/practice/choukai", key: "conversation", bg: "#b5dd92", ja: "話" },
];

export const FEATURE_LINKS: PanelLink[] = [
  { href: SMART_CLASSROOM_HREF, key: "classroom", bg: "#a9dcc0", ja: "教" },
  { href: "/exam", key: "examRoom", bg: "#b9cdf6", ja: "試" },
  { href: "/practice/reading/library", key: "articles", bg: "#ffe3a3", ja: "記" },
  // Kartu di tab Latihan kelasnya (docs/128), bukan halaman Kosakata & Kanji lama
  { href: "/kanji/learn?tab=practice&drill=flashcard", key: "kanjiCards", bg: "#ffd257", ja: "字" },
  { href: "/vocabulary/learn?tab=practice&drill=flashcard", key: "vocabCards", bg: "#7fd0c4", ja: "札" },
  { href: "/tutor", key: "tutor", bg: "#cdd6fb", isNew: true },
];

export const TSUNAGU_HREF = "/#filosofi";

/** About MANABI di bawah kartu Tsunagu. Kurikulum diminta user 2026-12-26 14:04 WIB (docs/139). */
export const ABOUT_LINKS: NavLink[] = [
  { href: "/about/kurikulum", key: "curriculum" },
  { href: "/#filosofi", key: "why" },
  { href: "/sources", key: "sources" },
];

/** Semua tujuan untuk pencarian header. Program ujian tidak ada di menu, tetapi tetap bisa dicari. */
export const ALL_LINKS: NavLink[] = [
  ...PROGRAM_LINKS,
  ...FEATURE_LINKS,
  ...ABOUT_LINKS,
  { href: "/course/jlpt", key: "jlpt" },
  { href: "/course/jft", key: "jft" },
];
