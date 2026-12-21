"use client";

import { useEffect, useState } from "react";
import { Maximize, Pause, Play, Settings, Volume2 } from "lucide-react";
import { M } from "./landing-art";
import { CupArt, PlantArt } from "./landing-art";
import { useLandingText } from "./use-landing-text";

const LENGTH = 30; // detik demo animasi

/**
 * Cuplikan simulasi ujian (mockup user: laptop + tombol putar + kontrol video). Ini DEMO ANIMASI antarmuka
 * yang dirender HTML, bukan rekaman ujian resmi. Contoh soal buatan MANABI.
 */
export function ExamDemo() {
  const { T } = useLandingText();
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setT((v) => {
        if (v + 1 >= LENGTH) {
          setPlaying(false);
          return LENGTH;
        }
        return v + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing]);

  const toggle = () => {
    if (!playing && t >= LENGTH) setT(0);
    setPlaying((p) => !p);
  };
  const left = 59 * 60 + 32 - t;
  const timer = `00:${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  const picked = t >= 6 ? 1 : 0;
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <figure className="lp-video" data-testid="lp-exam-demo">
      <span className="lp-video-badge">
        {T.demo.badge1}
        <br />
        {T.demo.badge2}
      </span>
      <svg className="lp-video-leaves" viewBox="0 0 80 120" aria-hidden>
        <M x={50} y={20} s={30} r={20} c="#e8572c" />
        <M x={62} y={56} s={24} r={-20} c="#d8402b" />
        <M x={44} y={92} s={22} r={35} c="#f08a2c" />
      </svg>
      <PlantArt className="lp-video-plant" />
      <CupArt className="lp-video-cup" />
      <div className="lp-laptop">
        <div className="lp-laptop-screen">
          <div className="lp-screen-top">
            <span className="lp-screen-brand">MANABI</span>
            <span>{T.demo.screen}</span>
          </div>
          <div className="lp-screen-body" lang="ja">
            <div className="lp-screen-timer">
              残り時間 <b>{timer}</b>
            </div>
            <p className="lp-screen-q">問題 1</p>
            <p>（　）に入れるのに最もよいものを、一つえらびなさい。</p>
            <p className="lp-screen-sentence">雨が降りそうなので、（　）かさを持って出かけた。</p>
            <ol className="lp-screen-choices">
              {["ねんのため", "そのうち", "いまにも", "さっそく"].map((c, i) => (
                <li key={c} className={picked === i + 1 ? "is-picked" : undefined}>
                  <b>{i + 1}</b> {c}
                </li>
              ))}
            </ol>
          </div>
          {!playing && (
            <button type="button" className="lp-play" onClick={toggle} aria-label={T.demo.play}>
              <Play className="size-7" aria-hidden />
            </button>
          )}
        </div>
        <div className="lp-video-controls">
          <button type="button" onClick={toggle} aria-label={playing ? T.demo.pause : T.demo.playShort}>
            {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          </button>
          <span className="lp-video-time">
            {mmss(t)} / {mmss(LENGTH)}
          </span>
          <span className="lp-video-track">
            <span style={{ width: `${(t / LENGTH) * 100}%` }} />
          </span>
          <Volume2 className="size-4" aria-hidden />
          <Settings className="size-4" aria-hidden />
          <Maximize className="size-4" aria-hidden />
        </div>
      </div>
      <figcaption>{T.demo.caption}</figcaption>
    </figure>
  );
}
