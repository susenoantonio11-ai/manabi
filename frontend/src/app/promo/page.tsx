import type { Metadata } from "next";
import { OffersLanding } from "@/components/landing/landing-page";

// Semua promo dan paket program (docs/243), terbuka untuk semua orang
export const metadata: Metadata = {
  title: { absolute: "Promo dan paket program | MANABI 学び" },
  description: "Bandingkan paket, kelas, dan persiapan ujian JLPT dan JFT di MANABI dalam satu halaman.",
  alternates: { canonical: "/promo" },
};

export default function Promo() {
  return <OffersLanding />;
}
