/**
 * Isi Jepang halaman Daily Conversation Class (docs/252). Percakapan, bentuk ucap, dan jawab cepatnya sama dengan di kelas
 * (choukai-master-data.ts), di sini ditambah furigana. Gambar tempatnya di scenes.json, dibuat docs/design/conversation-landing.
 */
import type { TalkId } from "@/components/choukai/choukai-master-data";

/** who = nomor tokoh di gambar yang mengucapkan tiap kalimat, x = letak tokohnya (%). lines dengan [漢字|かな]. */
export type Place = { id: TalkId; who: number[]; x: number[]; lines: string[] };
export const PLACES: Place[] = [
  { id: "store", who: [0, 1, 0], x: [80, 45], lines: ["お[弁当|べんとう]、[温|あたた]めますか。", "はい、お[願|ねが]いします。それと、お[箸|はし]を[二|ふた]つください。", "お[箸|はし]を[二|ふた]つですね。"] },
  {
    id: "clinic", who: [0, 1, 0, 1], x: [31, 74],
    lines: ["はい、まなび[歯科|しか]です。", "すみません、[明日|あした]の[三時|さんじ]の[予約|よやく]を、あさってに[変|か]えたいんですが。", "あさってですね。[三時|さんじ]はいっぱいですが、[四時半|よじはん]なら[空|あ]いています。", "じゃあ、[四時半|よじはん]にお[願|ねが]いします。"],
  },
  {
    id: "home", who: [0, 1, 0, 1], x: [30, 77],
    lines: ["あれ、[牛乳|ぎゅうにゅう][買|か]ってきてくれた？", "あ、[忘|わす]れてた。[卵|たまご]は[買|か]ったんだけど。", "もう、しょうがないな。じゃあ、[今日|きょう]はホットケーキじゃなくて、オムレツにしよう。", "ごめん、[明日|あした][買|か]っておくよ。"],
  },
  {
    id: "office", who: [0, 1, 0, 1], x: [30, 66],
    lines: ["[来週|らいしゅう]の[会議|かいぎ]の[資料|しりょう]だけど、[部長|ぶちょう]が[急|きゅう]に[出張|しゅっちょう]になってね。", "では、[会議|かいぎ]は[延期|えんき]でしょうか。", "いや、[日程|にってい]はそのままで、[部長|ぶちょう]はオンラインで[参加|さんか]するそうだ。だから、[資料|しりょう]は[前日|ぜんじつ]までに[送|おく]っておいてくれる？", "[承知|しょうち]しました。"],
  },
  {
    id: "radio", who: [0, 0], x: [43],
    lines: ["[便利|べんり]な[道具|どうぐ]が[増|ふ]えれば、[暮|く]らしに[余裕|よゆう]が[生|う]まれるはずでした。ところが、[空|あ]いた[時間|じかん]は、すぐに[別|べつ]の[予定|よてい]で[埋|う]まってしまう。", "[足|た]りないのは[時間|じかん]そのものではなく、[何|なに]もしない[時間|じかん]を[許|ゆる]す[気持|きも]ちなのかもしれません。"],
  },
];

/** Bentuk lengkap dan bentuk ucap, urutannya sama dengan SPOKEN. *…* = bagian yang berubah. */
export const FORMS: [string, string][] = [
  ["ケーキ、[全部|ぜんぶ]*食べてしまった*。", "ケーキ、[全部|ぜんぶ]*食べちゃった*。"],
  ["もう*行かなければならない*。", "もう*行かなきゃ*。"],
  ["[名前|なまえ]を*書いておいてください*。", "[名前|なまえ]、*書いといて*。"],
  ["*何と言っているのですか*。", "*何て言ってんの*？"],
  ["*知らないのではないですか*。", "*知らないんじゃない*？"],
];

/** Nomor soal QUICK yang dipakai di halaman ini. */
export const QUICK_HERE = [3, 1, 4];

export const STEP_JA = ["聞く", "答える", "読む", "まねる", "話す"];
