"use client";

import { useArrive } from "@/lib/use-arrive";
import { useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { DOKKAI_NEWS } from "@/lib/dokkai-news";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import type { SourceId } from "./source-link";

/** Isi pihak lain yang tampil di beranda dan pelajaran: nama, tautan, lisensi, dan perubahan yang dibuat MANABI. */
const CC = "https://creativecommons.org/licenses/";
type Local = Record<AuthLocale, string>;
/** id = tujuan tautan SourceLink. terms = kewajiban lisensi yang harus diteruskan ke pembaca. links = lisensi lain yang ikut berlaku. */
type Source = { id?: SourceId; name: string; ja?: boolean; url: string; license: string; licenseUrl: string; links?: { label: string; url: string }[]; use: Local; change: Local; terms?: Local };
const SOURCES: Source[] = [
  {
    id: "kanjivg",
    name: "KanjiVG © Ulrich Apel",
    url: "https://kanjivg.tagaini.net/",
    license: "CC BY-SA 3.0",
    licenseUrl: `${CC}by-sa/3.0/`,
    use: { id: "Urutan goresan kanji dan kana.", en: "Stroke order of kanji and kana.", ja: "漢字とかなの書き順。" },
    change: { id: "Goresannya dibuat bergerak, di beranda juga dipakai untuk menilai tulisan pengunjung, dan di Kanji & Vocabulary Master Class akar kanjinya diberi warna. Di Introduce to Japanese, angka koordinat hurufnya dibulatkan.", en: "The strokes are animated, the home page also uses them to check what visitors write, and Kanji & Vocabulary Master Class colours the root of each kanji. In Introduce to Japanese, the coordinates of the kana are rounded.", ja: "書き順を動かして表示し、トップページでは書いた字の確認にも使い、Kanji & Vocabulary Master Classでは漢字の部分に色を付けています。Introduce to Japaneseでは、かなの座標を丸めています。" },
  },
  {
    id: "wiktionary",
    name: "Wiktionary",
    url: "https://en.wiktionary.org/",
    license: "CC BY-SA 4.0",
    licenseUrl: `${CC}by-sa/4.0/`,
    use: { id: "Asal-usul kanji (字源).", en: "Kanji origins (字源).", ja: "漢字の字源。" },
    change: {
      id: "Di Kanji & Vocabulary Master Class, asal-usul 25 kanji diringkas dan diterjemahkan dengan bantuan AI. Di Kanji Learning, isi teks aslinya tidak diubah. Hanya bentuknya yang menjadi teks biasa, tabel bentuk lama tidak dimuat, dan catatan kakinya dipisah.",
      en: "In Kanji & Vocabulary Master Class, the origins of 25 kanji are shortened and translated with the help of AI. In Kanji Learning, the wording is unchanged. The page is converted to plain text, tables of historical forms are left out, and footnotes are separated.",
      ja: "Kanji & Vocabulary Master Classの25字の字源は、AIの助けを借りて要約、翻訳しています。Kanji Learningでは本文の内容を変更せず、文字だけの形にし、古い字形の表を省き、脚注を分けています。",
    },
  },
  {
    id: "kanjidic2",
    name: "KANJIDIC2, Electronic Dictionary Research and Development Group",
    url: "https://www.edrdg.org/wiki/index.php/KANJIDIC_Project",
    license: "CC BY-SA 4.0",
    licenseUrl: `${CC}by-sa/4.0/`,
    links: [{ label: "EDRDG", url: "https://www.edrdg.org/edrdg/licence.html" }],
    use: { id: "Cara baca, arti bahasa Inggris, jumlah goresan, dan radikal kanji.", en: "Kanji readings, English meanings, stroke counts, and radicals.", ja: "漢字の読み方、英語の意味、画数、部首。" },
    change: {
      id: "Arti bahasa Indonesia ditulis MANABI dengan bantuan AI. Di Kamus, arti selain bahasa Inggris diterjemahkan AI dari arti bahasa Inggrisnya.",
      en: "Indonesian meanings are written by MANABI with the help of AI. In the Dictionary, meanings in other languages are AI translations of the English ones.",
      ja: "インドネシア語の意味は、AIの助けを借りてMANABIが書きました。辞書の英語以外の意味は、英語の意味をAIが翻訳したものです。",
    },
  },
  {
    id: "jmdict",
    name: "JMdict, Electronic Dictionary Research and Development Group",
    url: "https://www.edrdg.org/jmdict/j_jmdict.html",
    license: "CC BY-SA 4.0",
    licenseUrl: `${CC}by-sa/4.0/`,
    links: [{ label: "EDRDG", url: "https://www.edrdg.org/edrdg/licence.html" }],
    use: { id: "Kosakata dan Kamus: kata, cara baca, dan arti bahasa Inggris.", en: "Vocabulary and Dictionary: words, readings, and English meanings.", ja: "語彙と辞書（言葉、読み方、英語の意味）。" },
    change: {
      id: "Arti bahasa Indonesia ditulis MANABI dengan bantuan AI. Di Kamus, arti selain bahasa Inggris diterjemahkan AI dari arti bahasa Inggrisnya.",
      en: "Indonesian meanings are written by MANABI with the help of AI. In the Dictionary, meanings in other languages are AI translations of the English ones.",
      ja: "インドネシア語の意味は、AIの助けを借りてMANABIが書きました。辞書の英語以外の意味は、英語の意味をAIが翻訳したものです。",
    },
  },
  {
    id: "tatoeba",
    name: "Tanaka Corpus, Tatoeba",
    url: "https://tatoeba.org/",
    license: "CC BY 2.0 FR",
    licenseUrl: `${CC}by/2.0/fr/`,
    use: { id: "Contoh kalimat kosakata dan kanji.", en: "Example sentences for vocabulary and kanji.", ja: "語彙と漢字の例文。" },
    change: {
      id: "Kalimat Jepangnya tidak diubah. Terjemahan bahasa Indonesia dibuat dengan bantuan AI. Cara bacanya dari analisis otomatis, jadi bisa keliru.",
      en: "The Japanese sentences are unchanged. Indonesian translations are made with the help of AI. Readings come from automatic analysis and may be wrong.",
      ja: "日本語の文は変更していません。インドネシア語訳はAIの助けを借りて作成しました。読み方は自動解析のため、誤りがあるかもしれません。",
    },
  },
  {
    id: "level",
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
    name: "JLPT Resources, Jonathan Waller (tanos.co.uk)",
    url: "https://www.tanos.co.uk/jlpt/",
    license: "CC BY",
    licenseUrl: "https://www.tanos.co.uk/jlpt/sharing/",
    use: {
      id: "Perkiraan level kanji N5 sampai N1, bukan daftar resmi JLPT. JLPT tidak menerbitkan daftar per level sejak 2010.",
      en: "Estimated N5 to N1 kanji levels, not an official JLPT list. JLPT has not published lists by level since 2010.",
      ja: "N5からN1の漢字レベルの目安。JLPTの公式リストではありません。JLPTは2010年以降、レベル別のリストを公表していません。",
    },
    change: { id: "Daftarnya tidak diubah, dan diambil lewat kanji-data (MIT).", en: "The list is unchanged and comes through kanji-data (MIT).", ja: "リストは変更せず、kanji-data（MIT）を通して利用しています。" },
    links: [{ label: "kanji-data (MIT)", url: "https://github.com/davidluzgouveia/kanji-data" }],
  },
  {
    id: "wikinews",
    name: "ウィキニュース日本語版 (Wikinews)",
    url: "https://ja.wikinews.org/",
    license: "CC BY 4.0",
    licenseUrl: `${CC}by/4.0/`,
    use: { id: "Berita untuk latihan membaca.", en: "News for reading practice.", ja: "読む練習のためのニュース。" },
    change: {
      id: "Teks Jepangnya tidak diubah. Hiragana, terjemahan, dan suara ditambahkan MANABI dengan bantuan mesin. Kanji & Vocabulary Master Class memuat satu paragraf, dan kanji di atas level yang dipilih ditutup. Artikel & Bacaan hanya memuat paragraf isinya, tanpa baris tanggal, daftar sumber, dan artikel terkait.",
      en: "The Japanese text is unchanged. MANABI added hiragana, translations, and audio with the help of machines. Kanji & Vocabulary Master Class shows one paragraph and covers the kanji above the chosen level. Articles & Reading shows the paragraphs only, without the date line, sources, and related articles.",
      ja: "日本語の本文は変更していません。ひらがな、訳、音声は機械の助けを借りてMANABIが加えました。Kanji & Vocabulary Master Classでは一段落だけを載せ、選んだレベルより上の漢字を隠しています。読み物のページには本文の段落だけを載せ、日付行、情報源、関連記事は省いています。",
    },
  },
];
const VOICEVOX_LINKS = [
  { label: "VOICEVOX", url: "https://voicevox.hiroshiba.jp/term/" },
  { label: "VOICEVOX ENGINE (LGPL v3)", url: "https://github.com/VOICEVOX/voicevox_engine/blob/master/LICENSE" },
];
/** Suara tokoh lain di buku kurikulum (docs/139, docs/144, docs/146). */
const bookVoice = (name: string, url: string, license: string, role: Record<AuthLocale, string>): Source => ({
  name: `VOICEVOX:${name}`,
  ja: true,
  url,
  license,
  licenseUrl: url,
  links: VOICEVOX_LINKS,
  use: { id: `Buku kurikulum: ${role.id}.`, en: `The curriculum books: ${role.en}.`, ja: `教科書の音声（${role.ja}）。` },
  change: {
    id: "Naskahnya ditulis MANABI. Kecepatan, jeda, dan cara baca disesuaikan, lalu suaranya disimpan sebagai berkas audio.",
    en: "MANABI wrote the scripts. Speed, pauses, and readings are adjusted, and the result is stored as audio files.",
    ja: "台本はMANABIが書きました。速さ、間、読み方を調整し、音声ファイルとして保存しています。",
  },
  terms: {
    id: "Boleh dipakai untuk tujuan komersial dan nonkomersial dengan mencantumkan kredit ini.",
    en: "Commercial and non-commercial use is allowed when this credit is shown.",
    ja: "このクレジットを表示すれば、商用、非商用で利用できます。",
  },
});

/** Suara yang dipakai MANABI. Kredit VOICEVOX wajib ditulis persis seperti nama di bawah ini. */
const VOICES: Source[] = [
  {
    name: "VOICEVOX:玄野武宏",
    ja: true,
    url: "https://www.virvoxproject.com/voicevox%E3%81%AE%E5%88%A9%E7%94%A8%E8%A6%8F%E7%B4%84",
    license: "VirVox Project",
    licenseUrl: "https://www.virvoxproject.com/voicevox%E3%81%AE%E5%88%A9%E7%94%A8%E8%A6%8F%E7%B4%84",
    links: VOICEVOX_LINKS,
    use: {
      id: "Suara laki-laki bahasa Jepang: buku kurikulum, percakapan dan latihan Daily Conversation Class, huruf dan kata di Introduce to Japanese, pelajaran di Smart Classroom, dan bacaan.",
      en: "Male Japanese voice: the curriculum book, conversations and exercises in Daily Conversation Class, letters and words in Introduce to Japanese, Smart Classroom lessons, and reading aloud.",
      ja: "日本語の男性の声。教科書、Daily Conversation Classの会話と練習、Introduce to Japaneseの文字と言葉、Smart Classroomの授業、読み上げに使っています。",
    },
    change: {
      id: "Naskah percakapannya ditulis MANABI. Kecepatan, jeda, dan cara baca disesuaikan, lalu suaranya disimpan sebagai berkas audio.",
      en: "MANABI wrote the conversation scripts. Speed, pauses, and readings are adjusted, and the result is stored as audio files.",
      ja: "会話の台本はMANABIが書きました。速さ、間、読み方を調整し、音声ファイルとして保存しています。",
    },
    terms: {
      id: "Boleh dipakai untuk tujuan komersial dan nonkomersial dengan mencantumkan kredit ini.",
      en: "Commercial and non-commercial use is allowed when this credit is shown.",
      ja: "このクレジットを表示すれば、商用、非商用で利用できます。",
    },
  },
  {
    name: "VOICEVOX:四国めたん",
    ja: true,
    url: "https://zunko.jp/con_ongen_kiyaku.html",
    license: "東北ずん子・ずんだもんプロジェクト",
    licenseUrl: "https://zunko.jp/con_ongen_kiyaku.html",
    links: VOICEVOX_LINKS,
    use: {
      id: "Suara perempuan tetap MANABI untuk bahasa Jepang di Smart Classroom, latihan, flashcard, dan bacaan, bila siswa memilih suara perempuan.",
      en: "MANABI's fixed female Japanese voice in Smart Classroom, practice, flashcards, and reading aloud, when the student picks the female voice.",
      ja: "MANABIの日本語の女性の声。Smart Classroom、練習、単語カード、読み上げで、女性の声を選んだときに使っています。",
    },
    change: {
      id: "Naskah percakapannya ditulis MANABI. Kecepatan, jeda, dan cara baca disesuaikan, lalu suaranya disimpan sebagai berkas audio.",
      en: "MANABI wrote the conversation scripts. Speed, pauses, and readings are adjusted, and the result is stored as audio files.",
      ja: "会話の台本はMANABIが書きました。速さ、間、読み方を調整し、音声ファイルとして保存しています。",
    },
    terms: {
      id: "Boleh dipakai perorangan dan perusahaan dengan mencantumkan kredit ini, selama mengikuti ketentuan pemilik suaranya.",
      en: "Individuals and companies may use it when this credit is shown and the voice owner's terms are followed.",
      ja: "このクレジットを表示し、声の権利者の規約を守れば、個人も企業も利用できます。",
    },
  },
  {
    name: "VOICEVOX:冥鳴ひまり",
    ja: true,
    url: "https://www.meimeihimari.com/terms-of-use",
    license: "冥鳴ひまり",
    licenseUrl: "https://www.meimeihimari.com/terms-of-use",
    links: VOICEVOX_LINKS,
    use: {
      id: "Suara perempuan bahasa Jepang: percakapan dan latihan Daily Conversation Class, salam dan kata di Introduce to Japanese, dan buku kurikulum.",
      en: "Female Japanese voice: conversations and exercises in Daily Conversation Class, greetings and words in Introduce to Japanese, and the curriculum book.",
      ja: "日本語の女性の声。Daily Conversation Classの会話と練習、Introduce to Japaneseのあいさつと言葉、教科書に使っています。",
    },
    change: {
      id: "Naskah percakapannya ditulis MANABI. Kecepatan, jeda, dan cara baca disesuaikan, lalu suaranya disimpan sebagai berkas audio.",
      en: "MANABI wrote the conversation scripts. Speed, pauses, and readings are adjusted, and the result is stored as audio files.",
      ja: "会話の台本はMANABIが書きました。速さ、間、読み方を調整し、音声ファイルとして保存しています。",
    },
    terms: {
      id: "Boleh dipakai perorangan dan perusahaan dengan mencantumkan kredit ini, selama mengikuti ketentuan pemilik suaranya.",
      en: "Individuals and companies may use it when this credit is shown and the voice owner's terms are followed.",
      ja: "このクレジットを表示し、声の権利者の規約を守れば、個人も企業も利用できます。",
    },
  },
  bookVoice("雀松朱司", "https://www.virvoxproject.com/voicevox%E3%81%AE%E5%88%A9%E7%94%A8%E8%A6%8F%E7%B4%84", "VirVox Project", { id: "huruf, kata, contoh, dan tokoh Tanaka", en: "letters, words, examples, and the character Tanaka", ja: "文字、言葉、例文、田中さん" }),
  bookVoice("春日部つむぎ", "https://tsumugi-official.studio.site/rule", "春日部つむぎ", { id: "tokoh Siti", en: "the character Siti", ja: "シティさん" }),
  bookVoice("青山龍星", "https://www.virvoxproject.com/voicevox%E3%81%AE%E5%88%A9%E7%94%A8%E8%A6%8F%E7%B4%84", "VirVox Project", { id: "tokoh laki-laki lain di buku tata bahasa dan teman sekelas アンディさん di latihan bicara Daily Conversation Class", en: "another male character in the grammar books and the classmate アンディさん in Daily Conversation Class speaking practice", ja: "文法の教科書のもう一人の男性、Daily Conversation Classの話す練習のアンディさん" }),
  bookVoice("九州そら", "https://zunko.jp/con_ongen_kiyaku.html", "東北ずん子・ずんだもんプロジェクト", { id: "petugas toko dan kantor", en: "shop and office staff", ja: "店員と係の人" }),
  bookVoice("剣崎雌雄", "https://frontier.creatia.cc/fanclubs/413/posts/4507", "剣崎雌雄", { id: "tokoh lain", en: "other characters", ja: "そのほかの人" }),
  {
    name: "Supertonic 3 © 2026 Supertone Inc.",
    url: "https://huggingface.co/Supertone/supertonic-3",
    license: "BigScience Open RAIL-M",
    licenseUrl: "https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE",
    links: [{ label: "Supertonic (MIT)", url: "https://github.com/supertone-inc/supertonic/blob/main/LICENSE" }],
    use: {
      id: "Narasi video Smart Exam Room di halaman JLPT dan JFT, suara penjelasan selain bahasa Jepang, misalnya bahasa Indonesia dan Inggris, sulih suara video Sensei, dan penjelasan di buku kurikulum.",
      en: "The narration of the Smart Exam Room video on the JLPT and JFT pages, explanations in languages other than Japanese, such as Indonesian and English, the dubbing of Sensei videos, and the explanations in the curriculum book.",
      ja: "JLPTとJFTのページにあるSmart Exam Roomの動画のナレーション、インドネシア語や英語など日本語以外の説明の音声、Senseiの動画の吹き替え、教科書の説明。",
    },
    change: { id: "Modelnya tidak diubah.", en: "The model is unchanged.", ja: "モデルは変更していません。" },
    terms: {
      id: "Suara ini dibuat mesin, bukan rekaman orang. Batasan penggunaan di Attachment A lisensinya juga berlaku untuk setiap pengguna MANABI.",
      en: "This voice is generated by a machine, not recorded by a person. The use restrictions in Attachment A of the licence also apply to every MANABI user.",
      ja: "この音声は機械が作ったもので、人の録音ではありません。ライセンスのAttachment Aにある利用制限は、MANABIの利用者にも適用されます。",
    },
  },
  {
    name: "FluidR3 GM, Frank Wen",
    url: "https://github.com/Jacalz/fluid-soundfont",
    license: "MIT",
    licenseUrl: "https://github.com/Jacalz/fluid-soundfont/blob/master/original-files/COPYING",
    use: { id: "Bunyi alat musik di video Smart Exam Room.", en: "Instrument sounds in the Smart Exam Room video.", ja: "Smart Exam Roomの動画の楽器の音。" },
    change: { id: "Musiknya disusun MANABI.", en: "MANABI arranged the music.", ja: "曲はMANABIが作りました。" },
  },
];
type Text = { title: string; body: string; use: string; change: string; license: string; terms: string; voices: string; voicesBody: string; sensei: string; sentence: string; origin: string; news: string };
const TEXT: Record<AuthLocale, Text> = {
  id: { title: "Sumber & Lisensi", body: "Sebagian isi MANABI berasal dari karya terbuka. Terima kasih kepada semua pembuatnya.", use: "Dipakai untuk", change: "Perubahan", license: "Lisensi", terms: "Ketentuan", voices: "Suara", voicesBody: "Semua suara berikut dibuat mesin, bukan rekaman orang. Percakapan dan gambar di Daily Conversation Class dibuat MANABI, dan levelnya adalah perkiraan. Nama dan ketentuannya ditulis sesuai permintaan pemiliknya.", sensei: "Video dan suara Sensei dibuat dengan bantuan AI.", sentence: "Kalimat di halaman yang kamu buka tadi", origin: "Asal-usul yang kamu buka tadi", news: "Berita yang dimuat" },
  en: { title: "Sources & Licences", body: "Some of what you see in MANABI comes from open works. Thank you to everyone who made them.", use: "Used for", change: "Changes", license: "Licence", terms: "Terms", voices: "Voices and sound", voicesBody: "All of these voices are machine-generated, not recorded by a person. MANABI made the conversations and drawings in Daily Conversation Class, and their levels are estimates. Names and terms are shown as their owners require.", sensei: "Sensei videos and the Sensei voice are made with the help of AI.", sentence: "Sentences on the page you came from", origin: "Origin you were reading", news: "Articles used" },
  ja: { title: "出典とライセンス", body: "MANABIの一部は、公開されている作品を利用しています。作者の皆さまに感謝します。", use: "用途", change: "変更点", license: "ライセンス", terms: "利用条件", voices: "音声", voicesBody: "次の音声はすべて機械で作成したもので、人の録音ではありません。Daily Conversation Classの会話と絵はMANABIが作り、レベルは目安です。名前と条件は、権利者の規約に沿って表示しています。", sensei: "Senseiの動画と声は、AIの助けを借りて作っています。", sentence: "先ほどのページの例文", origin: "先ほど読んでいた字源", news: "掲載しているニュース" },
};

export function SourceList() {
  useArrive();
  const { locale } = useI18n();
  const T = TEXT[locale];
  return (
    <div className="text-[#111] dark:text-foreground" data-testid="sources">
      <h1 className="text-3xl font-bold">{T.title}</h1>
      <p className="mt-2">{T.body}</p>
      <List items={SOURCES} T={T} locale={locale} />
      <section id="suara" className="mt-14 scroll-mt-24" data-testid="sources-voices">
        <h2 className="text-2xl font-bold">{T.voices}</h2>
        <p className="mt-2">{T.voicesBody}</p>
        <List items={VOICES} T={T} locale={locale} />
        <p className="mt-5">{T.sensei}</p>
      </section>
    </div>
  );
}

const LINK = "underline underline-offset-4";

function List({ items, T, locale }: { items: Source[]; T: Text; locale: AuthLocale }) {
  return (
    <ul className="mt-6 border-t">
      {items.map((s) => (
        <li key={s.name} id={s.id} className="grid scroll-mt-24 gap-x-8 gap-y-1 border-b py-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div>
            <a href={s.url} className={`font-bold ${LINK}`} lang={s.ja ? "ja" : undefined}>
              {s.name}
            </a>
            <p>
              {T.license}:{" "}
              {[{ label: s.license, url: s.licenseUrl }, ...(s.links ?? [])].map((l, i) => (
                <span key={l.url}>
                  {i > 0 && ", "}
                  <a href={l.url} className={LINK}>
                    {l.label}
                  </a>
                </span>
              ))}
            </p>
          </div>
          <div>
            <p>
              <b>{T.use}:</b> {s.use[locale]}
            </p>
            <p>
              <b>{T.change}:</b> {s.change[locale]}
            </p>
            {s.terms && (
              <p>
                <b>{T.terms}:</b> {s.terms[locale]}
              </p>
            )}
            {s.id === "wikinews" && <Articles T={T} />}
            {(s.id === "tatoeba" || s.id === "wiktionary") && (
              <Suspense>
                <Opened id={s.id} T={T} />
              </Suspense>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Setiap berita dengan revisi yang dikutip. */
function Articles({ T }: { T: Text }) {
  return (
    <>
      <p>
        <b>{T.news}:</b>
      </p>
      <ul className="mnb-scroll list-disc pl-5" lang="ja" translate="no">
        {DOKKAI_NEWS.map((n) => (
          <li key={n.id} id={`berita-${n.id}`} className="scroll-mt-24">
            <a href={n.source.url} className={LINK}>
              {n.title}
            </a>{" "}
            ({n.date})
          </li>
        ))}
      </ul>
    </>
  );
}

/** Kalimat atau asal-usul yang sedang dibuka siswa saat menekan tautan sumber (SourceLink), langsung ke halaman aslinya. */
function Opened({ id, T }: { id: "tatoeba" | "wiktionary"; T: Text }) {
  const params = useSearchParams();
  const links: [label: string, url: string][] =
    id === "tatoeba"
      ? [...(params.get("kalimat") ?? "").matchAll(/(?:^|,)(\d{1,12})(?=,|$)/g)].map(([, n]) => [`#${n}`, `https://tatoeba.org/sentences/show/${n}`])
      : [...(params.get("kanji") ?? "").matchAll(/(?:^|,)(\p{Script=Han})\.(\d{1,12})(?=,|$)/gu)].map(([, c, rev]) => [`${c} (${rev})`, `https://en.wiktionary.org/w/index.php?title=${encodeURIComponent(c)}&oldid=${rev}`]);
  if (!links.length) return null;
  return (
    <p data-testid={`source-opened-${id}`}>
      <b>{id === "tatoeba" ? T.sentence : T.origin}:</b>{" "}
      {links.map(([label, url], i): ReactNode => (
        <span key={url}>
          {i > 0 && ", "}
          <a href={url} className={LINK}>
            {label}
          </a>
        </span>
      ))}
    </p>
  );
}
