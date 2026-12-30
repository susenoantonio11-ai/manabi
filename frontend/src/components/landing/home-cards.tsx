/** Gambar delapan kartu program di beranda (docs/159, docs/214): contoh isi pelajarannya sendiri, tanpa kartun. Urutannya sama dengan CARD_ORDER di home-sections.tsx. */
import type { ReactNode } from "react";
import { JFT_FULL, JFT_PARTS, LEVELS_ASC } from "@/components/exam/exam-format";
import type { HomeText } from "./home-text";

const WAVE = [5, 9, 16, 24, 13, 28, 34, 20, 30, 14, 24, 36, 26, 12, 20, 30, 17, 25, 10, 16, 7];
/** Lembar jawaban contoh: pilihan yang dihitamkan di tiga nomor pertama. */
const MARKS = [3, 1, 4];

export const cardArt = (C: HomeText["classes"]): ReactNode[] => [
  <div key="intro" className="hp is-sun">
    <p className="hp-cells" lang="ja">
      <span>あ</span>
      <span>い</span>
      <span>う</span>
      <span />
    </p>
  </div>,
  <div key="vocab" className="hp is-sand">
    {[
      ["えき", "駅"],
      ["きっぷ", "切符"],
    ].map(([kana, word], i) => (
      <p key={word} className="hp-word">
        <small lang="ja">{kana}</small>
        <b lang="ja">{word}</b>
        <span>{C.words[i]}</span>
      </p>
    ))}
  </div>,
  <div key="kanji" className="hp is-sun">
    <p className="hp-kanji" lang="ja">
      人<i>＋</i>木<i>＝</i>
      <b>休</b>
    </p>
  </div>,
  <div key="grammar" className="hp is-sand is-column">
    <p className="hp-tiles" lang="ja">
      <span>食べ</span>
      <span>て</span>
      <span>から</span>
    </p>
    <p lang="ja">
      食べ<em>てから</em>、寝ます。
    </p>
  </div>,
  <div key="reading" className="hp is-mint">
    <div className="hp-page" lang="ja">
      <b>秋祭り、始まる</b>
      <p>
        町の人が<em>毎年</em>楽しみにしている秋祭りが、今日から始まりました。
      </p>
    </div>
  </div>,
  <div key="conversation" className="hp is-sky is-column">
    <p className="hp-wave">
      {WAVE.map((h, i) => (
        <u key={i} style={{ height: `${h}px` }} />
      ))}
    </p>
    <p lang="ja">
      <b>駅はどこですか。</b>
      <br />
      まっすぐです。
    </p>
  </div>,
  <div key="jlpt" className="hp is-sky is-column">
    <p className="hp-levels">
      {LEVELS_ASC.map((l) => (
        <span key={l}>N{l}</span>
      ))}
    </p>
    <div className="hp-marks">
      {MARKS.map((mark, q) => (
        <p key={q}>
          <b>{q + 1}</b>
          {[1, 2, 3, 4].map((n) => (
            <i key={n} className={n === mark ? "is-on" : undefined}>
              {n}
            </i>
          ))}
        </p>
      ))}
    </div>
  </div>,
  <div key="jft" className="hp is-mint">
    <div className="hp-parts" lang="ja">
      {JFT_PARTS.map((p) => (
        <p key={p.ja}>{p.ja}</p>
      ))}
    </div>
    <p className="hp-minutes">
      <b>{JFT_FULL.minutes}</b>
      {C.minutes}
    </p>
  </div>,
];
