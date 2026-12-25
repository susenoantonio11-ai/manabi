/** Teks latihan per materi (docs/128). Bahasa sederhana, tanpa istilah teknis. */
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { Exam, FormInfo, ServerScope, Source } from "./practice-model";

type F = [name: string, note: string];
type Text = {
  modes: string;
  exams: Record<Exam, string>;
  packageExam: string;
  locked: string;
  lockedTitle: string;
  lockedBody: string;
  lockedOther: string;
  programs: string;
  countQuestion: string;
  countCard: string;
  none: string;
  loading: string;
  failed: string;
  retry: string;
  gathered: Record<ServerScope["kind"], string>;
  gatheredFew: string;
  made: string;
  cardsMade: string;
  origin: string;
  originClose: string;
  origins: Record<"answer" | "option" | "text", Record<ServerScope["kind"], string>>;
  pickAll: string;
  pickOne: string;
  howMany: string;
  howManyCards: string;
  all: string;
  typeIt: string;
  less: string;
  more: string;
  lessOf: string;
  moreOf: string;
  outOf: string;
  outOfLong: string;
  tooMany: string;
  detail: string;
  detailClose: string;
  split: string;
  splitCards: string;
  stock: string;
  stockNone: string;
  from: string;
  sources: Record<Source, string>;
  sourcesCard: Record<Source, string>;
  feedback: string;
  each: string;
  end: string;
  name: string;
  sheet: string;
  total: string;
  totalCard: string;
  first40: string;
  underMinute: string;
  minutes: string;
  start: string;
  startCard: string;
  keep: string;
  keepLocal: string;
  resume: string;
  resumeNote: string;
  emptyTitle: [before: string, after: string];
  emptyBody: string;
  localEmpty: string;
  officialOnly: string;
  officialNote: string;
  add: string;
  numberOf: string;
  numbers: string;
  number: string;
  isRight: string;
  isWrong: string;
  isAnswered: string;
  unanswered: string;
  board: string;
  boardClose: string;
  boardLabel: string;
  finish: string;
  pick: string;
  doIt: string;
  next: string;
  result: string;
  back: string;
  right: string;
  wrong: string;
  wrongCustom: string;
  listen: string;
  playFirst: string;
  playAgain: string;
  stop: string;
  reader: string;
  ask: string;
  noWhy: string;
  scriptLater: string;
  script: string;
  noAudio: string;
  saveFailed: string;
  cardAsk: string;
  cardListen: string;
  flip: string;
  forgot: string;
  remembered: string;
  score: string;
  scoreCard: string;
  left: string;
  keptWrong: string;
  keptCards: string;
  allRight: string;
  stamp: string;
  lookAgain: string;
  open: string;
  redo: string;
  redoCards: string;
  fresh: string;
  examTitle: string;
  examNote: string;
  examOpen: string;
  scores: string;
  scoreLabel: string;
  forms: Record<ServerScope["kind"], Record<string, F>>;
};

const ID: Text = {
  modes: "Jenis latihan", exams: { jlpt: "Soal JLPT", jft: "Soal JFT" }, packageExam: "Soal paket ini",
  locked: "Program lain", lockedTitle: "Materi tidak tersedia untuk program ini", lockedBody: "{e} hanya untuk siswa program {p}. Soal kedua ujian berbeda, jadi kamu cukup mengerjakan soal programmu sendiri.", lockedOther: "Yang bisa kamu kerjakan di materi ini", programs: "Lihat pilihan program",
  countQuestion: "{n} soal", countCard: "{n} kartu", none: "Belum ada", loading: "Menghitung",
  failed: "Soalnya belum bisa dimuat. Periksa internetmu, lalu coba lagi.", retry: "Coba lagi",
  gathered: {
    grammar: "{n} soal tentang pola ini sudah dikumpulkan dari Question Bank.",
    kanji: "{n} soal tentang kanji ini sudah dikumpulkan dari Question Bank.",
    vocabulary: "{n} soal tentang kata ini sudah dikumpulkan dari Question Bank.",
    reading: "{n} soal dari bacaan ini dan bacaan yang memakai kata yang sama.",
    listening: "{n} soal dari percakapan ini dan percakapan yang memakai kata yang sama.",
  },
  gatheredFew: "Baru ada {n} soal tentang materi ini di Question Bank. Soal baru ikut masuk begitu diunggah.",
  made: "{n} soal dibuat dari materi yang sedang kamu pelajari.", cardsMade: "{n} kartu dari materi yang sedang kamu pelajari.",
  origin: "Dari mana soal ini dikumpulkan?", originClose: "Tutup asal soal",
  origins: {
    answer: { grammar: "Pola ini jawabannya", kanji: "Kanji ini yang ditanyakan", vocabulary: "Kata ini yang ditanyakan", reading: "Memakai bacaan ini", listening: "Memakai percakapan ini" },
    option: { grammar: "Pola ini menjadi pilihan yang mengecoh", kanji: "Kanji ini menjadi pilihan yang mengecoh", vocabulary: "Kata ini menjadi pilihan yang mengecoh", reading: "", listening: "" },
    text: { grammar: "Pola ini dipakai di kalimat atau bacaannya", kanji: "", vocabulary: "", reading: "Bacaan lain dengan kata yang sama", listening: "Percakapan lain dengan kata yang sama" },
  },
  pickAll: "Pilih semua", pickOne: "Satu saja", howMany: "Berapa soal?", howManyCards: "Berapa kartu?", all: "Semua, {n}", typeIt: "Isi sendiri",
  less: "Kurangi satu", more: "Tambah satu", lessOf: "Kurangi {f}", moreOf: "Tambah {f}", outOf: "dari {n}", outOfLong: "dari {n} yang tersedia",
  tooMany: "Yang tersedia hanya {n}, jadi dipakai semuanya.", detail: "Atur lebih rinci", detailClose: "Tutup pengaturan rinci",
  split: "Bagi menurut bentuk", splitCards: "Isi kartunya", stock: "{d}, ada {n}", stockNone: "{d}, belum ada",
  from: "Ambil dari", sources: { all: "Semua", new: "Belum pernah dikerjakan", wrong: "Pernah salah" }, sourcesCard: { all: "Semua", new: "Belum pernah dibuka", wrong: "Pernah lupa" },
  feedback: "Pembahasan muncul", each: "Setelah tiap soal", end: "Di akhir latihan", name: "なまえ {n}", sheet: "Susunan soal",
  total: "{n} soal", totalCard: "{n} kartu", first40: "{t}, 40 pertama di atas", underMinute: "Kurang dari 1 menit", minutes: "Sekitar {n} menit",
  start: "Mulai {n} soal", startCard: "Mulai {n} kartu", keep: "Latihan yang belum selesai bisa dilanjutkan nanti.", keepLocal: "Catatan latihan ini disimpan di perangkatmu.",
  resume: "Lanjutkan latihan terakhir", resumeNote: "Sudah {a} dari {n} soal.",
  emptyTitle: ["Belum ada soal ujian tentang ", ""], emptyBody: "Soal akan terkumpul di sini begitu ada di Question Bank. Sambil menunggu, materi ini tetap bisa dilatih dengan cara lain.",
  localEmpty: "Latihan jenis ini belum bisa dibuat dari materi yang sedang dibuka.", officialOnly: "Hanya terlihat oleh akun official", officialNote: "Unggah atau tulis soal, lalu sistem menghubungkannya ke materi ini.", add: "Tambah soal",
  numberOf: "Nomor {n} dari {t}", numbers: "Nomor soal", number: "Nomor {n}", isRight: "benar", isWrong: "belum tepat", isAnswered: "sudah dijawab", unanswered: "Belum dijawab",
  board: "Lihat papan", boardClose: "Tutup papan", boardLabel: "Papan pelajaran", finish: "Akhiri", pick: "Pilih satu jawaban", doIt: "Selesaikan dulu soalnya", next: "Soal berikutnya", result: "Lihat hasil", back: "Kembali ke hasil",
  right: "Benar", wrong: "Belum tepat, jawabannya {a}", wrongCustom: "Belum tepat", listen: "Dengar", playFirst: "Putar suaranya", playAgain: "Putar lagi", stop: "Hentikan",
  reader: "Hiragana, suara, dan terjemahan", ask: "Tanya Manabi Sensei", noWhy: "Penjelasan soal ini belum ditulis.", scriptLater: "Naskahnya muncul setelah kamu menjawab.", script: "Naskah suara", noAudio: "Suara soal ini belum tersedia.",
  saveFailed: "Jawabanmu belum tersimpan. Coba tekan lagi.", cardAsk: "Ingat artinya, lalu balik kartunya.", cardListen: "Dengar dulu, lalu balik kartunya.", flip: "Tekan untuk membalik", forgot: "Masih lupa", remembered: "Sudah ingat",
  score: "{a} dari {n} benar", scoreCard: "{a} dari {n} sudah kamu ingat", left: "{n} nomor belum dijawab. Nilainya dihitung dari semua nomor.",
  keptWrong: "Soal yang salah disimpan di Pernah salah sampai kamu menjawabnya dengan benar.", keptCards: "Kartu yang masih lupa disimpan di Pernah lupa.", allRight: "Semua benar. Kamu siap lanjut ke pelajaran berikutnya.",
  stamp: "Lingkaran merah berarti benar, seperti di sekolah Jepang.", lookAgain: "Lihat lagi sebelum mengulang", open: "Buka soal", redo: "Ulangi {n} yang salah", redoCards: "Ulangi {n} yang lupa", fresh: "Susun latihan baru",
  examTitle: "Mau soal dari semua materi?", examNote: "Soal keseluruhan ada di Persiapan, Smart Exam Room.", examOpen: "Buka Persiapan",
  scores: "Angka di kanan adalah nilai latihan terakhirmu.", scoreLabel: "Nilai latihan terakhir {a} dari {n}",
  forms: {
    grammar: { fill: ["Isi bagian kosong", "Pilih bentuk yang tepat"], order: ["Susun kalimat", "Bagian mana di ★"], passage: ["Dalam bacaan", "Isi bagian kosong di teks"] },
    kanji: { reading: ["Cara baca", "Kanji ke hiragana"], writing: ["Cara tulis", "Hiragana ke kanji"], context: ["Dalam kalimat", "Kata yang cocok"] },
    vocabulary: { reading: ["Cara baca dan tulis", "Hiragana dan kanji"], context: ["Isi bagian kosong", "Kata yang cocok"], paraphrase: ["Arti yang dekat", "Kata lain yang sama maksudnya"], usage: ["Cara memakai", "Kalimat yang tepat"] },
    reading: { content: ["Isi bacaan", "Yang tertulis di teks"], pointing: ["Kata tunjuk", "これ dan それ menunjuk apa"], gist: ["Maksud penulis", "Yang ingin disampaikan"] },
    listening: { task: ["Apa yang dilakukan", "Mendengar tugas"], point: ["Poin penting", "Alasan, waktu, tempat"], reply: ["Jawab cepat", "Balasan yang tepat"], talk: ["Isi pembicaraan", "Maksud seluruhnya"] },
  },
};

const EN: Text = {
  modes: "Practice types", exams: { jlpt: "JLPT questions", jft: "JFT questions" }, packageExam: "Questions in this package",
  locked: "Other program", lockedTitle: "Not available for your program", lockedBody: "{e} are only for students in the program {p}. The two exams ask different questions, so you only need the ones for your own program.", lockedOther: "What you can do in this lesson", programs: "See the programs",
  countQuestion: "{n} questions", countCard: "{n} cards", none: "None yet", loading: "Counting",
  failed: "The questions could not be loaded. Check your internet and try again.", retry: "Try again",
  gathered: {
    grammar: "{n} questions about this pattern, gathered from the Question Bank.",
    kanji: "{n} questions about these kanji, gathered from the Question Bank.",
    vocabulary: "{n} questions about these words, gathered from the Question Bank.",
    reading: "{n} questions from this text and from texts that use the same words.",
    listening: "{n} questions from this conversation and from ones that use the same words.",
  },
  gatheredFew: "Only {n} questions about this lesson are in the Question Bank so far. New ones join as soon as they are uploaded.",
  made: "{n} questions made from the lesson you are studying.", cardsMade: "{n} cards from the lesson you are studying.",
  origin: "Where do these questions come from?", originClose: "Close",
  origins: {
    answer: { grammar: "This pattern is the answer", kanji: "This kanji is being asked", vocabulary: "This word is being asked", reading: "Uses this text", listening: "Uses this conversation" },
    option: { grammar: "This pattern is a wrong choice", kanji: "This kanji is a wrong choice", vocabulary: "This word is a wrong choice", reading: "", listening: "" },
    text: { grammar: "This pattern appears in the sentence or text", kanji: "", vocabulary: "", reading: "Other texts with the same words", listening: "Other conversations with the same words" },
  },
  pickAll: "Pick all", pickOne: "Just one", howMany: "How many questions?", howManyCards: "How many cards?", all: "All, {n}", typeIt: "Type a number",
  less: "One less", more: "One more", lessOf: "Fewer {f}", moreOf: "More {f}", outOf: "of {n}", outOfLong: "of {n} available",
  tooMany: "Only {n} are available, so all of them are used.", detail: "More settings", detailClose: "Close settings",
  split: "Split by type", splitCards: "What is on the cards", stock: "{d}, {n} available", stockNone: "{d}, none yet",
  from: "Take from", sources: { all: "All", new: "Never answered", wrong: "Answered wrong" }, sourcesCard: { all: "All", new: "Never opened", wrong: "Forgotten" },
  feedback: "Show explanations", each: "After each question", end: "At the end", name: "なまえ {n}", sheet: "Question order",
  total: "{n} questions", totalCard: "{n} cards", first40: "{t}, the first 40 shown", underMinute: "Under 1 minute", minutes: "About {n} minutes",
  start: "Start {n} questions", startCard: "Start {n} cards", keep: "You can come back to unfinished practice later.", keepLocal: "Notes for this practice stay on your device.",
  resume: "Continue your last practice", resumeNote: "{a} of {n} questions done.",
  emptyTitle: ["No exam questions about ", " yet"], emptyBody: "Questions will gather here once they are in the Question Bank. Until then you can practise this lesson in other ways.",
  localEmpty: "This type of practice cannot be made from the open lesson yet.", officialOnly: "Only official accounts see this", officialNote: "Upload or write a question and it will be linked to this lesson.", add: "Add questions",
  numberOf: "Number {n} of {t}", numbers: "Question numbers", number: "Number {n}", isRight: "correct", isWrong: "not right", isAnswered: "answered", unanswered: "Not answered",
  board: "Show the board", boardClose: "Hide the board", boardLabel: "Lesson board", finish: "End", pick: "Pick an answer", doIt: "Finish this one first", next: "Next question", result: "See the result", back: "Back to the result",
  right: "Correct", wrong: "Not quite, the answer is {a}", wrongCustom: "Not quite", listen: "Listen", playFirst: "Play the sound", playAgain: "Play again", stop: "Stop",
  reader: "Hiragana, sound and translation", ask: "Ask Manabi Sensei", noWhy: "No explanation has been written for this question yet.", scriptLater: "The script appears after you answer.", script: "Script", noAudio: "The sound for this question is not available yet.",
  saveFailed: "Your answer was not saved. Please press it again.", cardAsk: "Recall the meaning, then turn the card.", cardListen: "Listen first, then turn the card.", flip: "Press to turn", forgot: "Forgot it", remembered: "Remembered",
  score: "{a} of {n} correct", scoreCard: "You remembered {a} of {n}", left: "{n} numbers were not answered. The score counts every number.",
  keptWrong: "Wrong answers stay in Answered wrong until you get them right.", keptCards: "Cards you forgot stay in Forgotten.", allRight: "All correct. You are ready for the next lesson.",
  stamp: "A red circle means correct, just like in Japanese schools.", lookAgain: "Look again before you retry", open: "Open", redo: "Retry {n} wrong answers", redoCards: "Retry {n} forgotten", fresh: "Set up new practice",
  examTitle: "Want questions from every lesson?", examNote: "The full set is in Preparation, Smart Exam Room.", examOpen: "Open Preparation",
  scores: "The number on the right is your last practice score.", scoreLabel: "Last practice score {a} of {n}",
  forms: {
    grammar: { fill: ["Fill the blank", "Pick the right form"], order: ["Order the sentence", "What goes in ★"], passage: ["Inside a text", "Fill the blank in the text"] },
    kanji: { reading: ["Reading", "Kanji to hiragana"], writing: ["Writing", "Hiragana to kanji"], context: ["In a sentence", "The word that fits"] },
    vocabulary: { reading: ["Reading and writing", "Hiragana and kanji"], context: ["Fill the blank", "The word that fits"], paraphrase: ["Close meaning", "Another word for it"], usage: ["Usage", "The right sentence"] },
    reading: { content: ["Content", "What the text says"], pointing: ["Pointing words", "What これ and それ point to"], gist: ["The writer's point", "What they want to say"] },
    listening: { task: ["What to do", "Listening for a task"], point: ["Key point", "Reason, time, place"], reply: ["Quick reply", "The right response"], talk: ["The whole talk", "What it is about"] },
  },
};

const JA: Text = {
  modes: "練習の種類", exams: { jlpt: "JLPTの問題", jft: "JFTの問題" }, packageExam: "この教材の問題",
  locked: "ほかのプログラム", lockedTitle: "このプログラムでは利用できません", lockedBody: "{e}は「{p}」の生徒のための問題です。二つの試験は問題がちがうので、自分のプログラムの問題だけで大丈夫です。", lockedOther: "この内容でできる練習", programs: "プログラムを見る",
  countQuestion: "{n}問", countCard: "{n}枚", none: "まだありません", loading: "数えています",
  failed: "問題を読み込めませんでした。インターネットを確認して、もう一度試してください。", retry: "もう一度",
  gathered: {
    grammar: "この文型の問題を、問題バンクから{n}問集めました。", kanji: "この漢字の問題を、問題バンクから{n}問集めました。", vocabulary: "この言葉の問題を、問題バンクから{n}問集めました。",
    reading: "この文章と、同じ言葉を使う文章の問題が{n}問あります。", listening: "この会話と、同じ言葉を使う会話の問題が{n}問あります。",
  },
  gatheredFew: "この内容の問題は、まだ{n}問です。新しい問題が入ると、ここに加わります。", made: "今勉強している内容から{n}問作りました。", cardsMade: "今勉強している内容のカードが{n}枚あります。",
  origin: "この問題はどこから集めましたか", originClose: "閉じる",
  origins: {
    answer: { grammar: "この文型が答えの問題", kanji: "この漢字を聞く問題", vocabulary: "この言葉を聞く問題", reading: "この文章を使う問題", listening: "この会話を使う問題" },
    option: { grammar: "この文型がまちがいの選択肢の問題", kanji: "この漢字がまちがいの選択肢の問題", vocabulary: "この言葉がまちがいの選択肢の問題", reading: "", listening: "" },
    text: { grammar: "文や文章の中で使われている問題", kanji: "", vocabulary: "", reading: "同じ言葉を使うほかの文章", listening: "同じ言葉を使うほかの会話" },
  },
  pickAll: "全部選ぶ", pickOne: "一つだけ", howMany: "何問しますか", howManyCards: "何枚しますか", all: "全部、{n}", typeIt: "自分で入れる",
  less: "一つ減らす", more: "一つ増やす", lessOf: "{f}を減らす", moreOf: "{f}を増やす", outOf: "{n}の中から", outOfLong: "{n}の中から",
  tooMany: "全部で{n}なので、全部使います。", detail: "くわしく決める", detailClose: "くわしい設定を閉じる", split: "形で分ける", splitCards: "カードの内容", stock: "{d}、{n}あります", stockNone: "{d}、まだありません",
  from: "どこから選びますか", sources: { all: "全部", new: "まだ答えていない", wrong: "まちがえた" }, sourcesCard: { all: "全部", new: "まだ見ていない", wrong: "忘れた" },
  feedback: "解説を見るとき", each: "一問ごと", end: "最後にまとめて", name: "なまえ {n}", sheet: "問題の順番", total: "{n}問", totalCard: "{n}枚", first40: "{t}、上は最初の40", underMinute: "1分以内", minutes: "約{n}分",
  start: "{n}問を始める", startCard: "{n}枚を始める", keep: "途中の練習は、あとで続けられます。", keepLocal: "この練習の記録は、この端末に残ります。", resume: "前の練習を続ける", resumeNote: "{n}問の中で{a}問終わりました。",
  emptyTitle: ["", "の試験問題はまだありません"], emptyBody: "問題バンクに入ると、ここに集まります。それまでは、ほかの方法で練習できます。", localEmpty: "今の内容からは、この練習をまだ作れません。",
  officialOnly: "公式アカウントだけに見えます", officialNote: "問題を入れると、この内容につながります。", add: "問題を加える",
  numberOf: "{t}問の中の{n}番", numbers: "問題の番号", number: "{n}番", isRight: "正解", isWrong: "不正解", isAnswered: "答えました", unanswered: "まだ答えていません",
  board: "黒板を見る", boardClose: "黒板を閉じる", boardLabel: "授業の黒板", finish: "終わる", pick: "答えを一つ選んでください", doIt: "先にこの問題をしてください", next: "次の問題", result: "結果を見る", back: "結果に戻る",
  right: "正解", wrong: "正解は{a}です", wrongCustom: "もう少しです", listen: "聞く", playFirst: "音を聞く", playAgain: "もう一度聞く", stop: "止める", reader: "ひらがな、音声、翻訳", ask: "マナビ先生に聞く", noWhy: "この問題の解説はまだありません。",
  scriptLater: "答えると、文が見えます。", script: "音声の文", noAudio: "この問題の音声はまだありません。", saveFailed: "答えを保存できませんでした。もう一度押してください。",
  cardAsk: "意味を思い出して、カードを返しましょう。", cardListen: "まず聞いて、それからカードを返しましょう。", flip: "押すと返ります", forgot: "まだ忘れる", remembered: "覚えた",
  score: "{n}問の中で{a}問正解", scoreCard: "{n}枚の中で{a}枚覚えました", left: "{n}問はまだ答えていません。点数は全部の問題で数えます。", keptWrong: "まちがえた問題は、正しく答えるまで残ります。", keptCards: "忘れたカードは残ります。", allRight: "全部正解です。次の授業へ進めます。",
  stamp: "赤い丸は正解です。日本の学校と同じです。", lookAgain: "もう一度する前に見ましょう", open: "問題を開く", redo: "まちがえた{n}問をもう一度", redoCards: "忘れた{n}枚をもう一度", fresh: "新しい練習を作る",
  examTitle: "全部の内容の問題をしたいですか", examNote: "全部の問題は、Smart Exam Roomの準備にあります。", examOpen: "準備を開く", scores: "右の数字は、前の練習の点数です。", scoreLabel: "前の練習は{n}問の中で{a}問正解",
  forms: {
    grammar: { fill: ["空欄に入れる", "正しい形を選ぶ"], order: ["文を作る", "★に入るもの"], passage: ["文章の中", "文章の空欄に入れる"] },
    kanji: { reading: ["読み方", "漢字からひらがな"], writing: ["書き方", "ひらがなから漢字"], context: ["文の中", "合う言葉"] },
    vocabulary: { reading: ["読み方と書き方", "ひらがなと漢字"], context: ["空欄に入れる", "合う言葉"], paraphrase: ["近い意味", "同じ意味の言葉"], usage: ["使い方", "正しい文"] },
    reading: { content: ["内容", "文章に書いてあること"], pointing: ["指示語", "「これ」「それ」が指すもの"], gist: ["筆者の考え", "言いたいこと"] },
    listening: { task: ["課題", "何をするか"], point: ["ポイント", "理由、時間、場所"], reply: ["即時応答", "正しい返事"], talk: ["話の内容", "全体の意味"] },
  },
};

export const PRACTICE_TEXT: Record<AuthLocale, Text> = { id: ID, en: EN, ja: JA };
export type PracticeText = Text;
/** Bentuk soal Question Bank satu kelas, urutannya sama dengan FORMS di material_practice.py. */
export const examForms = (T: Text, kind: ServerScope["kind"]): FormInfo[] => Object.entries(T.forms[kind]).map(([key, [name, note]]) => ({ key, name, note }));
