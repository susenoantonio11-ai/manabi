"use client";

/**
 * Bagian promosi Smart Exam Room (/exam), desain disetujui user 2026-12-27 13:52 WIB (docs/156). Tamu melihat semuanya: ruang ujian dari
 * mejanya sendiri, empat kartu, jatah waktu, ruang yang asli, suara, jalan pulang nomor kuning, hasil, Ruang Belajar, lalu gerbang
 * sekolah. Siswa melihatnya di bawah kartu ujian, tanpa layar pertama, empat kartu, dan jalan pulang yang sudah ada di lembar jawabannya.
 */
import Link from "next/link";
import { useState, type CSSProperties, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { examSamplesHref, examSetupHref } from "@/lib/exam-room";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import type { ExamCenterText } from "../exam-center-text";
import { countOf, JFT_FULL, LEVELS_ASC, PAPERS } from "../exam-format";
import { EXAM_PROMO_TEXT, type ExamPromoText } from "./exam-promo-text";
import { SHOTS, type ShotName } from "./shots";
import "@/components/class/smart-room/smart-room.css";
import "./exam-promo.css";

const ART = "/exam/promo/";
type P = { X: ExamPromoText };

const Lines = ({ of }: { of: string[] }) => of.map((x) => <span key={x}>{x} </span>);

function Head({ id, title, children }: { id: string; title: string[]; children: ReactNode }) {
  return (
    <div className="smr-hd">
      <h2 id={id}>
        <Lines of={title} />
      </h2>
      <p className="smr-lead">{children}</p>
    </div>
  );
}

/** Tangkapan ruang yang asli dalam bahasa situs. phone = gambar lain untuk layar sempit. */
function Shot({ name, phone, alt }: { name: ShotName; phone?: ShotName; alt: string }) {
  const { locale } = useI18n();
  const src = (n: ShotName) => `${ART}${n}-${locale}.webp`;
  const [w, h] = SHOTS[locale][name];
  return (
    <picture>
      {phone && <source media="(max-width: 820px)" srcSet={src(phone)} width={SHOTS[locale][phone][0]} height={SHOTS[locale][phone][1]} />}
      <img src={src(name)} alt={alt} width={w} height={h} loading="lazy" />
    </picture>
  );
}

/** Satu baris lembar jawaban. answer = kunci, hanya ditandai di contoh jawaban yang salah. */
const Mark = ({ no, pick, answer, tone }: { no: number; pick: number; answer?: number; tone?: string }) => (
  <span className={tone ? `exm-mark ${tone}` : "exm-mark"}>
    <b>{no}</b>
    {[1, 2, 3, 4].map((n) => (
      <i key={n} className={n === pick ? "is-on" : n === answer ? "is-key" : undefined}>
        {n}
      </i>
    ))}
  </span>
);

/** Tombol promosi. Kartu ujian tetap satu-satunya pintu masuk (aturan 103), jadi siswa hanya diantar kembali ke kartunya. */
function Actions({ X, guest }: P & { guest: boolean }) {
  return (
    <div className="smr-acts">
      {guest ? (
        <>
          <Link href="/register" className="smr-cta" data-testid="exam-sign-up">
            {X.signUp}
          </Link>
          <Link href="/login?next=%2Fexam">{X.signIn}</Link>
        </>
      ) : (
        <a href="#pilih" className="smr-cta" data-testid="exam-to-card">
          {X.toCard}
        </a>
      )}
    </div>
  );
}

const BOARD = [["文字・語彙", "30分"], ["文法・読解", "70分"], ["聴解", "40分"]];
const FILLED = [2, 4, 1, 3, 3, 1, 2, 0, 0, 0];

function Hero({ X }: P) {
  return (
    <section className="exm-hero" aria-labelledby="exm-title">
      <div className="lp-wrap exm-top">
        <h1 id="exm-title">
          <Lines of={X.hero} />
        </h1>
        <div>
          <p className="smr-lead">{X.lead}</p>
          <Actions X={X} guest />
        </div>
      </div>
      <div className="exm-wall" aria-hidden>
        <div className="exm-board" lang="ja">
          <span>試験時間</span>
          <dl>
            {BOARD.map(([name, time]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{time}</dd>
              </div>
            ))}
          </dl>
          <b>N3</b>
        </div>
        <Clock />
        {/* eslint-disable-next-line @next/next/no-img-element -- foto Sensei dari /public */}
        <img className="exm-sensei" src="/home/sensei-welcome.webp" alt="" width={1126} height={1080} />
        <div className="exm-podium">
          <span lang="ja">試験中</span>
        </div>
      </div>
      <div className="exm-floor" aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element -- hiasan dari /public */}
      <img className="exm-kids" src={`${ART}siswa.svg`} alt="" width={1560} height={270} />
      <div className="exm-desk" aria-hidden>
        <div className="lp-wrap">
          <div className="exm-ticket" data-testid="exam-desk-ticket">
            <span lang="ja">受験票</span>
            <div>
              <b>N3</b>
              <dl>
                <dt>{X.name}</dt>
                <dd>Manabi</dd>
                <dt>{X.exam}</dt>
                <dd>{X.simulation}</dd>
              </dl>
            </div>
          </div>
          <div className="exm-booklet" lang="ja">
            <span>問題用紙</span>
            <b>N3</b>
            <small>文字・語彙</small>
          </div>
          <div className="exm-answers" lang="ja">
            <strong>解答用紙</strong>
            {[0, 1].map((half) => (
              <div key={half}>
                <span>{half ? "問題２" : "問題１"}</span>
                {FILLED.slice(half * 5, half * 5 + 5).map((pick, i) => (
                  <Mark key={i} no={half * 5 + i + 1} pick={pick} />
                ))}
              </div>
            ))}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- hiasan dari /public */}
          <img className="exm-pen" src={`${ART}pensil.svg`} alt="" width={150} height={330} />
        </div>
      </div>
    </section>
  );
}

const Clock = () => (
  <svg className="exm-clock" viewBox="-100 -100 200 200">
    <circle r="88" fill="#fff" stroke="#26325c" strokeWidth="12" />
    {Array.from({ length: 12 }, (_, i) => (
      <path key={i} d={`M0-74v${i % 3 ? 8 : 16}`} transform={`rotate(${i * 30})`} stroke="#10131c" strokeWidth={i % 3 ? 4 : 7} />
    ))}
    <path d="M0 8V-44" transform="rotate(270)" stroke="#10131c" strokeWidth="10" strokeLinecap="round" />
    <path d="M0 12V-65" stroke="#10131c" strokeWidth="7" strokeLinecap="round" />
    <circle r="8" fill="#c71925" />
  </svg>
);

/** Urutannya sama dengan X.cards.items. */
const CARDS = [
  { type: "prep", ja: "準備", color: "#ffd45e", href: "/exam?type=prep#pilih" },
  { type: "sim", ja: "模擬試験", color: "#8cc6f5", href: examSetupHref("jlpt") },
  { type: "class", ja: "クラス試験", color: "#8fd39f", href: examSetupHref("class") },
  { type: "quiz", ja: "小テスト", color: "#ffb8a6", href: examSetupHref("quiz") },
];

function Cards({ X }: P) {
  return (
    <section className="exm-cards" aria-labelledby="exm-t-cards">
      <div className="lp-wrap">
        <Head id="exm-t-cards" title={X.cards.title}>
          {X.cards.body}
        </Head>
        <ul>
          {CARDS.map((c, i) => {
            const [name, body, when] = X.cards.items[i];
            return (
              <li key={c.type}>
                <Link href={c.href} data-testid={`promo-card-${c.type}`}>
                  <span className="exm-stamp" lang="ja" style={{ background: c.color }}>
                    {c.ja}
                  </span>
                  <span className="exm-card-body">
                    <b>{name}</b>
                    {body}
                  </span>
                  <span className="exm-stub">{when}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

const minutesOf = (level: number) => PAPERS[level].reduce((a, p) => a + p.minutes, 0);
/** Batang terpanjang, N1 dan N3 sampai 165 menit. */
const LONGEST = Math.max(...LEVELS_ASC.map(minutesOf));
const TONE = { words: "is-yellow", grammar_reading: "is-green", language: "is-green", listening: "is-navy" };

/** Jatah detik per soal. level 0 = JFT. onTrain kosong (tamu) = tautan ke kartunya, sudah berisi bagian itu. */
function Times({ X, T, onTrain, store }: P & { T: ExamCenterText; onTrain?: (level: number, section: string | null) => void; store: (level: number, section: string) => void }) {
  const [at, setAt] = useState({ level: 3, part: 0 });
  const paper = at.level ? PAPERS[at.level][at.part] : null;
  const count = paper ? countOf(paper) : JFT_FULL.questions;
  const minutes = paper?.minutes ?? JFT_FULL.minutes;
  const seconds = Math.round((minutes * 60) / count);
  // Di Choukai, kecepatannya ditentukan suara
  const follow = paper?.key === "listening";
  const angle = (Math.min(seconds, 59.99) * Math.PI) / 30;
  const bar = (level: number, part: number, n: number, tone: string, label: string) => (
    <button
      key={part}
      type="button"
      className={tone}
      style={{ "--w": n / LONGEST } as CSSProperties}
      aria-pressed={at.level === level && at.part === part}
      aria-label={`${level ? `N${level}` : "JFT"}, ${label}, ${fill(T.minutes, { n })}`}
      onClick={() => setAt({ level, part })}
      data-testid={`time-${level || "jft"}-${part}`}
    >
      {n}
    </button>
  );
  const train = { className: "exm-link", "data-testid": "time-train", children: T.trainPart };
  return (
    <section id="waktu" className="exm-time" aria-labelledby="exm-t-time">
      <div className="lp-wrap">
        <Head id="exm-t-time" title={X.time.title}>
          {X.time.body}
        </Head>
        <div className="exm-watch-row" data-testid="exam-time">
          <div className="exm-watch">
            <svg viewBox="-190 -230 380 430" aria-hidden>
              <rect x="-26" y="-226" width="52" height="40" rx="8" fill="#26325c" />
              <rect x="-14" y="-196" width="28" height="30" fill="#26325c" />
              <circle r="172" fill="#fff" stroke="#26325c" strokeWidth="20" />
              {!follow && <path d={`M0 0V-150A150 150 0 ${seconds > 30 ? 1 : 0} 1 ${(150 * Math.sin(angle)).toFixed(1)} ${(-150 * Math.cos(angle)).toFixed(1)}z`} fill="#ffd45e" />}
              {Array.from({ length: 60 }, (_, i) => (
                <path key={i} d={`M0-154v${i % 5 ? 6 : 14}`} transform={`rotate(${i * 6})`} stroke="#10131c" strokeWidth={i % 5 ? 2 : 4} />
              ))}
              <circle r="92" fill="#fff" />
              <text y={follow ? 32 : 18}>{follow ? "聴" : seconds}</text>
              {!follow && (
                <text y="52" className="is-unit">
                  {X.time.seconds}
                </text>
              )}
            </svg>
            <div aria-live="polite" data-testid="time-pace">
              <b>{paper ? `N${at.level}, ${T.part[paper.key]}` : T.jftAllLong}</b>
              <p>
                <span className="sr-only">{follow ? T.followSound : `${seconds} ${X.time.seconds}. `}</span>
                {!paper ? T.jftNote : fill(follow ? T.followNote : paper.cats.includes("reading") ? T.paceReading : T.paceNote, { m: minutes, n: count })}
              </p>
            </div>
            {onTrain ? (
              <a href="#pilih" onClick={() => onTrain(at.level, paper?.section ?? null)} {...train} />
            ) : (
              <Link href={paper ? examSetupHref("jlpt", { level: at.level }) : examSetupHref("jft")} onClick={() => paper && store(at.level, paper.section)} {...train} />
            )}
          </div>
          <div className="exm-bars">
            {LEVELS_ASC.map((l) => (
              <div key={l}>
                <b>N{l}</b>
                <div>{PAPERS[l].map((p, i) => bar(l, i, p.minutes, TONE[p.key], T.part[p.key]))}</div>
              </div>
            ))}
            <div>
              <b>JFT</b>
              <div>{bar(0, 0, JFT_FULL.minutes, "is-red", T.jftAllLong)}</div>
            </div>
            <ul>
              <li className="is-yellow">{T.part.words}</li>
              <li className="is-green">{T.part.grammar_reading}</li>
              <li className="is-navy">{T.part.listening}</li>
              <li className="is-red">{T.jftAll}</li>
            </ul>
          </div>
        </div>
        <p className="smr-fine">{X.time.note}</p>
      </div>
    </section>
  );
}

function Inside({ X }: P) {
  return (
    <section className="exm-inside" aria-labelledby="exm-t-inside">
      <div className="lp-wrap">
        <Head id="exm-t-inside" title={X.inside.title}>
          {X.inside.body}
        </Head>
        <div className="exm-screens">
          <div className="exm-laptop">
            <Shot name="ruang" alt={X.inside.shot} />
          </div>
          <div className="exm-phone">
            <Shot name="ruang-hp" alt="" />
          </div>
        </div>
        <div className="exm-facts">
          {X.inside.facts.map(([a, b]) => (
            <p key={a}>
              <b>{a}</b>
              {b}
            </p>
          ))}
        </div>
        <p className="smr-fine">{X.inside.note}</p>
      </div>
    </section>
  );
}

const WAVE = Array.from({ length: 34 }, (_, i) => Math.round(14 + (Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.37) + 0.35 * Math.sin(i * 2.3)) * 72) / 1.35));

function Ear({ X }: P) {
  const E = X.ear;
  return (
    <section className="exm-ear">
      <div className="is-exam">
        <h2>
          <Lines of={E.exam} />
        </h2>
        <p className="smr-lead">{E.examBody}</p>
        <div className="exm-note">
          <div className="exm-once">
            <span lang="ja">聴解</span>
            <b>{E.once}</b>
          </div>
          <svg viewBox="0 0 436 90" aria-hidden>
            {WAVE.map((h, i) => (
              <rect key={i} x={i * 13} y={(90 - h) / 2} width="7" height={h} rx="3.5" fill={i < 15 ? "#c71925" : "#b0b1b5"} />
            ))}
          </svg>
          <p>{E.onceNote}</p>
        </div>
      </div>
      <div className="exm-phones" aria-hidden>
        <i />
        {/* eslint-disable-next-line @next/next/no-img-element -- hiasan dari /public */}
        <img src={`${ART}headphone.svg`} alt="" width={420} height={420} loading="lazy" />
      </div>
      <div className="is-study">
        <h2>
          <Lines of={E.study} />
        </h2>
        <p className="smr-lead">{E.studyBody}</p>
        <div className="exm-note">
          <p className="exm-line" lang="ja">
            会議室、二階でしたよね。
          </p>
          <p className="exm-line is-on" lang="ja">
            あ、<mark>それが</mark>、三階に変わったんです。
          </p>
          <p>
            {E.clue[0]}
            <span lang="ja">{E.clue[1]}</span>
            {E.clue[2]}
          </p>
        </div>
        <Link href={examSamplesHref("choukai")} className="exm-link" data-testid="exam-to-studio">
          {E.link}
        </Link>
      </div>
    </section>
  );
}

/** Empat rumah di jalan pulang: huruf, warna dinding, warna atap. Urutannya sama dengan X.road.items. */
const HOUSES = [["問", "#e2725b", "#8e2f22"], ["学", "#7da7d8", "#26325c"], ["習", "#f0c26a", "#a86c36"], ["家", "#59b07c", "#17523b"]];

function Road({ X }: P) {
  const signs = [
    <Mark key="a" no={17} pick={2} answer={1} tone="is-yellow" />,
    <span key="b" lang="ja">
      忘れる
      <br />
      なくなる
    </span>,
    <span key="c" lang="ja">
      傘を<u>&nbsp;忘れて&nbsp;</u>しまった。
    </span>,
    <Mark key="d" no={17} pick={1} tone="is-green" />,
  ];
  return (
    <section className="exm-road" aria-labelledby="exm-t-road" data-testid="exam-road">
      <div className="lp-wrap">
        <Head id="exm-t-road" title={X.road.title}>
          {X.road.body}
        </Head>
        <ol>
          {HOUSES.map(([letter, wall, roof], i) => (
            <li key={letter}>
              <div className="exm-sign">{signs[i]}</div>
              <div className="exm-house" aria-hidden>
                <svg viewBox="0 0 230 320">
                  <rect x="14" y="70" width="202" height="250" fill={wall} />
                  <path d="M0 74L115 0l115 74z" fill={roof} />
                  <rect x="63" y="96" width="104" height="92" rx="6" fill="#ffe9a6" />
                  <text x="115" y="164" lang="ja">
                    {letter}
                  </text>
                  <rect x="89" y="240" width="52" height="80" rx="4" fill="#26325c" />
                </svg>
                <svg viewBox="0 0 100 220">
                  <path d="M45 120h10v100H45z" fill="#8a5526" />
                  <circle cx="50" cy="78" r="46" fill={i % 2 ? "#59b07c" : "#e2725b"} />
                  <circle cx="50" cy="42" r="32" fill={i % 2 ? "#7cc394" : "#ff9f8c"} />
                </svg>
              </div>
              <div className="exm-street" aria-hidden>
                <i>{i + 1}</i>
              </div>
              <h3>{X.road.items[i][0]}</h3>
              <p>{X.road.items[i][1]}</p>
            </li>
          ))}
        </ol>
        <p className="smr-fine">{X.road.note}</p>
      </div>
    </section>
  );
}

function Result({ X }: P) {
  return (
    <section className="exm-result" aria-labelledby="exm-t-result">
      <div className="lp-wrap">
        <Head id="exm-t-result" title={X.result.title}>
          {X.result.body}
        </Head>
        <Shot name="nilai" phone="nilai-hp" alt={X.result.score} />
        <Shot name="analisis" phone="analisis-hp" alt={X.result.analysis} />
        <p className="smr-fine">{X.result.note}</p>
      </div>
    </section>
  );
}

const AIDS = ["あ", "聞", "訳", "辞", "赤", "導"];

function Help({ X }: P) {
  return (
    <section className="exm-help" aria-labelledby="exm-t-help">
      <div className="lp-wrap">
        <Head id="exm-t-help" title={X.help.title}>
          {X.help.body}
        </Head>
        <div className="exm-help-row">
          <div className="exm-frame">
            <Shot name="belajar" alt={X.help.shot} />
          </div>
          <ul>
            {AIDS.map((letter, i) => (
              <li key={letter}>
                <span lang="ja" aria-hidden>
                  {letter}
                </span>
                <p>
                  <b>{X.help.items[i][0]}</b>
                  {X.help.items[i][1]}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Gate({ X, guest }: P & { guest: boolean }) {
  return (
    <section className="exm-gate" aria-labelledby="exm-t-gate">
      <svg viewBox="0 0 1440 760" preserveAspectRatio="xMidYMax slice" aria-hidden>
        <image href={`${ART}gerbang.svg`} width="1440" height="760" />
        <text lang="ja">
          {[..."試験会場"].map((x, i) => (
            <tspan key={x} x="1188" y={520 + i * 48}>
              {x}
            </tspan>
          ))}
        </text>
      </svg>
      <div className="lp-wrap">
        <h2 id="exm-t-gate">
          <Lines of={X.gate.title} />
        </h2>
        <p className="smr-lead">{X.gate.body}</p>
        <Actions X={X} guest={guest} />
        <p className="smr-fine">{X.gate.note}</p>
      </div>
    </section>
  );
}

type Props = { T: ExamCenterText; locale: AuthLocale; trainPart: (level: number, section: string | null) => void; storePart: (level: number, section: string) => void };

/** guest = halaman promosi lengkap. Selain itu kartu ujiannya sudah tampil di atas bagian ini. */
export function ExamPromo({ T, locale, guest, trainPart, storePart }: Props & { guest: boolean }) {
  const X = EXAM_PROMO_TEXT[locale];
  return (
    <div className="smr exm" data-testid={guest ? "exam-promo-guest" : "exam-promo"}>
      {guest && (
        <>
          <Hero X={X} />
          <Cards X={X} />
        </>
      )}
      <Times X={X} T={T} onTrain={guest ? undefined : trainPart} store={storePart} />
      <Inside X={X} />
      <Ear X={X} />
      {guest && <Road X={X} />}
      <Result X={X} />
      <Help X={X} />
      <Gate X={X} guest={guest} />
    </div>
  );
}
