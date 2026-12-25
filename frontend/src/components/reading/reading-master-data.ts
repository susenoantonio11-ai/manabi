import { lessonById, type ReadingLesson } from "./reading-lessons";

/** Data tetap halaman Reading Master Class (docs/115). Kalimat, kertas, dan soal contoh buatan MANABI kecuali berita N1, teks tampilannya di reading-master-text.ts. */

/** Keterangan yang bisa dilepas dari satu kalimat. Urutan ini sama dengan T.parts. */
export type PartId = "when" | "after" | "which" | "how" | "who";
export const PARTS: { id: PartId; ja: string; meaning: [id: string, en: string]; color: string }[] = [
  { id: "when", ja: "きのう、", meaning: ["kemarin", "yesterday"], color: "#f6dd98" },
  { id: "after", ja: "十年の工事を終えて、", meaning: ["setelah sepuluh tahun dikerjakan", "after ten years of work"], color: "#f6d0bd" },
  { id: "which", ja: "二つの町を結ぶ", meaning: ["yang menghubungkan dua kota", "linking two towns"], color: "#bfe3cd" },
  { id: "how", ja: "長い", meaning: ["panjang", "long"], color: "#c5d9f2" },
  { id: "who", ja: "多くの人に見守られて", meaning: ["disaksikan banyak orang", "watched by many people"], color: "#e4cfee" },
];
export type Piece = { text: string; part?: PartId; core?: boolean };
const part = (id: PartId, text: string): Piece => ({ part: id, text });

/** Kalimat Jepang dengan keterangan yang dipilih. Intinya selalu 橋が開通しました。 */
export function sentenceJa(on: PartId[]): Piece[] {
  const p = (id: PartId) => (on.includes(id) ? [part(id, PARTS.find((x) => x.id === id)!.ja)] : []);
  return [...p("when"), ...p("after"), ...p("which"), ...p("how"), { text: "橋が", core: true }, ...p("who"), { text: "開通しました。", core: true }];
}

/** Terjemahannya, disusun menurut urutan kata bahasa itu. */
export function sentenceTr(on: PartId[], lang: 0 | 1): Piece[] {
  const word = (id: PartId) => PARTS.find((x) => x.id === id)!.meaning[lang];
  const tail = (["when", "who", "after"] as const).filter((id) => on.includes(id)).flatMap((id, i) => [{ text: i ? ", " : " " }, part(id, word(id))]);
  const p = (id: PartId, before = " ") => (on.includes(id) ? [{ text: before }, part(id, word(id))] : []);
  return lang === 0
    ? [{ text: "Jembatan", core: true }, ...p("how"), ...p("which"), { text: " " }, { text: "dibuka", core: true }, ...tail, { text: "." }]
    : [{ text: on.includes("how") ? "A" : "A bridge", core: !on.includes("how") }, ...(on.includes("how") ? [{ text: " " }, part("how", word("how")), { text: " " }, { text: "bridge", core: true }] : []), ...p("which"), { text: " " }, { text: "opened", core: true }, ...tail, { text: "." }];
}

/** Kertas "Jawabannya ada di satu baris": bacaannya dari kelas, answer = baris yang menjawab. */
type Shape = [fill: string, d: string];
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const [R, B, Y, W, K, N] = ["#c71925", "#a9c7e6", "#f3d27a", "#fff", "#111", "none"];
export type Paper = { lesson: ReadingLesson; answer: number; icon: Shape[] };
const paper = (id: string, answer: number, icon: Shape[]): Paper => ({ lesson: lessonById(id)!, answer, icon });
export const PAPERS = [
  paper("n5-1", 2, [[B, "M30 34h34v52a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6z"], [W, "M38 34V22h18v12"], [R, box(36, 14, 22, 9)], ["#1f5f46", "M72 92V52h34v40z"], [N, "M68 52h42M82 60v24M96 60v24"]]),
  paper("n4-1", 3, [[Y, "M14 34L60 16l46 18v46L60 96 14 80z"], [N, "M14 34l46 18 46-18M60 52v44"], [W, "M34 26l46 18v16l12-5V39L46 21z"]]),
  paper("n3-1", 1, [[W, "M18 26h50v66H18z"], [R, box(18, 42, 50, 14)], [N, "M28 70h30M28 80h20"], [B, "M22 12h42v14H22z"], [Y, circle(94, 56, 14)], [N, "M84 66l20-20"], [W, circle(92, 86, 9)]]),
  paper("n2-1", 4, [[W, box(12, 22, 96, 64)], [N, "M12 24l48 38 48-38M12 86l34-34M108 86L74 52"], [R, circle(102, 22, 11)]]),
  paper("n1-1", 2, [[W, box(18, 12, 84, 80)], [N, "M28 26h64M28 62h28M28 72h28M28 82h28M66 82h26"], [K, box(28, 34, 64, 6)], [B, box(66, 50, 26, 22)]]),
];

/** Cerita contoh di "Belajar dan latihan di satu kelas". */
export const STORY = lessonById("n4-3")!;
export const CARD = { word: "輸出", reading: "ゆしゅつ" };

/** Contoh soal per ujian, pembahasannya di T.why. */
export const SAMPLE_EXAMS: { id: string; label: string; text: string; ask: string; options: string[]; answer: number }[] = [
  { id: "5", label: "N5", text: "わたしは　毎朝　七時に　おきます。でも、日曜日は　九時に　おきます。", ask: "日曜日は　何時に　おきますか。", options: ["七時", "九時", "八時", "十時"], answer: 1 },
  { id: "4", label: "N4", text: "田中さんへ\n用事があるので、先に帰ります。田中さんに借りた本は、机の上に置きました。ありがとうございました。\n森", ask: "森さんは、田中さんの本をどうしましたか。", options: ["家に持って帰りました。", "友だちに貸しました。", "机の上に置きました。", "図書館に返しました。"], answer: 2 },
  { id: "3", label: "N3", text: "スマホの地図は便利だ。しかし、すぐに調べられるようになってから、私は道を覚えなくなった。便利になるほど、自分でできることが減っているのかもしれない。", ask: "筆者が言いたいことはどれか。", options: ["スマホの地図は間違いが多い。", "道を覚える必要はもうない。", "便利さのために、できなくなることもある。", "地図は紙のほうが見やすい。"], answer: 2 },
  { id: "2", label: "N2", text: "誠に勝手ながら、八月十日から十五日まで休業いたします。期間中にいただいたご注文は、十六日以降、順次発送いたします。", ask: "十二日に注文した場合、どうなるか。", options: ["注文が取り消される。", "十二日のうちに発送される。", "店で受け取ることになる。", "十六日以降に発送される。"], answer: 3 },
  { id: "1", label: "N1", text: "失敗から学べとよく言われる。だが、失敗そのものが何かを教えてくれるわけではない。なぜそうなったのかを問い直す手間を惜しめば、失敗はただの苦い思い出に終わる。", ask: "筆者の考えに合うものはどれか。", options: ["失敗は原因を考えてこそ学びになる。", "失敗は早く忘れたほうがよい。", "失敗しない方法を選ぶべきだ。", "苦い思い出ほど役に立つ。"], answer: 0 },
  { id: "jft", label: "JFT", text: "図書館からの　お知らせ\n来月から、水曜日は　休みです。\n土曜日と　日曜日は、五時に　閉まります。", ask: "来月、図書館に　行くことが　できない日は　いつですか。", options: ["土曜日", "日曜日", "水曜日", "月曜日"], answer: 2 },
];
