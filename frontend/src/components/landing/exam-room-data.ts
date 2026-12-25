import type { JlptCategory } from "@/components/course/jlpt-text";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import { practiceStartHref } from "@/lib/practice-links";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";

/** Urutan baris di diagram. radar = urutan sudut segi lima searah jarum jam dari atas. */
export const SKILLS: { key: JlptCategory; ja: string }[] = [
  { key: "kanji", ja: "漢字" },
  { key: "vocabulary", ja: "語彙" },
  { key: "grammar", ja: "文法" },
  { key: "reading", ja: "読解" },
  { key: "listening", ja: "聴解" },
];
export const RADAR: JlptCategory[] = ["vocabulary", "grammar", "reading", "listening", "kanji"];
export const skillJa = (key: JlptCategory) => SKILLS.find((s) => s.key === key)!.ja;

/** Nama Jepang tiap tipe soal, dipakai di kaca pembesar. Kunci = Question.question_type. */
const TYPE_JA: Record<string, string> = {
  kanji_reading: "漢字読み", orthography: "表記", context: "文脈規定", paraphrase: "言い換え", usage: "用法", fill_blank: "文法形式",
  sentence_order: "文の組み立て", text_grammar: "文章の文法", comprehension: "内容理解", integrated: "統合理解", info_retrieval: "情報検索",
  listening_task: "課題理解", listening_point: "ポイント理解", listening_summary: "概要理解", quick_response: "即時応答", listening_integrated: "統合理解",
};

export type Weak = { cat: JlptCategory; ja: string; n: number };
export type ExamReport = {
  /** Persentase benar per kemampuan, null = tidak diuji. */
  score: Record<JlptCategory, number | null>;
  /** Titik per kemampuan, true = salah. Kesalahan terbesar dikelompokkan supaya bisa disorot. */
  dots: Record<JlptCategory, boolean[]>;
  /** Letak kesalahan yang disorot kaca pembesar. */
  focus: { cat: JlptCategory; from: number; n: number } | null;
  weak: Weak[];
  review: SessionItem | null;
  weakest: JlptCategory;
};

const wrong = (i: SessionItem) => !i.answer?.is_correct;

/** Laporan dari simulasi selesai milik siswa. Tidak ada angka yang ditebak: semuanya dihitung dari jawabannya. */
export function reportOf(s: PracticeSession): ExamReport {
  const score = {} as ExamReport["score"];
  const dots = {} as ExamReport["dots"];
  const groups = new Map<string, { cat: JlptCategory; ja: string; items: SessionItem[] }>();
  for (const { key, ja } of SKILLS) {
    const items = s.items.filter((i) => i.category === key);
    score[key] = items.length ? Math.round((items.filter((i) => !wrong(i)).length / items.length) * 100) : null;
    for (const i of items.filter(wrong)) {
      const name = (i.question_type && TYPE_JA[i.question_type]) || ja;
      const id = `${key}:${name}`;
      const g = groups.get(id) ?? { cat: key, ja: name, items: [] };
      g.items.push(i);
      groups.set(id, g);
    }
  }
  const sorted = [...groups.values()].sort((a, b) => b.items.length - a.items.length);
  const top = sorted[0];
  let focus: ExamReport["focus"] = null;
  for (const { key } of SKILLS) {
    const items = s.items.filter((i) => i.category === key);
    if (top?.cat !== key) {
      dots[key] = items.map(wrong);
      continue;
    }
    // Kesalahan yang sejenis berdampingan, mulai dari tempat kesalahan pertamanya
    const same = new Set(top.items.map((i) => i.question_id));
    const rest = items.filter((i) => !same.has(i.question_id));
    const from = Math.min(items.findIndex((i) => same.has(i.question_id)), rest.length);
    dots[key] = [...rest.slice(0, from).map(wrong), ...top.items.map(() => true), ...rest.slice(from).map(wrong)];
    focus = { cat: key, from, n: top.items.length };
  }
  const tested = SKILLS.filter((x) => score[x.key] !== null).sort((a, b) => score[a.key]! - score[b.key]!);
  const known = sorted.flatMap((g) => g.items).filter((i) => i.answer?.correct_option_id);
  return {
    score,
    dots,
    focus,
    weak: sorted.map((g) => ({ cat: g.cat, ja: g.ja, n: g.items.length })),
    review: known.find((i) => top.items.includes(i) && i.explanation) ?? known[0] ?? null,
    weakest: top?.cat ?? tested[0]?.key ?? "vocabulary",
  };
}

/** Contoh untuk pengunjung dan siswa yang belum punya hasil, selalu ditandai "Contoh hasil". 50 soal, 10 per kemampuan. */
const row = (...at: number[]) => Array.from({ length: 10 }, (_, i) => at.includes(i + 1));
export const EXAMPLE: ExamReport = {
  score: { kanji: 80, vocabulary: 80, grammar: 50, reading: 70, listening: 60 },
  dots: { kanji: row(4, 9), vocabulary: row(3, 8), grammar: row(3, 4, 5, 6, 9), reading: row(4, 6, 7), listening: row(3, 4, 5, 9) },
  focus: { cat: "grammar", from: 2, n: 4 },
  weak: [{ cat: "grammar", ja: "～ないで", n: 4 }, { cat: "listening", ja: "乗り換え", n: 3 }, { cat: "reading", ja: "お知らせ", n: 2 }],
  review: null,
  weakest: "grammar",
};

/** Kalimat soal dibagi di tempat jawabannya. mark = jawaban yang dilingkari, null = soal tidak punya bagian kosong. */
export function solved(item: SessionItem) {
  const answer = item.options.find((o) => o.id === item.answer?.correct_option_id)?.text_ja ?? "";
  const picked = item.options.find((o) => o.id === item.answer?.selected_option_id)?.text_ja ?? null;
  const m = /[（(][\s　]*[）)]|[＿_]{2,}/.exec(item.stem_ja);
  if (!m || !answer) return { before: item.stem_ja, mark: null, after: "", answer, picked };
  const before = item.stem_ja.slice(0, m.index).split("\n").at(-1)!;
  return { before: before.length > 40 ? `…${before.slice(-40)}` : before, mark: answer, after: item.stem_ja.slice(m.index + m[0].length).split("\n")[0], answer, picked };
}

const JFT_CLASS: Record<JlptCategory, string> = { kanji: "kanji", vocabulary: "vocabulary", grammar: "grammar", reading: "reading", listening: "choukai" };
/** Pelajaran dan latihan untuk kemampuan yang paling lemah. */
export function nextSteps(cat: JlptCategory, exam: "jlpt" | "jft", level: number) {
  if (exam === "jft") {
    const drill = { kanji: "/kanji/practice?level=jft", vocabulary: "/course/jft/vocabulary", grammar: "/grammar/practice?level=jft", reading: "/practice/reading/class?level=jft", listening: "/practice/choukai/practice?level=jft" };
    return [cat === "listening" ? "/practice/choukai/learning" : `/course/jft/${JFT_CLASS[cat]}`, drill[cat]];
  }
  return {
    kanji: [`/kanji/learn?level=${level}`, `/kanji/practice?level=${level}`],
    vocabulary: [`/library/vocabulary?tab=jlpt&level=${level}`, practiceStartHref("learning", { category: "vocabulary", level })],
    grammar: [`/grammar/learn?level=${level}`, `/grammar/practice?level=${level}`],
    reading: ["/practice/reading/library", `/practice/reading/class?level=${level}`],
    listening: [`/course/jlpt/choukai?level=${level}`, `/practice/choukai/practice?level=${level}`],
  }[cat];
}

const id = {
  video: "Video animasi Smart Exam Room dengan suara",
  poster: "Lambang MANABI, daun putih yang tumbuh dari buku terbuka, dengan tulisan Sekarang giliranmu",
  play: "Putar video dengan suara",
  mute: "Matikan suara",
  unmute: "Nyalakan suara",
  full: "Layar penuh",
  exitFull: "Keluar dari layar penuh",
  failed: "Video belum bisa diputar. Coba lagi nanti.",
  enter: "Masuk Smart Exam Room",
  panel: "Yang kamu lihat setelah simulasi",
  example: "Contoh hasil",
  date: "Simulasi {date}",
  analytics: "Analitik Ujian",
  weak: "Analisis Titik Lemah",
  review: "Pembahasan Ujian",
  next: "Rekomendasi Belajar",
  skill: { kanji: "Kanji", vocabulary: "Kotoba", grammar: "Bunpou", reading: "Dokkai", listening: "Choukai" } as Record<JlptCategory, string>,
  untested: "belum diuji",
  times: "{n} kali salah",
  wrong: "{n} salah",
  then: "Berikutnya",
  perfect: ["全問正解", "Semua benar"],
  noWrong: "Tidak ada jawaban yang salah di simulasi ini.",
  question: "Soal {n}, {part}",
  clue: ["Petunjuk:", "karena berbahaya"],
  answer: ["Jawaban:", "jangan disentuh"],
  picked: ["Pilihanmu", "justru berarti “silakan sentuh”."],
  blank: "Belum dijawab.",
  alt: "Kata あぶないですから menjadi petunjuk untuk jawaban さわらないで yang dilingkari merah.",
  steps: [["Hari ini", "Pola ～ないで"], ["Besok", "10 soal"], ["Minggu", "Simulasi lagi"]],
};
type Text = typeof id;
const en: Text = {
  video: "Animated Smart Exam Room video with sound, in Indonesian",
  poster: "The MANABI emblem, a white leaf growing from an open book, with the words Sekarang giliranmu (now it's your turn)",
  play: "Play the video with sound",
  mute: "Mute",
  unmute: "Unmute",
  full: "Full screen",
  exitFull: "Exit full screen",
  failed: "The video can't be played right now. Please try again later.",
  enter: "Enter Smart Exam Room",
  panel: "What you see after a simulation",
  example: "Sample result",
  date: "Simulation, {date}",
  analytics: "Analytics",
  weak: "Weak Point Analysis",
  review: "Exam Explanation",
  next: "Study Recommendations",
  skill: { kanji: "Kanji", vocabulary: "Vocabulary", grammar: "Grammar", reading: "Reading", listening: "Listening" },
  untested: "not tested",
  times: "Missed {n}×",
  wrong: "{n} missed",
  then: "Next up",
  perfect: ["全問正解", "All correct"],
  noWrong: "There are no wrong answers in this simulation.",
  question: "Question {n}, {part}",
  clue: ["Clue:", "it is dangerous"],
  answer: ["Answer:", "don't touch"],
  picked: ["Your choice", "means “please touch”."],
  blank: "Not answered.",
  alt: "The words あぶないですから are the clue to the answer さわらないで, circled in red.",
  steps: [["Today", "～ないで"], ["Tomorrow", "10 questions"], ["Sunday", "Try again"]],
};
const ja: Text = {
  video: "Smart Exam Roomの音声つきアニメーション動画（インドネシア語）",
  poster: "和紙の上のMANABIのロゴ。開いた本から育つ白い葉と「Sekarang giliranmu（次はあなたの番）」の文字",
  play: "動画を音声つきで再生",
  mute: "音声を消す",
  unmute: "音声を出す",
  full: "全画面",
  exitFull: "全画面を終わる",
  failed: "動画を再生できません。しばらくしてからもう一度お試しください。",
  enter: "Smart Exam Roomに入る",
  panel: "模擬試験のあとに見られる内容",
  example: "結果の例",
  date: "{date}の模擬試験",
  analytics: "試験の分析",
  weak: "弱点の分析",
  review: "試験の解説",
  next: "おすすめの学習",
  skill: { kanji: "", vocabulary: "", grammar: "", reading: "", listening: "" },
  untested: "未実施",
  times: "{n}回まちがい",
  wrong: "{n}問",
  then: "次に多いもの",
  perfect: ["全問正解", "すばらしい"],
  noWrong: "この模擬試験では、まちがいがありませんでした。",
  question: "問{n} {part}",
  clue: ["ヒント：", "あぶないから"],
  answer: ["答え：", "さわってはいけない"],
  picked: ["あなたの答え", "は「どうぞ」という意味です。"],
  blank: "未回答です。",
  alt: "「あぶないですから」がヒントになり、答えの「さわらないで」が赤い丸で囲まれています。",
  steps: [["今日", "～ないでの文型"], ["明日", "10問"], ["日曜日", "模擬試験"]],
};
export const EXAM_ROOM_TEXT: Record<AuthLocale, Text> = { id, en, ja };
export type ExamRoomText = Text;
