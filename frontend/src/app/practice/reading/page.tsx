import type { Metadata } from "next";
import type { SheetNews } from "@/components/landing/reading/rc-data";
import { ReadingLanding } from "@/components/landing/reading/reading-landing";
import { READING_MASTER_CLASS } from "@/lib/brand-assets";
import { NEWS } from "@/lib/news-reading";

const PAGE = "/practice/reading";

// Halaman program Reading Master Class, terbuka untuk semua orang (docs/253)
export const metadata: Metadata = {
  title: { absolute: `${READING_MASTER_CLASS} | MANABI 学び` },
  description: "Membaca bahasa Jepang dari N5 sampai N1: jadwal sampah, kartu paket, email kantor, sampai berita asli, dengan lima langkah memahami bacaan.",
  alternates: { canonical: PAGE },
};

/** Lima berita terbaru dari rak Artikel & Bacaan. Teksnya tidak diubah, hanya awalnya yang muat di lembar korannya. */
const news: SheetNews[] = NEWS.slice(0, 5).map(({ id, date, minutes, title, paragraphs, extra }) => ({
  id,
  date,
  minutes,
  headline: extra.headline,
  text: paragraphs.join("").slice(0, 620),
  title: { ...extra.title, ja: title },
  topic: extra.topic,
}));

export default function Page() {
  return <ReadingLanding news={news} />;
}
