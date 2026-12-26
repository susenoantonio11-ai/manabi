/**
 * Kurikulum kelas Introduce to Japanese (docs/142), susunannya sama dengan buku kurikulum MANABI: 36 pertemuan huruf (19 hiragana,
 * 17 katakana) dan 65 hari. Di sini hanya huruf, romanisasi Hepburn, dan judul harinya. Isi harinya, kata, percakapan, latihan, dan
 * suaranya berhak cipta, jadi tidak ada di repo dan dibaca dari paket buku (components/intro/class-pack.ts).
 * Urutan goresan dari data KanjiVG yang sudah dipakai Kanji Library (public/kanjivg/<hex>.json).
 */
import outline from "@/components/about/curriculum-outline.json";

/** clip = suara huruf ini di paket buku, untuk huruf yang belum ada di suara bawaan. */
export type Kana = { kana: string; romaji: string; clip?: string };
export type ExampleWord = { word: string; romaji: string; id: string; en: string; clip?: string };
export type Script = "hiragana" | "katakana";
export type ClassLesson = {
  kind: "letters";
  /** Tetap selamanya: progres, catatan, dan video siswa memakai id ini. Pertemuan yang isinya tidak berubah memakai id lamanya. */
  id: string;
  /** Pertemuan di buku, misalnya "h3". */
  book: string;
  /** Pertemuan lama yang dipecah menjadi beberapa pertemuan, termasuk yang ini. */
  was?: string;
  number: number;
  day: number;
  script: Script;
  /** Rentang huruf, misalnya "さ – そ" */
  range: string;
  rows: Kana[][];
  examples: ExampleWord[];
};
export type DayLesson = { kind: "day"; id: string; number: number; day: number; title: string; /** Huruf atau kanji yang mewakili harinya. */ sign: string };
export type IntroLesson = ClassLesson | DayLesson;
export type ClassModule = {
  id: string;
  number: number;
  /** Kunci i18n judul modul: intro.modules.<key> */
  key: Script | "sprout" | "leaf" | "tip";
  days: [from: number, to: number];
  lessons: IntroLesson[];
};

const row = (s: string): Kana[] =>
  s.split(" ").map((pair) => {
    const [kana, romaji] = pair.split(":");
    return { kana, romaji };
  });
const ex = (word: string, romaji: string, id: string, en: string): ExampleWord => ({ word, romaji, id, en });

/** Hiragana menjadi katakana. Tanda lain (spasi, –) tidak berubah. */
export const toKatakana = (s: string) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

/** Kata contoh bawaan. Tanpa paket buku, setiap pertemuan hanya memakai kata yang semua hurufnya sudah diajarkan. */
const WORDS: ExampleWord[] = [
  ex("あめ", "ame", "hujan / permen", "rain / candy"),
  ex("いぬ", "inu", "anjing", "dog"),
  ex("うみ", "umi", "laut", "sea"),
  ex("えき", "eki", "stasiun", "station"),
  ex("おにぎり", "onigiri", "nasi kepal", "rice ball"),
  ex("かお", "kao", "wajah", "face"),
  ex("こえ", "koe", "suara", "voice"),
  ex("いけ", "ike", "kolam", "pond"),
  ex("さかな", "sakana", "ikan", "fish"),
  ex("しお", "shio", "garam", "salt"),
  ex("すし", "sushi", "sushi", "sushi"),
  ex("せかい", "sekai", "dunia", "world"),
  ex("そら", "sora", "langit", "sky"),
  ex("たこ", "tako", "gurita", "octopus"),
  ex("ちず", "chizu", "peta", "map"),
  ex("つくえ", "tsukue", "meja", "desk"),
  ex("て", "te", "tangan", "hand"),
  ex("とけい", "tokei", "jam", "clock"),
  ex("なつ", "natsu", "musim panas", "summer"),
  ex("にく", "niku", "daging", "meat"),
  ex("ぬの", "nuno", "kain", "cloth"),
  ex("ねこ", "neko", "kucing", "cat"),
  ex("のり", "nori", "rumput laut kering", "dried seaweed"),
  ex("はな", "hana", "bunga", "flower"),
  ex("ひと", "hito", "orang", "person"),
  ex("ふね", "fune", "kapal", "ship"),
  ex("へや", "heya", "kamar", "room"),
  ex("ほし", "hoshi", "bintang", "star"),
  ex("まど", "mado", "jendela", "window"),
  ex("みみ", "mimi", "telinga", "ear"),
  ex("むし", "mushi", "serangga", "insect"),
  ex("め", "me", "mata", "eye"),
  ex("もも", "momo", "buah persik", "peach"),
  ex("やま", "yama", "gunung", "mountain"),
  ex("ゆき", "yuki", "salju", "snow"),
  ex("よる", "yoru", "malam", "night"),
  ex("やさい", "yasai", "sayuran", "vegetables"),
  ex("ゆめ", "yume", "mimpi", "dream"),
  ex("さくら", "sakura", "bunga sakura", "cherry blossom"),
  ex("りんご", "ringo", "apel", "apple"),
  ex("くるま", "kuruma", "mobil", "car"),
  ex("れきし", "rekishi", "sejarah", "history"),
  ex("ろうか", "rōka", "lorong", "corridor"),
  ex("わたし", "watashi", "saya", "I, me"),
  ex("ほん", "hon", "buku", "book"),
  ex("ほんを よむ", "hon o yomu", "membaca buku", "to read a book"),
  ex("でんわ", "denwa", "telepon", "telephone"),
  ex("かばん", "kaban", "tas", "bag"),
  ex("かぜ", "kaze", "angin", "wind"),
  ex("めがね", "megane", "kacamata", "glasses"),
  ex("ごはん", "gohan", "nasi / makanan", "cooked rice / meal"),
  ex("でんき", "denki", "listrik / lampu", "electricity / light"),
  ex("ぶた", "buta", "babi", "pig"),
  ex("てんぷら", "tenpura", "tempura", "tempura"),
  ex("さんぽ", "sanpo", "jalan-jalan", "a walk"),
  ex("えんぴつ", "enpitsu", "pensil", "pencil"),
  ex("しんぱい", "shinpai", "khawatir", "worry"),
  ex("ぺこぺこ", "pekopeko", "sangat lapar", "starving"),
  ex("きょう", "kyō", "hari ini", "today"),
  ex("しゃしん", "shashin", "foto", "photo"),
  ex("おちゃ", "ocha", "teh", "tea"),
  ex("りょこう", "ryokō", "perjalanan wisata", "travel"),
  ex("びょういん", "byōin", "rumah sakit", "hospital"),
  ex("アイス", "aisu", "es krim", "ice cream"),
  ex("カメラ", "kamera", "kamera", "camera"),
  ex("ケーキ", "kēki", "kue", "cake"),
  ex("ココア", "kokoa", "cokelat panas", "cocoa"),
  ex("キウイ", "kiui", "kiwi", "kiwi"),
  ex("サッカー", "sakkā", "sepak bola", "football"),
  ex("シャツ", "shatsu", "kemeja", "shirt"),
  ex("スープ", "sūpu", "sup", "soup"),
  ex("セーター", "sētā", "sweter", "sweater"),
  ex("ソース", "sōsu", "saus", "sauce"),
  ex("タクシー", "takushī", "taksi", "taxi"),
  ex("チーズ", "chīzu", "keju", "cheese"),
  ex("ツアー", "tsuā", "tur wisata", "tour"),
  ex("テレビ", "terebi", "televisi", "television"),
  ex("トマト", "tomato", "tomat", "tomato"),
  ex("ナイフ", "naifu", "pisau", "knife"),
  ex("テニス", "tenisu", "tenis", "tennis"),
  ex("カヌー", "kanū", "kano", "canoe"),
  ex("ネクタイ", "nekutai", "dasi", "necktie"),
  ex("ノート", "nōto", "buku catatan", "notebook"),
  ex("ハンカチ", "hankachi", "sapu tangan", "handkerchief"),
  ex("コーヒー", "kōhī", "kopi", "coffee"),
  ex("フォーク", "fōku", "garpu", "fork"),
  ex("ヘルメット", "herumetto", "helm", "helmet"),
  ex("ホテル", "hoteru", "hotel", "hotel"),
  ex("マスク", "masuku", "masker", "face mask"),
  ex("ミルク", "miruku", "susu", "milk"),
  ex("ゲーム", "gēmu", "permainan", "game"),
  ex("メニュー", "menyū", "menu", "menu"),
  ex("モデル", "moderu", "model", "model"),
  ex("タイヤ", "taiya", "ban", "tyre"),
  ex("ユーモア", "yūmoa", "humor", "humour"),
  ex("ヨーグルト", "yōguruto", "yogurt", "yogurt"),
  ex("ヨガ", "yoga", "yoga", "yoga"),
  ex("ヨット", "yotto", "kapal layar", "sailing boat"),
  ex("ラジオ", "rajio", "radio", "radio"),
  ex("リモコン", "rimokon", "remote", "remote control"),
  ex("ルール", "rūru", "aturan", "rule"),
  ex("レストラン", "resutoran", "restoran", "restaurant"),
  ex("ロボット", "robotto", "robot", "robot"),
  ex("ワイン", "wain", "anggur (minuman)", "wine"),
  ex("パン", "pan", "roti", "bread"),
  ex("ボタン", "botan", "kancing / tombol", "button"),
  ex("スプーン", "supūn", "sendok", "spoon"),
  ex("ワンピース", "wanpīsu", "gaun terusan", "dress"),
  ex("ガラス", "garasu", "kaca", "glass"),
  ex("ギター", "gitā", "gitar", "guitar"),
  ex("バス", "basu", "bus", "bus"),
  ex("ビザ", "biza", "visa", "visa"),
  ex("ドア", "doa", "pintu", "door"),
  ex("パスポート", "pasupōto", "paspor", "passport"),
  ex("ピアノ", "piano", "piano", "piano"),
  ex("プール", "pūru", "kolam renang", "swimming pool"),
  ex("ペン", "pen", "pulpen", "pen"),
  ex("ポスト", "posuto", "kotak pos", "postbox"),
  ex("キャベツ", "kyabetsu", "kubis", "cabbage"),
  ex("シャワー", "shawā", "pancuran mandi", "shower"),
  ex("チョコレート", "chokorēto", "cokelat", "chocolate"),
  ex("ジュース", "jūsu", "jus", "juice"),
  ex("ニュース", "nyūsu", "berita", "news"),
];

const Y = ["きゃ:kya きゅ:kyu きょ:kyo", "しゃ:sha しゅ:shu しょ:sho", "ちゃ:cha ちゅ:chu ちょ:cho", "にゃ:nya にゅ:nyu にょ:nyo", "ひゃ:hya ひゅ:hyu ひょ:hyo", "みゃ:mya みゅ:myu みょ:myo", "りゃ:rya りゅ:ryu りょ:ryo", "ぎゃ:gya ぎゅ:gyu ぎょ:gyo", "じゃ:ja じゅ:ju じょ:jo", "びゃ:bya びゅ:byu びょ:byo", "ぴゃ:pya ぴゅ:pyu ぴょ:pyo"];
/** Baris huruf tiap pertemuan. was = pertemuan lama yang memuat baris ini bersama baris lain, id = pertemuan lama dengan isi yang sama. */
const HIRAGANA: { rows: string[]; id?: number; was?: number }[] = [
  { rows: ["あ:a い:i う:u え:e お:o"], was: 1 },
  { rows: ["か:ka き:ki く:ku け:ke こ:ko"], was: 1 },
  { rows: ["さ:sa し:shi す:su せ:se そ:so"], id: 2 },
  { rows: ["た:ta ち:chi つ:tsu て:te と:to"], id: 3 },
  { rows: ["な:na に:ni ぬ:nu ね:ne の:no"], id: 4 },
  { rows: ["は:ha ひ:hi ふ:fu へ:he ほ:ho"], id: 5 },
  { rows: ["ま:ma み:mi む:mu め:me も:mo"], id: 6 },
  { rows: ["や:ya ゆ:yu よ:yo"], id: 7 },
  { rows: ["ら:ra り:ri る:ru れ:re ろ:ro"], id: 8 },
  { rows: ["わ:wa を:o ん:n"], id: 9 },
  { rows: ["が:ga ぎ:gi ぐ:gu げ:ge ご:go"], was: 10 },
  { rows: ["ざ:za じ:ji ず:zu ぜ:ze ぞ:zo"], was: 10 },
  { rows: ["だ:da ぢ:ji づ:zu で:de ど:do"], was: 10 },
  { rows: ["ば:ba び:bi ぶ:bu べ:be ぼ:bo"], was: 10 },
  { rows: ["ぱ:pa ぴ:pi ぷ:pu ぺ:pe ぽ:po"], id: 11 },
  { rows: Y.slice(0, 3), was: 12 },
  { rows: Y.slice(3, 7), was: 12 },
  { rows: Y.slice(7) },
  { rows: ["っ:- ああ:aa いい:ii うう:uu えい:ee おう:oo"] },
];
const KATAKANA: typeof HIRAGANA = [
  ...HIRAGANA.slice(0, 15).map((l, i) => ({ ...l, rows: l.rows.map((r) => toKatakana(r) + (i ? "" : " ー:-")) })),
  { rows: Y.map(toKatakana), was: 12 },
  { rows: ["ッ:- ティ:ti ディ:di トゥ:tu ドゥ:du", "ファ:fa フィ:fi フェ:fe フォ:fo", "ウィ:wi ウェ:we シェ:she チェ:che ジェ:je"] },
];

function letters(script: Script, list: typeof HIRAGANA): ClassLesson[] {
  const p = script === "hiragana" ? "h" : "k";
  const taught = new Set<string>();
  return list.map((l, i) => {
    const book = `${p}${i + 1}`;
    const rows = l.rows.map(row);
    const own = rows.flat().map((x) => x.kana);
    for (const c of own.join("")) taught.add(c);
    const [a, b] = [rows[0][0].kana, rows.at(-1)!.at(-1)!.kana];
    return {
      kind: "letters",
      id: l.id ? `${p}${l.id}` : `b${book}`,
      book,
      ...(l.was && { was: `${p}${l.was}` }),
      number: i + 1,
      day: outline.letters.find((x) => x.id === book)!.d,
      script,
      range: `${a} – ${b === "ー" ? rows[0].at(-2)!.kana : b}`,
      rows,
      examples: WORDS.filter((w) => [...w.word].every((c) => taught.has(c)) && own.some((k) => w.word.includes(k))).slice(0, 8),
    };
  });
}
export const HIRAGANA_LESSONS = letters("hiragana", HIRAGANA);
export const KATAKANA_LESSONS = letters("katakana", KATAKANA);
export const LETTER_LESSONS: ClassLesson[] = [...HIRAGANA_LESSONS, ...KATAKANA_LESSONS];
export const DAY_LESSONS: DayLesson[] = outline.days.map((d) => ({ kind: "day", id: `hari-${d.n}`, number: d.n, day: d.n, title: d.t, sign: d.k }));

/** Huruf di hari itu dulu, lalu pelajaran harinya: kata dan percakapannya memakai huruf yang baru dipelajari. */
const between = (from: number, to: number): IntroLesson[] => DAY_LESSONS.slice(from - 1, to).flatMap((d) => [...LETTER_LESSONS.filter((l) => l.day === d.day), d]);
const MODULES: [id: string, key: ClassModule["key"], from: number, to: number][] = [
  ["m2", "hiragana", 1, 8],
  ["m3", "katakana", 9, 15],
  ["s2", "sprout", 16, 30],
  ["s3", "leaf", 31, 45],
  ["s4", "tip", 46, 65],
];
export const INTRO_MODULES: ClassModule[] = MODULES.map(([id, key, from, to], i) => ({ id, number: i + 1, key, days: [from, to], lessons: between(from, to) }));
export const ALL_LESSONS: IntroLesson[] = INTRO_MODULES.flatMap((m) => m.lessons);
export const INTRO_TOTAL_LESSONS = ALL_LESSONS.length;

/** Pertemuan lama yang dipecah (misalnya h1 = あ sampai こ) menjadi semua pertemuan penggantinya. Id lain tidak berubah. */
export function currentIds(id: string): string[] {
  const now = LETTER_LESSONS.filter((l) => l.was === id).map((l) => l.id);
  return now.length ? now : [id];
}
export const lessonOf = (id: string | null | undefined) => (id ? ALL_LESSONS.find((l) => l.id === currentIds(id)[0]) : undefined);
export function findLesson(id: string | null | undefined): { module: ClassModule; lesson: IntroLesson } {
  const lesson = lessonOf(id) ?? HIRAGANA_LESSONS[0];
  return { lesson, module: INTRO_MODULES.find((m) => m.lessons.includes(lesson))! };
}
