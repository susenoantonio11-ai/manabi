"use client";

import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";

/** Isi pihak lain yang tampil di beranda dan pelajaran: nama, tautan, lisensi, dan perubahan yang dibuat MANABI. */
const CC = "https://creativecommons.org/licenses/";
const PHOTO = "https://pd12m.s3.us-west-2.amazonaws.com/images/";
type Local = Record<AuthLocale, string>;
const SOURCES: { name: string; url: string; license: string; licenseUrl: string; use: Local; change: Local }[] = [
  {
    name: "KanjiVG © Ulrich Apel",
    url: "https://kanjivg.tagaini.net/",
    license: "CC BY-SA 3.0",
    licenseUrl: `${CC}by-sa/3.0/`,
    use: { id: "Urutan goresan kanji dan kana.", en: "Stroke order of kanji and kana.", ja: "漢字とかなの書き順。" },
    change: { id: "Goresannya dibuat bergerak, dan di Kanji Master Class akar kanjinya diberi warna.", en: "The strokes are animated, and Kanji Master Class colours the root of each kanji.", ja: "書き順を動かして表示し、Kanji Master Classでは漢字の部分に色を付けています。" },
  },
  {
    name: "Wiktionary",
    url: "https://en.wiktionary.org/",
    license: "CC BY-SA 4.0",
    licenseUrl: `${CC}by-sa/4.0/`,
    use: { id: "Asal-usul kanji (字源).", en: "Kanji origins (字源).", ja: "漢字の字源。" },
    change: {
      id: "Di beranda, bagian tentang 行 diringkas dan diterjemahkan dengan bantuan AI, lalu gambar persimpangannya dibuat MANABI. Di Kanji Master Class, asal-usul 25 kanji diringkas dan diterjemahkan dengan cara yang sama.",
      en: "On the home page, the entry for 行 is shortened and translated with the help of AI, and MANABI drew the crossroads. In Kanji Master Class, the origins of 25 kanji are shortened and translated the same way.",
      ja: "トップページの「行」の説明は、AIの助けを借りて要約、翻訳しました。十字路の絵はMANABIが描きました。Kanji Master Classの25字の字源も、同じ方法で要約、翻訳しています。",
    },
  },
  {
    name: "JMdict, Electronic Dictionary Research and Development Group",
    url: "https://www.edrdg.org/jmdict/j_jmdict.html",
    license: "CC BY-SA 4.0",
    licenseUrl: `${CC}by-sa/4.0/`,
    use: { id: "Kosakata, cara baca, dan arti bahasa Inggris.", en: "Vocabulary, readings, and English meanings.", ja: "語彙、読み方、英語の意味。" },
    change: {
      id: "Arti bahasa Indonesia ditulis MANABI dengan bantuan AI.",
      en: "Indonesian meanings are written by MANABI with the help of AI.",
      ja: "インドネシア語の意味は、AIの助けを借りてMANABIが書きました。",
    },
  },
  {
    name: "Tanaka Corpus, Tatoeba",
    url: "https://tatoeba.org/",
    license: "CC BY 2.0 FR",
    licenseUrl: `${CC}by/2.0/fr/`,
    use: { id: "Contoh kalimat kosakata.", en: "Example sentences for vocabulary.", ja: "語彙の例文。" },
    change: {
      id: "Kalimat Jepangnya tidak diubah. Terjemahan bahasa Indonesia dibuat dengan bantuan AI.",
      en: "The Japanese sentences are unchanged. Indonesian translations are made with the help of AI.",
      ja: "日本語の文は変更していません。インドネシア語訳はAIの助けを借りて作成しました。",
    },
  },
  {
    name: "open-anki-jlpt-decks, Jonathan Waller (tanos.co.uk)",
    url: "https://github.com/jamsinclair/open-anki-jlpt-decks",
    license: "MIT",
    licenseUrl: "https://github.com/jamsinclair/open-anki-jlpt-decks/blob/main/LICENSE",
    use: {
      id: "Perkiraan level kosakata N5 sampai N1, bukan daftar resmi JLPT.",
      en: "Estimated N5 to N1 vocabulary levels, not an official JLPT list.",
      ja: "N5からN1の語彙レベルの目安。JLPTの公式リストではありません。",
    },
    change: { id: "Kata yang muncul di dua level memakai level termudah.", en: "Words listed at two levels use the easier one.", ja: "二つのレベルにある語は、やさしいほうにしています。" },
  },
  {
    name: "ウィキニュース日本語版 (Wikinews)",
    url: "https://ja.wikinews.org/",
    license: "CC BY 4.0",
    licenseUrl: `${CC}by/4.0/`,
    use: { id: "Berita untuk latihan membaca.", en: "News for reading practice.", ja: "読む練習のためのニュース。" },
    change: {
      id: "Teks Jepangnya tidak diubah, tetapi beranda hanya memuat dua kalimat pertama. Hiragana, terjemahan, dan suara ditambahkan MANABI dengan bantuan mesin. Kanji Master Class memuat satu paragraf, dan kanji di atas level yang dipilih ditutup.",
      en: "The Japanese text is unchanged, but the home page shows only the first two sentences. MANABI added hiragana, translations, and audio with the help of machines. Kanji Master Class shows one paragraph and covers the kanji above the chosen level.",
      ja: "日本語の本文は変更していませんが、トップページには最初の二文だけを載せています。ひらがな、訳、音声は機械の助けを借りてMANABIが加えました。Kanji Master Classでは一段落だけを載せ、選んだレベルより上の漢字を隠しています。",
    },
  },
  {
    name: "Mount Fuji, Lake Kawaguchi (PD12M)",
    url: `${PHOTO}274aedd7-67f2-5b29-ab65-6b02ecd5a45c.jpeg`,
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    use: { id: "Pemandangan di beranda.", en: "Scenery on the home page.", ja: "トップページの風景。" },
    change: { id: "Warnanya dibuat merah muda.", en: "Recoloured in soft pink.", ja: "淡い桃色に調整しました。" },
  },
  {
    name: "Momiji (PD12M)",
    url: `${PHOTO}6ec22343-c203-5169-8026-d0112dc9a786.jpeg`,
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    use: { id: "Daun momiji di pemandangan beranda.", en: "Maple leaves in the home page scenery.", ja: "トップページの風景のもみじ。" },
    change: { id: "Digabungkan dengan foto Gunung Fuji, beberapa ranting digambar.", en: "Combined with the Mount Fuji photo, with some twigs drawn in.", ja: "富士山の写真と合わせ、枝を少し描き足しました。" },
  },
];
const TEXT: Record<AuthLocale, { title: string; body: string; use: string; change: string; license: string }> = {
  id: { title: "Sumber & Lisensi", body: "Sebagian isi MANABI berasal dari karya terbuka. Terima kasih kepada semua pembuatnya.", use: "Dipakai untuk", change: "Perubahan", license: "Lisensi" },
  en: { title: "Sources & Licences", body: "Some of what you see in MANABI comes from open works. Thank you to everyone who made them.", use: "Used for", change: "Changes", license: "Licence" },
  ja: { title: "出典とライセンス", body: "MANABIの一部は、公開されている作品を利用しています。作者の皆さまに感謝します。", use: "用途", change: "変更点", license: "ライセンス" },
};

export function SourceList() {
  const { locale } = useI18n();
  const T = TEXT[locale];
  return (
    <div className="text-[#111] dark:text-foreground" data-testid="sources">
      <h1 className="text-3xl font-bold">{T.title}</h1>
      <p className="mt-2">{T.body}</p>
      <ul className="mt-6 border-t">
        {SOURCES.map((s) => (
          <li key={s.url} className="grid gap-x-8 gap-y-1 border-b py-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div>
              <a href={s.url} className="font-bold underline underline-offset-4">
                {s.name}
              </a>
              <p>
                {T.license}:{" "}
                <a href={s.licenseUrl} className="underline underline-offset-4">
                  {s.license}
                </a>
              </p>
            </div>
            <div>
              <p>
                <b>{T.use}:</b> {s.use[locale]}
              </p>
              <p>
                <b>{T.change}:</b> {s.change[locale]}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
