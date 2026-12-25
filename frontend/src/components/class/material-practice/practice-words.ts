/** Nama bentuk dan pertanyaan latihan yang dibuat dari isi pelajaran (docs/128). Nama jenis latihannya di teks kelasnya masing-masing. */
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { FormInfo } from "./practice-model";

type F = [key: string, name: string, note: string];
type Words = {
  moreCards: string;
  allWriting: string;
  grammar: {
    formOnly: string;
    formMixed: string;
    form: F[];
    drill: F[];
    askDrill: string;
    drillNone: string;
    card: F[];
  };
  kanji: { chips: string; quiz: F[]; quizNote: string; askMeaning: string; askReading: string; writing: F[]; askWrite: string; askTrace: string; show: string; rate: string; neat: string; notYet: string; card: F[] };
  vocabulary: { chips: string; reading: F[]; askWriting: string; meaning: F[]; askWord: string; card: F[] };
  reading: { quiz: F[]; askQuiz: string; askTitle: string; askWord: string; card: F[]; speed: string };
  listening: { quick: F[]; askWhole: string; askReply: string; askQuick: string; numbers: Record<"yen" | "time" | "date" | "room", [string, string]>; numbersNote: string; card: F[]; cardNone: string };
  intro: { chips: string; quiz: F[]; askSound: string; askLetter: string; listen: F[]; askWord: string; arrange: F[]; arrangeHear: string; card: F[] };
};

export const formsOf = (list: F[]): FormInfo[] => list.map(([key, name, note]) => ({ key, name, note }));

export const PRACTICE_WORDS: Record<AuthLocale, Words> = {
  id: {
    moreCards: "Kartu lain di luar materi ini",
    allWriting: "Menulis kanji lain di level ini",
    grammar: {
      formOnly: "Bentuknya sama dengan yang dipakai pola ini.",
      formMixed: "Pola ini tidak terikat satu bentuk, jadi bentuknya dicampur.",
      form: [["godan", "Golongan 1", "飲む, 書く, 帰る"], ["ichidan", "Golongan 2", "食べる, 起きる"], ["irregular", "Tidak beraturan", "する, 来る"]],
      drill: [["own", "Kalimat pola ini", "Isi dengan pola yang tepat"], ["similar", "Pola yang mirip", "Supaya tidak tertukar"]],
      askDrill: "Pola mana yang cocok di bagian kosong?",
      drillNone: "Pola ini belum punya contoh kalimat yang bisa dijadikan drill.",
      card: [["pattern", "Pola", "Arti dan rumusnya"], ["example", "Kalimat contoh", "Dari pelajaran ini"], ["similar", "Pola yang mirip", "Bedanya dengan pola ini"]],
    },
    kanji: {
      chips: "Kanji di pertemuan ini",
      quiz: [["meaning", "Arti", "Kanji ke arti"], ["reading", "Bacaan", "Kanji ke bacaan"]],
      quizNote: "Pengecohnya dari kanji lain di modul yang sama.",
      askMeaning: "Apa arti kanji ini?", askReading: "Bagaimana cara membaca kanji ini?",
      writing: [["guided", "Dengan contoh", "Ikuti urutan goresannya"], ["memory", "Dari ingatan", "Tulis dulu, baru lihat contohnya"]],
      askWrite: "Tulis kanjinya di kertas dari ingatan, lalu cocokkan.", askTrace: "Lihat urutannya, lalu tulis sampai hafal.",
      show: "Lihat kanjinya", rate: "Bagaimana tulisanmu?", neat: "Sudah tepat", notYet: "Belum tepat",
      card: [["kanji", "Kanji", "Arti dan bacaan"], ["word", "Kata", "Kata yang memakai kanjinya"]],
    },
    vocabulary: {
      chips: "Kata di pertemuan ini",
      reading: [["read", "Kanji ke hiragana", "Pilih bacaannya"], ["write", "Hiragana ke kanji", "Pilih tulisannya"]],
      askWriting: "Mana tulisan yang benar untuk bacaan ini?",
      meaning: [["meaning", "Jepang ke Indonesia", "Pilih artinya"], ["word", "Indonesia ke Jepang", "Pilih katanya"]],
      askWord: "Mana kata Jepangnya?",
      card: [["word", "Kata", "Bacaan dan arti"], ["sentence", "Kalimat", "Contoh pemakaian"]],
    },
    reading: {
      quiz: [["content", "Isi bacaan", "Cari jawabannya di teks"], ["title", "Seluruh bacaan", "Pilih judul yang cocok"], ["word", "Kata di bacaan", "Arti kata kuncinya"]],
      askQuiz: "Baca, lalu jawab.", askTitle: "Judul mana yang cocok untuk bacaan ini?", askWord: "Apa arti kata ini di bacaan?",
      card: [["word", "Kata kunci", "Kata yang membuka isi"], ["line", "Kalimat", "Kalimat di bacaan ini"]],
      speed: "Huruf per menit",
    },
    listening: {
      quick: [["whole", "Isi percakapan", "Dengar semuanya, lalu jawab"], ["reply", "Lanjutan percakapan", "Pilih kalimat berikutnya"], ["common", "Ungkapan sehari-hari", "Satu ucapan, tiga balasan"]],
      askWhole: "Dengarkan seluruh percakapannya.", askReply: "Dengarkan. Apa kalimat berikutnya di percakapan ini?", askQuick: "Dengarkan ucapan dan tiga balasannya. Balasan mana yang tepat?",
      numbers: { yen: ["Harga", "Tulis harganya"], time: ["Jam", "Tulis jam dan menitnya"], date: ["Tanggal", "Tulis bulan dan tanggalnya"], room: ["Nomor kamar", "Tulis nomornya"] },
      numbersNote: "Angkanya dari rekaman latihan, bukan dari percakapan yang dibuka.",
      card: [["line", "Kalimat", "Dengar dulu, baru lihat tulisannya"]],
      cardNone: "Paket ini belum punya kartu sendiri. Kartu dari kosakatamu ada di bawah.",
    },
    intro: {
      chips: "Huruf di pertemuan ini",
      quiz: [["sound", "Huruf ke bunyi", "Pilih bacaannya"], ["letter", "Bunyi ke huruf", "Cari hurufnya"]],
      askSound: "Huruf ini dibaca apa?", askLetter: "Huruf mana yang dibaca begini?",
      listen: [["letter", "Satu huruf", "Dengar satu bunyi"], ["word", "Satu kata", "Dengar satu kata"]],
      askWord: "Dengarkan, lalu pilih yang kamu dengar.",
      arrange: [["meaning", "Dari arti", "Susun kata dari artinya"], ["sound", "Dari suara", "Susun kata yang terdengar"]],
      arrangeHear: "Susun kata yang kamu dengar.",
      card: [["letter", "Huruf", "Bunyinya"], ["word", "Kata", "Kata yang memakainya"]],
    },
  },
  en: {
    moreCards: "Other cards outside this lesson",
    allWriting: "Write other kanji at this level",
    grammar: {
      formOnly: "The verb form is the one this pattern uses.",
      formMixed: "This pattern isn't tied to one form, so the forms are mixed.",
      form: [["godan", "Group 1", "飲む, 書く, 帰る"], ["ichidan", "Group 2", "食べる, 起きる"], ["irregular", "Irregular", "する, 来る"]],
      drill: [["own", "This pattern", "Fill in the right pattern"], ["similar", "Similar patterns", "So you don't mix them up"]],
      askDrill: "Which pattern fits the blank?",
      drillNone: "This pattern has no example sentences to turn into a drill yet.",
      card: [["pattern", "Pattern", "Meaning and form"], ["example", "Example sentences", "From this lesson"], ["similar", "Similar patterns", "How they differ from this one"]],
    },
    kanji: {
      chips: "Kanji in this meeting",
      quiz: [["meaning", "Meaning", "Kanji to meaning"], ["reading", "Reading", "Kanji to reading"]],
      quizNote: "The wrong answers come from other kanji in the same module.",
      askMeaning: "What does this kanji mean?", askReading: "How do you read this kanji?",
      writing: [["guided", "With a model", "Follow the stroke order"], ["memory", "From memory", "Write first, then check"]],
      askWrite: "Write the kanji on paper from memory, then compare.", askTrace: "Watch the stroke order, then write it until you know it.",
      show: "Show the kanji", rate: "How was your writing?", neat: "Correct", notYet: "Not yet",
      card: [["kanji", "Kanji", "Meaning and readings"], ["word", "Words", "Words that use the kanji"]],
    },
    vocabulary: {
      chips: "Words in this meeting",
      reading: [["read", "Kanji to hiragana", "Choose the reading"], ["write", "Hiragana to kanji", "Choose the spelling"]],
      askWriting: "Which spelling matches this reading?",
      meaning: [["meaning", "Japanese to English", "Choose the meaning"], ["word", "English to Japanese", "Choose the word"]],
      askWord: "Which Japanese word is it?",
      card: [["word", "Word", "Reading and meaning"], ["sentence", "Sentence", "The word in use"]],
    },
    reading: {
      quiz: [["content", "Details", "Find the answer in the text"], ["title", "Whole text", "Choose the best title"], ["word", "Words in the text", "What the key words mean"]],
      askQuiz: "Read, then answer.", askTitle: "Which title fits this text?", askWord: "What does this word mean in the text?",
      card: [["word", "Key words", "Words that open up the text"], ["line", "Sentences", "Sentences from this text"]],
      speed: "Characters per minute",
    },
    listening: {
      quick: [["whole", "The conversation", "Listen to all of it, then answer"], ["reply", "What comes next", "Choose the next line"], ["common", "Everyday phrases", "One line, three replies"]],
      askWhole: "Listen to the whole conversation.", askReply: "Listen. What is the next line in this conversation?", askQuick: "Listen to the line and three replies. Which reply fits?",
      numbers: { yen: ["Prices", "Type the price"], time: ["Times", "Type the hour and minutes"], date: ["Dates", "Type the month and day"], room: ["Room numbers", "Type the number"] },
      numbersNote: "The numbers come from practice recordings, not from the open conversation.",
      card: [["line", "Sentences", "Listen first, then see the text"]],
      cardNone: "This package has no cards of its own yet. Cards from your vocabulary are below.",
    },
    intro: {
      chips: "Letters in this meeting",
      quiz: [["sound", "Letter to sound", "Choose the reading"], ["letter", "Sound to letter", "Find the letter"]],
      askSound: "How do you read this letter?", askLetter: "Which letter is read this way?",
      listen: [["letter", "One letter", "Listen to one sound"], ["word", "One word", "Listen to one word"]],
      askWord: "Listen, then choose what you heard.",
      arrange: [["meaning", "From the meaning", "Build the word"], ["sound", "From the sound", "Build the word you hear"]],
      arrangeHear: "Build the word you hear.",
      card: [["letter", "Letters", "How they sound"], ["word", "Words", "Words that use them"]],
    },
  },
  ja: {
    moreCards: "この授業以外のカード",
    allWriting: "このレベルのほかの漢字を書く",
    grammar: {
      formOnly: "この文型で使う形だけを練習します。",
      formMixed: "この文型は一つの形に決まっていないので、いろいろな形が出ます。",
      form: [["godan", "一グループ", "飲む、書く、帰る"], ["ichidan", "二グループ", "食べる、起きる"], ["irregular", "三グループ", "する、来る"]],
      drill: [["own", "この文型の文", "合う文型を入れる"], ["similar", "似ている文型", "まちがえないように"]],
      askDrill: "空欄に合う文型はどれですか。",
      drillNone: "この文型には、ドリルに使える例文がまだありません。",
      card: [["pattern", "文型", "意味と作り方"], ["example", "例文", "この授業の文"], ["similar", "似ている文型", "この文型との違い"]],
    },
    kanji: {
      chips: "この授業の漢字",
      quiz: [["meaning", "意味", "漢字から意味"], ["reading", "読み方", "漢字から読み方"]],
      quizNote: "ほかの選択肢は、同じモジュールの漢字です。",
      askMeaning: "この漢字の意味は何ですか。", askReading: "この漢字はどう読みますか。",
      writing: [["guided", "見本を見て", "書き順のとおりに書く"], ["memory", "思い出して", "書いてから見本を見る"]],
      askWrite: "思い出して紙に書いてから、見本とくらべましょう。", askTrace: "書き順を見て、覚えるまで書きましょう。",
      show: "漢字を見る", rate: "うまく書けましたか", neat: "正しく書けた", notYet: "まだ",
      card: [["kanji", "漢字", "意味と読み方"], ["word", "言葉", "この漢字を使う言葉"]],
    },
    vocabulary: {
      chips: "この授業の言葉",
      reading: [["read", "漢字からひらがな", "読み方を選ぶ"], ["write", "ひらがなから漢字", "書き方を選ぶ"]],
      askWriting: "この読み方に合う書き方はどれですか。",
      meaning: [["meaning", "日本語から英語", "意味を選ぶ"], ["word", "英語から日本語", "言葉を選ぶ"]],
      askWord: "日本語の言葉はどれですか。",
      card: [["word", "言葉", "読み方と意味"], ["sentence", "文", "使い方の例"]],
    },
    reading: {
      quiz: [["content", "内容", "文章から答えを探す"], ["title", "全体", "合う題を選ぶ"], ["word", "文章の言葉", "キーワードの意味"]],
      askQuiz: "読んで答えましょう。", askTitle: "この文章に合う題はどれですか。", askWord: "この文章で、この言葉の意味は何ですか。",
      card: [["word", "キーワード", "内容がわかる言葉"], ["line", "文", "この文章の文"]],
      speed: "一分間の字数",
    },
    listening: {
      quick: [["whole", "会話の内容", "全部聞いて答える"], ["reply", "会話の続き", "次の文を選ぶ"], ["common", "毎日の表現", "一つの文と三つの返事"]],
      askWhole: "会話を全部聞きましょう。", askReply: "聞いてください。この会話の次の文はどれですか。", askQuick: "文と三つの返事を聞いてください。合う返事はどれですか。",
      numbers: { yen: ["値段", "値段を入れる"], time: ["時間", "何時何分かを入れる"], date: ["日付", "月と日を入れる"], room: ["部屋番号", "番号を入れる"] },
      numbersNote: "数字は練習用の音声で、開いている会話の音声ではありません。",
      card: [["line", "文", "聞いてから文字を見る"]],
      cardNone: "このパッケージのカードはまだありません。自分の言葉のカードは下にあります。",
    },
    intro: {
      chips: "この授業の文字",
      quiz: [["sound", "文字から音", "読み方を選ぶ"], ["letter", "音から文字", "文字を探す"]],
      askSound: "この文字はどう読みますか。", askLetter: "こう読む文字はどれですか。",
      listen: [["letter", "一つの文字", "一つの音を聞く"], ["word", "一つの言葉", "一つの言葉を聞く"]],
      askWord: "聞いて、聞こえたものを選びましょう。",
      arrange: [["meaning", "意味から", "意味を見て言葉を作る"], ["sound", "音から", "聞こえた言葉を作る"]],
      arrangeHear: "聞こえた言葉を作りましょう。",
      card: [["letter", "文字", "読み方"], ["word", "言葉", "その文字を使う言葉"]],
    },
  },
};
