"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { ALL_LINKS } from "./landing-menu";
import { useLandingText } from "./use-landing-text";

type News = { id: string; title: string };
type Result = { href: string; label: string; note?: string };

/** Pencarian header: kelas dan fitur, halaman kanji untuk setiap kanji yang diketik, dan judul artikel berita. */
export function LandingSearch({ id, open, setOpen }: { id: string; open: string | null; setOpen: (v: string | null) => void }) {
  const { T } = useLandingText();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [news, setNews] = useState<News[] | null>(null);
  const on = open === id;

  // Isi berita baru dimuat saat pencarian dipakai, supaya header tetap ringan
  useEffect(() => {
    if (!on || news) return;
    let alive = true;
    import("@/lib/dokkai-news").then((m) => alive && setNews(m.DOKKAI_NEWS)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [on, news]);

  const t = q.trim().toLowerCase();
  const about: Partial<Record<string, string>> = T.about;
  const results: Result[] = [
    ...[...new Set(t.match(/\p{Script=Han}/gu) ?? [])].slice(0, 5).map((c) => ({ href: `/library/kanji/${encodeURIComponent(c)}`, label: c, note: "Kanji" })),
    ...ALL_LINKS.filter((l) => `${T.links[l.key]} ${about[l.key] ?? ""}`.toLowerCase().includes(t)).map((l) => ({ href: l.href, label: T.links[l.key] })),
    ...(t ? (news ?? []) : []).filter((n) => n.title.toLowerCase().includes(t)).map((n) => ({ href: `/practice/reading/library?article=${n.id}`, label: n.title, note: T.nav.article })),
  ];
  const done = () => {
    setOpen(null);
    setQ("");
  };

  return (
    <form
      className="lp-dd lp-searchbox"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (!t || !results[0]) return;
        router.push(results[0].href);
        done();
      }}
    >
      <label className="lp-search-field">
        <Search className="size-4" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(id);
          }}
          onFocus={() => setOpen(id)}
          placeholder={T.nav.searchPlaceholder}
          aria-label={T.nav.search}
          autoComplete="off"
          data-testid="lp-search-field"
        />
      </label>
      {on && (
        <div className="lp-dd-menu lp-search" data-testid="lp-search-results">
          {results.map((r) => (
            <Link key={r.href} href={r.href} onClick={done}>
              {r.label}
              {r.note && <small>{r.note}</small>}
            </Link>
          ))}
          {!results.length && <p className="lp-search-empty">{T.nav.noResult}</p>}
        </div>
      )}
    </form>
  );
}
