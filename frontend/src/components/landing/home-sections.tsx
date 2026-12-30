"use client";

/** Bagian-bagian beranda "/" (docs/159, desain disetujui user 2026-12-27). Teks di home-text.ts, isi tetap di home-data.ts, animasi kelas di home-classroom.tsx, gambar kartu di home-cards.tsx. */
import Link from "next/link";
import { useState, type PointerEvent, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { PLAN_JA, PLAN_LENGTHS, PLANS } from "@/components/class/class-plan";
import { countOf, JFT_FULL, JFT_PARTS, LEVELS_ASC, PAPERS } from "@/components/exam/exam-format";
import { SourceLink } from "@/components/sources/source-link";
import { examSetupHref } from "@/lib/exam-room";
import { SMART_CLASSROOM_HREF } from "@/lib/practice-links";
import { cardArt } from "./home-cards";
import { HomeClassroom } from "./home-classroom";
import { BOARD_LETTERS, TALK_SENTENCES } from "./home-data";
import type { HomeText } from "./home-text";
import { PROGRAM_LINKS } from "./landing-menu";
import { useLandingText } from "./use-landing-text";

type Props = { H: HomeText };
/** Tombol menuju program siswa. keep = simpan bahasa aktif sebelum pindah halaman. */
type StartProps = Props & { start: string; keep: () => void };

/** Judul dua baris: di layar lebar setiap bagian satu baris. */
const Lines = ({ of }: { of: string[] }) => of.map((x) => <span key={x}>{x} </span>);

/** Kota kuning dengan layar besar berisi animasi Smart Classroom dan shinkansen. welcome = sapaan siswa yang sudah login. */
export function HomeHero({ H, start, keep, welcome }: StartProps & { welcome: ReactNode }) {
  const T = H.hero;
  return (
    <section className="ht-hero" id="beranda" aria-labelledby="lp-hero-title">
      <HomeClassroom H={H}>
        <div className="ht-hero-text">
          {welcome ?? (
            <>
              <h1 id="lp-hero-title" className="ht-brush">
                <Lines of={T.title} />
              </h1>
              <p className="ht-lead">{T.body}</p>
            </>
          )}
          <div className="ht-buttons">
            <Link href={start} className="ht-cta" onClick={keep} data-testid="lp-hero-start">
              {T.start}
            </Link>
            <Link href={SMART_CLASSROOM_HREF} onClick={keep} data-testid="ht-see-classroom">
              {T.classroom}
            </Link>
          </div>
        </div>
      </HomeClassroom>
    </section>
  );
}

/** Urutan gambar dan penjelasan di home-cards.tsx dan classes.about. */
const CARD_ORDER = ["intro", "vocab", "kanji", "grammar", "reading", "conversation", "jlpt", "jft"];
/** Program utama yang langsung terlihat (docs/214). Sisanya dibuka tombol "Lihat semua program". */
const MAIN_PROGRAMS = ["jlpt", "jft", "intro", "grammar"];

export function HomeClasses({ H }: Props) {
  const { T } = useLandingText();
  const [open, setOpen] = useState(false);
  const C = H.classes;
  const art = cardArt(C);
  const programs = [
    ...PROGRAM_LINKS.map((p) => ({ href: p.href, key: p.key as string, name: T.links[p.key] })),
    { href: "/course/jlpt", key: "jlpt", name: H.programs.jlpt },
    { href: "/course/jft", key: "jft", name: H.programs.jft },
  ];
  const main = MAIN_PROGRAMS.map((k) => programs.find((p) => p.key === k)!);
  const rest = programs.filter((p) => !MAIN_PROGRAMS.includes(p.key));
  const cards = (list: typeof programs) =>
    list.map((p) => {
      const i = CARD_ORDER.indexOf(p.key);
      return (
        <Link key={p.key} href={p.href} data-testid={`ht-class-${p.key}`}>
          <div aria-hidden>{art[i]}</div>
          <div>
            <h3>{p.name}</h3>
            <p>{C.about[i]}</p>
          </div>
        </Link>
      );
    });
  return (
    <section className="lp-wrap ht-classes" id="program" aria-labelledby="ht-t-classes">
      <div className="ht-canvas">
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
      </div>
      <div className="ht-deck">
        <div className="ht-cards">{cards(main)}</div>
        <div className="ht-cards" id="ht-more" hidden={!open} data-testid="ht-more">
          {cards(rest)}
        </div>
        <p className="ht-all">
          <button type="button" aria-expanded={open} aria-controls="ht-more" onClick={() => setOpen((v) => !v)} data-testid="ht-all">
            {open ? C.less : C.all}
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
              <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </p>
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
  const { strokes, words } = BOARD_LETTERS[letter];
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
        <div className="ht-chalk">
          <div>
            <h2 id="ht-t-board">{T.title}</h2>
            <p className="ht-lead">{T.body}</p>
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
          <div className="ht-words" data-testid="ht-words">
            {words.map((w, i) => (
              <p key={w}>
                <b lang="ja">{w}</b>
                <span>{T.words[letter][i]}</span>
              </p>
            ))}
          </div>
        </div>
        <p className="ht-note">
          <SourceLink to="kanjivg" />
        </p>
      </div>
    </section>
  );
}

/** 10, 25, atau 45 menit di papan jadwal keberangkatan. Susunannya sama dengan halaman depan Smart Classroom (class-plan.ts). */
export function HomeTime({ H }: Props) {
  const T = H.time;
  const [i, setI] = useState(0);
  return (
    <section className="ht-time" aria-labelledby="ht-t-time">
      <div className="lp-wrap">
        <div>
          <h2 id="ht-t-time">{T.title}</h2>
          <p className="ht-lead" aria-live="polite" data-testid="ht-time-lead">
            {T.lead[i]}
          </p>
        </div>
        <div className="ht-led" role="group" aria-label={T.title}>
          <p>
            <b lang="ja">発車案内</b>
            <span>{T.board}</span>
          </p>
          {PLAN_LENGTHS.map((m, k) => (
            <button key={m} type="button" aria-pressed={k === i} onClick={() => setI(k)} data-testid={`ht-min-${m}`}>
              <b>
                {m}
                <small>{T.unit}</small>
              </b>
              <span className="ht-plan" lang="ja">
                {PLANS[m].map(([key]) => (
                  <span key={key}>{PLAN_JA[key]}</span>
                ))}
              </span>
              <em>{T.when[k]}</em>
            </button>
          ))}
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
        <div className="ht-head">
          <h2 id="ht-t-exam">
            <Lines of={T.title} />
          </h2>
          <p className="ht-lead">{T.body}</p>
        </div>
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
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- gambar dari /public */}
        <img src="/home/sensei-welcome.webp" alt={T.alt} width={1126} height={1080} loading="lazy" />
        <div className="ht-answer" aria-live="polite" data-testid="ht-answer">
          <p>{answer}</p>
          <p>
            <b lang="ja">{TALK_SENTENCES[i]}</b>
            {meaning}
          </p>
          <p className="ht-note">{T.note}</p>
        </div>
      </div>
    </section>
  );
}

/** Kertas tulis Jepang di penutup: perkenalan diri dengan tempat nama yang masih kosong. Dibaca dari kolom kanan. */
const PAPER = ["はじめまして。", "わたしは　　　　", "　　　です。", "インドネシアから", "来ました。", "どうぞよろしく。"];

export function HomeClosing({ H, start, keep }: StartProps) {
  return (
    <section className="ht-close" aria-labelledby="ht-t-close">
      <div className="lp-wrap">
        <div>
          <h2 id="ht-t-close" className="ht-brush">
            <Lines of={H.close.title} />
          </h2>
          <p>{H.close.body}</p>
          <Link href={start} className="ht-cta" onClick={keep} data-testid="lp-cta">
            {H.hero.start}
          </Link>
        </div>
        <div className="ht-paper" lang="ja" aria-hidden>
          {PAPER.map((column, c) => (
            <p key={column}>
              {[...column.padEnd(8, "　")].map((x, r) => (
                <span key={r} className={c === 1 && r === 4 ? "is-here" : undefined}>
                  {x.trim()}
                </span>
              ))}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
