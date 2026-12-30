"use client";

/**
 * Buku ujian di bagian atas halaman JLPT (docs/209, desain disetujui user 2026-12-30): kertas soal 問題用紙 di kiri dan lembar jawaban
 * 解答用紙 di kanan, lima lembar dari N5 sampai N1 yang dibalik sendiri. Ponsel menampilkan kertas soalnya saja, dengan jawaban yang
 * dihitamkan. Semua soalnya ditulis MANABI, bukan soal resmi. Selalu bisa dijeda.
 */
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { JlptText } from "./jlpt-text";

const HOLD = 6400;
const TURN = 1100;

/** [sebelum, bergaris bawah, sesudah, empat pilihan, nomor jawaban]. */
type Ask = [string, string, string, string, number];
const BOOK: { level: number; asks: Ask[] }[] = [
  { level: 5, asks: [["毎朝、", "牛乳", "を飲みます。", "ぎゅうにく ぎゅうにゅう とうにゅう こうちゃ", 2], ["雨ですから、かさを（　　）。", "", "", "はきます かぶります さします きます", 3], ["駅（　　）友だちに会いました。", "", "", "に へ を で", 4]] },
  { level: 4, asks: [["荷物を", "運んで", "ください。", "えらんで はこんで むすんで ならんで", 2], ["道が（　　）いて、遅れました。", "", "", "こんで とまって あいて しまって", 1], ["雨が（　　）、試合は中止です。", "", "", "降っても 降りながら 降ったら 降るまで", 3]] },
  { level: 3, asks: [["会議の", "資料", "を配ります。", "しりょ ざいりょう しょるい しりょう", 4], ["準備が（　　）に進んでいる。", "", "", "苦手 順調 正直 退屈", 2], ["忘れない（　　）、書いておこう。", "", "", "うちに うえに たびに かわりに", 1]] },
  { level: 2, asks: [["彼の意見に", "納得", "した。", "のうとく なっとく なとく のうどく", 2], ["会議は（　　）三時に終わった。", "", "", "予定ぬき 予定ばかり 予定むけ 予定どおり", 4], ["引き受けた（　　）、最後までやる。", "", "", "あまり ものの 以上 末に", 3]] },
  { level: 1, asks: [["事故の原因を", "究明", "する。", "きゅうめい くめい きゅうみょう きょうめい", 1], ["工事は（　　）に進んでいる。", "", "", "切実 忠実 着実 誠実", 3], ["子ども（　　）、一人で行けるよ。", "", "", "なりに じゃあるまいし ならでは とあって", 2]] },
];
const at = (i: number) => BOOK[(i + BOOK.length) % BOOK.length];
const Head = ({ level, name }: { level: number; name: string }) => <p className="jl-head"><span>言語知識</span><b>N{level}</b><span>{name}</span></p>;

function Questions({ i, side = "" }: { i: number; side?: string }) {
  const { level, asks } = at(i);
  return (
    <div className={`jl-page is-left ${side}`}>
      <Head level={level} name="問題用紙" />
      {asks.map(([a, u, b, options, right], n) => (
        <div key={a} className="jl-ask">
          <p><b>{n + 1}</b><span>{a}{u && <u>{u}</u>}{b}</span></p>
          <ol>{options.split(" ").map((o, k) => <li key={o}><i className={k + 1 === right ? "is-on" : ""}>{k + 1}</i>{o}</li>)}</ol>
        </div>
      ))}
    </div>
  );
}

function Answers({ i, side = "" }: { i: number; side?: string }) {
  const { level, asks } = at(i);
  return (
    <div className={`jl-page is-right ${side}`}>
      <Head level={level} name="解答用紙" />
      <p className="jl-name"><span>名前</span><span>Manabi</span></p>
      <ol className="jl-marks">
        {Array.from({ length: 20 }, (_, n) => (
          <li key={n}><b>{n + 1}</b>{[1, 2, 3, 4].map((k) => <i key={k} className={asks[n]?.[4] === k ? "is-on" : ""}>{k}</i>)}</li>
        ))}
      </ol>
    </div>
  );
}

export function JlptExamBook({ T }: { T: JlptText }) {
  const root = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(0);
  const [turning, setTurning] = useState(false);
  const [still, setStill] = useState(false);
  useEffect(() => {
    // Perangkat yang meminta gerakan dikurangi melihat lembar yang diam sampai tombol putar ditekan
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pengaturan perangkat baru bisa dibaca setelah tampil
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setStill(true);
  }, []);
  useEffect(() => {
    if (still || !root.current) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const look = new IntersectionObserver(([e]) => {
      clearInterval(timer);
      if (!e.isIntersecting) return;
      timer = setInterval(() => {
        setNow((x) => (x + 1) % BOOK.length);
        setTurning(true);
      }, HOLD);
    });
    look.observe(root.current);
    return () => {
      clearInterval(timer);
      look.disconnect();
    };
  }, [still]);
  useEffect(() => {
    if (!turning) return;
    const t = setTimeout(() => setTurning(false), TURN);
    return () => clearTimeout(t);
  }, [turning, now]);
  const left = turning ? now - 1 : now;
  return (
    <div ref={root} className={still ? "ix-book-top jl-book is-still" : "ix-book-top jl-book"} data-testid="jlpt-exam-book" data-level={at(now).level} data-turning={turning}>
      <div className="ix-open" lang="ja" translate="no" role="img" aria-label={T.screen}>
        <Questions i={left} key={`q${left}`} side="jl-flat" />
        <Answers i={now} key={`a${now}`} side="jl-flat" />
        {turning && <div className="jl-leaf"><Answers i={now - 1} /><Questions i={now} side="is-back" /></div>}
      </div>
      <button type="button" aria-label={still ? T.play : T.pause} title={still ? T.play : T.pause} onClick={() => setStill(!still)}>
        {still ? <Play aria-hidden /> : <Pause aria-hidden />}
      </button>
    </div>
  );
}
