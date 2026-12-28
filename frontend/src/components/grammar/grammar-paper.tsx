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
const LEVELS = [4, 3, 2, 1];

const SPEED = 62; // piksel per detik di koran selebar 590
const GAP = 0.42; // pena pindah ke pola berikutnya
const HOLD = 3.2;
const FADE = 0.7;
const READY = 5; // saat dibuka, beberapa pola sudah distabilo

/** Pola bisa terpotong ke baris sebelah kirinya, jadi panjangnya jumlah semua potongannya. */
const lengthOf = (m: HTMLElement) => [...m.getClientRects()].reduce((s, r) => s + r.height, 0);
const tipOf = (m: HTMLElement, p: number) => {
  const parts = [...m.getClientRects()];
  let rest = lengthOf(m) * p;
  const at = parts.find((r) => rest <= r.height + 0.01 || ((rest -= r.height), false)) ?? parts[parts.length - 1];
  return { x: at.left + at.width / 2, y: at.top + Math.min(rest, at.height) };
};

const Marked = ({ children }: { children: string }) =>
  children.split(/(\[\d:[^\]]+\])/).map((x, i) => {
    const m = x.match(/^\[(\d):(.+)\]$/);
    return m ? <mark key={i} className={`is-n${m[1]}`}>{m[2]}</mark> : <Fragment key={i}>{x}</Fragment>;
  });

export function GrammarPaper({ pause, play }: { pause: string; play: string }) {
  const paper = useRef<HTMLDivElement>(null);
  const stopped = useRef(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const root = paper.current;
    const pen = root?.querySelector<SVGElement>(".gp-pen");
    if (!root || !pen) return;
    const marks = [...root.querySelectorAll("mark")];
    const quiet = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let on = marks;
    let times: number[] = [];
    let now = -1;
    const colour = marks.map((m) => getComputedStyle(m).getPropertyValue("--ink-marker"));

    const show = () => {
      const last = times.reduce((s, x) => s + x + GAP, 0);
      const fade = Math.min(1, Math.max(0, (now - last - HOLD) / FADE));
      root.style.setProperty("--fade", String(1 - fade));
      let t = 0;
      let tip = "";
      on.forEach((m, i) => {
        const p = Math.min(1, Math.max(0, (now - t) / times[i]));
        m.style.setProperty("--m", String(p));
        const from = t + times[i];
        t = from + GAP;
        // pena mengikuti ujung stabilo, lalu pindah ke pola berikutnya
        if (now < t && !tip) {
          const box = root.getBoundingClientRect();
          const { x: x0, y: y0 } = tipOf(m, p);
          let x = x0;
          let y = y0;
          let lift = 0;
          if (p === 1 && on[i + 1]) {
            const b = tipOf(on[i + 1], 0);
            const e = (now - from) / GAP;
            const s = e * e * (3 - 2 * e);
            x += (b.x - x) * s;
            y += (b.y - y) * s;
            lift = Math.sin(Math.PI * e) * 8;
          }
          tip = `translate(${x - box.left}px, ${y - box.top - lift}px)`;
          pen.style.setProperty("--ink-marker", colour[marks.indexOf(p === 1 && now - from > GAP / 2 && on[i + 1] ? on[i + 1] : m)]);
        }
      });
      pen.style.opacity = tip ? "1" : "0";
      if (tip) pen.style.transform = tip;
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

  return (
    <div className="ix-book-top gp" data-testid="grammar-paper">
      <div ref={paper} className="gp-paper" lang="ja" translate="no">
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
        <svg className="gp-pen" viewBox="0 0 60 60" aria-hidden>
          <path d="M1 0 9-4 14 4 6 9Z" className="gp-tip" />
          <path d="M9-4 18-10 26 2 14 4Z" fill="#10131c" />
          <path d="M18-10 60-38 70-22 26 2Z" className="gp-tip" />
          <path d="M22-4 65-30 70-22 26 2Z" fill="#0002" />
        </svg>
      </div>
      <button type="button" aria-label={still ? play : pause} title={still ? play : pause} onClick={() => { stopped.current = !still; setStill(!still); }}>
        {still ? <Play aria-hidden /> : <Pause aria-hidden />}
      </button>
    </div>
  );
}
