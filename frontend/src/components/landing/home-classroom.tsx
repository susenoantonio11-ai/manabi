"use client";

/**
 * Animasi Smart Classroom di layar besar beranda (docs/159, desain disetujui user 2026-12-27). Lima adegan dengan satu pola, 〜てしまいました:
 * Sensei menjelaskan, siswa berlatih, trik, membuka materi, bertanya lewat suara. Digambar dengan HTML dan CSS supaya tajam di semua layar
 * dan ikut bahasa situs. Adegan berganti saat shinkansen sampai di stasiun berikutnya, jadi jeda cukup menghentikan animasi CSS.
 * Keadaan akhir setiap adegan = gaya dasarnya, sehingga setelan "kurangi gerakan" tetap menampilkan gambar yang lengkap.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Mic } from "lucide-react";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { usePageVideo } from "@/lib/page-videos";
import type { HomeText } from "./home-text";
import { RoundButton } from "./home-player";
import { Shinkansen } from "./home-train";
import "./home-classroom.css";

type Text = HomeText["scenes"];
const STATIONS = ["説明", "練習", "コツ", "教材", "質問"];
/** Lama setiap adegan dalam detik. Waktu muncul (d) di bawah ini harus selesai sebelum adegannya berganti. */
const SECONDS = [12, 9, 10.5, 10.5, 12];
const COVERS = ["", "-n4", "-n3"].map((x) => `/about/kurikulum-sampul${x}-532.webp`);
const WAVE = [3, 7, 12, 6, 15, 20, 11, 24, 17, 9, 21, 14, 26, 18, 8, 16, 22, 10, 5, 13, 7, 3];

/** Muncul pada detik ke-d. kind: up = naik, write = ditulis dari kiri, line = digores. */
const at = (d: number, kind: "up" | "write" | "line" | "pick" = "up") => ({ "data-a": kind, style: { "--d": `${d}s` } as CSSProperties });
/** *kata* di home-text.ts ditandai seperti stabilo. */
const Marked = ({ text }: { text: string }) => text.split("*").map((x, i) => (i % 2 ? <em key={i}>{x}</em> : x));

function Room({ tab, tabs, children, paper }: { tab: number; tabs: string[]; children: ReactNode; paper?: boolean }) {
  return (
    <div className="hc-in">
      <div className="hc-bar">
        <b>
          <i lang="ja">文</i>Grammar N4
        </b>
        {tabs.map((t, i) => (
          <span key={t} className={i === tab ? "is-on" : undefined}>
            {t}
          </span>
        ))}
      </div>
      <div className={paper ? "hc-body is-paper" : "hc-body"}>
        {children}
        {!paper && (
          <div className="hc-wood">
            <i />
            <i />
            <i />
          </div>
        )}
      </div>
    </div>
  );
}

const Cursor = ({ name, className }: { name: string; className: string }) => (
  <div className={`hc-cursor ${className}`}>
    <svg viewBox="0 0 24 24">
      <path d="M3 2l17 9-7.4 2.1L9 20z" fill="#10131c" stroke="#fff" strokeWidth="1.8" />
    </svg>
    <b>{name}</b>
  </div>
);
const Pattern = ({ T, d }: { T: Text; d: number }) => (
  <>
    <p className="hc-title" lang="ja" {...at(d, "write")}>
      〜てしまいました
    </p>
    <p className="hc-mean" {...at(d ? d + 1.3 : 0)}>
      {T.mean}
    </p>
  </>
);
/** Empat pilihan. pick = detik jawabannya dipilih, cut = detik pilihan salah dicoret. */
function Options({ list, from, pick, cut }: { list: string[]; from: number; pick: number; cut?: number[] }) {
  return (
    <ol className="hc-options" lang="ja">
      {list.map((o, i) => (
        <li key={o} {...at(from + i * 0.15)}>
          {!i && <s {...at(pick, "pick")} />}
          <span className={i ? undefined : "is-picked"} {...(i ? {} : at(pick, "pick"))}>
            <i>{i + 1}</i>
            {o}
          </span>
          {!!i && cut && (
            <svg viewBox="0 0 100 20" preserveAspectRatio="none">
              <path d="M3 13C30 7 62 14 97 6" pathLength={1} {...at(cut[i - 1], "line")} />
            </svg>
          )}
        </li>
      ))}
    </ol>
  );
}

const SCENES: ((T: Text) => ReactNode)[] = [
  (T) => (
    <Room tab={1} tabs={T.tabs}>
      <Pattern T={T} d={0.5} />
      <p className="hc-form" lang="ja">
        <span className="is-verb" {...at(3)}>
          動詞 て形
        </span>
        <b {...at(3.7)}>＋</b>
        <span {...at(4)}>しまいました</span>
      </p>
      <p className="hc-example" lang="ja">
        <span {...at(6, "write")}>
          電車で<em>寝てしまいました</em>。
        </span>
        <small {...at(7.2)}>{T.asleep}</small>
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element -- foto Sensei dari /public */}
      <img className="hc-sensei" src="/home/sensei-smile.webp" alt="" width={972} height={808} fetchPriority="high" />
      <p className="hc-sub is-first">{T.say[0]}</p>
      <p className="hc-sub" {...at(5.7)}>
        {T.say[1]}
      </p>
    </Room>
  ),
  (T) => (
    <Room tab={2} tabs={T.tabs}>
      <p className="hc-count">{T.count[0]}</p>
      <p className="hc-question" lang="ja" {...at(0.4, "write")}>
        駅に傘を<span className="hc-gap">
          <em {...at(3.8, "write")}>忘れて</em>
        </span>
        しまいました。
      </p>
      <Options list={["忘れて", "忘れる", "忘れ", "忘れた"]} from={1.2} pick={3.6} />
      <div className="hc-right">
        <svg viewBox="0 0 120 120">
          <path d="M62 13C31 11 12 34 14 62c2 28 25 46 50 44 27-2 44-24 42-49C104 31 86 12 57 17" pathLength={1} {...at(4.4, "line")} />
        </svg>
        <b {...at(5.2)}>{T.right}</b>
        <span {...at(5.6)}>{T.streak}</span>
      </div>
      <Cursor name={T.you} className="is-answer" />
    </Room>
  ),
  (T) => (
    <Room tab={2} tabs={T.tabs}>
      <p className="hc-count">{T.count[1]}</p>
      <p className="hc-question" lang="ja" {...at(0.4, "write")}>
        ケーキを全部（　　）<em className="hc-clue">しまいました</em>。
      </p>
      <Options list={["食べて", "食べる", "食べ", "食べた"]} from={1} pick={7} cut={[4.8, 5.5, 6.2]} />
      <div className="hc-trick" {...at(2)}>
        <b lang="ja">コツ</b>
        <p>
          <Marked text={T.trick} />
        </p>
        <p {...at(4.4)}>{T.cross}</p>
      </div>
    </Room>
  ),
  (T) => (
    <Room tab={3} tabs={T.tabs} paper>
      <div className="hc-shelf">
        {COVERS.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- sampul buku dari /public
          <img key={src} className={i === 1 ? "is-picked" : undefined} src={src} alt="" width={532} height={756} />
        ))}
      </div>
      <div className="hc-book">
        <div>
          <small>{T.page}</small>
          <h4>{T.week}</h4>
          <ol>
            {["〜てしまう", "〜ておく", "〜てみる", "〜てある"].map((x, i) => (
              <li key={x}>
                {!i && <s {...at(5, "pick")} />}
                <b lang="ja">{x}</b>
                <span>{T.patterns[i]}</span>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h4 lang="ja" {...at(5.4)}>
            〜てしまう
          </h4>
          <p className="hc-rule" lang="ja" {...at(5.8)}>
            <span>動詞 て形</span>＋ しまう
          </p>
          {["宿題を忘れてしまいました。", "バスが行ってしまいました。"].map((x, i) => (
            <p key={x} className="hc-line" {...at(6.4 + i * 0.6)}>
              <b lang="ja">{x}</b>
              <span>{T.lines[i]}</span>
            </p>
          ))}
        </div>
      </div>
      <Cursor name={T.you} className="is-book" />
    </Room>
  ),
  (T) => (
    <Room tab={0} tabs={T.tabs}>
      <Pattern T={T} d={0} />
      <div className="hc-mic" {...at(0.5)}>
        <i>
          <Mic />
        </i>
        <div>
          <span>
            {WAVE.map((h, i) => (
              <u key={i} style={{ height: `${h / 7}em`, "--d": `${1 + (i % 7) * 0.09}s` } as CSSProperties} />
            ))}
          </span>
          <b>{T.voice}</b>
        </div>
      </div>
      <div className="hc-chat">
        <p className="hc-chat-top">
          {/* eslint-disable-next-line @next/next/no-img-element -- foto kecil dari /public */}
          <img src={MANABI_SENSEI.icon} alt="" width={MANABI_SENSEI.iconSize} height={MANABI_SENSEI.iconSize} />
          <b lang="ja">マナビ先生</b>
        </p>
        <p className="is-me" {...at(3.6)}>
          {T.ask}
        </p>
        <p className="hc-dots">
          <i />
          <i />
          <i />
        </p>
        <p className="is-ai" {...at(6.4)}>
          <b lang="ja">電車で寝ちゃった。</b>
          {T.answer}
        </p>
        <p className="is-play" {...at(7.6)}>
          <i>
            <svg viewBox="0 0 20 22">
              <path d="M1 1L19 11L1 21Z" />
            </svg>
          </i>
          {T.listen}
        </p>
      </div>
    </Room>
  ),
];

/** Layar besar dan garis lima stasiun. Akun official bisa mengganti animasinya dengan video sendiri lewat Kelola Video (home-classroom). */
export function HomeClassroom({ H, children }: { H: HomeText; children: ReactNode }) {
  const T = H.scenes;
  const custom = usePageVideo(["home-classroom"]);
  // run bertambah setiap kali adegan dimulai, supaya menekan stasiun yang sama mengulang adegannya
  const [{ scene, run }, setAt] = useState({ scene: 0, run: 0 });
  const [paused, setPaused] = useState(false);
  const [seen, setSeen] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const go = (next: number) => setAt((s) => ({ scene: next, run: s.run + 1 }));

  useEffect(() => {
    if (!ref.current) return;
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    watch.observe(ref.current);
    COVERS.forEach((src) => (new Image().src = src)); // sampul buku siap sebelum adegannya
    return () => watch.disconnect();
  }, []);
  const still = paused || !seen;
  useEffect(() => {
    if (still) video.current?.pause();
    else void video.current?.play().catch(() => undefined);
  }, [still, custom]);

  return (
    <>
      <div className="lp-wrap ht-hero-row">
        {children}
        <div className={still ? "ht-screen is-still" : "ht-screen"} ref={ref}>
          <div>
            {custom ? (
              <video ref={video} src={custom.url} poster={custom.poster} muted loop autoPlay playsInline aria-label={T.label} data-testid="ht-video" />
            ) : (
              <div key={run} className="hc" role="img" aria-label={`${T.label}: ${T.stations[scene]}`} data-testid="ht-scene" data-scene={scene + 1}>
                {SCENES[scene](T)}
              </div>
            )}
            <RoundButton on={!paused} label={paused ? H.play : H.pause} className="is-small ht-pause" onClick={() => setPaused(!paused)} />
          </div>
        </div>
      </div>
      <div className="ht-town" aria-hidden />
      <div className={still ? "ht-line is-still" : "ht-line"}>
        <div className="lp-wrap">
          <div className="ht-trip" key={custom ? "video" : run} style={{ "--n": custom ? 0 : scene, "--t": `${custom ? 14 : SECONDS[scene]}s` } as CSSProperties} data-trip={custom ? "loop" : scene + 1}>
            <div className="ht-rail">
              <i className="ht-track">
                <i />
              </i>
            </div>
            <div className="ht-rail is-train">
              <div className="ht-run" onAnimationEnd={(e) => e.target === e.currentTarget && go((scene + 1) % SCENES.length)}>
                <Shinkansen cars={2} className="ht-train is-long" />
                <Shinkansen cars={0} className="ht-train is-short" />
              </div>
            </div>
          </div>
          {!custom && (
            <ol>
              {STATIONS.map((ja, i) => (
                <li key={ja}>
                  <button type="button" className={i < scene ? "is-past" : undefined} aria-current={i === scene ? "step" : undefined} onClick={() => go(i)} data-testid={`ht-station-${i + 1}`}>
                    <i />
                    <b lang="ja">{ja}</b> <span>{T.stations[i]}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </>
  );
}
