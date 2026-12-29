// Teks dan tujuan tautan chat mengambang マナビ先生 (docs/124). Kunci tautan sama dengan GuideLink di backend/app/ai/site_guide.py.
import { greetingFor } from "@/components/landing/welcome-back";
import {
  DAILY_CONVERSATION_CLASS,
  GRAMMAR_MASTER_CLASS,
  KANJI_MASTER_CLASS,
  READING_MASTER_CLASS,
  VOCABULARY_MASTER_CLASS,
} from "@/lib/brand-assets";
import { PROGRAMS_HREF, COURSE_LABEL_JFT, COURSE_LABEL_JFT_JA, COURSE_LABEL_JLPT, COURSE_LABEL_JLPT_JA } from "@/lib/course-labels";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";

export const GUIDE_HREF = {
  register: "/register",
  login: "/login",
  program: PROGRAMS_HREF,
  intro: "/course/introduce-to-japanese",
  jlpt: "/course/jlpt",
  jft: "/course/jft",
  kanji: "/kanji",
  grammar: "/grammar",
  vocabulary: "/vocabulary",
  reading: "/practice/reading",
  choukai: "/practice/choukai",
  exam: "/exam",
  curriculum: "/about/kurikulum",
  sources: "/sources",
} as const;
type GuideLink = keyof typeof GUIDE_HREF;
export const isGuideLink = (k: string): k is GuideLink => k in GUIDE_HREF;

/**
 * Sapaan di beranda, ditulis user 2026-12-29 (docs/199). Selalu Jepang, jangan diubah tanpa permintaan user.
 * Kalimat pertama mengikuti jam perangkat, batas jamnya sama dengan sapaan setelah login (`greetingFor`).
 */
export const homeGreeting = (hour: number) => [
  `${greetingFor(hour).replace("ございます", "")}。。。！`,
  "元気なの？",
  "これから、一緒に勉強しようや！",
  "何か手伝えることはあるの？",
];

type GuideText = Record<
  "open" | "answerIn" | "subtitleReady" | "noteReady" | "more" | "close" | "closeHello" | "hello" | "subtitle" | "intro" | "placeholder" | "send" | "thinking" | "note" | "pages" | "off" | "failed" | "dayLimit" | "tooFast",
  string
> & { questions: string[]; links: Record<GuideLink, string> };

const SAME = {
  intro: "Introduce to Japanese",
  kanji: KANJI_MASTER_CLASS,
  grammar: GRAMMAR_MASTER_CLASS,
  vocabulary: VOCABULARY_MASTER_CLASS,
  reading: READING_MASTER_CLASS,
  choukai: DAILY_CONVERSATION_CLASS,
  exam: "Smart Exam Room",
};

export const GUIDE_TEXT: Record<AuthLocale, GuideText> = {
  id: {
    open: "Tanya Manabi Sensei",
    close: "Tutup chat",
    closeHello: "Tutup sapaan",
    hello: "Ada yang ingin ditanyakan?",
    subtitle: "Manabi Sensei, dijawab AI",
    subtitleReady: "Manabi Sensei, jawaban siap pakai",
    more: "Pertanyaan lain",
    answerIn: "Bahasa jawaban",
    intro: "Halo! Tanyakan apa saja tentang MANABI atau bahasa Jepang.",
    questions: ["Saya pemula, mulai dari mana?", "Bagaimana cara mendaftar?", "Apakah ada biayanya?", "Apa isi simulasi ujiannya?"],
    placeholder: "Tulis pertanyaanmu",
    send: "Kirim",
    thinking: "Sensei sedang menjawab",
    noteReady: "Jawaban di sini sudah disiapkan, bukan dari AI. Jangan menulis kata sandi atau data pribadi.",
    note: "Jawaban AI bisa keliru. Jangan menulis kata sandi atau data pribadi.",
    pages: "Halaman yang membantu",
    off: "Sensei belum bisa menjawab karena AI belum diaktifkan. Coba lagi lain waktu.",
    failed: "Sensei belum bisa menjawab. Coba lagi sebentar lagi.",
    dayLimit: "Batas pertanyaanmu untuk hari ini sudah tercapai. Coba lagi besok.",
    tooFast: "Pertanyaannya terlalu cepat. Tunggu satu menit, lalu coba lagi.",
    links: { ...SAME, register: "Daftar", login: "Masuk", program: "Pilih Program", jlpt: COURSE_LABEL_JLPT, jft: COURSE_LABEL_JFT, curriculum: "Kurikulum MANABI", sources: "Sumber dan lisensi" },
  },
  en: {
    open: "Ask Manabi Sensei",
    close: "Close chat",
    closeHello: "Close greeting",
    hello: "Have a question?",
    subtitle: "Manabi Sensei, answered by AI",
    subtitleReady: "Manabi Sensei, prepared answers",
    more: "More questions",
    answerIn: "Answer in",
    intro: "Hello! Ask me anything about MANABI or Japanese.",
    questions: ["I'm a beginner. Where do I start?", "How do I sign up?", "Does it cost anything?", "What is in the exam simulation?"],
    placeholder: "Write your question",
    send: "Send",
    thinking: "Sensei is answering",
    noteReady: "Answers here are prepared, not from AI. Don't write passwords or personal data.",
    note: "AI answers can be wrong. Don't write passwords or personal data.",
    pages: "Helpful pages",
    off: "Sensei can't answer yet because AI is not switched on. Please try again another time.",
    failed: "Sensei can't answer right now. Please try again shortly.",
    dayLimit: "You've reached today's question limit. Please try again tomorrow.",
    tooFast: "That was a bit fast. Wait a minute, then try again.",
    links: { ...SAME, register: "Sign up", login: "Sign in", program: "Choose a program", jlpt: COURSE_LABEL_JLPT, jft: COURSE_LABEL_JFT, curriculum: "The MANABI Curriculum", sources: "Sources and licences" },
  },
  ja: {
    open: "マナビ先生に聞く",
    close: "チャットを閉じる",
    closeHello: "あいさつを閉じる",
    hello: "質問はありますか？",
    subtitle: "AIがお答えします",
    subtitleReady: "用意した答えをお返しします",
    more: "ほかの質問",
    answerIn: "答えの言語",
    intro: "こんにちは！MANABIのことや日本語のことを、何でも聞いてください。",
    questions: ["初心者です。何から始めますか？", "どうやって登録しますか？", "料金はかかりますか？", "模擬試験の内容は？"],
    placeholder: "質問を書いてください",
    send: "送信",
    thinking: "先生が答えています",
    noteReady: "ここの答えは前もって用意したもので、AIではありません。パスワードや個人情報は書かないでください。",
    note: "AIの答えは間違うことがあります。パスワードや個人情報は書かないでください。",
    pages: "役に立つページ",
    off: "AIがまだ有効になっていないため、先生は答えられません。また後でお試しください。",
    failed: "今は答えられません。少し待ってからもう一度お試しください。",
    dayLimit: "今日の質問回数の上限に達しました。明日もう一度お試しください。",
    tooFast: "質問が早すぎます。1分待ってから、もう一度お試しください。",
    links: { ...SAME, register: "新規登録", login: "ログイン", program: "プログラムを選ぶ", jlpt: COURSE_LABEL_JLPT_JA, jft: COURSE_LABEL_JFT_JA, curriculum: "MANABIのカリキュラム", sources: "出典とライセンス" },
  },
};
