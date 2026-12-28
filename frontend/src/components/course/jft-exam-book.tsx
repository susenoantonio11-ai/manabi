"use client";

/**
 * Buku ujian di bagian atas halaman JFT (docs/196, konsep dari user 2026-12-29 05:59 WIB): empat lembar yang dibalik satu per satu,
 * 1 gambar dan kosakata, 2 kanji dan percakapan, 3 choukai, 4 dokkai. Lingkaran merah menandai jawabannya. Ponsel menampilkan satu
 * halaman bergantian. Semua soal, denah, dan tabelnya buatan MANABI, dan berbeda dari contoh soal di bawahnya. Selalu bisa dijeda.
 */
import { Bike, Bus, Footprints, HardHat, Pause, Pill, Play, TrainFront, Umbrella, Volume2, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { JftText } from "./jft-text";

const HOLD = 3600;
const TURN = 1100;

const Ring = () => (
  <svg className="jb-ring" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden>
    <path d="M58 3C30 1 4 7 3 20c-1 13 26 18 50 17 26-1 45-7 44-19C96 7 72 2 44 5" />
  </svg>
);

/** Satu soal. options boleh gambar, right = nomor jawaban yang dilingkari. */
function Ask({ n, picture: Picture, right, options, wide, children }: { n: number; picture?: LucideIcon; right: number; options: ReactNode[]; wide?: boolean; children?: ReactNode }) {
  return (
    <div className={Picture ? "jb-ask has-picture" : "jb-ask"}>
      <div className="jb-line"><b>{n}</b><div>{children}</div></div>
      {Picture && <Picture className="jb-picture" strokeWidth={1.1} aria-hidden />}
      <ol className={wide ? "is-wide" : ""}>
        {options.map((o, i) => <li key={i}><i>{i + 1}</i>{o}{i + 1 === right && <Ring />}</li>)}
      </ol>
    </div>
  );
}
const Heard = ({ children }: { children: ReactNode }) => <p className="jb-heard"><Volume2 aria-hidden />{children}</p>;

/** Denah: jalan lurus dari stasiun dengan dua persimpangan. */
const Street = () => (
  <svg className="jb-map" viewBox="0 0 240 132" aria-hidden>
    <path d="M120 112V0M0 32h240M0 84h240" />
    {[["1", 48, 58], ["2", 176, 58], ["3", 48, 7], ["4", 176, 7]].map(([n, x, y]) => (
      <g key={n}><rect x={x} y={y} width="26" height="17" /><text x={+x + 13} y={+y + 13}>{n}</text></g>
    ))}
    <g className="is-station"><rect x="98" y="110" width="44" height="21" /><text x="120" y="126">駅</text></g>
  </svg>
);

/** Delapan halaman, dua per lembar. */
const PAGES: { part: number; title: string; lead: string; body: ReactNode }[] = [
  {
    part: 0, title: "絵と語彙", lead: "絵に合うことばを選んでください。",
    body: (
      <>
        <Ask n={1} picture={Umbrella} right={3} options={["かばん", "ぼうし", "かさ", "くつ"]}>これは何ですか。</Ask>
        <Ask n={2} picture={HardHat} right={2} options={["マスク", "ヘルメット", "エプロン", "てぶくろ"]}>工事の人が頭にかぶります。</Ask>
      </>
    ),
  },
  {
    part: 0, title: "絵と語彙", lead: "（　）に入ることばを選んでください。",
    body: (
      <>
        <Ask n={3} picture={TrainFront} right={1} options={["乗ります", "登ります", "着ます", "開けます"]}>駅で電車に（　　）。</Ask>
        <Ask n={4} picture={Pill} right={4} options={["食べて", "入って", "かけて", "飲んで"]}>食事のあとに薬を（　　）ください。</Ask>
      </>
    ),
  },
  {
    part: 0, title: "漢字", lead: "＿＿の読み方を選んでください。",
    body: (
      <>
        <Ask n={5} right={1} options={["いりぐち", "でぐち", "まどぐち", "かいさつ"]}><u>入口</u>はこちらです。</Ask>
        <Ask n={6} right={3} options={["きゅうしゅう", "きゅうか", "きゅうけい", "きゅうじつ"]}>12時から1時まで<u>休憩</u>です。</Ask>
        <Ask n={7} right={2} options={["でんしゃ", "でんわ", "でんき", "でんち"]}>店に<u>電話</u>をかけます。</Ask>
      </>
    ),
  },
  {
    part: 1, title: "会話と表現", lead: "（　）に入る文を選んでください。",
    body: (
      <>
        <Ask n={8} wide right={2} options={["いただきます。", "お疲れさまでした。", "おじゃまします。"]}>Ａ「お先に失礼します。」<br />Ｂ「（　　）」</Ask>
        <Ask n={9} wide right={1} options={["撮らないでください。", "撮ってください。", "撮りましょう。"]}>Ａ「写真を撮ってもいいですか。」<br />Ｂ「すみません、ここでは（　　）」</Ask>
      </>
    ),
  },
  {
    part: 2, title: "聴解", lead: "音声は2回まで聞くことができます。",
    body: (
      <>
        <Heard>「いつもはバスですが、今日は自転車で来ました。」</Heard>
        <div className="jb-pictures">
          <Ask n={10} right={3} options={[TrainFront, Bus, Bike, Footprints].map((P, i) => <P key={i} strokeWidth={1.2} aria-hidden />)}>今日は何で来ましたか。</Ask>
        </div>
      </>
    ),
  },
  {
    part: 2, title: "聴解", lead: "地図を見ながら聞いてください。",
    body: (
      <>
        <Heard>「駅からまっすぐ行って、二つ目の角を右に曲がってください。」</Heard>
        <Street />
        <Ask n={11} right={4} options={["1", "2", "3", "4"].map((x) => <span key={x} className="sr-only">{x}</span>)}>銀行はどこですか。</Ask>
      </>
    ),
  },
  {
    part: 3, title: "読解", lead: "お知らせを読んで答えてください。",
    body: (
      <>
        <div className="jb-notice">
          <b>ゴミの出し方</b>
          <p><b>月・木</b>燃えるゴミ</p>
          <p><b>水</b>プラスチック</p>
          <p><b>金</b>びん・かん</p>
          <p>朝8時までに出してください。</p>
        </div>
        <Ask n={12} right={2} options={["燃えるゴミ", "プラスチック", "びん・かん", "新聞"]}>水曜日に出すゴミはどれですか。</Ask>
      </>
    ),
  },
  {
    part: 3, title: "読解", lead: "シフト表を見て答えてください。",
    body: (
      <>
        <table className="jb-shift">
          <thead><tr><td />{[..."月火水木金"].map((d) => <th key={d}>{d}</th>)}</tr></thead>
          <tbody>
            {[["アニ", "早早遅休遅"], ["田中", "遅休早早遅"], ["リン", "休遅遅早早"]].map(([name, days]) => <tr key={name}><th>{name}</th>{[...days].map((d, i) => <td key={i}>{d}</td>)}</tr>)}
          </tbody>
        </table>
        <p className="jb-small">早 7:00～16:00　遅 13:00～22:00</p>
        <Ask n={13} right={4} options={["月曜日", "火曜日", "水曜日", "木曜日"]}>アニさんの休みは何曜日ですか。</Ask>
      </>
    ),
  },
];
const SHEETS = PAGES.length / 2;

function Page({ at, side = "" }: { at: number; side?: string }) {
  const p = PAGES[(at + PAGES.length) % PAGES.length];
  return (
    <div className={`jb-page is-p${p.part} ${side}`}>
      <p className="jb-head"><b>{p.title}</b><span>第{(at >> 1) + 1}枚</span></p>
      <p className="jb-lead">{p.lead}</p>
      {p.body}
    </div>
  );
}

export function JftExamBook({ T }: { T: JftText }) {
  const root = useRef<HTMLDivElement>(null);
  /** Halaman yang sedang tampil di ponsel. Komputer menampilkan lembar at >> 1, jadi satu lembar terlihat dua kali lebih lama. */
  const [at, setAt] = useState(0);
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
        setAt((x) => (x + 1) % PAGES.length);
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
  }, [turning, at]);
  const left = (at >> 1) * 2;
  const before = (left - 2 + PAGES.length) % PAGES.length;
  const flip = turning && at === left;
  return (
    <div ref={root} className="ix-book-top jb" data-testid="jft-exam-book" data-at={at} data-sheet={(at >> 1) + 1} data-turning={turning}>
      <div className="ix-open" lang="ja" translate="no" role="img" aria-label={T.screen}>
        <div className="jb-wide">
          <Page at={flip ? before : left} side="is-left" key={`l${flip ? before : left}`} />
          <Page at={left + 1} side="is-right" key={`r${left}`} />
          {flip && <div className="jb-leaf"><Page at={before + 1} side="is-right" /><Page at={left} side="is-left is-back" /></div>}
        </div>
        <div className="jb-one">
          <Page at={at} side="is-right" key={at} />
          {turning && <div className="jb-leaf"><Page at={(at - 1 + PAGES.length) % PAGES.length} side="is-right" /></div>}
        </div>
      </div>
      <p className="jb-dots" aria-hidden>{Array.from({ length: SHEETS }, (_, i) => <i key={i} className={i === at >> 1 ? "is-now" : ""} />)}</p>
      <button type="button" aria-label={still ? T.play : T.pause} title={still ? T.play : T.pause} onClick={() => setStill(!still)}>
        {still ? <Play aria-hidden /> : <Pause aria-hidden />}
      </button>
    </div>
  );
}
