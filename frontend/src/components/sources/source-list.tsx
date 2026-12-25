"use client";

import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";

/** Isi pihak lain yang tampil di beranda dan pelajaran: nama, tautan, lisensi, dan perubahan yang dibuat MANABI. */
const CC = "https://creativecommons.org/licenses/";
const PHOTO = "https://pd12m.s3.us-west-2.amazonaws.com/images/";
type Local = Record<AuthLocale, string>;
/** terms = kewajiban lisensi yang harus diteruskan ke pembaca. links = lisensi lain yang ikut berlaku. */
type Source = { name: string; ja?: boolean; url: string; license: string; licenseUrl: string; links?: { label: string; url: string }[]; use: Local; change: Local; terms?: Local };
const SOURCES: Source[] = [
  {
    name: "KanjiVG © Ulrich Apel",
    url: "https://kanjivg.tagaini.net/",
    license: "CC BY-SA 3.0",
    licenseUrl: `${CC}by-sa/3.0/`,
    use: { id: "Urutan goresan kanji dan kana.", en: "Stroke order of kanji and kana.", ja: "漢字とかなの書き順。" },
    change: { id: "Goresannya dibuat bergerak, dan di Kanji Master Class akar kanjinya diberi warna. Di Introduce to Japanese, angka koordinat hurufnya dibulatkan.", en: "The strokes are animated, and Kanji Master Class colours the root of each kanji. In Introduce to Japanese, the coordinates of the kana are rounded.", ja: "書き順を動かして表示し、Kanji Master Classでは漢字の部分に色を付けています。Introduce to Japaneseでは、かなの座標を丸めています。" },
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
const VOICEVOX_LINKS = [
  { label: "VOICEVOX", url: "https://voicevox.hiroshiba.jp/term/" },
  { label: "VOICEVOX ENGINE (LGPL v3)", url: "https://github.com/VOICEVOX/voicevox_engine/blob/master/LICENSE" },
];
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
      id: "Suara laki-laki bahasa Jepang: percakapan dan latihan Choukai Master Class, huruf dan kata di Introduce to Japanese, pelajaran di Smart Classroom, dan bacaan.",
      en: "Male Japanese voice: conversations and exercises in Choukai Master Class, letters and words in Introduce to Japanese, Smart Classroom lessons, and reading aloud.",
      ja: "日本語の男性の声。Choukai Master Classの会話と練習、Introduce to Japaneseの文字と言葉、Smart Classroomの授業、読み上げに使っています。",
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
    name: "VOICEVOX:冥鳴ひまり",
    ja: true,
    url: "https://www.meimeihimari.com/terms-of-use",
    license: "冥鳴ひまり",
    licenseUrl: "https://www.meimeihimari.com/terms-of-use",
    links: VOICEVOX_LINKS,
    use: {
      id: "Suara perempuan bahasa Jepang: percakapan dan latihan Choukai Master Class, salam dan kata di Introduce to Japanese, dan pilihan suara perempuan di pelajaran.",
      en: "Female Japanese voice: conversations and exercises in Choukai Master Class, greetings and words in Introduce to Japanese, and the female voice option in lessons.",
      ja: "日本語の女性の声。Choukai Master Classの会話と練習、Introduce to Japaneseのあいさつと言葉、授業で選べる女性の声に使っています。",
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
    name: "Supertonic 3 © 2026 Supertone Inc.",
    url: "https://huggingface.co/Supertone/supertonic-3",
    license: "BigScience Open RAIL-M",
    licenseUrl: "https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE",
    links: [{ label: "Supertonic (MIT)", url: "https://github.com/supertone-inc/supertonic/blob/main/LICENSE" }],
    use: {
      id: "Berita di beranda, suara penjelasan selain bahasa Jepang, misalnya bahasa Indonesia dan Inggris, dan sulih suara video Sensei.",
      en: "The news on the home page, explanations in languages other than Japanese, such as Indonesian and English, and the dubbing of Sensei videos.",
      ja: "トップページのニュース、インドネシア語や英語など日本語以外の説明の音声、Senseiの動画の吹き替え。",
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
type Text = { title: string; body: string; use: string; change: string; license: string; terms: string; voices: string; voicesBody: string; sensei: string };
const TEXT: Record<AuthLocale, Text> = {
  id: { title: "Sumber & Lisensi", body: "Sebagian isi MANABI berasal dari karya terbuka. Terima kasih kepada semua pembuatnya.", use: "Dipakai untuk", change: "Perubahan", license: "Lisensi", terms: "Ketentuan", voices: "Suara", voicesBody: "Semua suara berikut dibuat mesin, bukan rekaman orang. Percakapan dan gambar di Choukai Master Class dibuat MANABI, dan levelnya adalah perkiraan. Nama dan ketentuannya ditulis sesuai permintaan pemiliknya.", sensei: "Video dan suara Sensei dibuat dengan bantuan AI." },
  en: { title: "Sources & Licences", body: "Some of what you see in MANABI comes from open works. Thank you to everyone who made them.", use: "Used for", change: "Changes", license: "Licence", terms: "Terms", voices: "Voices and sound", voicesBody: "All of these voices are machine-generated, not recorded by a person. MANABI made the conversations and drawings in Choukai Master Class, and their levels are estimates. Names and terms are shown as their owners require.", sensei: "Sensei videos and the Sensei voice are made with the help of AI." },
  ja: { title: "出典とライセンス", body: "MANABIの一部は、公開されている作品を利用しています。作者の皆さまに感謝します。", use: "用途", change: "変更点", license: "ライセンス", terms: "利用条件", voices: "音声", voicesBody: "次の音声はすべて機械で作成したもので、人の録音ではありません。Choukai Master Classの会話と絵はMANABIが作り、レベルは目安です。名前と条件は、権利者の規約に沿って表示しています。", sensei: "Senseiの動画と声は、AIの助けを借りて作っています。" },
};

export function SourceList() {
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
        <li key={s.url} className="grid gap-x-8 gap-y-1 border-b py-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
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
          </div>
        </li>
      ))}
    </ul>
  );
}
