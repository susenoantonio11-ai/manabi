/**
 * Isi Jepang Daily Conversation Class (docs/116). Semua percakapan dan soal dibuat MANABI, level hanya perkiraan. Terjemahan dan
 * penjelasannya di choukai-master-text.ts dengan urutan yang sama. Suaranya di /public/choukai (sumber: NOTICE.md di sana),
 * lama, gelombang, dan awal tiap ucapan di choukai-sound.json.
 */
import SOUND from "./choukai-sound.json";

type Sound = [seconds: number, wave: number[], starts: number[]];
export type ClipName = keyof typeof SOUND;
/** Bagian suara yang diputar. Tanpa from dan to = seluruh berkas. */
export type Cut = { clip: ClipName; from?: number; to?: number };

const sound = (clip: ClipName) => SOUND[clip] as unknown as Sound;
export const clipSrc = (clip: ClipName) => `/choukai/${clip}.mp3`;
export const endOf = (c: Cut) => c.to ?? sound(c.clip)[0];
export const secondsOf = (c: Cut) => endOf(c) - (c.from ?? 0);
export const waveOf = (c: Cut) => {
  const [seconds, wave] = sound(c.clip);
  const at = (s: number) => Math.round((s / seconds) * wave.length);
  return wave.slice(at(c.from ?? 0), Math.max(at(c.from ?? 0) + 1, at(endOf(c))));
};
export const cutId = (c: Cut) => `${c.clip}${c.from ?? ""}`;

export const LEVELS_ASC = [5, 4, 3, 2, 1] as const;

export const TALK_IDS = ["store", "clinic", "phone", "home", "office", "radio"] as const;
export type TalkId = (typeof TALK_IDS)[number];
export type Talk = { id: TalkId; level: number; ja: string; lines: string[]; cuts: Cut[]; /** Selalu bahasa Jepang di semua bahasa situs (user 2026-12-25). */ options: string[]; answer: number };

/** Satu berkas berisi beberapa ucapan: tiap baris diputar dari awal ucapannya sampai sebelum ucapan berikutnya. */
const parts = (clip: ClipName): Cut[] => {
  const starts = sound(clip)[2];
  return starts.map((s, i) => ({ clip, from: Math.max(0, s - 0.05), ...(i + 1 < starts.length ? { to: starts[i + 1] - 0.1 } : {}) }));
};
export const TALKS: Record<TalkId, Talk> = {
  store: { id: "store", level: 5, ja: "コンビニ", cuts: parts("g0"), answer: 1, options: ["お弁当を二つ", "お箸を二つ", "袋を二つ"], lines: ["お弁当、温めますか。", "はい、お願いします。それと、お箸を二つください。", "お箸を二つですね。"] },
  clinic: { id: "clinic", level: 4, ja: "歯医者", cuts: parts("g1"), answer: 2, options: ["明日の三時", "あさっての三時", "あさっての四時半"], lines: ["はい、まなび歯科です。", "すみません、明日の三時の予約を、あさってに変えたいんですが。", "あさってですね。三時はいっぱいですが、四時半なら空いています。", "じゃあ、四時半にお願いします。"] },
  phone: {
    id: "phone", level: 4, ja: "電話", cuts: (["c0", "c1", "c2", "c3", "c4", "c5"] as const).map((clip) => ({ clip })), answer: 1, options: ["十二時", "一時", "二時半"],
    lines: ["もしもし、明日の映画、何時に会う？", "映画は三時からだから、二時半はどう？", "うーん、その前にお昼を食べない？", "いいね。じゃあ、十二時に駅で。", "あ、ごめん。十二時はまだアルバイトなんだ。一時でもいい？", "いいよ。じゃあ、一時に駅の前でね。"],
  },
  home: { id: "home", level: 3, ja: "家", cuts: parts("g2"), answer: 0, options: ["オムレツ", "ホットケーキ", "何も作らない"], lines: ["あれ、牛乳買ってきてくれた？", "あ、忘れてた。卵は買ったんだけど。", "もう、しょうがないな。じゃあ、今日はホットケーキじゃなくて、オムレツにしよう。", "ごめん、明日買っておくよ。"] },
  office: { id: "office", level: 2, ja: "会社", cuts: parts("g3"), answer: 1, options: ["会議を延期する", "会議の前日までに資料を送る", "部長の出張に同行する"], lines: ["来週の会議の資料だけど、部長が急に出張になってね。", "では、会議は延期でしょうか。", "いや、日程はそのままで、部長はオンラインで参加するそうだ。だから、資料は前日までに送っておいてくれる？", "承知しました。"] },
  radio: { id: "radio", level: 1, ja: "ラジオ", cuts: parts("g4"), answer: 2, options: ["もっと便利な道具", "空いた時間", "何もしないことを許す気持ち"], lines: ["便利な道具が増えれば、暮らしに余裕が生まれるはずでした。ところが、空いた時間は、すぐに別の予定で埋まってしまう。", "足りないのは時間そのものではなく、何もしない時間を許す気持ちなのかもしれません。"] },
};
export const isTalk = (id: string | null): id is TalkId => (TALK_IDS as readonly string[]).includes(id ?? "");

/** Lantai gedung dari bawah. Letaknya mengikuti gambar choukai-building.tsx (tinggi gambar 800). */
export const FLOORS: { talk: TalkId; clip: ClipName; top: number; height: number }[] = [
  { talk: "store", clip: "g0", top: 628, height: 132 },
  { talk: "clinic", clip: "g1", top: 496, height: 132 },
  { talk: "home", clip: "g2", top: 364, height: 132 },
  { talk: "office", clip: "g3", top: 232, height: 132 },
  { talk: "radio", clip: "g4", top: 108, height: 124 },
];

/** Kata kunci percakapan telepon, juga dipakai di panel masuk. */
export const KEYWORDS: { ja: string; clip: ClipName }[] = [
  { ja: "映画", clip: "k0" },
  { ja: "お昼", clip: "k1" },
  { ja: "駅の前", clip: "k2" },
  { ja: "会う", clip: "k3" },
];
export const KEYWORD_ORDER = [2, 0, 3, 1];

type Part = [before: string, mark: string, after: string];
/** Bentuk tulis dan bentuk ucap. */
export const SPOKEN: { name: string; long: Part; short: Part; longClip: ClipName; shortClip: ClipName; more: string }[] = [
  { name: "〜てしまう", long: ["ケーキ、全部", "食べてしまった", "。"], short: ["ケーキ、全部", "食べちゃった", "。"], longClip: "p0a", shortClip: "p0b", more: "忘れてしまった → 忘れちゃった" },
  { name: "〜なければ", long: ["もう", "行かなければならない", "。"], short: ["もう", "行かなきゃ", "。"], longClip: "p1a", shortClip: "p1b", more: "帰らなければ → 帰らなきゃ" },
  { name: "〜ておく", long: ["名前を", "書いておいてください", "。"], short: ["名前、", "書いといて", "。"], longClip: "p2a", shortClip: "p2b", more: "買っておいて → 買っといて" },
  { name: "〜と言う", long: ["", "何と言っているのですか", "。"], short: ["", "何て言ってんの", "？"], longClip: "p3a", shortClip: "p3b", more: "何をしているの → 何してんの" },
  { name: "〜のではない", long: ["", "知らないのではないですか", "。"], short: ["", "知らないんじゃない", "？"], longClip: "p4a", shortClip: "p4b", more: "高いのではない → 高いんじゃない" },
];

/** Isi yang kosong: kata terakhir yang benar. */
export const GAP = { before: "十二時はまだ", after: "なんだ。", clip: "c4" as ClipName, options: ["アパート", "アルバム", "アルバイト"], answer: 2 };
/** Empat jam di percakapan telepon: sudut jarum pendek dan panjang. */
export const CLOCKS = [
  { label: "12.00", hour: 0, minute: 0 },
  { label: "1.00", hour: 30, minute: 0 },
  { label: "2.30", hour: 75, minute: 180 },
  { label: "3.00", hour: 90, minute: 0 },
];
export const CLOCK_ANSWER = 1;

/** Soal contoh buatan MANABI, bukan soal ujian resmi. */
export const SAMPLE_QUESTIONS: { id: "5" | "4" | "3" | "2" | "1" | "jft"; label: string; clip: ClipName; ask: string; options: string[]; answer: number }[] = [
  { id: "5", label: "N5", clip: "u0", ask: "トイレはどこですか。", options: ["一階の階段の隣", "二階のエレベーターの隣", "二階の階段の隣", "三階のエレベーターの前"], answer: 1 },
  { id: "4", label: "N4", clip: "u1", ask: "男の人はどうしますか。", options: ["傘を買います。", "傘を持って行きます。", "傘を持たないで、車で行きます。", "出かけるのをやめます。"], answer: 2 },
  { id: "3", label: "N3", clip: "u2", ask: "女の人はどうしますか。", options: ["白い大きいシャツに換える。", "黒い大きいシャツに換える。", "お金を返してもらう。", "小さいシャツをそのまま着る。"], answer: 1 },
  { id: "2", label: "N2", clip: "u3", ask: "女の人は、どうすればいいと言っていますか。", options: ["予約してから行く。", "開店してすぐに行く。", "別の店に行く。", "空いている夜に行く。"], answer: 1 },
  { id: "1", label: "N1", clip: "u4", ask: "男の人が最も言いたいことは何ですか。", options: ["会議は短いほうがいい。", "反対意見が出ないことこそ、疑うべきだ。", "反対意見は会議の前に聞くべきだ。", "意見のない人は出なくていい。"], answer: 1 },
  { id: "jft", label: "JFT", clip: "u5", ask: "食品売り場は、何時まで開いていますか。", options: ["五時", "七時", "八時", "九時"], answer: 2 },
];

/** Jawab cepat: satu ucapan dan tiga balasan, urutan penjelasannya sama di T.quick. */
export const QUICK: { ask: string; clip: ClipName; replies: { ja: string; clip: ClipName }[]; answer: number }[] = [
  { ask: "すみません、ちょっと手伝ってもらえますか。", clip: "q0", replies: [{ ja: "はい、手伝いました。", clip: "q1" }, { ja: "ええ、いいですよ。", clip: "q2" }, { ja: "いいえ、どういたしまして。", clip: "q3" }], answer: 1 },
  { ask: "コーヒー、もう一杯いかがですか。", clip: "q2-0", replies: [{ ja: "はい、いかがです。", clip: "q2-1" }, { ja: "いえ、もう結構です。", clip: "q2-2" }, { ja: "いいえ、一杯です。", clip: "q2-3" }], answer: 1 },
  { ask: "昨日、どうして来なかったんですか。", clip: "q3-0", replies: [{ ja: "頭が痛かったんです。", clip: "q3-1" }, { ja: "はい、来ませんでした。", clip: "q3-2" }, { ja: "明日、行きます。", clip: "q3-3" }], answer: 0 },
  { ask: "すみません、この席、空いていますか。", clip: "q4-0", replies: [{ ja: "はい、空けてください。", clip: "q4-1" }, { ja: "いいえ、開きません。", clip: "q4-2" }, { ja: "ええ、どうぞ。", clip: "q4-3" }], answer: 2 },
  { ask: "お先に失礼します。", clip: "q5-0", replies: [{ ja: "お疲れさまでした。", clip: "q5-1" }, { ja: "お邪魔します。", clip: "q5-2" }, { ja: "行ってらっしゃい。", clip: "q5-3" }], answer: 0 },
  { ask: "窓を開けてもいいですか。", clip: "q6-0", replies: [{ ja: "はい、開きました。", clip: "q6-1" }, { ja: "ええ、もちろん。", clip: "q6-2" }, { ja: "いいえ、開けました。", clip: "q6-3" }], answer: 1 },
  { ask: "田中さん、まだ来ていませんね。", clip: "q7-0", replies: [{ ja: "はい、もう来ました。", clip: "q7-1" }, { ja: "まだ帰りません。", clip: "q7-2" }, { ja: "もうすぐ着くそうです。", clip: "q7-3" }], answer: 2 },
  { ask: "傘、持ってくればよかったなあ。", clip: "q8-0", replies: [{ ja: "私のを貸しましょうか。", clip: "q8-1" }, { ja: "持ってきてよかったですね。", clip: "q8-2" }, { ja: "じゃあ、持って帰ってください。", clip: "q8-3" }], answer: 0 },
  { ask: "この資料、明日までに直してもらえる？", clip: "q9-0", replies: [{ ja: "昨日、直してもらいました。", clip: "q9-1" }, { ja: "はい、今日中にやっておきます。", clip: "q9-2" }, { ja: "いいえ、直りませんでした。", clip: "q9-3" }], answer: 1 },
  { ask: "遅くなって、申し訳ありません。", clip: "q10-0", replies: [{ ja: "ええ、申し訳ありません。", clip: "q10-1" }, { ja: "いえ、早すぎましたね。", clip: "q10-2" }, { ja: "いえ、私も今来たところです。", clip: "q10-3" }], answer: 2 },
];

/** Dikte angka. Jam dan tanggal: dua angka terakhir adalah menit atau hari. */
export type NumberKind = "yen" | "time" | "date" | "room";
export const NUMBERS: { clip: ClipName; kind: NumberKind; digits: string; ja: string }[] = [
  { clip: "d0", kind: "yen", digits: "1800", ja: "千八百円" },
  { clip: "d3", kind: "time", digits: "445", ja: "四時四十五分" },
  { clip: "d1", kind: "yen", digits: "470", ja: "四百七十円" },
  { clip: "d5", kind: "date", digits: "920", ja: "九月二十日" },
  { clip: "d2", kind: "yen", digits: "36000", ja: "三万六千円" },
  { clip: "d8", kind: "room", digits: "603", ja: "六〇三号室" },
  { clip: "d4", kind: "time", digits: "715", ja: "七時十五分" },
  { clip: "d7", kind: "date", digits: "404", ja: "四月四日" },
  { clip: "d9", kind: "yen", digits: "9800", ja: "九千八百円" },
  { clip: "d11", kind: "time", digits: "1028", ja: "十時二十八分" },
  { clip: "d6", kind: "date", digits: "1108", ja: "十一月八日" },
  { clip: "d10", kind: "yen", digits: "12600", ja: "一万二千六百円" },
];

/** Contoh catatan tiga kali mendengar (percakapan telepon) dan kalimat yang terlewat, selalu ditandai contoh. */
export const SAMPLE_PASSES = ["100100", "110110", "111111"].map((p) => [...p].map((x) => x === "1"));
export const SAMPLE_MISSED: { ja: string; cut: Cut }[] = SPOKEN.map((s) => ({ ja: s.short.join(""), cut: { clip: s.shortClip } }));

/** Lama bagian mendengar JLPT dalam menit (jlpt.jp). */
export const LISTENING_MINUTES: Record<number, number> = { 5: 30, 4: 35, 3: 40, 2: 50, 1: 55 };
