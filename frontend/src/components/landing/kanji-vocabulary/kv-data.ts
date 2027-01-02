// Data tetap halaman Kanji & Vocabulary Master Class (docs/244). Banyaknya kanji dan kata serta urutannya sama dengan kelasnya,
// dicocokkan e2e/kanji-vocabulary.mjs dengan API. Gambar garis dan soal contohnya buatan MANABI.
import STROKES from "./strokes.json";

/** Goresan KanjiVG: d = jalurnya, l = letak nomornya, len = panjangnya. */
export type Strokes = { d: string[]; l: number[][]; len: number[] };
export const strokesOf = (c: string) => (STROKES as unknown as Record<string, Strokes>)[c];

/** Tiga tulisan berurutan: id, en, ja. */
type Three = [string, string, string];

export const LEVELS = [
  { n: 5, kanji: 79, words: 717 },
  { n: 4, kanji: 166, words: 667 },
  { n: 3, kanji: 367, words: 2139 },
  { n: 2, kanji: 367, words: 1809 },
  { n: 1, kanji: 1232, words: 2699 },
] as const;
export const TOTAL = { kanji: 2211, words: 8031 };
/** Sepuluh kanji atau sepuluh kata per pertemuan. */
export const lessonsOf = (l: { kanji: number; words: number }) => Math.ceil(l.kanji / 10) + Math.ceil(l.words / 10);

/** [kanji, bacaan, id, en] */
export const FIRST_KANJI: Record<number, [string, string, string, string][]> = {
  5: [["日", "ニチ", "hari, matahari", "day, sun"], ["一", "イチ", "satu", "one"], ["国", "コク", "negara", "country"], ["人", "ジン", "orang", "person"], ["年", "ネン", "tahun", "year"], ["大", "ダイ", "besar", "large"], ["十", "ジュウ", "sepuluh", "ten"], ["二", "ニ", "dua", "two"], ["本", "ホン", "buku, asal", "book, origin"], ["中", "チュウ", "tengah", "middle"]],
  4: [["会", "カイ", "bertemu", "meet"], ["同", "ドウ", "sama", "same"], ["事", "ジ", "hal", "matter"], ["自", "ジ", "diri sendiri", "oneself"], ["社", "シャ", "perusahaan", "company"], ["発", "ハツ", "berangkat", "departure"], ["者", "シャ", "orang", "person"], ["地", "チ", "tanah", "ground"], ["業", "ギョウ", "usaha", "business"], ["方", "ホウ", "arah", "direction"]],
  3: [["政", "セイ", "politik", "politics"], ["議", "ギ", "musyawarah", "debate"], ["民", "ミン", "rakyat", "people"], ["連", "レン", "menyertai", "take along"], ["対", "タイ", "berlawanan", "opposite"], ["部", "ブ", "bagian", "section"], ["合", "ゴウ", "cocok", "fit"], ["市", "シ", "kota", "city"], ["内", "ナイ", "di dalam", "inside"], ["相", "ソウ", "saling", "mutual"]],
  2: [["党", "トウ", "partai", "party"], ["協", "キョウ", "kerja sama", "cooperate"], ["総", "ソウ", "seluruh", "whole"], ["区", "ク", "distrik", "ward"], ["領", "リョウ", "wilayah", "territory"], ["県", "ケン", "prefektur", "prefecture"], ["設", "セツ", "mendirikan", "set up"], ["改", "カイ", "mengubah", "reform"], ["府", "フ", "kantor", "office"], ["査", "サ", "memeriksa", "inspect"]],
  1: [["氏", "シ", "marga", "surname"], ["統", "トウ", "menyatukan", "unite"], ["保", "ホ", "menjaga", "protect"], ["第", "ダイ", "urutan ke-", "No."], ["結", "ケツ", "mengikat", "tie"], ["派", "ハ", "aliran", "faction"], ["案", "アン", "usulan", "proposal"], ["策", "サク", "siasat", "plan"], ["基", "キ", "dasar", "base"], ["価", "カ", "nilai", "value"]],
};
/** [kata, bacaan, id, en] */
export const FIRST_WORDS: Record<number, [string, string, string, string][]> = {
  5: [["秋", "あき", "musim gugur", "autumn"], ["足", "あし", "kaki", "foot, leg"], ["後", "あと", "sesudah", "after"], ["言う", "いう", "berkata", "to say"], ["一番", "いちばん", "nomor satu", "number one"], ["いつ", "", "kapan", "when"], ["意味", "いみ", "arti", "meaning"], ["映画", "えいが", "film", "film"], ["男", "おとこ", "laki-laki", "man"], ["音楽", "おんがく", "musik", "music"]],
  4: [["安全", "あんぜん", "aman", "safety"], ["意見", "いけん", "pendapat", "opinion"], ["行う", "おこなう", "melakukan", "to carry out"], ["夫", "おっと", "suami", "husband"], ["会議", "かいぎ", "rapat", "meeting"], ["形", "かたち", "bentuk", "shape"], ["関係", "かんけい", "hubungan", "relation"], ["気", "き", "hati, perasaan", "mind, mood"], ["気持ち", "きもち", "perasaan", "feeling"], ["客", "きゃく", "tamu", "guest"]],
  3: [["相手", "あいて", "lawan, mitra", "partner"], ["明らか", "あきらか", "jelas", "clear"], ["新た", "あらた", "baru", "new"], ["委員", "いいん", "anggota komite", "committee member"], ["維持", "いじ", "pemeliharaan", "maintenance"], ["一時", "いちじ", "sementara", "for a time"], ["市場", "いちば", "pasar", "market"], ["一般", "いっぱん", "umum", "general"], ["一方", "いっぽう", "di sisi lain", "on the other hand"], ["違反", "いはん", "pelanggaran", "violation"]],
  2: [["改正", "かいせい", "revisi", "revision"], ["基準", "きじゅん", "standar", "standard"], ["規準", "きじゅん", "patokan", "criterion"], ["強化", "きょうか", "penguatan", "strengthening"], ["構造", "こうぞう", "struktur", "structure"], ["交流", "こうりゅう", "pertukaran", "exchange"], ["姿勢", "しせい", "postur, sikap", "posture"], ["周辺", "しゅうへん", "sekitar", "surroundings"], ["自宅", "じたく", "rumah sendiri", "one's home"], ["政党", "せいとう", "partai politik", "political party"]],
  1: [["意向", "いこう", "niat", "intention"], ["動き", "うごき", "gerakan", "movement"], ["大幅", "おおはば", "besar-besaran", "drastic"], ["雄", "おす", "jantan", "male (animal)"], ["改革", "かいかく", "reformasi", "reform"], ["会見", "かいけん", "jumpa pers", "press conference"], ["会談", "かいだん", "perundingan", "talks"], ["開発", "かいはつ", "pengembangan", "development"], ["株式", "かぶしき", "saham", "shares"], ["幹部", "かんぶ", "pimpinan", "executive"]],
};

const Y = "#ffd83d";
const B = "#b9d3f5";
const W = "#fff";
const N = "none";
/** [warna isi, jalur SVG], kotak 120 x 100. */
export const ART: Record<string, [string, string][]> = {
  phone: [[B, "M40 8h40a7 7 0 0 1 7 7v70a7 7 0 0 1-7 7H40a7 7 0 0 1-7-7V15a7 7 0 0 1 7-7z"], [W, "M42 20h36v52H42z"], [Y, "M60 77a4 4 0 1 0 .1 0z"]],
  bulb: [[Y, "M60 8a29 29 0 0 0-16 53c4 3 5 6 5 11h22c0-5 1-8 5-11A29 29 0 0 0 60 8z"], [B, "M49 72h22v14q0 6-6 6H55q-6 0-6-6z"], [N, "M49 80h22M52 44l8 8 8-8M60 52v20"]],
  train: [[N, "M38 84L26 97M82 84L94 97"], [B, "M30 86V30C30 8 90 8 90 30V86z"], [W, "M38 30h44v24h-44z"], [Y, "M39 70a5 5 0 1 0 10 0a5 5 0 1 0-10 0zM71 70a5 5 0 1 0 10 0a5 5 0 1 0-10 0z"]],
  battery: [[B, "M14 30h80v42H14z"], [Y, "M14 30h34v42H14z"], [W, "M94 42h10v18H94z"], [N, "M74 42v18M65 51h18"]],
  candle: [[W, "M46 44h28v44H46z"], [Y, "M60 8c9 12 12 17 12 22a12 12 0 0 1-24 0c0-5 3-10 12-22z"], [B, "M30 86h60v7H30z"], [N, "M60 36v8"]],
  car: [[B, "M10 70V54q0-6 7-8l14-3 12-20h38l15 20 10 3q6 2 6 8v16z"], [W, "M43 43l8-13h10v13zM68 30h9l10 13H68z"], [Y, "M22 70a11 11 0 1 0 22 0a11 11 0 1 0-22 0zM76 70a11 11 0 1 0 22 0a11 11 0 1 0-22 0z"]],
  bicycle: [[W, "M8 66a20 20 0 1 0 40 0a20 20 0 1 0-40 0zM72 66a20 20 0 1 0 40 0a20 20 0 1 0-40 0z"], [N, "M28 66L44 34H78L92 66M44 34L58 66H28M58 66L78 34M78 34L74 22H88"], [Y, "M34 28h20v7H34z"]],
  parking: [[B, "M28 8h64v60H28z"], [N, "M60 68v26M44 94h32"], [W, "M50 56V20h14a11 11 0 0 1 0 22H50"]],
  ambulance: [[W, "M8 74V30h66v44zM74 74V42h18l18 18v14z"], [Y, "M34 30V18h16v12z"], [N, "M41 40v20M31 50h20M84 42v18h26"], [B, "M20 76a10 10 0 1 0 20 0a10 10 0 1 0-20 0zM80 76a10 10 0 1 0 20 0a10 10 0 1 0-20 0z"]],
  weather: [[Y, "M62 36a20 20 0 1 0 40 0a20 20 0 1 0-40 0z"], [N, "M82 6v4M108 36h6M101 17l4-4"], [W, "M32 84a17 17 0 0 1-2-34a23 23 0 0 1 44-4a19 19 0 0 1 8 38z"]],
  cheer: [[Y, "M46 24a14 14 0 1 0 28 0a14 14 0 1 0-28 0z"], [B, "M46 44h28l4 32H42z"], [N, "M46 46L24 20M74 46L96 20M52 76v18M68 76v18"]],
  fever: [[W, "M50 16a10 10 0 0 1 20 0V58a18 18 0 1 1-20 0z"], [Y, "M49 73a11 11 0 1 0 22 0a11 11 0 1 0-22 0z"], [N, "M60 62V32M80 20h12M80 33h8M80 46h12"]],
  star: [[Y, "M60 8l14 29 32 4-23 22 6 32-29-15-29 15 6-32L14 41l32-4z"]],
  talk: [[B, "M10 14h62v36H40L28 62V50H10z"], [Y, "M48 44h62v34H94v12L80 78H48z"], [N, "M24 27h34M24 37h22M62 57h34M62 67h22"]],
  topic: [[W, "M14 12h92v56H62L46 86V68H14z"], [N, "M60 24v20"], [Y, "M56 55a4 4 0 1 0 8 0a4 4 0 1 0-8 0z"]],
  hand: [[Y, "M38 92V58L24 46c-5-6 3-12 9-7l9 8V18c0-8 11-8 11 0v22V12c0-8 11-8 11 0v28V16c0-8 11-8 11 0v28V26c0-7 10-7 10 0v40c0 12-6 18-10 26z"]],
  book: [[W, "M60 26C46 14 26 14 12 20V82C26 76 46 76 60 88C74 76 94 76 108 82V20C94 14 74 14 60 26z"], [N, "M60 26V88M24 36c9-2 17 0 24 4M24 52c9-2 17 0 24 4M72 40c7-4 15-6 24-4M72 56c7-4 15-6 24-4"]],
  beach: [[Y, "M16 52C18 14 88 4 104 40C90 34 80 38 74 46C64 36 52 38 46 48C36 42 24 44 16 52z"], [N, "M60 24L72 84"], [B, "M8 84c9-7 17-7 26 0c9-7 17-7 26 0c9-7 17-7 26 0c9-7 17-7 26 0v10H8z"]],
  lunch: [[B, "M12 44h66v40H12z"], [W, "M20 52h26v24H20z"], [Y, "M52 52h18v24H52z"], [N, "M90 16v66M104 16v66"]],
  snow: [[N, "M60 8v84M24 29l72 42M96 29L24 71M50 14l10 10 10-10M50 86l10-10 10 10"], [B, "M50 50a10 10 0 1 0 20 0a10 10 0 1 0-20 0z"]],
  calendar: [[W, "M18 18h84v72H18z"], [B, "M18 18h84v20H18z"], [N, "M38 10v16M82 10v16"], [Y, "M64 50h24v24H64z"]],
  days: [[W, "M14 22h92v66H14z"], [B, "M14 22h92v18H14z"], [N, "M34 14v14M86 14v14M44 40v48M76 40v48"], [Y, "M20 54h18v20H20zM51 54h18v20H51zM82 54h18v20H82z"]],
};

export type Page = {
  c: string;
  on: string;
  level: number;
  mean: Three;
  /** Bentuk pembentuknya dan artinya. Satu saja = gambar. */
  from: [string, Three][];
  /** Bentuk sebelum disederhanakan. */
  old?: string;
  /** [gambar, kata, bacaan, kanji pasangannya, arti pasangannya, arti katanya] */
  words: [string, string, string, string, Three, Three][];
};
export const PAGES: Page[] = [
  { c: "電", on: "デン", level: 5, mean: ["listrik", "electricity", "電気"], from: [["雨", ["hujan", "rain", "あめ"]], ["申", ["kilat", "lightning", "いなずま"]]], words: [
    ["phone", "電話", "でんわ", "話", ["bicara", "talk", "はなす"], ["telepon", "telephone", "遠くの人と話す"]],
    ["bulb", "電気", "でんき", "気", ["tenaga", "energy", "ちから"], ["listrik, lampu", "electricity, light", "あかりをつける"]],
    ["train", "電車", "でんしゃ", "車", ["kendaraan", "vehicle", "のりもの"], ["kereta listrik", "train", "駅から乗る"]],
    ["battery", "電池", "でんち", "池", ["kolam", "pond", "いけ"], ["baterai", "battery", "電気をためる"]],
    ["candle", "停電", "ていでん", "停", ["berhenti", "stop", "とまる"], ["mati listrik", "power cut", "電気が止まる"]],
  ] },
  { c: "車", on: "シャ", level: 5, mean: ["kendaraan", "vehicle", "くるま"], from: [["車", ["gambar kereta dengan rodanya", "a picture of a cart and its wheels", "車輪のある車の形"]]], words: [
    ["car", "自動車", "じどうしゃ", "動", ["bergerak", "move", "うごく"], ["mobil", "car", "道を走る"]],
    ["bicycle", "自転車", "じてんしゃ", "転", ["berputar", "turn", "ころがる"], ["sepeda", "bicycle", "足でこぐ"]],
    ["train", "電車", "でんしゃ", "電", ["listrik", "electric", "電気"], ["kereta listrik", "train", "駅から乗る"]],
    ["parking", "駐車場", "ちゅうしゃじょう", "場", ["tempat", "place", "ばしょ"], ["tempat parkir", "car park", "車を止める"]],
    ["ambulance", "救急車", "きゅうきゅうしゃ", "急", ["darurat", "urgent", "いそぐ"], ["ambulans", "ambulance", "病院へ運ぶ"]],
  ] },
  { c: "気", on: "キ", level: 5, mean: ["udara, tenaga", "air, spirit", "空気、こころ"], from: [["气", ["udara", "air", "空気"]], ["米", ["beras", "rice", "こめ"]]], old: "氣", words: [
    ["weather", "天気", "てんき", "天", ["langit", "sky", "そら"], ["cuaca", "weather", "晴れや雨"]],
    ["cheer", "元気", "げんき", "元", ["asal", "origin", "もと"], ["sehat, semangat", "lively, well", "体も心もいい"]],
    ["fever", "病気", "びょうき", "病", ["sakit", "ill", "やまい"], ["penyakit", "illness", "体の具合が悪い"]],
    ["bulb", "電気", "でんき", "電", ["listrik", "electric", "電気"], ["listrik, lampu", "electricity, light", "あかりをつける"]],
    ["star", "人気", "にんき", "人", ["orang", "person", "ひと"], ["populer", "popularity", "みんなが好き"]],
  ] },
  { c: "話", on: "ワ", level: 5, mean: ["bicara, cerita", "talk, story", "はなし"], from: [["言", ["kata", "word", "ことば"]], ["舌", ["tanda bunyi", "sound part", "音を表す"]]], words: [
    ["phone", "電話", "でんわ", "電", ["listrik", "electric", "電気"], ["telepon", "telephone", "遠くの人と話す"]],
    ["talk", "会話", "かいわ", "会", ["bertemu", "meet", "あう"], ["percakapan", "conversation", "二人で話す"]],
    ["topic", "話題", "わだい", "題", ["judul", "title", "だい"], ["topik", "topic", "話すこと"]],
    ["hand", "手話", "しゅわ", "手", ["tangan", "hand", "て"], ["bahasa isyarat", "sign language", "手で話す"]],
    ["book", "昔話", "むかしばなし", "昔", ["dahulu", "long ago", "むかし"], ["dongeng", "folk tale", "古いお話"]],
  ] },
  { c: "休", on: "キュウ", level: 5, mean: ["istirahat", "rest", "やすむ"], from: [["人", ["orang", "person", "ひと"]], ["木", ["pohon", "tree", "き"]]], words: [
    ["beach", "夏休み", "なつやすみ", "夏", ["musim panas", "summer", "なつ"], ["liburan musim panas", "summer holiday", "夏の長い休み"]],
    ["lunch", "昼休み", "ひるやすみ", "昼", ["siang", "midday", "ひる"], ["istirahat siang", "lunch break", "お昼を食べる"]],
    ["snow", "冬休み", "ふゆやすみ", "冬", ["musim dingin", "winter", "ふゆ"], ["liburan musim dingin", "winter holiday", "年末の休み"]],
    ["calendar", "休日", "きゅうじつ", "日", ["hari", "day", "ひ"], ["hari libur", "day off", "仕事がない日"]],
    ["days", "連休", "れんきゅう", "連", ["berturut-turut", "in a row", "つづく"], ["libur beruntun", "long weekend", "休みが続く"]],
  ] },
];
/** Kanji yang ditulis di jalur Kanji. */
export const TRACK_KANJI = "約";

/** Lima jenis soal 文字・語彙 dengan satu contoh soal N4 buatan MANABI. _..._ = kata yang digarisbawahi. Penjelasannya di kv-text.ts. */
export const QUESTIONS = [
  { kind: "漢字読み", ask: "ホテルを _予約_ しました。", options: ["よたく", "よやく", "ゆやく", "ようやく"], right: 1 },
  { kind: "表記", ask: "友だちと 会う _やくそく_ を しました。", options: ["約則", "的束", "約束", "的則"], right: 2 },
  { kind: "文脈規定", ask: "レストランへ 行く 前に、電話で（　　）を しました。", options: ["故障", "予約", "見物", "卒業"], right: 1 },
  { kind: "言い換え類義", ask: "この 店は いつも _こんで います_。", options: ["人が 多いです", "人が 少ないです", "ねだんが 高いです", "駅から 遠いです"], right: 0 },
  { kind: "用法", ask: "予定", options: ["この 予定は おいしいです。", "予定を かぶって 出かけます。", "予定が いたいので 休みます。", "あしたの 予定は 何ですか。"], right: 3 },
] as const;
