/**
 * Isi Jepang halaman Grammar Master Class (docs/113). Semua kalimat dan soal contoh dibuat MANABI. Terjemahan dan
 * penjelasannya di grammar-master-text.ts dengan urutan yang sama. Level pola adalah perkiraan (docs/80).
 */
type Verb = { dict: string; object: string; reading: string; te: string; nai: string; ta: string; masu: string };
export const VERBS: Verb[] = [
  { dict: "書く", object: "手紙を", reading: "かく", te: "書いて", nai: "書かない", ta: "書いた", masu: "書き" },
  { dict: "飲む", object: "お茶を", reading: "のむ", te: "飲んで", nai: "飲まない", ta: "飲んだ", masu: "飲み" },
  { dict: "撮る", object: "写真を", reading: "とる", te: "撮って", nai: "撮らない", ta: "撮った", masu: "撮り" },
  { dict: "食べる", object: "すしを", reading: "たべる", te: "食べて", nai: "食べない", ta: "食べた", masu: "食べ" },
  { dict: "する", object: "ゲームを", reading: "する", te: "して", nai: "しない", ta: "した", masu: "し" },
];

/** tail = sambungan kalimat sesudah polanya, cut = huruf い di akhir ない dibuang. */
type Pattern = { end: string; tail?: string; formula: string; level: number; cut?: boolean };
export const FORMS: { key: "te" | "nai" | "ta" | "dict" | "masu"; color: string; patterns: Pattern[] }[] = [
  {
    key: "te", color: "#bfe3cd",
    patterns: [
      { end: "ください", formula: "動詞て形 ＋ ください", level: 5 },
      { end: "もいいです", formula: "動詞て形 ＋ も ＋ いいです", level: 5 },
      { end: "はいけません", formula: "動詞て形 ＋ は ＋ いけません", level: 5 },
      { end: "います", formula: "動詞て形 ＋ います", level: 5 },
      { end: "みます", formula: "動詞て形 ＋ みます", level: 4 },
    ],
  },
  {
    key: "nai", color: "#f6d0bd",
    patterns: [
      { end: "でください", formula: "動詞ない形 ＋ でください", level: 5 },
      { end: "ければなりません", formula: "動詞ない形（ない）＋ なければなりません", level: 5, cut: true },
      { end: "くてもいいです", formula: "動詞ない形（ない）＋ なくてもいいです", level: 4, cut: true },
      { end: "ほうがいいです", formula: "動詞ない形 ＋ ほうがいいです", level: 4 },
      { end: "つもりです", formula: "動詞ない形 ＋ つもりです", level: 4 },
    ],
  },
  {
    key: "ta", color: "#f6dd98",
    patterns: [
      { end: "ことがあります", formula: "動詞た形 ＋ ことがあります", level: 4 },
      { end: "ほうがいいです", formula: "動詞た形 ＋ ほうがいいです", level: 4 },
      { end: "あとで", tail: "、休みます", formula: "動詞た形 ＋ あとで", level: 5 },
      { end: "ばかりです", formula: "動詞た形 ＋ ばかりです", level: 4 },
      { end: "ら", tail: "、休みます", formula: "動詞た形 ＋ ら", level: 4 },
    ],
  },
  {
    key: "dict", color: "#c5d9f2",
    patterns: [
      { end: "ことができます", formula: "動詞辞書形 ＋ ことができます", level: 4 },
      { end: "つもりです", formula: "動詞辞書形 ＋ つもりです", level: 4 },
      { end: "前に", tail: "、手を洗います", formula: "動詞辞書形 ＋ 前に", level: 5 },
      { end: "ことにしました", formula: "動詞辞書形 ＋ ことにしました", level: 4 },
      { end: "ようになりました", formula: "動詞辞書形 ＋ ようになりました", level: 4 },
    ],
  },
  {
    key: "masu", color: "#e4cfee",
    patterns: [
      { end: "たいです", formula: "動詞ます形（ます）＋ たいです", level: 5 },
      { end: "ながら", tail: "、音楽を聞きます", formula: "動詞ます形（ます）＋ ながら", level: 5 },
      { end: "ましょう", formula: "動詞ます形（ます）＋ ましょう", level: 5 },
      { end: "すぎました", formula: "動詞ます形（ます）＋ すぎました", level: 4 },
      { end: "始めました", formula: "動詞ます形（ます）＋ 始めました", level: 4 },
    ],
  },
];

export const LEVELS_ASC = [5, 4, 3, 2, 1] as const;
/** Satu maksud (batal karena hujan) dengan pola tiap level. */
export const REASONS: Record<number, { pattern: string; before: string; mark: string; after: string; kana: string }> = {
  5: { pattern: "〜から", before: "雨です", mark: "から", after: "、試合はありません。", kana: "あめですから、しあいはありません。" },
  4: { pattern: "〜ので", before: "雨が降っている", mark: "ので", after: "、試合は中止です。", kana: "あめがふっているので、しあいはちゅうしです。" },
  3: { pattern: "〜せいで", before: "雨の", mark: "せいで", after: "、試合が中止になった。", kana: "あめのせいで、しあいがちゅうしになった。" },
  2: { pattern: "〜につき", before: "雨天", mark: "につき", after: "、試合は中止いたします。", kana: "うてんにつき、しあいはちゅうしいたします。" },
  1: { pattern: "〜ゆえに", before: "悪天候", mark: "ゆえに", after: "、試合は中止となった。", kana: "あくてんこうゆえに、しあいはちゅうしとなった。" },
};

/** Jumlah nama pola sampai level itu di backend/app/data/grammar_catalog.txt (docs/80), perkiraan. */
export const PATTERNS_UP_TO: Record<number, number> = { 5: 43, 4: 129, 3: 235, 2: 381, 1: 511 };

export const SAMPLE_PATTERN = "〜てはいけません";
export const TE_TABLE = [["撮る", "撮って"], ["食べる", "食べて"], ["する", "して"], ["来る", "来て"]];
export const EXAMPLES = ["ここで写真を撮ってはいけません。", "図書館で食べてはいけません。", "ここに車を止めてはいけません。"];
export const MATCH = ["〜てもいいです", "〜てはいけません", "〜なければなりません", "〜なくてもいいです"];
export const MATCH_ORDER = [2, 0, 3, 1];
export const TILES = ["いけません", "写真を", "撮って", "ここで", "は"];
export const BUILT = ["ここで写真を撮ってはいけません", "写真をここで撮ってはいけません"];

type Sample = { id: string; label: string; before: string; after: string; options: string[]; answer: number };
export const SAMPLE_QUESTIONS: Sample[] = [
  { id: "5", label: "N5", before: "図書館で　大きい　声で", after: "。", options: ["話した　ことが　あります", "話しては　いけません", "話しましょう", "話しませんか"], answer: 1 },
  { id: "4", label: "N4", before: "空が　暗いですね。雨が", after: "。", options: ["降りたいです", "降りそうです", "降ってください", "降りながらです"], answer: 1 },
  { id: "3", label: "N3", before: "電車が遅れた", after: "、会議に間に合わなかった。", options: ["たびに", "おかげで", "せいで", "とおりに"], answer: 2 },
  { id: "2", label: "N2", before: "本日は強風", after: "、展望台を閉鎖いたします。", options: ["につき", "にくらべて", "にそって", "にわたって"], answer: 0 },
  { id: "1", label: "N1", before: "当店は本日", after: "、閉店いたします。", options: ["をよそに", "をめぐって", "をもって", "をものともせず"], answer: 2 },
  { id: "jft", label: "JFT", before: "「すみません、ここで　食べても", after: "。」「はい、どうぞ。」", options: ["くださいか", "いけませんか", "いいですか", "なりますか"], answer: 2 },
];
export const FORM_SAMPLE = { verb: "飲む", options: ["飲みて", "飲って", "飲んで", "飲いて"], answer: 2 };
export const DRILL_SAMPLE = { before: "ここは　駐車禁止です。車を", after: "。", options: ["止めても　いいです", "止めなければ　なりません", "止めては　いけません", "止めて　みます"], answer: 2 };
