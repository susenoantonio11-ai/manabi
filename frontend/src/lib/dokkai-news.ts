/**
 * Bacaan berita Jepang untuk Dokkai "Articles & Reading" (user 2026-12-20): berita nyata 3 sampai 5 menit baca,
 * menggantikan daftar kumpulan soal reading. Satu file JSON per berita di src/content/dokkai-news, nama file = judul
 * berita. Sumber: Wikinews bahasa Jepang (lisensi CC BY 4.0, boleh dipakai ulang dengan atribusi); teks paragraf
 * diambil apa adanya dari revisi yang dicatat, sumber + lisensi + perubahan ditampilkan di akhir bacaan.
 * Menambah berita: taruh JSON baru dengan format yang sama lalu daftarkan di bawah.
 */
import a1 from "@/content/dokkai-news/2025大阪・関西万博開会式開く 一部パビリオン未完成など課題も.json";
import a2 from "@/content/dokkai-news/岩手県大船渡市の山火事鎮圧 避難指示も全面解除.json";
import a3 from "@/content/dokkai-news/中国が日本へのレアアースの輸出を規制.json";
import a4 from "@/content/dokkai-news/高市早苗首相誕生 日本の憲政史上初の女性首相.json";
import a5 from "@/content/dokkai-news/フォーエバーヤングが2025年JRA年度代表馬に.json";

export type DokkaiNews = {
  title: string;
  date: string;
  chars: number;
  minutes: number;
  paragraphs: string[];
  source: { name: string; url: string; page: string; revision: number; license: string; licenseUrl: string; changes: string };
};

/** Terbaru dulu. id = nomor revisi Wikinews (stabil untuk URL). */
export const DOKKAI_NEWS: (DokkaiNews & { id: string })[] = ([a1, a2, a3, a4, a5] as DokkaiNews[])
  .map((n) => ({ ...n, id: String(n.source.revision) }))
  .sort((a, b) => b.date.localeCompare(a.date));
