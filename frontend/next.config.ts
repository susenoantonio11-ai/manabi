import type { NextConfig } from "next";

// Semua request /api/* diteruskan ke FastAPI, sehingga browser hanya berbicara dengan satu origin
// (cookie httpOnly SameSite=Lax bekerja tanpa CORS).
// API_ORIGIN dibaca saat BUILD (rewrites dibekukan ke routes manifest). Di Vercel wajib diisi di
// Project Settings > Environment Variables sebelum build, misalnya https://jlpt-api.onrender.com
if (process.env.VERCEL && !process.env.API_ORIGIN) {
  throw new Error("API_ORIGIN wajib diisi untuk build di Vercel (URL backend FastAPI)");
}
const API_ORIGIN = (process.env.API_ORIGIN ?? "http://localhost:8000").replace(/\/$/, "");

// Penanda versi build ini, dibekukan ke kode browser dan /build.json (docs/93). Disimpan di env supaya semua proses build memakai nilai yang sama.
process.env.MANABI_BUILD_STAMP ??= String(Date.now());

const nextConfig: NextConfig = {
  env: { BUILD_STAMP: process.env.MANABI_BUILD_STAMP },
  cacheComponents: true,
  partialPrefetching: true,
  output: "standalone",
  poweredByHeader: false,
  experimental: {
    // Proxy Next 16 (src/proxy.ts) memotong body request di 10 MB secara default, sehingga field file pada
    // upload multipart hilang dan backend menjawab 422. Upload produksi kini langsung ke object storage,
    // tetapi batas ini tetap dinaikkan untuk mode lokal dan agar sama dengan yang berjalan di VPS.
    proxyClientMaxBodySize: "260mb",
    // Rewrite /api/* ke backend: beri waktu untuk upload dan ekstraksi yang lama (ms)
    proxyTimeout: 300000,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Domain lama dialihkan permanen ke domain MANABI agar link lama tetap jalan dan Google pindah alamat.
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "jlpt.nexstudio.id" }],
        destination: "https://manabi.nexstudio.id/:path*",
        permanent: true,
      },
      // Halaman Grammar Library lama dihapus (user 2026-12-22): tautan ke satu pola dibuka di Grammar Learning,
      // sisanya ke Grammar Hub. Tidak permanen supaya browser tidak menyimpan pengalihan ini selamanya.
      {
        source: "/grammar/library",
        has: [{ type: "query", key: "id", value: "(?<point>.+)" }],
        destination: "/grammar/learn?point=:point",
        permanent: false,
      },
      { source: "/grammar/library", destination: "/grammar", permanent: false },
      // Learning Center (/practice) dan Kanji Library (/library/kanji) lama dihapus (user 2026-12-22). Query lain
      // (level, category, count) ikut terbawa. /practice/* dan /library/kanji/[char] tetap ada.
      { source: "/practice", has: [{ type: "query", key: "mode", value: "exam" }], destination: "/exam", permanent: false },
      // Mock Exam Center lama dihapus (user 2026-12-22), diganti kartu ujian di Smart Exam Room (docs/120). Query level ikut terbawa.
      // /mock-exam/session/[id] (ruang mengerjakan dan hasil) tetap ada.
      { source: "/mock-exam", destination: "/exam?type=jlpt", permanent: false },
      // Pengaturan ujian menjadi panel di Smart Exam Room, tanpa halaman sendiri (docs/132). Query lain ikut terbawa.
      { source: "/exam/jlpt", destination: "/exam?type=jlpt&open=rules#pilih", permanent: false },
      { source: "/exam/setup", destination: "/exam?open=rules#pilih", permanent: false },
      {
        source: "/practice",
        has: [{ type: "query", key: "mode", value: "(?:learning|random|review|bookmark)" }],
        destination: "/practice/start",
        permanent: false,
      },
      // Halaman persiapan per level dihapus (user 2026-12-25, docs/126), diganti kartu Persiapan di Smart Exam Room.
      { source: "/course/jlpt", has: [{ type: "query", key: "level", value: "(?<lv>[1-5])" }], destination: "/exam?type=prep&level=:lv#pilih", permanent: false },
      { source: "/course/jlpt/n:lv([1-5])", destination: "/exam?type=prep&level=:lv#pilih", permanent: false },
      // Halaman daftar Course dihapus (user 2026-12-25, docs/119): daftar program ada di beranda. /course/* tetap ada.
      { source: "/course", destination: "/#program", permanent: false },
      { source: "/practice", destination: "/#program", permanent: false },
      { source: "/practice/materials", destination: "/#program", permanent: false },
      // ?kanji=漢 dibaca Kanji Learning. value ".+" tanpa grup: huruf yang ditangkap ditulis mentah di header Location (500).
      { source: "/library/kanji", has: [{ type: "query", key: "kanji", value: ".+" }], destination: "/kanji/learn", permanent: false },
      // Flashcard kanji punya halaman sendiri, yang di tab Latihan dihapus (user 2026-12-27, docs/167).
      { source: "/library/kanji", has: [{ type: "query", key: "view", value: "flashcard" }], destination: "/kanji/flashcard", permanent: false },
      { source: "/kanji/learn", has: [{ type: "query", key: "drill", value: "flashcard" }], destination: "/kanji/flashcard", permanent: false },
      {
        source: "/library/kanji",
        has: [{ type: "query", key: "view", value: "(?<drill>quiz|writing)" }],
        destination: "/kanji/learn?tab=practice&drill=:drill",
        permanent: false,
      },
      { source: "/library/kanji", destination: "/kanji/learn?tab=material", permanent: false },
      // Kanji Practice dan Grammar Practice lama: soal satu level dari semua materi ada di Ruang Belajar (docs/128). ?level= ikut.
      { source: "/:cls(kanji|grammar)/practice", has: [{ type: "query", key: "level", value: "jft" }], destination: "/exam/study?exam=jft&class=:cls", permanent: false },
      { source: "/:cls(kanji|grammar)/practice", destination: "/exam/study?exam=jlpt&class=:cls", permanent: false },
      // Halaman Vocabulary Library lama diganti Vocabulary Master Class (user 2026-12-25, docs/114). ?word= dan ?q= dibaca
      // pencari kata di tab Materi kelasnya. value ".+" tanpa grup, alasannya sama dengan /library/kanji di atas.
      { source: "/library/vocabulary", has: [{ type: "query", key: "word", value: ".+" }], destination: "/vocabulary/learn?tab=material", permanent: false },
      { source: "/library/vocabulary", has: [{ type: "query", key: "view", value: "found" }], destination: "/vocabulary/learn?tab=material&list=found", permanent: false },
      { source: "/library/vocabulary", has: [{ type: "query", key: "tab", value: "my|progress" }], destination: "/vocabulary/learn?tab=material", permanent: false },
      { source: "/library/vocabulary", has: [{ type: "query", key: "tab", value: "study" }], destination: "/vocabulary/learn?tab=practice&drill=flashcard", permanent: false },
      { source: "/library/vocabulary", has: [{ type: "query", key: "level", value: "[1-5]" }], destination: "/vocabulary/learn", permanent: false },
      { source: "/library/vocabulary", destination: "/vocabulary/learn?tab=material", permanent: false },
      // Kelas Introduce to Japanese pindah ke /class, alamat lamanya menjadi halaman utama program (user 2026-12-25, docs/117).
      // Tautan lama yang membuka satu bagian kelas diteruskan beserta query-nya.
      ...["lesson", "view", "tab", "room", "drill"].map((key) => ({ source: "/course/introduce-to-japanese", has: [{ type: "query" as const, key, value: ".+" }], destination: "/course/introduce-to-japanese/class", permanent: false })),
      // Delapan halaman lama dihapus (user 2026-12-26). Hanya alamat persisnya, sub-halamannya tetap (/cards/word/[id], /media/chokai,
      // /resources/content-studio/[id], /practice/choukai/learning/class). ?material= membuka paketnya di kelas.
      { source: "/planner", destination: "/my-learning", permanent: false },
      { source: "/analytics", destination: "/my-learning", permanent: false },
      // Rapor dihapus (user 2026-12-28, docs/187), tautan lamanya ke My Learning.
      { source: "/rapor/:code", destination: "/my-learning", permanent: false },
      { source: "/program", destination: "/#program", permanent: false },
      // Halaman hafalan gabungan (/cards/study) dihapus (user 2026-12-28, docs/189), diganti dua halaman flashcard.
      ...["/cards", "/cards/study"].flatMap((source) => [
        { source, has: [{ type: "query" as const, key: "kind", value: "kanji" }], destination: "/kanji/flashcard", permanent: false },
        { source, destination: "/vocabulary/flashcard", permanent: false },
      ]),
      { source: "/media", destination: "/", permanent: false },
      { source: "/resources/media-library", destination: "/", permanent: false },
      { source: "/resources/content-studio", destination: "/course/add-material", permanent: false },
      // Halaman daftar Question Bank dihapus (user 2026-12-28, docs/179). /resources/question-bank/questions/[id] tetap ada.
      { source: "/resources/question-bank", destination: "/course/add-material?section=all", permanent: false },
      { source: "/resources/question-bank/questions/new", destination: "/course/add-material?section=quiz", permanent: false },
      ...["/practice/choukai/learning", "/course/jlpt/choukai"].flatMap((source) => [
        { source, has: [{ type: "query" as const, key: "material", value: ".+" }], destination: "/practice/choukai/learning/class", permanent: false },
        { source, destination: "/practice/choukai", permanent: false },
      ]),
      // Tautan lama ke satu pola di hub Grammar.
      { source: "/grammar", has: [{ type: "query", key: "id", value: "(?<point>.+)" }], destination: "/grammar/learn?point=:point", permanent: false },
      { source: "/grammar", has: [{ type: "query", key: "focus", value: "(?<point>.+)" }], destination: "/grammar/learn?point=:point", permanent: false },
    ];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_ORIGIN}/api/:path*` }];
  },
  async headers() {
    return [
      // Gambar ruang kelas dan ruang ujian tidak ditanyakan lagi ke server setiap dibuka. Gambar diganti = nama berkas baru (docs/239).
      ...["/classroom/:path*", "/exam/room/:path*"].map((source) => ({ source, headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=604800" }] })),
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
          ...(process.env.NODE_ENV === "production"
            ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
            : []),
        ],
      },
    ];
  },
};

export default nextConfig;
