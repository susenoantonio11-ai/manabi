/**
 * Isi tambahan berita Artikel & Bacaan (docs/175): topik, judul terjemahan, judul koran, furigana per kalimat, kata penting, dan
 * pertanyaan "Cari isinya". Satu berkas per berita di src/content/dokkai-news-reading, namanya nomor revisi Wikinews. Teks beritanya
 * sendiri tetap hanya dari lib/dokkai-news.ts. `sentences` diisi backend/scripts/news_reading.py, sisanya ditulis tangan.
 */
import n200117 from "@/content/dokkai-news-reading/200117.json";
import n200131 from "@/content/dokkai-news-reading/200131.json";
import n200219 from "@/content/dokkai-news-reading/200219.json";
import n200339 from "@/content/dokkai-news-reading/200339.json";
import n200355 from "@/content/dokkai-news-reading/200355.json";
import { DOKKAI_NEWS, type DokkaiNews } from "@/lib/dokkai-news";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";

type Text = Record<AuthLocale, string>;
/** [tulisan, furigana, nomor kata penting atau -1] */
export type NewsToken = [string, string, number];
export type NewsQuestion = {
  /** Kata tanya, mis. いつ. */
  tag: string;
  q: Text;
  /** Nomor kalimat yang menjawab, yang pertama paling tepat. */
  at: number[];
  /** Jawabannya persis seperti tertulis di berita. */
  ja: string;
  id: string;
  en: string;
};
export type NewsWord = { term: string; reading: string; id: string; en: string };
type Extra = {
  topic: Text;
  color: string;
  /** Judul terjemahan. Kosong di bahasa Jepang karena judul aslinya sudah Jepang. */
  title: Text;
  /** Judul yang dipotong menjadi baris tegak, dan anak judulnya. */
  headline: string[];
  sub: string;
  words: NewsWord[];
  questions: NewsQuestion[];
  /** [paragraf, potongan tulisannya] */
  sentences: [number, NewsToken[]][];
};
export type News = DokkaiNews & { id: string; extra: Extra };

const EXTRA = { 200117: n200117, 200131: n200131, 200219: n200219, 200339: n200339, 200355: n200355 } as unknown as Record<string, Extra>;

/** Terbaru dulu. */
export const NEWS: News[] = DOKKAI_NEWS.map((n) => ({ ...n, extra: EXTRA[n.id] }));

export const newsTitle = (n: News, locale: AuthLocale) => n.extra.title[locale] || n.title;
export const sentenceText = (tokens: NewsToken[]) => tokens.map((t) => t[0]).join("");

const PATH = "/practice/reading/library";
export const newsHref = (id: string) => `${PATH}?article=${id}`;
/** Berita yang sama di ruang Smart Classroom. */
export const newsRoomHref = (id: string) => `${newsHref(id)}&tab=board`;
export const NEWS_RACK = PATH;
