"use client";

/**
 * Keterangan sumber isi, sama di semua halaman (user 2026-12-25, CLAUDE.md 88): cukup satu tautan ke Sumber & Lisensi. Nama
 * pemilik, lisensi, dan perubahannya hanya ditulis di sana. sentences dan kanji membuat halaman itu menunjukkan kalimat
 * Tatoeba atau revisi Wiktionary yang sedang dibuka, supaya penulisnya tetap bisa ditemukan.
 */
import Link from "next/link";
import { type AuthLocale, useI18n } from "@/lib/i18n/auth-i18n";

export type SourceId = "kanjivg" | "wiktionary" | "kanjidic2" | "jmdict" | "tatoeba" | "level" | "wikinews" | `berita-${string}`;

const TEXT: Record<AuthLocale, { link: string; estimate: string }> = {
  id: { link: "Sumber dan lisensi", estimate: "Level adalah perkiraan." },
  en: { link: "Sources and licences", estimate: "Levels are estimates." },
  ja: { link: "出典とライセンス", estimate: "レベルは目安です。" },
};

type Props = {
  to?: SourceId;
  /** Nomor kalimat Tatoeba, boleh berbentuk "Jepang_Inggris". */
  sentences?: (string | null | undefined)[];
  kanji?: { character: string; revision: number }[];
  /** Tulis juga bahwa level di bagian ini perkiraan. */
  estimate?: boolean;
  /** Di ruang kelas dan jendela kecil, supaya pelajaran tidak tertutup. */
  newTab?: boolean;
};

export function SourceLink({ to, sentences = [], kanji = [], estimate = false, newTab = false }: Props) {
  const { locale } = useI18n();
  const T = TEXT[locale];
  const query = new URLSearchParams();
  const numbers = sentences.flatMap((x) => (x ? [x.split("_")[0]] : []));
  if (numbers.length) query.set("kalimat", numbers.join(","));
  if (kanji.length) query.set("kanji", kanji.map((x) => `${x.character}.${x.revision}`).join(","));
  const search = query.size ? `?${query}` : "";
  return (
    <>
      {estimate && `${T.estimate} `}
      <Link href={`/sources${search}${to ? `#${to}` : ""}`} className="underline underline-offset-2" data-testid="source-link" {...(newTab && { target: "_blank", rel: "noopener" })}>
        {T.link}
      </Link>
    </>
  );
}
