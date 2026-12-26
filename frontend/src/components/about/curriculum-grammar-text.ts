/** Teks penjelasan buku 文法 N4 dan N3 (docs/144, docs/146). Judul pola dan isi bukunya tetap bahasa Indonesia dan Jepang seperti bukunya. */
import type { AuthLocale } from "@/lib/i18n/auth-i18n";

const id = {
  title: "Tata bahasa N4",
  ja: "文法 N4",
  lead: "Buku ini membahas satu pola per pelajaran, dari alasan memakainya sampai cara menjawab soalnya. Semuanya disusun untuk 12 minggu belajar.",
  coverAlt: "Sampul buku 文法 N4, jembatan merah di atas sungai",
  start: "Buka pola 1",
  facts: { patterns: "pola kalimat", weeks: "minggu, 60 pertemuan", questions: "soal latihan bergaya JLPT N4", volumes: "jilid" },
  mapTitle: "Dua belas minggu, empat jilid",
  mapLead: "Tekan satu minggu untuk melihat polanya. Setiap pola bisa langsung dibuka.",
  bookLanguage: "",
  stageAims: { 1: "Memberi alasan, kemampuan, pengalaman, dan aturan", 2: "Rencana, tahap kegiatan, dan keadaan", 3: "Perandaian, dugaan, memberi dan menerima, pasif", 4: "Bahasa hormat, kalimat panjang, dan simulasi" },
  range: "{n} pola, nomor {a} sampai {b}",
  workshop: "Bengkel",
  gate: "Gerbang",
  howTitle: "Satu pola, lima langkah",
  howLead: "Langkahnya sama dengan Smart Classroom, jadi kamu bisa berpindah dari buku ke kelas tanpa bingung.",
  steps: [
    ["Tujuan", "Apa yang bisa kamu sampaikan setelah pola ini, dengan kalimat pembuka yang bisa didengar."],
    ["Bentuk", "Cara menyusunnya, tabel perubahan kata, dan kesalahan yang sering terjadi."],
    ["Situasi", "Percakapan sehari-hari, nuansa, dan bedanya dengan pola yang mirip."],
    ["Coba", "Sepuluh soal bergaya JLPT N4, dengan trik dan alasan jawabannya."],
    ["Rangkum", "Inti polanya dalam beberapa baris, lalu jadwal mengulang."],
  ],
  note: "Level setiap pola adalah perkiraan. JLPT tidak menerbitkan daftar resmi. Soalnya buatan MANABI, bukan soal ujian yang asli.",
  endTitle: "Isi lengkap ada di bukunya",
  endBody: "Buku cetak dan versi di halaman ini adalah buku yang sama. Kode QR di setiap pola membuka pola yang sama di sini, lengkap dengan suara.",
  contents: "Buka daftar pola",
  program: "Lihat kelas grammar",
};
export type CurriculumGrammarText = typeof id;

const en: CurriculumGrammarText = {
  title: "N4 grammar",
  ja: "文法 N4",
  lead: "This book covers one pattern per lesson, from the reason to use it to the way to answer exam questions about it. It is planned for 12 weeks of study.",
  coverAlt: "Cover of the book 文法 N4, a red bridge over a river",
  start: "Open pattern 1",
  facts: { patterns: "sentence patterns", weeks: "weeks, 60 sessions", questions: "practice questions in the JLPT N4 style", volumes: "volumes" },
  mapTitle: "Twelve weeks, four volumes",
  mapLead: "Press a week to see its patterns. Every pattern can be opened directly.",
  bookLanguage: "The book itself is written in Indonesian and Japanese.",
  stageAims: { 1: "Reasons, ability, experience, and rules", 2: "Plans, stages of an action, and states", 3: "Conditions, guesses, giving and receiving, passive", 4: "Polite language, long sentences, and mock tests" },
  range: "{n} patterns, numbers {a} to {b}",
  workshop: "Workshop",
  gate: "Gate",
  howTitle: "One pattern, five steps",
  howLead: "The steps are the same as in the Smart Classroom, so you can move from the book to the class with ease.",
  steps: [
    ["Goal", "What you can say after this pattern, with opening sentences you can listen to."],
    ["Form", "How to build it, tables of word changes, and common mistakes."],
    ["Situation", "Everyday conversation, nuance, and how it differs from similar patterns."],
    ["Practice", "Ten questions in the JLPT N4 style, with tricks and the reason for each answer."],
    ["Summary", "The core of the pattern in a few lines, then a review schedule."],
  ],
  note: "The level of each pattern is an estimate. JLPT does not publish an official list. The questions are written by MANABI and are not real exam questions.",
  endTitle: "The full content is in the book",
  endBody: "The printed book and the version on this page are the same book. The QR code on each pattern opens the same pattern here, with audio.",
  contents: "Open the pattern list",
  program: "See the grammar class",
};

const ja: CurriculumGrammarText = {
  title: "N4の文法",
  ja: "文法 N4",
  lead: "一つの課で一つの文型を、使う理由から問題の解き方まで学びます。12週間で終わるように組んであります。",
  coverAlt: "教科書『文法 N4』の表紙。川にかかる赤い橋",
  start: "文型1を開く",
  facts: { patterns: "文型", weeks: "週間、60回の授業", questions: "JLPT N4形式の練習問題", volumes: "巻" },
  mapTitle: "12週間、全4巻",
  mapLead: "週を押すと文型が見えます。どの文型からでも開けます。",
  bookLanguage: "教科書の本文はインドネシア語と日本語です。",
  stageAims: { 1: "理由、能力、経験、規則", 2: "予定、動作の段階、状態", 3: "条件、推量、やりもらい、受身", 4: "敬語、長い文、模擬試験" },
  range: "文型{n}個、{a}番から{b}番",
  workshop: "工房",
  gate: "関門",
  howTitle: "一つの文型、五つのステップ",
  howLead: "Smart Classroomと同じ順番なので、教科書から教室へそのまま進めます。",
  steps: [
    ["めあて", "この文型で何が言えるかを、音声つきの文で確かめます。"],
    ["形", "作り方、活用の表、よくあるまちがいを学びます。"],
    ["場面", "日常の会話、ニュアンス、似ている文型との違いを見ます。"],
    ["練習", "JLPT N4形式の問題が10問。コツと答えの理由もあります。"],
    ["まとめ", "要点を数行で振り返り、復習の予定を立てます。"],
  ],
  note: "文型のレベルは目安です。JLPTは公式の一覧を出していません。問題はMANABIが作ったもので、実際の試験問題ではありません。",
  endTitle: "くわしい内容は教科書に",
  endBody: "印刷版とこのページの内容は同じです。各文型のQRコードから、音声つきの同じ文型が開きます。",
  contents: "文型の一覧を開く",
  program: "文法クラスを見る",
};

const n4: Record<AuthLocale, CurriculumGrammarText> = { id, en, ja };

/** Kalimat yang memuat level, jumlah minggu, atau isi bukunya. Selebihnya sama dengan buku N4. */
const n3: Record<AuthLocale, CurriculumGrammarText> = {
  id: {
    ...id,
    title: "Tata bahasa N3",
    ja: "文法 N3",
    lead: "Buku ini melanjutkan buku N4. Satu pola per pelajaran, dari alasan memakainya sampai cara menjawab soalnya, untuk 15 minggu belajar.",
    coverAlt: "Sampul buku 文法 N3, siswa mendayung perahu di bawah bulan",
    facts: { patterns: "pola kalimat", weeks: "minggu, 75 pertemuan", questions: "soal latihan bergaya JLPT N3", volumes: "jilid" },
    mapTitle: "Lima belas minggu, empat jilid",
    stageAims: { 1: "Alasan, waktu, sudut pandang, dan perbandingan", 2: "Kesimpulan, dugaan, perandaian, dan nasihat", 3: "Akhiran kata, perubahan, acara, dan perasaan", 4: "Bahasa pengumuman, menulis pendapat, dan simulasi" },
    steps: id.steps.map(([a, b]) => [a, b.replace("N4", "N3")]),
  },
  en: {
    ...en,
    title: "N3 grammar",
    ja: "文法 N3",
    lead: "This book continues from the N4 book. One pattern per lesson, from the reason to use it to the way to answer exam questions about it, for 15 weeks of study.",
    coverAlt: "Cover of the book 文法 N3, a student rowing a boat under the moon",
    facts: { patterns: "sentence patterns", weeks: "weeks, 75 sessions", questions: "practice questions in the JLPT N3 style", volumes: "volumes" },
    mapTitle: "Fifteen weeks, four volumes",
    stageAims: { 1: "Reasons, time, points of view, and comparison", 2: "Conclusions, guesses, conditions, and advice", 3: "Word endings, change, events, and feelings", 4: "Language of notices, writing opinions, and mock tests" },
    steps: en.steps.map(([a, b]) => [a, b.replace("N4", "N3")]),
  },
  ja: {
    ...ja,
    title: "N3の文法",
    ja: "文法 N3",
    lead: "N4の教科書の続きです。一つの課で一つの文型を、使う理由から問題の解き方まで学びます。15週間で終わるように組んであります。",
    coverAlt: "教科書『文法 N3』の表紙。月の下で舟をこぐ学生",
    facts: { patterns: "文型", weeks: "週間、75回の授業", questions: "JLPT N3形式の練習問題", volumes: "巻" },
    mapTitle: "15週間、全4巻",
    stageAims: { 1: "理由、時間、立場、比較", 2: "結論、推量、条件、助言", 3: "接尾語、変化、行事、気持ち", 4: "お知らせの言葉、意見文、模擬試験" },
    steps: ja.steps.map(([a, b]) => [a, b.replace("N4", "N3")]),
  },
};

export const CURRICULUM_GRAMMAR_TEXT = { 4: n4, 3: n3 };
