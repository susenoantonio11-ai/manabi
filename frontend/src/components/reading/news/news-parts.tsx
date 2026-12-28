"use client";

/** Bagian yang dipakai rak koran dan ruang baca Artikel & Bacaan (docs/177). */
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { COLLECT_SAVED_EVENT, recentSchema } from "@/lib/collect-schemas";
import type { StudyCard } from "@/lib/card-schemas";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { NEWS } from "@/lib/news-reading";
import "./news.css";

/** Angka tahun dan singkatan ditulis mendatar di dalam baris tegak. */
function Flat({ text }: { text: string }) {
  return text.split(/(2025|JRA)/).map((x, i) => (i % 2 ? <i key={i}>{x}</i> : x));
}

/** Baris judul koran yang ditulis tegak. */
export function Headline({ lines }: { lines: string[] }) {
  return lines.map((l) => (
    <span key={l}>
      <Flat text={l} />
    </span>
  ));
}

/** Ukuran judul mengikuti baris terpanjangnya, supaya selalu muat di kertasnya. */
export function headlineSize(lines: string[]) {
  const longest = Math.max(...lines.map((l) => l.replace("2025", "2").replace("JRA", "J").length));
  return longest > 8 ? "is-long" : longest < 5 ? "is-short" : longest < 6 ? "is-medium" : "";
}

export const newsDate = (date: string, locale: AuthLocale) => new Date(`${date}T00:00:00`).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" });

export type SavedWord = { card: StudyCard; picked: string };
const TITLES = new Set(NEWS.map((n) => n.title));

/** Kata favorit yang disimpan dari berita. null = belum dimuat. */
export function useSavedWords() {
  const [st, setSt] = useState<{ items: SavedWord[]; error: boolean } | null>(null);
  const load = useCallback(() => {
    api("/collect/recent?kind=vocabulary&limit=50", recentSchema)
      .then((r) =>
        setSt({
          items: r.items.flatMap(({ card, last_context: c }) => (card.bookmarked && c?.source_module === "reading" && TITLES.has(c.source_label ?? "") ? [{ card, picked: c!.selected_text }] : [])),
          error: false,
        }),
      )
      .catch(() => setSt((s) => s ?? { items: [], error: true }));
  }, []);
  useEffect(() => {
    load();
    window.addEventListener(COLLECT_SAVED_EVENT, load);
    return () => window.removeEventListener(COLLECT_SAVED_EVENT, load);
  }, [load]);
  return st;
}
