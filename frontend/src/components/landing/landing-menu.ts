// Data menu header semua halaman (docs/138). Label dan keterangan diambil dari LANDING_TEXT[locale] lewat key.
import { KANJI_VOCABULARY_PAGE } from "@/lib/class-doors";
import { SMART_CLASSROOM_HREF } from "@/lib/practice-links";
import type { LandingText } from "./landing-i18n";

export type LinkKey = keyof LandingText["links"];
export type NavLink = { href: string; key: LinkKey };
/** Satu baris panel Jelajahi: nama dan satu baris keterangan, tanpa kotak huruf (docs/180, user 2026-12-28). */
export type PanelLink = { href: string; key: keyof LandingText["about"] };

/** Isi panel Jelajahi. Urutan Program dan isi Fitur ditetapkan user 2026-12-26. Header dipakai di SEMUA halaman (app-shell),
 * jadi tautan ke bagian beranda memakai path absolut ("/#filosofi", bukan "#filosofi"). */
export const PROGRAM_LINKS: PanelLink[] = [
  { href: "/course/introduce-to-japanese", key: "intro" },
  // Kanji dan kosakata satu program sejak 2027-01-01 (docs/244)
  { href: KANJI_VOCABULARY_PAGE, key: "kanji" },
  { href: "/grammar", key: "grammar" },
  { href: "/practice/reading", key: "reading" },
  { href: "/practice/choukai", key: "conversation" },
];

/** Dua program persiapan ujian, kolom sendiri di panel (user 2026-12-28). */
export const EXAM_LINKS: PanelLink[] = [
  { href: "/course/jlpt", key: "jlpt" },
  { href: "/course/jft", key: "jft" },
];

export const FEATURE_LINKS: PanelLink[] = [
  { href: SMART_CLASSROOM_HREF, key: "classroom" },
  { href: "/exam", key: "examRoom" },
  { href: "/practice/reading/library", key: "articles" },
  // Dua halaman kartu yang berdiri sendiri (docs/167, docs/171)
  { href: "/kanji/flashcard", key: "kanjiCards" },
  { href: "/vocabulary/flashcard", key: "vocabCards" },
  { href: "/tutor", key: "tutor" },
];

export const TSUNAGU_HREF = "/#filosofi";

/** About MANABI di bawah kartu Tsunagu. Kurikulum diminta user 2026-12-26 14:04 WIB (docs/139). */
export const ABOUT_LINKS: NavLink[] = [
  { href: "/about/kurikulum", key: "curriculum" },
  { href: "/#filosofi", key: "why" },
  { href: "/sources", key: "sources" },
];

/** Semua tujuan untuk pencarian header. */
export const ALL_LINKS: NavLink[] = [
  ...PROGRAM_LINKS,
  ...FEATURE_LINKS,
  ...EXAM_LINKS,
  ...ABOUT_LINKS,
];
