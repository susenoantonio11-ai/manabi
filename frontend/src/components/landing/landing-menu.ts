// Data menu landing page (dipakai header klien dan footer server).
import { COURSE_LABEL_JFT, COURSE_LABEL_JLPT } from "@/lib/course-labels";

export type NavLink = { href: string; label: string };
export type NavItem = { label: string; href?: string; children?: NavLink[] };

/** Menu landing page (mockup user): Beranda, Program ▾, Simulasi Ujian, Materi ▾, Fitur ▾, Komunitas. Semua tautan ke route asli. */
export const LANDING_MENU: NavItem[] = [
  { label: "Beranda", href: "#beranda" },
  {
    label: "Program",
    children: [
      { href: "/kanji", label: "Kanji Program" },
      { href: "/grammar", label: "Grammar Program" },
      { href: "/library/vocabulary", label: "Vocabulary Program" },
      { href: "/practice/reading", label: "Reading Program" },
      { href: "/practice/choukai", label: "Choukai Program" },
    ],
  },
  { label: "Simulasi Ujian", href: "#simulasi" },
  {
    label: "Materi",
    children: [
      { href: "/course", label: "Course" },
      { href: "/course/introduce-to-japanese", label: "Introduce to Japanese" },
      { href: "/course/jlpt", label: COURSE_LABEL_JLPT },
      { href: "/course/jft", label: COURSE_LABEL_JFT },
      { href: "/library/kanji", label: "Kanji Library" },
      { href: "/grammar/library", label: "Grammar Library" },
    ],
  },
  {
    label: "Fitur",
    children: [
      { href: "/mock-exam", label: "Simulasi Ujian" },
      { href: "/planner", label: "Study Planner" },
      { href: "/analytics", label: "Analitik Belajar" },
      { href: "/practice", label: "Bank Soal Latihan" },
      { href: "/tutor", label: "マナビ先生 (AI Assistant)" },
    ],
  },
  { label: "Komunitas", href: "#testimoni" },
];

export const ALL_LINKS: NavLink[] = LANDING_MENU.flatMap((m) => (m.children ? m.children : m.href ? [{ href: m.href, label: m.label }] : []));

