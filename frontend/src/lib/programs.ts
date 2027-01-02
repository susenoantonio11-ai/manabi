import { z } from "zod";
import { KANJI_VOCABULARY_CLASS } from "@/lib/brand-assets";
import { KANJI_VOCABULARY_PAGE } from "@/lib/class-doors";
import { COURSE_LABEL_JFT, COURSE_LABEL_JFT_JA, COURSE_LABEL_JLPT, COURSE_LABEL_JLPT_JA } from "@/lib/course-labels";
import type { Locale } from "@/lib/i18n/auth-i18n";
import { studentSchema } from "@/lib/student-schemas";

/**
 * Program belajar MANABI (paket Program Selection 2026-12-21, docs/57).
 * Daftar slug, kategori, dan paket/harga berasal dari backend (GET /programs). File ini hanya menyimpan
 * teks tampilan per bahasa, gambar kartu (aset user di public/landing), dan halaman modul tujuan.
 * "Paket Lengkap MANABI" tidak ditampilkan karena belum ada bundling resmi.
 */

export const packageSchema = z.object({
  id: z.string(),
  name: z.string(),
  duration_days: z.number().nullable(),
  price_idr: z.number().nullable(),
  facilities: z.array(z.unknown()),
  is_paid: z.boolean(),
});
export type ProgramPackage = z.infer<typeof packageSchema>;

export const programSchema = z.object({
  slug: z.string(),
  category: z.enum(["exam", "skill", "pro"]),
  has_levels: z.boolean(),
  packages: z.array(packageSchema),
});
export type Program = z.infer<typeof programSchema>;
export const catalogSchema = z.array(programSchema);

export const enrollmentSchema = z.object({
  id: z.string(),
  program: z.string(),
  level: z.string().nullable(),
  status: z.enum(["pending", "payment_pending", "active", "expired", "cancelled"]),
  price_idr: z.number().nullable(),
  package_id: z.string().nullable(),
  activated_at: z.string().nullable(),
  expires_at: z.string().nullable(),
  created_at: z.string(),
});
export type Enrollment = z.infer<typeof enrollmentSchema>;

export const myEnrollmentsSchema = z.object({
  enrollments: z.array(enrollmentSchema),
  student: studentSchema.nullable(),
  has_active: z.boolean(),
});
export type MyEnrollments = z.infer<typeof myEnrollmentsSchema>;

export const enrollResultSchema = z.object({
  enrollment: enrollmentSchema,
  created: z.boolean(),
  student: studentSchema.nullable(),
  student_created: z.boolean(),
  email_to: z.string().nullable(),
});
export type EnrollResult = z.infer<typeof enrollResultSchema>;

export type ProgramSlug = "jlpt" | "daily" | "jft" | "business" | "kanji";
export type ProgramFilter = "all" | Program["category"];

/** Gambar kartu = gambar program milik user yang juga dipakai landing page (utuh, tanpa crop). */
export const PROGRAM_ART: Record<ProgramSlug, { base: string; full: number }> = {
  jlpt: { base: "/landing/jlpt", full: 1672 },
  daily: { base: "/landing/daily-japanese", full: 1671 },
  jft: { base: "/landing/jft", full: 1671 },
  business: { base: "/landing/business-japanese", full: 1671 },
  kanji: { base: "/landing/kanji", full: 1536 },
};

/** Halaman modul yang dibuka setelah enrollment aktif (sama dengan tujuan kartu landing page). */
export const PROGRAM_HREF: Record<ProgramSlug, string> = {
  jlpt: "/course/jlpt",
  daily: "/practice/choukai",
  jft: "/course/jft",
  business: "/practice/choukai",
  kanji: KANJI_VOCABULARY_PAGE,
};

export const PROGRAM_LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const;

type ProgramText = { name: string; body: string; scope: string[] };

export const PROGRAM_TEXT: Record<Locale, Record<ProgramSlug, ProgramText>> = {
  id: {
    jlpt: {
      name: COURSE_LABEL_JLPT,
      body: "Program komprehensif untuk persiapan ujian JLPT N5 sampai N1.",
      scope: ["Hub persiapan dengan target level dan tanggal ujian pilihan Anda", "Latihan kosakata, kanji, tata bahasa, membaca, dan menyimak", "Smart Exam Room untuk ujian simulasi"],
    },
    daily: {
      name: "Japanese for Daily Life",
      body: "Kuasai bahasa Jepang untuk kehidupan sehari-hari: komunikasi, perjalanan, dan budaya.",
      scope: ["Choukai Learning: percakapan sehari-hari dan situasional", "Transkrip, furigana, dan terjemahan per kalimat", "Kosakata dan ungkapan praktis"],
    },
    jft: {
      name: COURSE_LABEL_JFT,
      body: "Persiapan ujian JFT (Japan Foundation Test) untuk kebutuhan kerja dan hidup di Jepang.",
      scope: ["Kelas JFT dalam format kelas MANABI", "Latihan kategori JFT di Dokkai, Grammar, dan Kanji", "Simulasi soal dari materi yang sudah dipublikasikan"],
    },
    business: {
      name: "Business Japanese",
      body: "Bahasa Jepang untuk dunia kerja: komunikasi profesional, etika, dan budaya kerja.",
      scope: ["Choukai Learning kategori Workplace Japanese", "Transkrip, furigana, dan terjemahan per kalimat"],
    },
    kanji: {
      name: KANJI_VOCABULARY_CLASS,
      body: "Kanji dan kosakata dipelajari bersama, bertahap menurut level.",
      scope: ["Kanji dan kosakata dari N5 sampai N1", "Urutan goresan dan asal-usul kanji", "Latihan, flashcard, dan kuis"],
    },
  },
  en: {
    jlpt: {
      name: COURSE_LABEL_JLPT,
      body: "A complete program to prepare for the JLPT, N5 to N1.",
      scope: ["Preparation hub with your target level and chosen exam date", "Vocabulary, kanji, grammar, reading, and listening practice", "Simulation exams in the Smart Exam Room"],
    },
    daily: {
      name: "Japanese for Daily Life",
      body: "Master Japanese for everyday life: communication, travel, and culture.",
      scope: ["Choukai Learning: daily and situational conversations", "Transcript, furigana, and sentence-by-sentence translation", "Practical vocabulary and expressions"],
    },
    jft: {
      name: COURSE_LABEL_JFT,
      body: "Preparation for the JFT (Japan Foundation Test) for working and living in Japan.",
      scope: ["JFT classes in the MANABI class format", "JFT categories in Reading, Grammar, and Kanji practice", "Question simulations from published materials"],
    },
    business: {
      name: "Business Japanese",
      body: "Japanese for the workplace: professional communication, etiquette, and work culture.",
      scope: ["Choukai Learning, Workplace Japanese category", "Transcript, furigana, and sentence-by-sentence translation"],
    },
    kanji: {
      name: KANJI_VOCABULARY_CLASS,
      body: "Learn kanji and vocabulary together, step by step at your level.",
      scope: ["Kanji and vocabulary from N5 to N1", "Stroke order and kanji origins", "Practice, flashcards, and quizzes"],
    },
  },
  ja: {
    jlpt: {
      name: COURSE_LABEL_JLPT_JA,
      body: "N5〜N1の試験対策を総合的に学ぶプログラム。",
      scope: ["目標レベルと受験日を設定できる対策ハブ", "語彙・漢字・文法・読解・聴解の練習", "Smart Exam Roomでの模擬試験"],
    },
    daily: {
      name: "Japanese for Daily Life",
      body: "コミュニケーション、旅行、文化など、日常生活の日本語を身につけます。",
      scope: ["聴解ラーニング：日常会話と場面別会話", "スクリプト・ふりがな・文ごとの翻訳", "実用的な語彙と表現"],
    },
    jft: {
      name: COURSE_LABEL_JFT_JA,
      body: "日本で働き、暮らすためのJFT（国際交流基金日本語基礎テスト）対策。",
      scope: ["MANABI形式のJFTクラス", "読解・文法・漢字のJFTカテゴリー練習", "公開済み教材の模擬問題"],
    },
    business: {
      name: "Business Japanese",
      body: "ビジネスコミュニケーション、マナー、職場文化の日本語。",
      scope: ["聴解ラーニング（職場の日本語）", "スクリプト・ふりがな・文ごとの翻訳"],
    },
    kanji: {
      name: KANJI_VOCABULARY_CLASS,
      body: "レベルに合わせて、漢字と語彙をいっしょに学びます。",
      scope: ["N5からN1までの漢字と語彙", "筆順と字源", "練習・フラッシュカード・クイズ"],
    },
  },
};

export function isProgramSlug(v: string | null | undefined): v is ProgramSlug {
  return !!v && v in PROGRAM_HREF;
}

export function formatIdr(n: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
}
