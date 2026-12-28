"use client";

/**
 * Buku terbuka di bagian atas Grammar Master Class, berisi banyak pola kalimat dengan tulisan tegak seperti koran. Polanya distabilo dengan
 * warna levelnya. Semua pola ada di buku N4 sampai N1, kalimatnya ditulis untuk halaman ini dan bukan salinan buku.
 */
import { Fragment } from "react";

/** Pola ditulis [level:pola]. Setiap daftar = satu bagian halaman, dari halaman kanan ke kiri. */
const NEWS = [
  [
    "友だちの[3:おかげで]、仕事が見つかった。",
    "約束した[2:以上]、必ず守ります。",
    "散歩[1:がてら]、パンを買いに行った。",
    "音楽を聞き[4:ながら]、朝ご飯を作る。",
    "温かい[3:うちに]食べてください。",
    "準備ができ[2:次第]、出発します。",
    "この道をまっすぐ行く[4:と]、駅です。",
  ],
  [
    "雨が降りそうな[4:ので]、傘を持っていく。",
    "子ども[1:ならでは]の発想だ。",
    "日本へ行っ[4:たことがある]。",
    "読め[3:ば]読む[3:ほど]面白い。",
    "狭い[2:ものの]、住みやすい部屋だ。",
    "一日[1:たりとも]休まなかった。",
    "漢字が読める[4:ようになった]。",
    "成功は努力[2:次第だ]。",
    "電車が遅れた[3:せいで]、間に合わなかった。",
  ],
  [
    "日本に来る[3:たびに]、京都へ行く。",
    "年齢[2:を問わず]、参加できます。",
    "雨[1:をものともせず]、走り続けた。",
    "早く寝[4:たほうがいい]。",
    "寒くなる[3:につれて]、星がきれいに見える。",
    "難しい[2:からといって]、あきらめない。",
    "光栄[1:の至り]です。",
    "窓を開け[4:たまま]寝てしまった。",
    "駅に着い[4:たら]、電話してください。",
  ],
  [
    "約束を忘れる[3:わけがない]。",
    "会議に出[2:ざるを得ない]。",
    "それは言う[1:までもない]ことだ。",
    "切符を買っ[4:ておく]。",
    "電車が止まる[3:恐れがある]。",
    "町は変わり[2:つつある]。",
    "兄[1:にひきかえ]、弟は静かだ。",
    "この靴は歩き[4:やすい]。",
    "習った[3:とおりに]書く。",
    "信頼する[1:に足る]人だ。",
    "忙しい[2:にもかかわらず]、来てくれた。",
  ],
];
/** Pola besar dengan satu contoh. */
const WORDS: [level: number, pattern: string, example: string][][] = [
  [[4, "ながら", "音楽を聞き[4:ながら]、朝ご飯を作る。"], [3, "おかげで", "友だちの[3:おかげで]、仕事が見つかった。"], [2, "ものの", "狭い[2:ものの]、住みやすい部屋だ。"], [1, "がてら", "散歩[1:がてら]、パンを買いに行った。"]],
  [[3, "うちに", "温かい[3:うちに]食べてください。"], [2, "次第", "準備ができ[2:次第]、出発します。"], [1, "ならでは", "子ども[1:ならでは]の発想だ。"], [4, "たら", "駅に着い[4:たら]、電話してください。"]],
  [[2, "を問わず", "年齢[2:を問わず]、参加できます。"], [1, "たりとも", "一日[1:たりとも]休まなかった。"], [4, "まま", "窓を開けた[4:まま]寝てしまった。"], [3, "たびに", "日本に来る[3:たびに]、京都へ行く。"]],
  [[1, "の至り", "お招きいただき、光栄[1:の至り]です。"], [4, "やすい", "この靴は軽くて、歩き[4:やすい]。"], [3, "つれて", "寒くなる[3:につれて]、星がよく見える。"], [2, "以上", "約束した[2:以上]、必ず守ります。"]],
];

const Marked = ({ children }: { children: string }) =>
  children.split(/(\[\d:[^\]]+\])/).map((x, i) => {
    const m = x.match(/^\[(\d):(.+)\]$/);
    return m ? <mark key={i} className={`is-n${m[1]}`}>{m[2]}</mark> : <Fragment key={i}>{x}</Fragment>;
  });

export function GrammarPatternBook({ words = false }: { words?: boolean }) {
  const part = (i: number) =>
    words ? (
      <div key={i} className="gb-words">
        {WORDS[i].map(([n, pattern, example]) => (
          <p key={pattern}>
            <b className={`is-n${n}`}>{pattern}</b>
            <Marked>{example}</Marked>
          </p>
        ))}
      </div>
    ) : (
      <p key={i} className="gb-news">
        {i === 0 && <b>文型新聞</b>}
        {NEWS[i].map((x) => <Marked key={x}>{x}</Marked>)}
      </p>
    );
  return (
    <div className="ix-book-top gb" data-testid="grammar-paper">
      <div className="ix-open" lang="ja" translate="no">
        <div className="gb-page is-left">{[2, 3].map(part)}</div>
        <div className="gb-page is-right">{[0, 1].map(part)}</div>
      </div>
      <p className="gb-key">
        {[4, 3, 2, 1].map((n) => <i key={n} className={`is-n${n}`}>N{n}</i>)}
      </p>
    </div>
  );
}
