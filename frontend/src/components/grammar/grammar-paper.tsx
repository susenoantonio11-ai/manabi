"use client";

/**
 * Koran di bagian atas Grammar Master Class: tulisan tegak dari atas ke bawah, dibaca dari kanan ke kiri, dan pola kalimatnya distabilo satu
 * per satu dengan warna levelnya. Kalimatnya ditulis untuk halaman ini, bukan berita dan bukan salinan buku. Semua polanya ada di buku N4 sampai N1.
 */
import { Pause, Play } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";

/** Pola ditulis [level:pola]. */
const HEAD = ["電車遅れる", "会議に間に合わず"];
const SAYS = [
  "電車が遅れた[4:ので]、会議に間に合いませんでした。",
  "電車が遅れた[3:せいで]、会議に間に合わなかった。",
  "電車が遅れた[2:ばかりに]、会議に間に合わなかった。",
  "電車の遅延[1:ゆえに]、会議に間に合わなかった。",
];
const SIDE = { title: "雨の朝、駅で", text: "雨が降ら[3:ないうちに]家を出た。電車を待ち[4:ながら]、新聞を読んだ。駅に着い[4:たら]、友だちに電話する[4:ことにした]。" };
const MORE = [
  { title: "春の知らせ", text: "春になる[3:につれて]、日が長くなってきた。花が咲き[2:次第]、祭りが始まる[3:とのことだ]。" },
  { title: "駅前の店", text: "散歩[1:がてら]、新しい店に寄ってみた。この店[1:ならでは]の味だ。近いうちにまた行[4:こうと思う]。" },
  { title: "読者の声", text: "知らない言葉が多い[2:ものの]、読む[3:たびに]楽しい。始めた[2:以上]、一日[1:たりとも]休まない。" },
];
/** Koran bulat: satu kalimat satu baris, makin ke kiri makin pendek mengikuti lengkung lingkarannya. */
const ROUND = [
  "知らない言葉が多い[2:ものの]、読む[3:たびに]楽しい。",
  "春になる[3:につれて]、日が長くなってきた。",
  "散歩[1:がてら]、新しい店に寄って[4:みた]。",
  "駅に着い[4:たら]、電話をください。",
  "また行[4:こうと思う]。",
];
const LEVELS = [4, 3, 2, 1];

const SPEED = 62; // piksel per detik di koran selebar 590
const GAP = 0.42; // jeda sebelum pola berikutnya
const HOLD = 3.2;
const FADE = 0.7;
const READY = 5; // saat dibuka, beberapa pola sudah distabilo

/** Pola bisa terpotong ke baris sebelah kirinya, jadi panjangnya jumlah semua potongannya. */
const lengthOf = (m: HTMLElement) => [...m.getClientRects()].reduce((s, r) => s + r.height, 0);

const Marked = ({ children }: { children: string }) =>
  children.split(/(\[\d:[^\]]+\])/).map((x, i) => {
    const m = x.match(/^\[(\d):(.+)\]$/);
    return m ? <mark key={i} className={`is-n${m[1]}`}>{m[2]}</mark> : <Fragment key={i}>{x}</Fragment>;
  });

export function GrammarPaper({ pause, play, round = true }: { pause: string; play: string; round?: boolean }) {
  const paper = useRef<HTMLDivElement>(null);
  const stopped = useRef(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const root = paper.current;
    if (!root) return;
    const marks = [...root.querySelectorAll("mark")];
    const quiet = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let on = marks;
    let times: number[] = [];
    let now = -1;

    const show = () => {
      const last = times.reduce((s, x) => s + x + GAP, 0);
      root.style.setProperty("--fade", String(1 - Math.min(1, Math.max(0, (now - last - HOLD) / FADE))));
      let t = 0;
      on.forEach((m, i) => {
        m.style.setProperty("--m", String(Math.min(1, Math.max(0, (now - t) / times[i]))));
        t += times[i] + GAP;
      });
    };
    const size = () => {
      on = marks.filter((m) => m.offsetParent !== null);
      const k = 590 / root.clientWidth;
      times = on.map((m) => Math.max(0.35, (lengthOf(m) * k) / SPEED));
      if (now < 0) now = quiet ? times.reduce((s, x) => s + x + GAP, 0) : READY;
      show();
    };
    size();
    const resize = new ResizeObserver(size);
    resize.observe(root);
    document.fonts?.ready.then(size);
    let frame = 0;
    let last = 0;
    const run = (t: number) => {
      if (!stopped.current && last) {
        now += Math.min(0.05, (t - last) / 1000);
        if (now > times.reduce((s, x) => s + x + GAP, 0) + HOLD + FADE) now = 0;
        show();
      }
      last = t;
      frame = requestAnimationFrame(run);
    };
    const look = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (e.isIntersecting && !quiet) frame = requestAnimationFrame(run);
    });
    look.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      look.disconnect();
    };
  }, []);

  const levels = LEVELS.map((n) => <i key={n} className={`is-n${n}`}>N{n}</i>);
  return (
    <div className={round ? "ix-book-top gp is-round" : "ix-book-top gp"} data-testid="grammar-paper">
      <div ref={paper} className="gp-paper" lang="ja" translate="no">
        {round ? (
          <div className="gp-disc">
            <b className="gp-title">文法新聞</b>
            <b className="gp-h1">{HEAD[0]}</b>
            <b className="gp-h2">{HEAD[1]}</b>
            {[...SAYS, ...ROUND].map((x) => (
              <p key={x}><Marked>{x}</Marked></p>
            ))}
          </div>
        ) : (<>
        <div className="gp-top">
          <div className="gp-name">
            <b>文法新聞</b>
            <ul>
              {LEVELS.map((n) => (
                <li key={n} className={`is-n${n}`}>N{n}</li>
              ))}
            </ul>
          </div>
          <p className="gp-head">
            <b>{HEAD[0]}</b>
            <span>{HEAD[1]}</span>
          </p>
          <div className="gp-says">
            {SAYS.map((x) => (
              <p key={x}><Marked>{x}</Marked></p>
            ))}
          </div>
          <div className="gp-story gp-side">
            <b>{SIDE.title}</b>
            <p><Marked>{SIDE.text}</Marked></p>
          </div>
        </div>
        <div className="gp-more">
          {MORE.map((x) => (
            <div key={x.title} className="gp-story">
              <b>{x.title}</b>
              <p><Marked>{x.text}</Marked></p>
            </div>
          ))}
        </div>
        </>)}
      </div>
      {round && <p className="gp-key">{levels}</p>}
      <button type="button" aria-label={still ? play : pause} title={still ? play : pause} onClick={() => { stopped.current = !still; setStill(!still); }}>
        {still ? <Play aria-hidden /> : <Pause aria-hidden />}
      </button>
    </div>
  );
}
