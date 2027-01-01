import type { AuthLocale } from "@/lib/i18n/auth-i18n";

/** Teks halaman /promo dan panel "Lihat semua" di beranda (docs/243). Urutan baris compare, exams, dan classes sama dengan offers-page.tsx. */
const id = {
  all: { title: "Lihat semua promo dan paket", body: "8 program dan 3 paket di satu halaman, lengkap dengan isi dan harganya.", go: "Lihat semua" },
  title: ["Promo dan paket", "program MANABI"],
  body: "Ambil satu kelas, fokus ke ujian, atau gabungkan semuanya. Isi dan harganya bisa dibandingkan di satu halaman ini.",
  filter: { label: "Tampilkan", all: "Semua", packages: "Paket", exams: "Persiapan ujian", classes: "Kelas" },
  main: { tag: "Paket utama", body: "Enam kelas dan satu persiapan ujian dalam satu pembelian.", or: "atau", price: "Harga paket", go: "Ambil paket ini" },
  packages: "Tiga pilihan paket",
  compare: {
    title: "Bandingkan isinya",
    body: "Supaya kamu tidak membayar yang tidak kamu perlukan.",
    what: "Isi paket",
    yes: "Termasuk",
    no: "Tidak termasuk",
    one: "Satu kelas",
    every: "Semua kelas",
    rows: ["Kelas yang terbuka", "Persiapan JLPT atau JFT", "Video Sensei dan papannya", "Latihan dari setiap materi", "Simulasi dengan waktu berjalan", "Analisis bagian yang perlu diulang", "Catatan dan daftar kata"],
  },
  exams: {
    title: "Persiapan ujian",
    body: "Pilih ujian yang kamu tuju.",
    go: "Ambil program",
    list: [
      { body: "Latihan per bagian, choukai dengan naskah, analisis hasil.", tags: ["Latihan per bagian", "Simulasi berwaktu"] },
      { body: "60 pertemuan menurut empat bagian ujiannya.", tags: ["60 pertemuan"] },
    ],
    simulations: "{n} simulasi",
  },
  classes: {
    title: "Kelas",
    body: "Setiap kelas bisa diambil sendiri. Dua materi pertama di setiap level terbuka untuk dicoba.",
    go: "Ambil kelas",
    list: [
      ["101 pelajaran", "Huruf dan percakapan pertama, dari nol."],
      ["N5 sampai N1", "Sepuluh kata per pertemuan, menurut level."],
      ["N5 sampai N1", "Cara tulis, cara baca, dan asal-usulnya."],
      ["505 pola", "Satu pola satu papan, dengan penjelasan Sensei."],
      ["Dengan furigana", "Dari kalimat pendek sampai berita asli."],
      ["Dengan naskah", "Mendengar dan menjawab percakapan harian."],
    ],
  },
  how: {
    title: "Cara mengambil program",
    body: "Empat langkah, dari memilih sampai masuk kelas.",
    list: [
      ["Pilih program", "Satu kelas, ujian, atau paket."],
      ["Buat akun", "Nama dan email sudah cukup."],
      ["Bayar", "Cara pembayaran segera diumumkan."],
      ["Mulai belajar", "Kelasmu langsung terbuka."],
    ],
  },
  close: { title: "Masih ragu?", body: "Masuk ke kelas contoh dulu, tanpa akun. Kembali ke sini kalau sudah cocok.", ask: "Tanya Manabi Sensei" },
};

export type OffersText = typeof id;

const en: OffersText = {
  all: { title: "See all offers and packages", body: "8 programs and 3 packages on one page, with what is inside and the prices.", go: "See all" },
  title: ["Offers and packages", "from MANABI"],
  body: "Take one class, focus on the exam, or combine everything. Compare what is inside and the prices on this one page.",
  filter: { label: "Show", all: "All", packages: "Packages", exams: "Exam prep", classes: "Classes" },
  main: { tag: "Main package", body: "Six classes and one exam preparation in a single purchase.", or: "or", price: "Package price", go: "Get this package" },
  packages: "Three packages to choose from",
  compare: {
    title: "Compare what is inside",
    body: "So you don't pay for what you don't need.",
    what: "What is inside",
    yes: "Included",
    no: "Not included",
    one: "One class",
    every: "Every class",
    rows: ["Classes you can open", "JLPT or JFT preparation", "Sensei videos and boards", "Practice for every lesson", "Simulations against the clock", "Analysis of what to review", "Notes and word lists"],
  },
  exams: {
    title: "Exam preparation",
    body: "Pick the exam you are aiming for.",
    go: "Get program",
    list: [
      { body: "Practice by section, listening with scripts, result analysis.", tags: ["Practice by section", "Timed simulations"] },
      { body: "60 lessons arranged by the four exam sections.", tags: ["60 lessons"] },
    ],
    simulations: "{n} simulations",
  },
  classes: {
    title: "Classes",
    body: "Each class can be taken on its own. The first two lessons of every level are open to try.",
    go: "Get class",
    list: [
      ["101 lessons", "First letters and conversations, from zero."],
      ["N5 to N1", "Ten words per lesson, by level."],
      ["N5 to N1", "How to write, read, and where it comes from."],
      ["505 patterns", "One pattern, one board, explained by Sensei."],
      ["With furigana", "From short sentences to real news."],
      ["With scripts", "Listen and respond to daily conversations."],
    ],
  },
  how: {
    title: "How to get a program",
    body: "Four steps, from choosing to entering class.",
    list: [
      ["Choose a program", "One class, an exam, or a package."],
      ["Create an account", "A name and an email are enough."],
      ["Pay", "Payment methods to be announced soon."],
      ["Start learning", "Your class opens right away."],
    ],
  },
  close: { title: "Still not sure?", body: "Enter a sample class first, no account needed. Come back here once it feels right.", ask: "Ask Manabi Sensei" },
};

const ja: OffersText = {
  all: { title: "すべてのパックと料金を見る", body: "8つのプログラムと3つのパックの内容と料金を、一つのページで比べられます。", go: "すべて見る" },
  title: ["MANABIの", "プログラムとパック"],
  body: "一つのクラスだけ、試験だけ、または全部いっしょに。内容と料金をこのページで比べられます。",
  filter: { label: "表示", all: "すべて", packages: "パック", exams: "試験対策", classes: "クラス" },
  main: { tag: "おすすめのパック", body: "六つのクラスと一つの試験対策を、一度の購入で。", or: "または", price: "パックの料金", go: "このパックに申し込む" },
  packages: "三つのパック",
  compare: {
    title: "内容を比べる",
    body: "必要なものだけを選べます。",
    what: "内容",
    yes: "含まれます",
    no: "含まれません",
    one: "一つ",
    every: "すべて",
    rows: ["受けられるクラス", "JLPTまたはJFTの試験対策", "先生の動画と黒板", "授業ごとの練習", "時間を計る模擬試験", "復習する部分の分析", "ノートと単語リスト"],
  },
  exams: {
    title: "試験対策",
    body: "目指す試験を選びましょう。",
    go: "申し込む",
    list: [
      { body: "部分ごとの練習、スクリプトつきの聴解、結果の分析。", tags: ["部分ごとの練習", "時間つきの模擬試験"] },
      { body: "試験の四つの部分に沿った60回の授業。", tags: ["全60回"] },
    ],
    simulations: "模擬試験{n}回分",
  },
  classes: {
    title: "クラス",
    body: "どのクラスも一つだけ受けられます。各レベルの最初の二つの授業は、だれでも試せます。",
    go: "申し込む",
    list: [
      ["全101回", "文字と最初の会話を、ゼロから。"],
      ["N5からN1", "一回に十の言葉を、レベル別に。"],
      ["N5からN1", "書き方、読み方、字源まで。"],
      ["505文型", "一つの文型に一枚の黒板と先生の説明。"],
      ["ふりがなつき", "短い文から本物のニュースまで。"],
      ["スクリプトつき", "毎日の会話を聞いて、答えます。"],
    ],
  },
  how: {
    title: "申し込みの流れ",
    body: "選んでから教室に入るまで、四つのステップです。",
    list: [
      ["プログラムを選ぶ", "クラス、試験、またはパック。"],
      ["アカウントを作る", "名前とメールだけで作れます。"],
      ["支払う", "支払い方法は近日公開します。"],
      ["学び始める", "すぐに教室が開きます。"],
    ],
  },
  close: { title: "まだ迷っていますか？", body: "まずは体験クラスへどうぞ。アカウントはいりません。気に入ったら、ここに戻ってきてください。", ask: "マナビ先生に聞く" },
};

export const OFFERS_TEXT: Record<AuthLocale, OffersText> = { id, en, ja };
