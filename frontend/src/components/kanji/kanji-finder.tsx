"use client";

/**
 * Cari kanji dan kanji favorit di Kanji Hub. Menggantikan daftar di halaman Kanji Library lama (dihapus, user 2026-12-22):
 * kolom kosong = kanji yang ditandai learner, diisi = pencarian di semua level termasuk kanji di luar daftar N5-N1.
 * Data dari GET /kanji-library/kanji (API lama, tidak diubah).
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { BookMarked, Search } from "lucide-react";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { levelLabel } from "@/lib/kanji-library-schemas";
import { useMeanings } from "@/lib/meanings";
import { Mean, MeaningLang } from "./meaning-lang";
import { useKanjiList } from "./kanji-eco-data";

const k = (key: string) => key as I18nKey;
const LIMIT = 24;

export function KanjiFinder({ level }: { level: number }) {
  const { t } = useI18n();
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const id = window.setTimeout(() => setQ(input.trim()), 300);
    return () => window.clearTimeout(id);
  }, [input]);
  const result = useKanjiList(
    new URLSearchParams({
      level: String(q || !level ? -1 : level),
      page_size: String(LIMIT),
      ...(q ? { q } : { bookmarked: "true" }),
    }).toString(),
  );
  const items = result?.data?.items ?? [];
  const total = result?.data?.total ?? 0;
  const M = useMeanings();

  return (
    <section className="dk-card dk-recs" aria-labelledby="kj-find-title" data-testid="kanji-finder">
      <div className="dk-section-head">
        <h2 id="kj-find-title" className="scroll-mt-28">
          <BookMarked className="size-5" aria-hidden /> {t(k("kanjiEco.findTitle"))}
        </h2>
      </div>
      <label className="dk-search">
        <Search className="size-4" aria-hidden />
        <input
          type="search"
          value={input}
          maxLength={60}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t(k("kanjiEco.findPlaceholder"))}
          aria-label={t(k("kanjiEco.findPlaceholder"))}
          data-testid="kanji-find-input"
        />
      </label>
      <MeaningLang />
      {!result ? (
        <div className="dk-skeleton h-16" />
      ) : items.length === 0 ? (
        <p className="dk-muted" role="status" data-testid="kanji-find-empty">
          {t(k(result.error ? "kanjiEco.loadFailed" : q ? "kanjiEco.findNone" : "kanjiEco.favEmpty"))}
        </p>
      ) : (
        <>
          <ul className="dk-rec-grid mnb-scroll">
            {items.map((c) => (
              <li key={c.character}>
                <Link
                  // Kanji di luar daftar N5-N1 tidak ada di modul, jadi dibuka di halaman detailnya
                  href={c.level ? `/kanji/learn?char=${encodeURIComponent(c.character)}` : `/library/kanji/${encodeURIComponent(c.character)}`}
                  className="dk-rec gr-rec"
                  data-testid="kanji-find-item"
                >
                  <span className="gr-rec__pattern" lang="ja">
                    {c.character}
                  </span>
                  <span className="dk-rec__body">
                    <span className="dk-tag">{levelLabel(c.level)}</span>
                    <b>
                      <Mean m={M.kanji(c, 2)} />
                    </b>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {total > items.length && <p className="dk-muted">{t(k("kanjiEco.findMore"), { n: items.length, total })}</p>}
        </>
      )}
    </section>
  );
}
