"use client";

/** Bagian-bagian beranda "/" (docs/143, desain disetujui user 2026-12-26). Teks di home-text.ts, isi tetap di home-data.ts, gambar kartu di home-art.tsx. */
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { PLAN_COLOR, PLAN_JA, PLAN_LENGTHS, PLANS } from "@/components/class/class-plan";
import { countOf, JFT_FULL, JFT_PARTS, LEVELS_ASC, PAPERS } from "@/components/exam/exam-format";
import { SourceLink } from "@/components/sources/source-link";
import { VoiceSources } from "@/components/sources/voice-sources";
import { examSetupHref } from "@/lib/exam-room";
import { usePageVideo, type VideoSlot } from "@/lib/page-videos";
import { classArt } from "./home-art";
import { BOARD_LETTERS, CLASSROOM_CLIP, EXAM_CLIP, OPENING_VIDEO, TALK_SENTENCES } from "./home-data";
import { RoundButton } from "./home-player";
import type { HomeText } from "./home-text";
import { PROGRAM_LINKS } from "./landing-menu";
import { useLandingText } from "./use-landing-text";

type Props = { H: HomeText };
/** Tombol menuju program siswa. keep = simpan bahasa aktif sebelum pindah halaman. */
type StartProps = Props & { start: string; keep: () => void };

/** Judul dua baris: di layar lebar setiap bagian satu baris. */
const Lines = ({ of }: { of: string[] }) => of.map((x) => <span key={x}>{x} </span>);

/** Kota dengan kereta berjalan dan layar besar berisi video pembuka. welcome = sapaan siswa yang sudah login. */
export function HomeHero({ H, start, keep, welcome }: StartProps & { welcome: ReactNode }) {
  const T = H.hero;
  const custom = usePageVideo(["home-film"]);
  const [playing, setPlaying] = useState(false);
  const seconds = Math.floor(custom?.duration ?? OPENING_VIDEO.duration);
  const length = fill(T.length, { m: Math.floor(seconds / 60), s: seconds % 60 });
  return (
    <section className="ht-hero" id="beranda" aria-labelledby="lp-hero-title">
      <div className="lp-wrap ht-hero-row">
        <div className="ht-hero-text">
          {welcome ?? (
            <>
              <h1 id="lp-hero-title">{T.title}</h1>
              <p className="ht-lead">{T.body}</p>
            </>
          )}
          <div className="ht-buttons">
            <Link href={start} className="ht-cta" onClick={keep} data-testid="lp-hero-start">
              {T.start}
            </Link>
            <a href="#jam1" className="ht-cta is-white" data-testid="ht-write">
              {T.write} <span lang="ja">あ</span>
            </a>
          </div>
          {!custom && (
            <p className="ht-voice">
              <VoiceSources machine />
            </p>
          )}
        </div>
        <div className="ht-screen">
          <div>
            {playing ? (
              <video src={custom?.url ?? OPENING_VIDEO.src} poster={custom?.poster} controls autoPlay playsInline aria-label={T.video} data-testid="ht-film" />
            ) : (
              <button type="button" onClick={() => setPlaying(true)} disabled={custom === undefined} aria-label={fill(T.play, { t: length })} data-testid="ht-film-play">
                <span className="ht-hello" lang="ja">
                  みなさん、
                  <br />
                  こんにちは！
                </span>
                <span className="ht-sensei">
                  {/* eslint-disable-next-line @next/next/no-img-element -- gambar dari /public */}
                  <img src="/home/sensei-welcome.webp" alt={T.sensei} width={1126} height={1080} fetchPriority="high" />
                </span>
                <span className="ht-play">
                  <i aria-hidden>
                    <svg viewBox="0 0 20 22">
                      <path d="M1 1L19 11L1 21Z" />
                    </svg>
                  </i>
                  <span>
                    {T.watch}
                    <span className="ht-wide">, {length}</span>
                  </span>
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="ht-town" aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element -- hiasan dari /public */}
      <img className="ht-train" src="/home/train.webp" alt="" width={1240} height={150} />
    </section>
  );
}

export function HomeClasses({ H }: Props) {
  const { T } = useLandingText();
  const C = H.classes;
  const art = classArt(C);
  return (
    <section className="lp-wrap ht-classes" id="program" aria-labelledby="ht-t-classes">
      <div className="ht-head">
        <h2 id="ht-t-classes">
          <span>
            {C.title[0]}
            <span lang="ja">{C.title[1]}</span>
            {C.title[2]}{" "}
          </span>
          <span>{C.title[3]}</span>
        </h2>
        <p className="ht-lead">{C.body}</p>
      </div>
      <div className="ht-cards">
        {PROGRAM_LINKS.map((p, i) => (
          <Link key={p.key} href={p.href} data-testid={`ht-class-${p.key}`}>
            <div className="ht-art" style={{ background: art[i].bg }}>
              {art[i].art}
            </div>
            <h3>{T.links[p.key]}</h3>
            <p>{C.about[i]}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

type Point = [number, number];
const BOX = 109; // kanvas KanjiVG
const STEPS = 12;
/** Rata-rata jarak (satuan kanvas) yang masih dianggap mengikuti garis. */
const LIMIT = 13;

/** Titik-titik berjarak sama di sepanjang goresan contoh. */
function sample(d: string): Point[] {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", d);
  const length = p.getTotalLength();
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const q = p.getPointAtLength((length * i) / STEPS);
    return [q.x, q.y];
  });
}

/** Goresan pas bila arah dan tempatnya mengikuti contoh: titik ke-n dibandingkan dengan titik ke-n. */
function follows(d: string, drawn: Point[]) {
  const far = [0];
  for (let i = 1; i < drawn.length; i++) far.push(far[i - 1] + Math.hypot(drawn[i][0] - drawn[i - 1][0], drawn[i][1] - drawn[i - 1][1]));
  const total = far[far.length - 1];
  if (total < 4) return false;
  const gap = sample(d).reduce((sum, q, k) => {
    const at = drawn[Math.max(0, far.findIndex((v) => v >= (total * k) / STEPS - 1e-6))];
    return sum + Math.hypot(at[0] - q[0], at[1] - q[1]);
  }, 0);
  return gap / (STEPS + 1) < LIMIT;
}

/** Titik awal goresan, dibaca dari "M x,y" di datanya. */
const startOf = (d: string) => d.slice(1).match(/[\d.]+/g)!.slice(0, 2).map(Number) as Point;
const Guides = () => <path d="M54.5 4V105M4 54.5H105" className="ht-guide" />;

/** Papan tulis: pengunjung menulis tiga huruf, setiap goresan langsung dinilai. */
export function HomeBoard({ H }: Props) {
  const T = H.board;
  const [letter, setLetter] = useState(0);
  const [ok, setOk] = useState(0);
  const [ink, setInk] = useState<Point[]>([]);
  const [missed, setMissed] = useState(false);
  const { strokes } = BOARD_LETTERS[letter];
  const done = ok >= strokes.length;
  const [x, y] = done ? [0, 0] : startOf(strokes[ok]);
  const n = strokes.length;

  const reset = (next = letter) => {
    setLetter(next);
    setOk(0);
    setInk([]);
    setMissed(false);
  };
  const at = (e: PointerEvent<HTMLDivElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * BOX, ((e.clientY - r.top) / r.height) * BOX];
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (done) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setInk([at(e)]);
    setMissed(false);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const q = at(e);
    setInk((s) => (s.length ? [...s, q] : s));
  };
  const up = () => {
    if (!ink.length) return;
    const pass = follows(strokes[ok], ink);
    setInk([]);
    setMissed(!pass);
    if (pass) setOk(ok + 1);
  };
  return (
    <section className="ht-board" id="jam1" aria-labelledby="ht-t-board">
      <div className="lp-wrap">
        <h2 id="ht-t-board">
          <Lines of={T.title} />
        </h2>
        <p className="ht-lead">{T.body}</p>
        <div className="ht-chalk">
          <div>
            <p className="ht-letter" data-testid="ht-letter">
              {T.names[letter]}
            </p>
            <div className="ht-letters" role="group" aria-label={T.pick}>
              {BOARD_LETTERS.map((l, i) => (
                <button key={l.char} type="button" lang="ja" aria-pressed={i === letter} onClick={() => reset(i)}>
                  {l.char}
                </button>
              ))}
            </div>
            <p className="ht-say" aria-live="polite" data-testid="ht-say">
              {done ? T.done[letter] : fill(missed ? T.miss : ok ? T.next : T.begin, { i: ok + 1, n })}
            </p>
            <button type="button" className="ht-ghost" onClick={() => reset()} data-testid="ht-redo">
              {T.redo}
            </button>
          </div>
          <div className="ht-write" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setInk([])} data-testid="ht-pad">
            <svg viewBox={`0 0 ${BOX} ${BOX}`} role="img" aria-label={T.area}>
              <Guides />
              {strokes.map((d, i) => (
                <path key={d} d={d} className={i < ok ? "is-done" : i === ok ? "is-now" : undefined} />
              ))}
              {ink.length > 1 && <path className="is-ink" d={`M${ink.map((q) => q.map((v) => v.toFixed(1)).join(" ")).join("L")}`} />}
              {!done && !ink.length && (
                <g className="ht-dot">
                  <circle cx={x} cy={y} r="4.6" />
                  <text x={x} y={y + 2.1}>
                    {ok + 1}
                  </text>
                </g>
              )}
            </svg>
          </div>
          <div className="ht-sample">
            <div className="ht-write is-sample">
              {/* key: animasinya mulai lagi dari goresan pertama saat huruf berganti */}
              <svg key={letter} viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden>
                <Guides />
                {strokes.map((d, i) => (
                  <path key={d} d={d} pathLength={100} className={`is-done ht-draw d${i}`} />
                ))}
              </svg>
            </div>
            <p>{T.sample}</p>
          </div>
        </div>
        <p className="ht-note">
          <SourceLink to="kanjivg" />
        </p>
        <div className="ht-inside">
          <Clip slot="home-classroom" clip={CLASSROOM_CLIP} label={T.clip} H={H} />
          <div>
            <h3>{T.inside}</h3>
            <ul>
              {T.points.map(([name, about]) => (
                <li key={name}>
                  <b>{name}</b>
                  {about}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Rekaman layar tanpa suara: berjalan hanya saat terlihat, bisa dijeda, dan diam bila perangkat meminta gerakan dikurangi. */
function Clip({ slot, clip, label, H }: Props & { slot: VideoSlot; clip: { src: string; poster: string }; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const custom = usePageVideo([slot]);
  const [on, setOn] = useState(false);
  const wanted = useRef(true); // siswa menekan jeda = tidak diputar lagi saat digulung
  const src = custom === undefined ? undefined : (custom?.url ?? clip.src);
  useEffect(() => {
    const el = ref.current;
    if (!el || !src) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) wanted.current = false;
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) el.pause();
      else if (wanted.current) void el.play().catch(() => undefined);
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, [src]);
  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    wanted.current = el.paused;
    if (el.paused) void el.play().catch(() => undefined);
    else el.pause();
  };
  return (
    <div className="ht-clip">
      <video ref={ref} src={src} poster={custom?.poster ?? clip.poster} muted loop playsInline preload="none" aria-label={label} onPlay={() => setOn(true)} onPause={() => setOn(false)} data-testid={`ht-clip-${slot}`} />
      <RoundButton on={on} label={on ? H.pause : H.play} className="is-small" onClick={toggle} />
    </div>
  );
}

const SCENES = ["study-train", "study-park", "study-room"];
const SCENE_BG = ["#e6ebf2", "#bfe3fb", "#f6d5c3"];

/** 10, 25, atau 45 menit: susunannya sama dengan halaman depan Smart Classroom (class-plan.ts). */
export function HomeTime({ H }: Props) {
  const T = H.time;
  const [i, setI] = useState(0);
  return (
    <section className="ht-time" style={{ background: SCENE_BG[i] }} aria-labelledby="ht-t-time">
      {SCENES.map((name, k) => (
        // eslint-disable-next-line @next/next/no-img-element -- gambar dari /public
        <img key={name} className={k === i ? "is-on" : undefined} src={`/home/${name}.webp`} alt={k === i ? T.alt[k] : ""} width={1920} height={1080} loading="lazy" />
      ))}
      <div className="lp-wrap">
        <div className="ht-time-box">
          <h2 id="ht-t-time">{T.title}</h2>
          <div className="ht-minutes" role="group" aria-label={T.title}>
            {PLAN_LENGTHS.map((m, k) => (
              <button key={m} type="button" aria-pressed={k === i} onClick={() => setI(k)} data-testid={`ht-min-${m}`}>
                <b>{m}</b>
                {T.unit}
              </button>
            ))}
          </div>
          <p className="ht-lead">{T.lead[i]}</p>
          <div className="ht-plan" lang="ja" aria-hidden>
            {PLANS[PLAN_LENGTHS[i]].map(([key, n]) => (
              <span key={key} style={{ flexGrow: n, background: PLAN_COLOR[key][0], color: PLAN_COLOR[key][1] }}>
                {PLAN_JA[key]}
              </span>
            ))}
          </div>
          <p>{T.plan[i]}</p>
        </div>
      </div>
    </section>
  );
}

const OPTIONS = ["たおれて", "おくれて", "はなれて", "わすれて"];
const ANSWER = 1;

/** Satu contoh soal dan kartu ujian 受験票. Jumlah soal dan waktunya dari exam-format.ts. */
export function HomeExam({ H, keep }: Props & { keep: () => void }) {
  const T = H.exam;
  const [picked, setPicked] = useState<number | null>(null);
  const [level, setLevel] = useState(3); // 0 = JFT
  const papers = PAPERS[level] ?? [];
  const minutes = papers.reduce((a, p) => a + p.minutes, 0);
  const rows: { ja: string; minutes?: number }[] = level ? papers.map((p) => ({ ja: p.short, minutes: p.minutes })) : JFT_PARTS;
  return (
    <section className="ht-exam" id="jam5" aria-labelledby="ht-t-exam">
      <div className="lp-wrap">
        <h2 id="ht-t-exam">
          <Lines of={T.title} />
        </h2>
        <p className="ht-lead">{T.body}</p>
        <div className="ht-exam-row">
          <div className="ht-sheet">
            <p className="ht-sheet-top">
              <span lang="ja">問題１　漢字読み</span>
              <span>{T.sample}</span>
            </p>
            <div>
              <p className="ht-q" lang="ja">
                約束の時間に<u>遅れて</u>すみません。
              </p>
              <div className="ht-options" lang="ja">
                {OPTIONS.map((o, i) => (
                  <button key={o} type="button" className={picked === null ? undefined : i === ANSWER ? "is-right" : i === picked ? "is-wrong" : undefined} aria-pressed={picked === i} onClick={() => setPicked(i)}>
                    <i>{i + 1}</i>
                    {o}
                  </button>
                ))}
              </div>
              <div className="ht-why" aria-live="polite" data-testid="ht-why">
                <b>{picked === null ? T.ask : picked === ANSWER ? T.right : T.wrong}</b>
                {picked === null ? T.question : T.why[picked]}
              </div>
            </div>
          </div>
          <div className="ht-ticket" data-testid="ht-ticket">
            <p className="ht-ticket-top">
              <span lang="ja">受験票</span>, {T.ticket}
            </p>
            <div className="ht-levels" role="group" aria-label={T.pick}>
              {[...LEVELS_ASC, 0].map((l) => (
                <button key={l} type="button" aria-pressed={l === level} onClick={() => setLevel(l)}>
                  {l ? `N${l}` : "JFT"}
                </button>
              ))}
            </div>
            <h3>{fill(T.name, { x: level ? `JLPT N${level}` : "JFT" })}</h3>
            <p>{level ? fill(T.size, { q: papers.reduce((a, p) => a + countOf(p), 0), m: minutes }) : fill(T.jftSize, { m: JFT_FULL.minutes })}</p>
            <dl>
              {rows.map((r) => (
                <div key={r.ja}>
                  <dt lang="ja">{r.ja}</dt>
                  <dd>{r.minutes ? fill(T.minutes, { m: r.minutes }) : ""}</dd>
                </div>
              ))}
            </dl>
            <Link href={level ? examSetupHref("jlpt", { level }) : examSetupHref("jft")} className="ht-cta" onClick={keep} data-testid="ht-exam-enter">
              {T.enter}
            </Link>
            <p className="ht-note">{T.practice}</p>
          </div>
        </div>
        <Clip slot="home-exam" clip={EXAM_CLIP} label={T.clip} H={H} />
      </div>
    </section>
  );
}

export function HomeSensei({ H }: Props) {
  const T = H.sensei;
  const [i, setI] = useState(0);
  const [, answer, meaning] = T.talks[i];
  return (
    <section className="ht-ask" id="sensei" aria-labelledby="ht-t-ask">
      <div className="lp-wrap">
        <div className="ht-ask-photo">
          {/* eslint-disable-next-line @next/next/no-img-element -- gambar dari /public */}
          <img src="/home/sensei-ask.webp" alt={T.alt} width={1194} height={1220} loading="lazy" />
        </div>
        <div className="ht-ask-talk">
          <h2 id="ht-t-ask">{T.title}</h2>
          <p className="ht-lead">{T.body}</p>
          <div className="ht-questions" role="group" aria-label={T.pick}>
            {T.talks.map(([q], k) => (
              <button key={q} type="button" aria-pressed={k === i} onClick={() => setI(k)}>
                {q}
              </button>
            ))}
          </div>
          <div className="ht-answer" aria-live="polite" data-testid="ht-answer">
            <p>{answer}</p>
            <p>
              <b lang="ja">{TALK_SENTENCES[i]}</b>
              {meaning}
            </p>
          </div>
          <p className="ht-note">{T.note}</p>
        </div>
      </div>
    </section>
  );
}

export function HomeClosing({ H, start, keep }: StartProps) {
  return (
    <section className="ht-close" aria-labelledby="ht-t-close">
      <div className="lp-wrap">
        <h2 id="ht-t-close">
          <Lines of={H.close.title} />
        </h2>
        <p>{H.close.body}</p>
        <Link href={start} className="ht-cta" onClick={keep} data-testid="lp-cta">
          {H.hero.start}
        </Link>
      </div>
    </section>
  );
}
