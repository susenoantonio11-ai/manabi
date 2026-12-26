import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter, Kaushan_Script, Klee_One, Noto_Sans_JP, Noto_Serif_JP, Playfair_Display, Zen_Kaku_Gothic_New, Libre_Baskerville } from "next/font/google";
import { ThemeProvider } from "@/components/common/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const inter = Inter({ variable: "--font-sans-latin", subsets: ["latin"] });
const notoJp = Noto_Sans_JP({ variable: "--font-sans-jp", weight: ["400", "500", "700"], preload: false });
// Serif Jepang untuk aksen brand (学び, ログイン, slogan). preload false: hanya diunduh bila dipakai.
const notoSerifJp = Noto_Serif_JP({ variable: "--font-serif-jp", weight: ["500", "600", "700", "900"], preload: false });
// Tulisan tangan di buku catatan Smart Classroom (docs/121)
const klee = Klee_One({ variable: "--font-klee", weight: ["600"], preload: false });
// Huruf buku kurikulum (docs/139), judul beranda, dan panel atas (docs/143)
const zenKaku = Zen_Kaku_Gothic_New({ variable: "--bk-zen", subsets: ["latin"], weight: ["500", "700", "900"], preload: false });
// Kuas untuk "Sekarang giliranmu!" di beranda (docs/143)
const brush = Kaushan_Script({ variable: "--font-brush", subsets: ["latin"], weight: "400", preload: false });
// Serif display untuk judul Student Portal (Manabi Sensei, Login Student Portal, kartu pintasan)
const playfair = Playfair_Display({ variable: "--font-display", subsets: ["latin"], weight: ["600", "700", "800"], style: ["normal", "italic"] });
// Serif judul brand (Libre Baskerville). Wordmark MANABI sendiri memakai SVG, lihat components/brand/manabi-logo.tsx.
const brandSerif = Libre_Baskerville({ variable: "--font-brand", subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

import { keepJapanese } from "@/lib/keep-japanese";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const DESCRIPTION = "MANABI 学び, an AI-powered platform for learning Japanese and preparing for the JLPT N5 to N1.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: { default: "MANABI 学び | Japanese Learning Platform", template: "%s · MANABI 学び" },
  description: DESCRIPTION,
  // Identitas MANABI (daun putih yang tumbuh dari buku terbuka, di kotak merah). ?v= dinaikkan saat ikon berganti supaya browser tidak memakai ikon lama. Semua aset ada di public/brand/, kecuali /favicon.ico
  // (src/app/favicon.ico) yang wajib di root agar browser lama dan Google menemukannya.
  icons: {
    icon: [
      { url: "/favicon.ico?v=20261225", sizes: "16x16 32x32 48x48" },
      { url: "/brand/favicon.svg?v=20261225", type: "image/svg+xml" },
      { url: "/brand/favicon-96x96.png?v=20261225", type: "image/png", sizes: "96x96" },
    ],
    apple: [{ url: "/brand/apple-touch-icon.png?v=20261225", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: "MANABI 学び | Japanese Learning Platform",
    description: DESCRIPTION,
    url: "/",
    locale: "en_US",
    alternateLocale: ["id_ID", "ja_JP"],
    images: [{ url: "/brand/og-manabi-daun.jpg", width: 1200, height: 630, alt: "MANABI, 日本語のその先へ、もっと広い世界へ。" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "MANABI 学び",
    description: DESCRIPTION,
    images: ["/brand/og-manabi-daun.jpg"],
  },
};

export const viewport: Viewport = { themeColor: "#E60012" };

// Data terstruktur WebSite: dipakai Google untuk menentukan "nama situs" di hasil pencarian.
const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  alternateName: ["MANABI 学び", "Manabi"],
  url: `${SITE_URL}/`,
  image: `${SITE_URL}/brand/icon-512.png`,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${notoJp.variable} ${notoSerifJp.variable} ${klee.variable} ${zenKaku.variable} ${brush.variable} ${playfair.variable} ${brandSerif.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        {/* Tulisan Jepang tidak ikut terjemahan otomatis browser, lihat docs/111. */}
        <script dangerouslySetInnerHTML={{ __html: `(${keepJapanese.toString()})(${process.env.NODE_ENV !== "production"})` }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c") }}
        />
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
          <Toaster richColors position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
