"use client";

/** Artikel & Bacaan (docs/177): rak koran, ruang baca satu berita, dan berita yang sama di Smartboard. */
import { useSearchParams } from "next/navigation";
import { DokkaiLibrary } from "@/components/reading/dokkai-library";
import { NEWS } from "@/lib/news-reading";
import { NewsRack } from "./news-rack";
import { NewsRoom } from "./news-room";

export function ArticlesPage() {
  const params = useSearchParams();
  const n = NEWS.find((x) => x.id === params.get("article"));
  if (!n) return <NewsRack />;
  return params.get("tab") ? <DokkaiLibrary n={n} /> : <NewsRoom key={n.id} n={n} />;
}
