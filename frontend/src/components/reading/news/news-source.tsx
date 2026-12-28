"use client";

import { useEffect, useRef } from "react";
import { SourceLink } from "@/components/sources/source-link";
import type { DokkaiNews } from "@/lib/dokkai-news";

/** Sumber berita di akhir bacaan (atribusi CC BY 4.0: judul, sumber, lisensi, dan perubahannya ada di /sources). Terlihat = sampai akhir. */
export function NewsSource({ n, onSeen }: { n: DokkaiNews; onSeen?: () => void }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !onSeen || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && onSeen());
    io.observe(el);
    return () => io.disconnect();
  }, [onSeen]);
  return (
    <p ref={ref} className="dk-news-source" data-collect-ignore data-testid="dokkai-news-source">
      <SourceLink to={`berita-${n.source.revision}`} newTab />
    </p>
  );
}
