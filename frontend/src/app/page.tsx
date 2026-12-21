import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";

// Halaman utama publik untuk pengunjung yang belum login (docs/56). Pengunjung yang sudah punya sesi
// dialihkan ke Student Portal oleh src/proxy.ts sebelum halaman ini dirender.
export const metadata: Metadata = {
  title: { absolute: "MANABI 学び | Belajar Bahasa Jepang Lebih Mudah, Terarah, dan Didampingi" },
  description:
    "MANABI: platform belajar bahasa Jepang dengan program Kanji, Grammar, Vocabulary, Reading, Choukai, simulasi ujian JLPT dan JFT, serta マナビ先生.",
  alternates: { canonical: "/" },
};

export default function Home() {
  return <LandingPage />;
}
