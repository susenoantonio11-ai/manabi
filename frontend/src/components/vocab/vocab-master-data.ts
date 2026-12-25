import type { IconName } from "./vocab-icons";

/** Data tetap halaman Vocabulary Master Class (docs/114). Kalimat, gambar, dan soal contoh buatan MANABI, artinya di vocab-master-text.ts. */
export const COLORS = ["#bfe3cd", "#f6d0bd", "#f6dd98", "#c5d9f2", "#e4cfee"];

/** Kata Indonesia dan lima pasangannya. object + verb = pasangan, before + used = kalimat, also = benda lain. */
export type Pairing = { icon: IconName; fallen?: boolean; object: string; verb: string; before: string; used: string; kana: string; also: string };
export const WORDS: { word: string; pairs: Pairing[] }[] = [
  {
    word: "pakai",
    pairs: [
      { icon: "kemeja", object: "シャツを", verb: "着る", before: "青いシャツを", used: "着ます", kana: "あおいシャツをきます。", also: "コート、着物、スーツ" },
      { icon: "sepatu", object: "靴を", verb: "はく", before: "赤い靴を", used: "はきます", kana: "あかいくつをはきます。", also: "ズボン、スカート、靴下" },
      { icon: "topi", object: "帽子を", verb: "かぶる", before: "夏は帽子を", used: "かぶります", kana: "なつはぼうしをかぶります。", also: "ヘルメット" },
      { icon: "kacamata", object: "めがねを", verb: "かける", before: "本を読むとき、めがねを", used: "かけます", kana: "ほんをよむとき、めがねをかけます。", also: "サングラス" },
      { icon: "payung", object: "傘を", verb: "さす", before: "雨の日は傘を", used: "さします", kana: "あめのひはかさをさします。", also: "日傘" },
    ],
  },
  {
    word: "buka",
    pairs: [
      { icon: "jendela", object: "窓を", verb: "開ける", before: "朝、窓を", used: "開けます", kana: "あさ、まどをあけます。", also: "ドア、箱、かばん" },
      { icon: "buku", object: "本を", verb: "開く", before: "本を", used: "開きます", kana: "ほんをひらきます。", also: "傘、ファイル" },
      { icon: "lepas", object: "靴を", verb: "脱ぐ", before: "玄関で靴を", used: "脱ぎます", kana: "げんかんでくつをぬぎます。", also: "コート、帽子、靴下" },
      { icon: "tali", object: "ひもを", verb: "ほどく", before: "靴のひもを", used: "ほどきます", kana: "くつのひもをほどきます。", also: "リボン、荷物" },
      { icon: "toko", object: "店を", verb: "出す", before: "駅の前に店を", used: "出します", kana: "えきのまえにみせをだします。", also: "支店、屋台" },
    ],
  },
  {
    word: "naik",
    pairs: [
      { icon: "kereta", object: "電車に", verb: "乗る", before: "毎朝、電車に", used: "乗ります", kana: "まいあさ、でんしゃにのります。", also: "バス、飛行機、自転車" },
      { icon: "gunung", object: "山に", verb: "登る", before: "夏に山に", used: "登ります", kana: "なつにやまにのぼります。", also: "木、丘" },
      { icon: "tangga", object: "二階に", verb: "上がる", before: "二階に", used: "上がります", kana: "にかいにあがります。", also: "屋上、舞台" },
      { icon: "sekolah", object: "二年生に", verb: "進級する", before: "四月に二年生に", used: "進級します", kana: "しがつににねんせいにしんきゅうします。", also: "三年生、上のクラス" },
      { icon: "jabatan", object: "課長に", verb: "昇進する", before: "兄は課長に", used: "昇進しました", kana: "あにはかちょうにしょうしんしました。", also: "部長、店長" },
    ],
  },
  {
    word: "main",
    pairs: [
      { icon: "bola", object: "サッカーを", verb: "する", before: "日曜日にサッカーを", used: "します", kana: "にちようびにサッカーをします。", also: "テニス、ゲーム、トランプ" },
      { icon: "piano", object: "ピアノを", verb: "弾く", before: "妹はピアノを", used: "弾きます", kana: "いもうとはピアノをひきます。", also: "ギター、バイオリン" },
      { icon: "taman", object: "公園で", verb: "遊ぶ", before: "子どもが公園で", used: "遊びます", kana: "こどもがこうえんであそびます。", also: "海、友だちの家" },
      { icon: "gendang", object: "太鼓を", verb: "たたく", before: "祭りで太鼓を", used: "たたきます", kana: "まつりでたいこをたたきます。", also: "ドラム" },
      { icon: "seruling", object: "笛を", verb: "吹く", before: "山で笛を", used: "吹きます", kana: "やまでふえをふきます。", also: "トランペット、フルート" },
    ],
  },
  {
    word: "jatuh",
    pairs: [
      { icon: "jatuh", object: "階段から", verb: "落ちる", before: "階段から", used: "落ちました", kana: "かいだんからおちました。", also: "木、屋根" },
      { icon: "sandung", object: "道で", verb: "転ぶ", before: "雨の道で", used: "転びました", kana: "あめのみちでころびました。", also: "階段、雪道" },
      { icon: "sepeda", fallen: true, object: "自転車が", verb: "倒れる", before: "風で自転車が", used: "倒れました", kana: "かぜでじてんしゃがたおれました。", also: "木、看板" },
      { icon: "sakit", object: "病気に", verb: "なる", before: "先週、病気に", used: "なりました", kana: "せんしゅう、びょうきになりました。", also: "風邪なら「風邪をひく」" },
      { icon: "hati", object: "恋に", verb: "落ちる", before: "二人は恋に", used: "落ちました", kana: "ふたりはこいにおちました。", also: "眠りに落ちる" },
    ],
  },
];

/** Lima kata per level di gambar stasiun. x dan y = letak titik dalam persen gambar. Level adalah perkiraan (jlpt_vocab.json). */
export const STATION: Record<number, { word: string; kana: string; x: number; y: number; sentence: string }[]> = {
  5: [
    { word: "電車", kana: "でんしゃ", x: 56, y: 62, sentence: "電車が来ました。" },
    { word: "駅", kana: "えき", x: 23, y: 17.5, sentence: "駅はどこですか。" },
    { word: "切符", kana: "きっぷ", x: 80, y: 65, sentence: "切符を買います。" },
    { word: "階段", kana: "かいだん", x: 97, y: 68, sentence: "階段を上がってください。" },
    { word: "出口", kana: "でぐち", x: 88, y: 36, sentence: "出口は右です。" },
  ],
  4: [
    { word: "急行", kana: "きゅうこう", x: 31, y: 33, sentence: "急行に乗りましょう。" },
    { word: "席", kana: "せき", x: 24.5, y: 48, sentence: "この席、いいですか。" },
    { word: "乗り換える", kana: "のりかえる", x: 69.5, y: 25, sentence: "次の駅で乗り換えます。" },
    { word: "忘れ物", kana: "わすれもの", x: 56, y: 69, sentence: "忘れ物をしました。" },
    { word: "間に合う", kana: "まにあう", x: 88.5, y: 50, sentence: "急げば間に合います。" },
  ],
  3: [
    { word: "ホーム", kana: "ホーム", x: 40, y: 82.7, sentence: "三番ホームで待っています。" },
    { word: "乗客", kana: "じょうきゃく", x: 63.5, y: 75, sentence: "乗客が並んでいる。" },
    { word: "時刻", kana: "じこく", x: 61.8, y: 29, sentence: "出発の時刻を確かめる。" },
    { word: "ベンチ", kana: "ベンチ", x: 47.5, y: 77, sentence: "ベンチに座って待つ。" },
    { word: "発車", kana: "はっしゃ", x: 48, y: 27, sentence: "まもなく発車します。" },
  ],
  2: [
    { word: "車掌", kana: "しゃしょう", x: 11, y: 53, sentence: "車掌が切符を確認する。" },
    { word: "線路", kana: "せんろ", x: 30, y: 94.6, sentence: "線路に物を落とした。" },
    { word: "方面", kana: "ほうめん", x: 85, y: 25, sentence: "東京方面の電車に乗る。" },
    { word: "改札", kana: "かいさつ", x: 84, y: 57, sentence: "改札の前で会おう。" },
    { word: "ロッカー", kana: "ロッカー", x: 76, y: 84.8, sentence: "ロッカーに荷物を預ける。" },
  ],
  1: [
    { word: "時刻表", kana: "じこくひょう", x: 60.5, y: 33, sentence: "時刻表が改正された。" },
    { word: "始発", kana: "しはつ", x: 69.5, y: 49, sentence: "始発で空港へ向かう。" },
    { word: "運賃", kana: "うんちん", x: 80.5, y: 42, sentence: "来月から運賃が上がる。" },
    { word: "点検", kana: "てんけん", x: 20.5, y: 72, sentence: "車両の点検を行っている。" },
    { word: "沿線", kana: "えんせん", x: 9, y: 33, sentence: "沿線に住宅が増えた。" },
  ],
};

/* Contoh isi kelas dengan kata 予約 */
export const SAMPLE = { word: "予約", kana: "よやく", parts: ["予", "約"], near: ["予定", "約束"] };
export const SENTENCES = ["レストランを予約しました。", "予約の時間を変えたいです。", "予約はしていません。"];
/** Kata yang sering tertukar. Artinya di T.match dengan urutan yang sama. */
export const MATCH = ["予約", "約束", "予定", "用事"];
export const MATCH_ORDER = [2, 0, 3, 1];
/** partner = urutan artinya di T.partners, null = bukan pasangan 予約. */
export const PARTNERS: { verb: string; partner: number | null }[] = [
  { verb: "取る", partner: 0 },
  { verb: "飲む", partner: null },
  { verb: "変更する", partner: 1 },
  { verb: "取り消す", partner: 2 },
  { verb: "着る", partner: null },
  { verb: "確認する", partner: 3 },
];
export const SAMPLE_QUESTIONS: { id: string; label: string; before: string; after: string; options: string[]; answer: number }[] = [
  { id: "5", label: "N5", before: "きのう　デパートで　くつを", after: "。", options: ["のりました", "かいました", "おきました", "のみました"], answer: 1 },
  { id: "4", label: "N4", before: "レストランへ　行く　前に、電話で", after: "を　しました。", options: ["故障", "予約", "見物", "卒業"], answer: 1 },
  { id: "3", label: "N3", before: "駅の階段で", after: "、足にけがをした。", options: ["積んで", "包んで", "転んで", "沈んで"], answer: 2 },
  { id: "2", label: "N2", before: "大雪のため、電車が駅で一時間ほど", after: "した。", options: ["停車", "通訳", "貯金", "発明"], answer: 0 },
  { id: "1", label: "N1", before: "設備の", after: "のため、エレベーターは午前中ご利用いただけません。", options: ["過労", "始発", "点検", "沿線"], answer: 2 },
  { id: "jft", label: "JFT", before: "薬の　袋に「食後」と　書いて　あります。いつ　飲みますか。", after: "", options: ["夜、寝る　前", "ごはんを　食べる　前", "ごはんを　食べた　あと", "朝、起きた　とき"], answer: 2 },
];
export const READING_SAMPLE = { word: "切符", options: ["きふ", "せっぷ", "きっぷ", "きりふ"], answer: 2 };
export const MEANING_SAMPLE = { word: "かぶる", answer: 1 };
