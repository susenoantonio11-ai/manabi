/** Teks halaman hari dan latihan dari buku kurikulum (docs/141). Isi bukunya sendiri datang dari paketnya, dalam bahasa Jepang dan Indonesia. */
import type { FormInfo } from "@/components/class/material-practice/practice-model";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";

export const DAY_STEPS = ["phrases", "kanji", "words", "talk", "patterns", "read", "listen"] as const;
export type DayStep = (typeof DAY_STEPS)[number];
export const DAY_STEP_JA: Record<DayStep, string> = { phrases: "ひとこと", kanji: "漢字", words: "ことば", talk: "会話", patterns: "文型", read: "読む", listen: "聞く" };
type F = [key: string, name: string, note: string];
export const forms = (list: F[]): FormInfo[] => list.map(([key, name, note]) => ({ key, name, note }));

export type DayText = {
  /** Papan dan Materi */
  board: string;
  letterBoardTalk: string;
  step: Record<DayStep, string>;
  lead: Record<DayStep, string>;
  playAll: string;
  stop: string;
  play: string;
  slow: string;
  hide: string;
  showMeaning: string;
  showScript: string;
  hideScript: string;
  writeKanji: string;
  explain: string;
  example: string;
  readAsk: string;
  toPractice: string;
  goal: string;
  activity: string;
  homework: string;
  culture: string;
  review: string;
  sessions: string;
  twins: string;
  tip: string;
  strokes: string;
  bookPage: string;
  /** Bahasa penjelasan buku, ditulis di tampilan selain bahasa Indonesia. */
  indonesian: string | null;
  lettersToday: string;
  /** Paket buku */
  loading: string;
  missingTitle: string;
  missingBody: string;
  missingAdmin: string;
  upload: string;
  failed: string;
  blocked: string;
  retry: string;
  dayPart: string;
  finishDay: string;
  /** Latihan hari */
  mode: { words: string; pattern: string; choukai: string; read: string; talk: string; cards: string };
  words: F[];
  pattern: F[];
  choukai: F[];
  read: F[];
  talk: F[];
  cards: F[];
  askMeaning: string;
  askWord: string;
  askReading: string;
  askFill: string;
  askOrder: string;
  askHeard: string;
  askDialog: string;
  askRead: string;
  askNext: string;
  askReply: string;
  readNone: string;
  patternNone: string;
  heardWords: string;
  answerIs: string;
  check: string;
  /** Latihan huruf tambahan */
  care: string;
  careForms: F[];
  askMissing: string;
  askFind: string;
  findLeft: string;
  findWrong: string;
  askBeats: string;
  beatsWhy: string;
  lineForm: F;
};

export const DAY_TEXT: Record<AuthLocale, DayText> = {
  id: {
    board: "Papan Pelajaran Hari Ini",
    letterBoardTalk: "Percakapan",
    step: { phrases: "Ucapan", kanji: "Kanji", words: "Kosakata", talk: "Percakapan", patterns: "Pola", read: "Bacaan", listen: "Choukai" },
    lead: {
      phrases: "Tekan, dengarkan, lalu tirukan.",
      kanji: "Tekan kanjinya, ikuti urutan goresannya, lalu tulis sendiri.",
      words: "Tekan kata untuk mendengarnya. Sembunyikan artinya kalau sudah hafal.",
      talk: "Dengarkan semuanya dulu, lalu tirukan per kalimat.",
      patterns: "Baca penjelasannya, dengarkan contohnya, lalu buat kalimatmu sendiri.",
      read: "Baca sendiri dulu. Suaranya untuk memeriksa bacaanmu.",
      listen: "Dengarkan tanpa membaca. Naskahnya dibuka setelah kamu mencoba.",
    },
    playAll: "Putar semua",
    stop: "Hentikan",
    play: "Dengarkan",
    slow: "Pelan",
    hide: "Sembunyikan arti",
    showMeaning: "Tampilkan arti",
    showScript: "Lihat naskah",
    hideScript: "Tutup naskah",
    writeKanji: "Kanji hari ini",
    explain: "Dengar penjelasannya",
    example: "Contoh",
    readAsk: "Pertanyaannya ada di tab Latihan, bagian Bacaan.",
    toPractice: "Kerjakan soalnya",
    goal: "Target hari ini",
    activity: "Kegiatan di kelas",
    homework: "Tugas di rumah",
    culture: "Catatan budaya dan bahasa",
    review: "Ulangan",
    sessions: "Susunan jam belajar",
    twins: "Huruf yang mirip",
    tip: "Cara mengucapkan",
    strokes: "Cara menulis",
    bookPage: "Buka halaman bukunya",
    indonesian: null,
    lettersToday: "Huruf yang dipelajari hari ini",
    loading: "Memuat isi pelajaran...",
    missingTitle: "Isi hari ini belum tersedia",
    missingBody: "Pelajaran huruf tetap bisa dibuka lewat Roadmap kelas.",
    missingAdmin: "Untuk akun official: unggah paket buku kurikulum yang terbaru di halaman Kurikulum, lalu semua hari langsung terisi.",
    upload: "Buka halaman Kurikulum",
    failed: "Isi pelajarannya tidak bisa dimuat. Periksa internetmu, lalu coba lagi.",
    blocked: "Isi hari ini untuk siswa yang sudah terdaftar di program. Masuk dengan ID Siswa untuk membukanya.",
    retry: "Coba lagi",
    dayPart: "Hari {n}",
    finishDay: "Pelajaran huruf hari ini",
    mode: { words: "Kosakata", pattern: "Pola", choukai: "Choukai", read: "Bacaan", talk: "Percakapan", cards: "Flashcard" },
    words: [["meaning", "Jepang ke arti", "Pilih artinya"], ["word", "Arti ke Jepang", "Pilih katanya"], ["reading", "Cara baca", "Kanji ke hiragana"]],
    pattern: [["fill", "Isi yang kosong", "Pilih bentuk yang tepat"], ["order", "Dengar dan susun", "Susun kalimat yang terdengar"]],
    choukai: [["heard", "Kalimat yang mirip", "Pilih kalimat yang terdengar"], ["dialog", "Isi percakapan", "Dengar, lalu susun jawabannya"], ["line", "Kalimat percakapan", "Dengar satu kalimat"], ["word", "Kata", "Dengar satu kata"]],
    read: [["content", "Isi bacaan", "Cari jawabannya di teks"]],
    talk: [["next", "Kalimat berikutnya", "Lanjutan percakapan hari ini"], ["meaning", "Arti kalimat", "Pilih artinya"]],
    cards: [["word", "Kosakata", "Bacaan dan arti"], ["kanji", "Kanji", "Kata yang memakainya"], ["pattern", "Pola", "Penjelasan dan contoh"], ["phrase", "Kalimat", "Ucapan dan percakapan"]],
    askMeaning: "Apa artinya?",
    askWord: "Mana bahasa Jepangnya?",
    askReading: "Bagaimana cara membacanya?",
    askFill: "Pilih yang tepat untuk bagian kosong.",
    askOrder: "Susun kalimat yang kamu dengar.",
    askHeard: "Dengarkan. Mana yang kamu dengar?",
    askDialog: "Dengarkan percakapannya, lalu susun jawabannya.",
    askRead: "Baca, lalu jawab.",
    askNext: "Apa kalimat berikutnya di percakapan ini?",
    askReply: "Apa arti kalimat ini?",
    readNone: "Hari ini tidak ada bacaan. Hari ini dipakai untuk simulasi dan peninjauan.",
    patternNone: "Hari ini belum ada pola. Pola kalimat dimulai pada hari 16.",
    heardWords: "Naskah",
    answerIs: "Jawabannya",
    check: "Periksa",
    care: "Teliti huruf",
    careForms: [["missing", "Lengkapi kata", "Pilih huruf yang hilang"], ["find", "Cari huruf", "Temukan di antara huruf yang mirip"], ["beats", "Hitung ketukan", "Berapa ketukan satu kata"]],
    askMissing: "Huruf mana yang hilang?",
    askFind: "Tekan semua huruf ini.",
    findLeft: "Tinggal {n} lagi.",
    findWrong: "Ada yang keliru. Huruf yang benar ditandai hijau.",
    askBeats: "Kata ini berapa ketukan?",
    beatsWhy: "Satu ketukan untuk setiap huruf. Huruf kecil ゃ, ゅ, ょ ikut huruf di depannya, sedangkan っ dan ー dihitung satu.",
    lineForm: ["line", "Satu kalimat", "Dengar satu kalimat percakapan"],
  },
  en: {
    board: "Today's Lesson Board",
    letterBoardTalk: "Dialogue",
    step: { phrases: "Phrases", kanji: "Kanji", words: "Vocabulary", talk: "Dialogue", patterns: "Patterns", read: "Reading", listen: "Choukai" },
    lead: {
      phrases: "Press, listen, then repeat.",
      kanji: "Press a kanji, follow its strokes, then write it yourself.",
      words: "Press a word to hear it. Hide the meanings once you know them.",
      talk: "Listen to all of it first, then repeat line by line.",
      patterns: "Read the explanation, listen to the example, then make your own sentence.",
      read: "Read it yourself first. Use the audio to check your reading.",
      listen: "Listen without reading. Open the script after you have tried.",
    },
    playAll: "Play all",
    stop: "Stop",
    play: "Listen",
    slow: "Slow",
    hide: "Hide meanings",
    showMeaning: "Show meanings",
    showScript: "Show script",
    hideScript: "Hide script",
    writeKanji: "Today's kanji",
    explain: "Hear the explanation",
    example: "Example",
    readAsk: "The question is in the Practice tab, under Reading.",
    toPractice: "Do the exercises",
    goal: "Today's target",
    activity: "In class",
    homework: "Homework",
    culture: "Language and culture note",
    review: "Review",
    sessions: "Study schedule",
    twins: "Letters that look alike",
    tip: "Pronunciation",
    strokes: "How to write",
    bookPage: "Open the book page",
    indonesian: "The book explains everything in Indonesian, so the meanings and notes here are in Indonesian.",
    lettersToday: "Letters for today",
    loading: "Loading the lesson...",
    missingTitle: "This day is not available yet",
    missingBody: "You can still open the letter lessons in the class roadmap.",
    missingAdmin: "For official accounts: upload the latest curriculum book package on the Curriculum page and every day is filled in at once.",
    upload: "Open the Curriculum page",
    failed: "The lesson could not be loaded. Check your connection and try again.",
    blocked: "This day is for students enrolled in the program. Sign in with your Student ID to open it.",
    retry: "Try again",
    dayPart: "Day {n}",
    finishDay: "Today's letter lessons",
    mode: { words: "Vocabulary", pattern: "Patterns", choukai: "Choukai", read: "Reading", talk: "Dialogue", cards: "Flashcards" },
    words: [["meaning", "Japanese to meaning", "Choose the meaning"], ["word", "Meaning to Japanese", "Choose the word"], ["reading", "Reading", "Kanji to hiragana"]],
    pattern: [["fill", "Fill the gap", "Choose the right form"], ["order", "Listen and arrange", "Arrange the sentence you hear"]],
    choukai: [["heard", "Similar sentences", "Choose the sentence you hear"], ["dialog", "Dialogue content", "Listen, then build the answer"], ["line", "Dialogue lines", "Listen to one line"], ["word", "Words", "Listen to one word"]],
    read: [["content", "Text content", "Find the answer in the text"]],
    talk: [["next", "Next line", "Continue today's dialogue"], ["meaning", "Sentence meaning", "Choose the meaning"]],
    cards: [["word", "Vocabulary", "Reading and meaning"], ["kanji", "Kanji", "A word that uses it"], ["pattern", "Patterns", "Explanation and example"], ["phrase", "Sentences", "Phrases and dialogue"]],
    askMeaning: "What does it mean?",
    askWord: "Which one is the Japanese?",
    askReading: "How do you read it?",
    askFill: "Choose the right words for the gap.",
    askOrder: "Arrange the sentence you hear.",
    askHeard: "Listen. Which one do you hear?",
    askDialog: "Listen to the dialogue, then build the answer.",
    askRead: "Read, then answer.",
    askNext: "What is the next line of this dialogue?",
    askReply: "What does this sentence mean?",
    readNone: "There is no reading today. This day is for the simulation and review.",
    patternNone: "There are no patterns yet. Sentence patterns start on day 16.",
    heardWords: "Script",
    answerIs: "Answer",
    check: "Check",
    care: "Look closely",
    careForms: [["missing", "Complete the word", "Choose the missing letter"], ["find", "Find the letter", "Among letters that look alike"], ["beats", "Count the beats", "How many beats in a word"]],
    askMissing: "Which letter is missing?",
    askFind: "Press every one of this letter.",
    findLeft: "{n} left.",
    findWrong: "Not quite. The right letters are marked green.",
    askBeats: "How many beats does this word have?",
    beatsWhy: "One beat for each letter. Small ゃ, ゅ, ょ join the letter before them, while っ and ー count as one.",
    lineForm: ["line", "One sentence", "Listen to one dialogue line"],
  },
  ja: {
    board: "今日の授業ボード",
    letterBoardTalk: "会話",
    step: { phrases: "あいさつ", kanji: "漢字", words: "語彙", talk: "会話", patterns: "文型", read: "読解", listen: "聴解" },
    lead: {
      phrases: "押して聞いてから、まねしましょう。",
      kanji: "漢字を押して、書き順を見てから書きましょう。",
      words: "言葉を押すと音が聞けます。覚えたら意味を隠しましょう。",
      talk: "まず全部聞いて、それから一文ずつまねしましょう。",
      patterns: "説明を読み、例を聞いてから、自分の文を作りましょう。",
      read: "まず自分で読みましょう。音声は確認に使います。",
      listen: "読まないで聞きましょう。スクリプトはその後で開きます。",
    },
    playAll: "全部再生",
    stop: "止める",
    play: "聞く",
    slow: "ゆっくり",
    hide: "意味を隠す",
    showMeaning: "意味を見る",
    showScript: "スクリプトを見る",
    hideScript: "スクリプトを閉じる",
    writeKanji: "今日の漢字",
    explain: "説明を聞く",
    example: "例",
    readAsk: "問題は「練習」タブの読解にあります。",
    toPractice: "問題を解く",
    goal: "今日の目標",
    activity: "教室での活動",
    homework: "宿題",
    culture: "言葉と文化のメモ",
    review: "復習",
    sessions: "学習時間の流れ",
    twins: "似ている文字",
    tip: "発音",
    strokes: "書き方",
    bookPage: "教科書のページを開く",
    indonesian: "教科書の説明はインドネシア語なので、ここの意味と説明もインドネシア語です。",
    lettersToday: "今日の文字",
    loading: "授業を読み込み中...",
    missingTitle: "この日の内容はまだありません",
    missingBody: "文字の授業は、クラスのロードマップから開けます。",
    missingAdmin: "公式アカウントの方へ：カリキュラムのページで最新の教科書パッケージをアップロードすると、すべての日が表示されます。",
    upload: "カリキュラムのページを開く",
    failed: "授業を読み込めませんでした。接続を確認して、もう一度お試しください。",
    blocked: "この日の内容は、プログラムに登録した学生のためのものです。学生IDでログインしてください。",
    retry: "もう一度",
    dayPart: "{n}日目",
    finishDay: "今日の文字の授業",
    mode: { words: "語彙", pattern: "文型", choukai: "聴解", read: "読解", talk: "会話", cards: "フラッシュカード" },
    words: [["meaning", "日本語から意味", "意味を選ぶ"], ["word", "意味から日本語", "言葉を選ぶ"], ["reading", "読み方", "漢字からひらがな"]],
    pattern: [["fill", "空所を埋める", "正しい形を選ぶ"], ["order", "聞いて並べる", "聞いた文を並べる"]],
    choukai: [["heard", "似ている文", "聞こえた文を選ぶ"], ["dialog", "会話の内容", "聞いて答えを作る"], ["line", "会話の文", "一文を聞く"], ["word", "言葉", "一語を聞く"]],
    read: [["content", "文章の内容", "答えを文章から探す"]],
    talk: [["next", "次の文", "今日の会話の続き"], ["meaning", "文の意味", "意味を選ぶ"]],
    cards: [["word", "語彙", "読み方と意味"], ["kanji", "漢字", "その漢字の言葉"], ["pattern", "文型", "説明と例"], ["phrase", "文", "あいさつと会話"]],
    askMeaning: "意味は何ですか。",
    askWord: "日本語はどれですか。",
    askReading: "読み方はどれですか。",
    askFill: "空所に入るものを選んでください。",
    askOrder: "聞こえた文を並べてください。",
    askHeard: "聞いてください。聞こえたのはどれですか。",
    askDialog: "会話を聞いて、答えを並べてください。",
    askRead: "読んで答えてください。",
    askNext: "この会話の次の文はどれですか。",
    askReply: "この文の意味は何ですか。",
    readNone: "今日は読解がありません。模擬試験と見直しの日です。",
    patternNone: "文型はまだありません。16日目から始まります。",
    heardWords: "スクリプト",
    answerIs: "答え",
    check: "確認",
    care: "よく見る",
    careForms: [["missing", "言葉を完成する", "足りない文字を選ぶ"], ["find", "文字を探す", "似ている文字の中から"], ["beats", "拍を数える", "言葉の拍の数"]],
    askMissing: "足りない文字はどれですか。",
    askFind: "この文字を全部押してください。",
    findLeft: "あと{n}個です。",
    findWrong: "違うものがあります。正しい文字は緑です。",
    askBeats: "この言葉は何拍ですか。",
    beatsWhy: "一文字が一拍です。小さい ゃ、ゅ、ょ は前の文字と一緒に数え、っ と ー は一拍と数えます。",
    lineForm: ["line", "一つの文", "会話の一文を聞く"],
  },
};
