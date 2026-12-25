// Data tetap halaman Kanji Master Class (docs/112). Urutan akar, kanji, dan berita sama dengan teks di kanji-master-text.ts.
// Level = perkiraan level Kanji Library (daftar Jonathan Waller), goresan diambil dari KanjiVG (public/kanjivg).

export const KANJI_LEVELS_ASC = [5, 4, 3, 2, 1] as const;

/** Jumlah kanji sampai level itu (N5, N5 sampai N4, dan seterusnya) di Kanji Library. */
export const KANJI_UP_TO: Record<number, number> = { 5: 79, 4: 245, 3: 612, 2: 979, 1: 2211 };

/** strokes = goresan yang membentuk akarnya, dari indeks awal sampai sebelum indeks akhir. */
export type RootKanji = { char: string; strokes: [number, number]; level: number; reading: string; word: string; wordReading: string };
export type KanjiRoot = { char: string; color: string; kanji: RootKanji[] };

const r = (char: string, from: number, to: number, level: number, reading: string, word: string, wordReading: string): RootKanji => ({
  char,
  strokes: [from, to],
  level,
  reading,
  word,
  wordReading,
});

export const ROOTS: KanjiRoot[] = [
  {
    char: "木",
    color: "#2f7a4f",
    kanji: [
      r("木", 0, 4, 5, "き、モク", "木", "き"),
      r("本", 0, 4, 5, "もと、ホン", "本棚", "ほんだな"),
      r("休", 2, 6, 5, "やすむ、キュウ", "夏休み", "なつやすみ"),
      r("林", 0, 8, 2, "はやし、リン", "森林", "しんりん"),
      r("森", 0, 12, 2, "もり、シン", "森", "もり"),
    ],
  },
  {
    char: "水",
    color: "#2563b8",
    kanji: [
      r("水", 0, 4, 5, "みず、スイ", "水", "みず"),
      r("池", 0, 3, 2, "いけ、チ", "池", "いけ"),
      r("泳", 0, 3, 3, "およぐ、エイ", "泳ぐ", "およぐ"),
      r("海", 0, 3, 4, "うみ、カイ", "海", "うみ"),
      r("洗", 0, 3, 3, "あらう、セン", "洗う", "あらう"),
    ],
  },
  {
    char: "日",
    color: "#d97706",
    kanji: [
      r("日", 0, 4, 5, "ひ、ニチ", "毎日", "まいにち"),
      r("明", 0, 4, 4, "あかるい、メイ", "明るい", "あかるい"),
      r("時", 0, 4, 5, "とき、ジ", "時間", "じかん"),
      r("晴", 0, 4, 3, "はれる、セイ", "晴れ", "はれ"),
      r("間", 8, 12, 5, "あいだ、カン", "時間", "じかん"),
    ],
  },
  {
    char: "心",
    color: "#c2417c",
    kanji: [
      r("心", 0, 4, 4, "こころ、シン", "安心", "あんしん"),
      r("忘", 3, 7, 3, "わすれる、ボウ", "忘れ物", "わすれもの"),
      r("思", 5, 9, 4, "おもう、シ", "思い出す", "おもいだす"),
      r("急", 5, 9, 4, "いそぐ、キュウ", "急ぐ", "いそぐ"),
      r("悲", 8, 12, 3, "かなしい、ヒ", "悲しい", "かなしい"),
    ],
  },
  {
    char: "言",
    color: "#5b3fa0",
    kanji: [
      r("言", 0, 7, 4, "いう、ゲン", "言葉", "ことば"),
      r("計", 0, 7, 4, "はかる、ケイ", "時計", "とけい"),
      r("話", 0, 7, 5, "はなす、ワ", "電話", "でんわ"),
      r("語", 0, 7, 5, "かたる、ゴ", "英語", "えいご"),
      r("読", 0, 7, 5, "よむ、ドク", "読書", "どくしょ"),
    ],
  },
];

/** Satu paragraf berita "2025大阪・関西万博開会式開く", Wikinews Jepang, revisi 200131, CC BY 4.0, teks tidak diubah. */
export const NEWS_URL = "https://ja.wikinews.org/w/index.php?oldid=200131";
export const NEWS =
  "一般公開は4月13日から10月13日までの半年間（184日間）にわたり行われ、国内での大規模な万博としては1970年大阪・2005年愛知での万博に次いで20年ぶり3度目となる。万博協会は期間中の来場者は2820万人程度を見込み、一般公開初日の13日はそのうち14万人以上が来場する見込みと予想している。";
const NEWS_KANJI: Record<number, string> = {
  5: "一月日半年間行国大万中来人見上",
  4: "公開知度目会場者以",
  3: "内規愛次期程込初予想",
  2: "般協",
  1: "模博",
  0: "阪",
};
/** Potongan berita: level kanjinya, atau null untuk kana, angka, dan tanda baca yang selalu terbaca. */
export const NEWS_RUNS = [...NEWS].reduce<{ text: string; level: number | null }[]>((out, c) => {
  const hit = Object.entries(NEWS_KANJI).find(([, chars]) => chars.includes(c));
  const level = hit ? Number(hit[0]) : null;
  const last = out.at(-1);
  if (last && level === null && last.level === null) last.text += c;
  else out.push({ text: c, level });
  return out;
}, []);
const newsKanji = NEWS_RUNS.filter((x) => x.level !== null);
/** Persentase kanji di berita ini yang sudah dipelajari sampai level itu. */
export const newsReadable = (level: number) => Math.round((100 * newsKanji.filter((x) => x.level! >= level).length) / newsKanji.length);

/** Contoh soal per level. Urutan `options` tetap, jawabannya `answer`. JFT memakai pilihan dari teks halaman. */
export type SampleQuestion = { id: "5" | "4" | "3" | "2" | "1" | "jft"; label: string; before: string; mark: string; after: string; options?: string[]; answer: number };
export const SAMPLE_QUESTIONS: SampleQuestion[] = [
  { id: "5", label: "N5", before: "", mark: "夏休み", after: "に　海へ　行きました。", options: ["なつやすみ", "なつやつみ", "かやすみ", "なずやすみ"], answer: 0 },
  { id: "4", label: "N4", before: "荷物を　", mark: "運びました", after: "。", options: ["あそびました", "えらびました", "はこびました", "よびました"], answer: 2 },
  { id: "3", label: "N3", before: "約束は　必ず　", mark: "守る", after: "。", options: ["かわる", "まもる", "のこる", "もどる"], answer: 1 },
  { id: "2", label: "N2", before: "時間に　", mark: "余裕", after: "が　ある。", options: ["よゆ", "ようゆう", "ようゆ", "よゆう"], answer: 3 },
  { id: "1", label: "N1", before: "注意を　", mark: "怠って", after: "、けがを　した。", options: ["おこたって", "ことわって", "あやまって", "いつわって"], answer: 0 },
  { id: "jft", label: "JFT", before: "", mark: "本日休業", after: "", answer: 1 },
];

/** Contoh kata dan pasangan dengan 休, artinya di kanji-master-text.ts dengan urutan yang sama. */
export const WORDS: [string, string][] = [
  ["休む", "やすむ"],
  ["休み", "やすみ"],
  ["夏休み", "なつやすみ"],
];
export const MATCH = ["木", "休", "森", "本", "林"];
/** Urutan arti di sisi kanan permainan mencocokkan. */
export const MATCH_ORDER = [2, 0, 4, 1, 3];
