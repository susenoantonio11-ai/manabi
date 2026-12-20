/**
 * Kurikulum kelas Introduce to Japanese (MANABI Foundation, Level 0).
 * Isi huruf memakai romanisasi Hepburn. Contoh kata adalah kata umum bahasa Jepang dengan arti Indonesia dan Inggris.
 * Urutan goresan diambil dari data KanjiVG yang sudah dipakai Kanji Library (public/kanjivg/<hex>.json).
 * Modul tanpa pertemuan berarti materinya belum disusun (tampil "Segera"), bukan data contoh.
 */
export type Kana = { kana: string; romaji: string };
export type ExampleWord = { word: string; romaji: string; id: string; en: string };
export type ClassLesson = {
  id: string;
  number: number;
  /** Rentang huruf, misalnya "あ – こ" */
  range: string;
  rows: Kana[][];
  examples: ExampleWord[];
};
export type ClassModule = {
  id: string;
  number: number;
  /** Kunci i18n judul modul: intro.modules.<id> */
  key: "basics" | "hiragana" | "katakana" | "pronunciation" | "vocabulary";
  lessons: ClassLesson[];
};

const row = (s: string): Kana[] =>
  s.split(" ").map((pair) => {
    const [kana, romaji] = pair.split(":");
    return { kana, romaji };
  });
const ex = (word: string, romaji: string, id: string, en: string): ExampleWord => ({ word, romaji, id, en });

export const HIRAGANA_LESSONS: ClassLesson[] = [
  {
    id: "h1",
    number: 1,
    range: "あ – こ",
    rows: [row("あ:a い:i う:u え:e お:o"), row("か:ka き:ki く:ku け:ke こ:ko")],
    examples: [
      ex("あめ", "ame", "hujan / permen", "rain / candy"),
      ex("いぬ", "inu", "anjing", "dog"),
      ex("うみ", "umi", "laut", "sea"),
      ex("えき", "eki", "stasiun", "station"),
      ex("おにぎり", "onigiri", "nasi kepal", "rice ball"),
      ex("かお", "kao", "wajah", "face"),
      ex("こえ", "koe", "suara", "voice"),
      ex("いけ", "ike", "kolam", "pond"),
    ],
  },
  {
    id: "h2",
    number: 2,
    range: "さ – そ",
    rows: [row("さ:sa し:shi す:su せ:se そ:so")],
    examples: [
      ex("さかな", "sakana", "ikan", "fish"),
      ex("しお", "shio", "garam", "salt"),
      ex("すし", "sushi", "sushi", "sushi"),
      ex("せかい", "sekai", "dunia", "world"),
      ex("そら", "sora", "langit", "sky"),
    ],
  },
  {
    id: "h3",
    number: 3,
    range: "た – と",
    rows: [row("た:ta ち:chi つ:tsu て:te と:to")],
    examples: [
      ex("たこ", "tako", "gurita", "octopus"),
      ex("ちず", "chizu", "peta", "map"),
      ex("つくえ", "tsukue", "meja", "desk"),
      ex("て", "te", "tangan", "hand"),
      ex("とけい", "tokei", "jam", "clock"),
    ],
  },
  {
    id: "h4",
    number: 4,
    range: "な – の",
    rows: [row("な:na に:ni ぬ:nu ね:ne の:no")],
    examples: [
      ex("なつ", "natsu", "musim panas", "summer"),
      ex("にく", "niku", "daging", "meat"),
      ex("ぬの", "nuno", "kain", "cloth"),
      ex("ねこ", "neko", "kucing", "cat"),
      ex("のり", "nori", "rumput laut kering", "dried seaweed"),
    ],
  },
  {
    id: "h5",
    number: 5,
    range: "は – ほ",
    rows: [row("は:ha ひ:hi ふ:fu へ:he ほ:ho")],
    examples: [
      ex("はな", "hana", "bunga", "flower"),
      ex("ひと", "hito", "orang", "person"),
      ex("ふね", "fune", "kapal", "ship"),
      ex("へや", "heya", "kamar", "room"),
      ex("ほし", "hoshi", "bintang", "star"),
    ],
  },
  {
    id: "h6",
    number: 6,
    range: "ま – も",
    rows: [row("ま:ma み:mi む:mu め:me も:mo")],
    examples: [
      ex("まど", "mado", "jendela", "window"),
      ex("みみ", "mimi", "telinga", "ear"),
      ex("むし", "mushi", "serangga", "insect"),
      ex("め", "me", "mata", "eye"),
      ex("もも", "momo", "buah persik", "peach"),
    ],
  },
  {
    id: "h7",
    number: 7,
    range: "や – よ",
    rows: [row("や:ya ゆ:yu よ:yo")],
    examples: [
      ex("やま", "yama", "gunung", "mountain"),
      ex("ゆき", "yuki", "salju", "snow"),
      ex("よる", "yoru", "malam", "night"),
      ex("やさい", "yasai", "sayuran", "vegetables"),
      ex("ゆめ", "yume", "mimpi", "dream"),
    ],
  },
  {
    id: "h8",
    number: 8,
    range: "ら – ろ",
    rows: [row("ら:ra り:ri る:ru れ:re ろ:ro")],
    examples: [
      ex("さくら", "sakura", "bunga sakura", "cherry blossom"),
      ex("りんご", "ringo", "apel", "apple"),
      ex("くるま", "kuruma", "mobil", "car"),
      ex("れきし", "rekishi", "sejarah", "history"),
      ex("ろうか", "rōka", "lorong", "corridor"),
    ],
  },
  {
    id: "h9",
    number: 9,
    range: "わ – ん",
    rows: [row("わ:wa を:o ん:n")],
    examples: [
      ex("わたし", "watashi", "saya", "I, me"),
      ex("ほん", "hon", "buku", "book"),
      ex("ほんを よむ", "hon o yomu", "membaca buku", "to read a book"),
      ex("でんわ", "denwa", "telepon", "telephone"),
      ex("かばん", "kaban", "tas", "bag"),
    ],
  },
  {
    id: "h10",
    number: 10,
    range: "が – ぼ",
    rows: [
      row("が:ga ぎ:gi ぐ:gu げ:ge ご:go"),
      row("ざ:za じ:ji ず:zu ぜ:ze ぞ:zo"),
      row("だ:da ぢ:ji づ:zu で:de ど:do"),
      row("ば:ba び:bi ぶ:bu べ:be ぼ:bo"),
    ],
    examples: [
      ex("かぜ", "kaze", "angin", "wind"),
      ex("めがね", "megane", "kacamata", "glasses"),
      ex("ごはん", "gohan", "nasi / makanan", "cooked rice / meal"),
      ex("でんき", "denki", "listrik / lampu", "electricity / light"),
      ex("ぶた", "buta", "babi", "pig"),
    ],
  },
  {
    id: "h11",
    number: 11,
    range: "ぱ – ぽ",
    rows: [row("ぱ:pa ぴ:pi ぷ:pu ぺ:pe ぽ:po")],
    examples: [
      ex("てんぷら", "tenpura", "tempura", "tempura"),
      ex("さんぽ", "sanpo", "jalan-jalan", "a walk"),
      ex("えんぴつ", "enpitsu", "pensil", "pencil"),
      ex("しんぱい", "shinpai", "khawatir", "worry"),
      ex("ぺこぺこ", "pekopeko", "sangat lapar", "starving"),
    ],
  },
  {
    id: "h12",
    number: 12,
    range: "きゃ – りょ",
    rows: [
      row("きゃ:kya きゅ:kyu きょ:kyo"),
      row("しゃ:sha しゅ:shu しょ:sho"),
      row("ちゃ:cha ちゅ:chu ちょ:cho"),
      row("にゃ:nya にゅ:nyu にょ:nyo"),
      row("ひゃ:hya ひゅ:hyu ひょ:hyo"),
      row("みゃ:mya みゅ:myu みょ:myo"),
      row("りゃ:rya りゅ:ryu りょ:ryo"),
    ],
    examples: [
      ex("きょう", "kyō", "hari ini", "today"),
      ex("しゃしん", "shashin", "foto", "photo"),
      ex("おちゃ", "ocha", "teh", "tea"),
      ex("りょこう", "ryokō", "perjalanan wisata", "travel"),
      ex("びょういん", "byōin", "rumah sakit", "hospital"),
    ],
  },
];

export const INTRO_MODULES: ClassModule[] = [
  { id: "m1", number: 1, key: "basics", lessons: [] },
  { id: "m2", number: 2, key: "hiragana", lessons: HIRAGANA_LESSONS },
  { id: "m3", number: 3, key: "katakana", lessons: [] },
  { id: "m4", number: 4, key: "pronunciation", lessons: [] },
  { id: "m5", number: 5, key: "vocabulary", lessons: [] },
];

export const INTRO_TOTAL_LESSONS = INTRO_MODULES.reduce((n, m) => n + m.lessons.length, 0);

export function findLesson(id: string | null | undefined): { module: ClassModule; lesson: ClassLesson } {
  for (const m of INTRO_MODULES) {
    const lesson = m.lessons.find((l) => l.id === id);
    if (lesson) return { module: m, lesson };
  }
  return { module: INTRO_MODULES[1], lesson: HIRAGANA_LESSONS[0] };
}
