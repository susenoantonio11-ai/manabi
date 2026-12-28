"use client";
/* Tiga rancangan bagian atas halaman JFT. Ukuran di dalam gambar memakai --u = 1/640 lebar gambar. */
import { Pause, Play, Volume2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { SAMPLES } from "./samples";

/** Berganti sendiri dan bisa dijeda. ?langkah= menahan satu langkah untuk gambar rancangan. */
function useSteps(n: number, ms: number) {
  const [at, setAt] = useState(0);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const hold = new URLSearchParams(location.search).get("langkah");
    if (!hold) return;
    const t = setTimeout(() => {
      setAt(+hold);
      setStill(true);
    });
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (still) return;
    const t = setInterval(() => setAt((x) => (x + 1) % n), ms);
    return () => clearInterval(t);
  }, [n, ms, still]);
  const button = (
    <button type="button" className="jp-pause" aria-label={still ? "Putar" : "Jeda"} onClick={() => setStill(!still)}>
      {still ? <Play aria-hidden /> : <Pause aria-hidden />}
    </button>
  );
  return { at, button };
}

const Ring = ({ on }: { on: boolean }) => (
  <svg className={on ? "jp-ring is-on" : "jp-ring"} viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden>
    <path d="M58 3C30 1 4 7 3 20c-1 13 26 18 50 17 26-1 45-7 44-19C96 7 72 2 44 5" />
  </svg>
);

const ASKS: [string, string][] = [
  ["Hari Rabu, buang sampah apa?", "Plastik"],
  ["Mau keluar stasiun, ke kiri atau ke kanan?", "Ke kiri"],
  ["Rapatnya ditunggu atau dimulai?", "Dimulai dulu"],
  ["Kembaliannya berapa?", "234 yen"],
  ["Obatnya diminum kapan?", "Sesudah makan, tiga kali sehari"],
  ["Ani libur hari apa?", "Rabu"],
];

/** 1. Kertas yang ditemui setiap hari di Jepang. Lingkaran merah menandai jawabannya. */
export function HeroPapers() {
  const { at, button } = useSteps(ASKS.length, 3600);
  const mark = (i: number, x: ReactNode) => <span className="jp-mark">{x}<Ring on={i === at} /></span>;
  return (
    <div className="jp-top">
      <div className="jp-papers" lang="ja" translate="no" role="img" aria-label="Pengumuman sampah, papan stasiun, pesan, struk belanja, kantong obat, dan jadwal kerja di Jepang">
        <div className="jp-gomi">
          <p>ゴミの出し方</p>
          <dl>
            <div><dt>月・木</dt><dd>燃えるゴミ</dd></div>
            <div>{mark(0, <><dt>水</dt><dd>プラスチック</dd></>)}</div>
            <div><dt>金</dt><dd>びん・かん</dd></div>
          </dl>
          <p>朝8時までに出してください。</p>
        </div>
        <div className="jp-eki">{mark(1, <><b>←</b><b>出口</b></>)}<span>のりかえ<b>→</b></span></div>
        <div className="jp-msg"><b>田中</b><p>電車がおくれています。<br />会議に10分おくれます。<br />{mark(2, <>先に始めてください。</>)}</p></div>
        <div className="jp-reshito">
          <p className="is-shop">まなびストア</p>
          <p>2026年12月28日 18:40</p>
          <hr />
          <p><span>おにぎり 2点</span><span>¥320</span></p>
          <p><span>お茶</span><span>¥148</span></p>
          <p><span>サラダ</span><span>¥298</span></p>
          <hr />
          <p className="is-sum"><span>合計</span><span>¥766</span></p>
          <p className="is-tax"><span>(内消費税 8%</span><span>¥56)</span></p>
          <p><span>お預り</span><span>¥1,000</span></p>
          <p className="is-back">{mark(3, <><span>お釣り</span><span>¥234</span></>)}</p>
          <hr />
          <p className="is-thanks">ありがとうございました</p>
          <i aria-hidden />
        </div>
        <div className="jp-kusuri">
          <p className="is-kind">内服薬</p>
          <p className="is-who">アニ 様</p>
          <p className="is-how">{mark(4, <>1日 <b>3</b> 回　毎食後</>)}</p>
          <p>1回 <b>1</b> 錠　<b>5</b> 日分</p>
          <p className="is-yak">まなび薬局</p>
        </div>
        <div className="jp-shift">
          <p>シフト表</p>
          <table>
            <thead><tr><td />{[..."月火水木金"].map((d) => <th key={d}>{d}</th>)}</tr></thead>
            <tbody>
              <tr><th>アニ</th>{[..."早早休遅遅"].map((d, i) => <td key={i}>{i === 2 ? mark(5, d) : d}</td>)}</tr>
              <tr><th>田中</th>{[..."遅休早早遅"].map((d, i) => <td key={i}>{d}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </div>
      <div className="jp-ask"><p key={at}><span>{ASKS[at][0]}</span> <b>{ASKS[at][1]}</b></p>{button}</div>
    </div>
  );
}

/** Tinggi gelombang suara, angka tetap supaya server dan browser sama. */
const WAVE = [30, 52, 74, 45, 88, 60, 35, 70, 92, 55, 40, 66, 82, 48, 30, 58, 76, 90, 62, 38, 54, 80, 44, 68, 86, 50, 34, 60, 72, 46, 28, 40];
/** 2. Layar ujian: empat bagian, sisa waktu, satu soal per bagian. */
export function HeroScreen() {
  const { at, button } = useSteps(4, 4200);
  const s = SAMPLES[at];
  return (
    <div className="jp-top">
      <div className={`jp-screen is-p${at}`} lang="ja" translate="no" role="img" aria-label="Contoh layar simulasi JFT, empat bagian dengan sisa waktu">
        <ol>{SAMPLES.map((x, i) => <li key={x.ja} className={`is-p${i}${i === at ? " is-now" : ""}`}><i>{i + 1}</i>{x.ja}</li>)}</ol>
        <div className="jp-clock"><span>{at * 12 + 5} / 50</span><b>残り {["54:10", "39:25", "24:40", "11:05"][at]}</b></div>
        <div className="jp-body" key={at}>
          {s.before === "audio" ? <p className="jp-wave"><Volume2 aria-hidden />{WAVE.map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}<b>1 / 2</b></p> : s.before && <p className={at === 3 ? "jp-sign" : "jp-line"}>{s.before}</p>}
          <p className="jp-ques">{s.ask}</p>
          <div>{s.options.map((o, i) => <span key={o} className={i === s.right ? "is-picked" : ""}><i>{i + 1}</i>{o}</span>)}</div>
        </div>
        <div className="jp-foot">{Array.from({ length: 12 }, (_, i) => <i key={i} className={i < 4 ? "is-done" : i === 4 ? "is-now" : ""}>{i + 1}</i>)}</div>
      </div>
      <div className="jp-ask is-plain">{button}</div>
    </div>
  );
}

/** 3. Buku latihan terbuka: satu lembar per bagian, ditulis tegak dengan kuas. */
const SHEETS: { title: string; lines: string[]; options: string[]; right: number }[] = [
  { title: "文字と語彙", lines: ["部屋が暗いので、", "電気を（　）ください。"], options: ["あけて", "つけて", "とって", "のって"], right: 1 },
  { title: "会話と表現", lines: ["「コピーしましょうか。」", "「（　）。三枚お願いします。」"], options: ["いただきます", "おだいじに", "ありがとうございます", "ごめんください"], right: 2 },
  { title: "聴解", lines: ["まもなく、二番線に", "電車がまいります。", "電車は何番線に来ますか。"], options: ["一番線", "二番線", "三番線", "四番線"], right: 1 },
  { title: "読解", lines: ["営業時間　十時から二十時", "本日は十七時に閉店します。", "今日は何時までですか。"], options: ["十時", "十二時", "十七時", "二十時"], right: 2 },
];
export function HeroBook() {
  const { at, button } = useSteps(4, 4200);
  const s = SHEETS[at];
  return (
    <div className="ix-book-top jp-book">
      <div className="ix-open" lang="ja" translate="no" role="img" aria-label="Buku latihan dengan satu contoh soal dari setiap bagian ujian">
        <div className="jp-page is-left" key={`l${at}`}>
          {s.options.map((o, i) => (
            <p key={o}>
              <b>{"一二三四"[i]}</b>
              <span>{o}{i === s.right && <svg viewBox="0 0 40 100" preserveAspectRatio="none" aria-hidden><path d="M22 2C8 2 2 20 3 52c1 30 8 46 19 45 11-1 16-22 15-49C36 20 30 4 16 5" /></svg>}</span>
            </p>
          ))}
        </div>
        <div className="jp-page is-right" key={`r${at}`}>
          <h3><i>{at + 1}</i>{s.title}</h3>
          {s.lines.map((l) => <p key={l}>{l}</p>)}
        </div>
      </div>
      {button}
    </div>
  );
}
