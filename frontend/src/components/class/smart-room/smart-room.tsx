"use client";

/**
 * Isi halaman Smart Classroom (docs/152, desain disetujui user 2026-12-27 12:39 WIB): ruang kelas dari bangku siswa, tanya jawab dua arah,
 * bahasa, lima langkah, trik, pembahasan, buku kurikulum, enam pintu, lalu bangku kosong. Dipakai halaman terbuka /smart-classroom dan
 * halaman depan setiap kelas. Gambar papannya tangkapan ruang yang asli, percakapannya contoh dan ditandai contoh.
 */
import Link from "next/link";
import { Fragment, useLayoutEffect, useState, type CSSProperties, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { GRAMMAR_BOOKS } from "@/components/about/curriculum-data";
import { ROOM_CLASSES } from "@/components/class/class-list";
import { STEP_JA, STEPS } from "@/components/class/class-lesson";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { clock, usePageVideo } from "@/lib/page-videos";
import { classFrontHref } from "@/lib/practice-links";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import { SMART_ROOM_TEXT, type SmartRoomText } from "./smart-room-text";
import "./smart-room.css";

const ART = "/classroom/promo/";
/** Arti 〜たら di papan besar, selalu lima bahasa sekaligus (user 2026-12-27 12:43 WIB). */
const MEANINGS = [
  ["id", "Indonesia", "kalau, setelah"],
  ["en", "English", "if, after"],
  ["vi", "Tiếng Việt", "nếu, sau khi"],
  ["km", "ខ្មែរ", "បើ, បន្ទាប់ពី"],
  ["my", "မြန်မာ", "ရင်၊ ပြီးရင်"],
];
/** Kalimat yang sama dengan T.lang.own dalam bahasa lain. */
const SIGN = [
  ["en", "English", "When you get to the station, please call."],
  ["vi", "Tiếng Việt", "Khi đến ga, hãy gọi điện nhé."],
  ["km", "ខ្មែរ", "ពេលទៅដល់ស្ថានីយ៍ សូមទូរស័ព្ទមក។"],
  ["my", "မြန်မာ", "ဘူတာရောက်ရင် ဖုန်းဆက်ပါ။"],
  ["ne", "नेपाली", "स्टेशन पुगेपछि फोन गर्नुहोस्।"],
];
const OPTIONS = ["着くと", "着いたら", "着きながら", "着くのに"];
const LEVELS = ["N5", "N4", "N3", "N2", "N1"];
const DOORS: Record<(typeof ROOM_CLASSES)[number]["id"], [plate: string, letter: string, color: string]> = {
  intro: ["文字", "あ", "#ff9f8c"],
  vocabulary: ["語彙", "猫", "#8cc6f5"],
  kanji: ["漢字", "休", "#ffd45e"],
  grammar: ["文法", "て", "#b9a7f0"],
  reading: ["読解", "読", "#fff3cf"],
  choukai: ["聴解", "聞", "#8fd39f"],
};
/** Hari di buku Introduce to Japanese. */
const INTRO_DAYS = 65;
const PATTERN = /(〜[ぁ-ん]+|降った|降る|ら(?=[.．]))/;

const Lines = ({ of }: { of: string[] }) => of.map((x) => <span key={x}>{x} </span>);
/** Kalimat yang memuat pola Jepang: bagian ganjil ditulis tebal sebagai bahasa Jepang. */
const Mixed = ({ of }: { of: string[] }) => of.map((x, i) => (i % 2 ? <b key={i} lang="ja">{x}</b> : <Fragment key={i}>{x}</Fragment>));
const Ja = ({ text }: { text: string }) => text.split(PATTERN).map((x, i) => (i % 2 ? <span key={i} lang="ja">{x}</span> : <Fragment key={i}>{x}</Fragment>));

/** Halaman ini selebar layar selama terpasang. Penandanya di <html>, bukan :has(), karena Next menyimpan halaman sebelumnya di DOM. */
export function useWidePage() {
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.dataset.classFront = "";
    return () => {
      delete html.dataset.classFront;
    };
  }, []);
}

const useText = () => SMART_ROOM_TEXT[useI18n().locale];

/** Ruang kelas dan layar besar. action = tombol di bawah kalimat pembuka. */
export function SmartRoomHero({ action }: { action?: ReactNode }) {
  const T = useText();
  const video = usePageVideo(["classroom-promo"]);
  const [playing, setPlaying] = useState(false);
  return (
    <div className="smr">
      <section className={`smr-room${action ? "" : " is-in"}`} aria-labelledby="scr-title">
        <div className="smr-dado" aria-hidden />
        <div className="smr-floor" aria-hidden />
        {/* eslint-disable-next-line @next/next/no-img-element -- hiasan dari /public */}
        <img className="smr-win" src={`${ART}window.svg`} alt="" width={342} height={444} />
        <Wall />
        <div className="lp-wrap smr-top">
          <h1 id="scr-title">
            <Lines of={T.title} />
          </h1>
          <div>
            <p className="smr-lead">{T.lead}</p>
            {action}
          </div>
        </div>
        <div className="smr-screen">
          <div className="smr-frame">
            {playing && video ? (
              <video src={video.url} poster={video.poster} controls autoPlay playsInline aria-label={T.watch} data-testid="smart-room-film" />
            ) : (
              <>
                <span className="smr-pat" lang="ja">
                  〜たら
                </span>
                <dl className="smr-mean" translate="no">
                  {MEANINGS.map(([code, name, text]) => (
                    <div key={code} lang={code}>
                      <dt>{name}</dt>
                      <dd>{text}</dd>
                    </div>
                  ))}
                </dl>
                <div className="smr-bub is-q">
                  <Mixed of={T.askWhen} />
                </div>
                <div className="smr-bub is-a">{T.sayWhen}</div>
                {/* eslint-disable-next-line @next/next/no-img-element -- foto Sensei dari /public */}
                <img className="smr-sen" src="/home/sensei-welcome.webp" alt="" width={1126} height={1080} />
                {video && (
                  <button type="button" className="smr-play" onClick={() => setPlaying(true)} data-testid="smart-room-play">
                    <i aria-hidden>
                      <svg viewBox="0 0 24 24">
                        <path d="M5 2l16 10L5 22z" />
                      </svg>
                    </i>
                    {fill(T.watchFor, { t: clock(video.duration) })}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- hiasan dari /public */}
        <img className="smr-desks" src={`${ART}desks.svg`} alt="" width={1560} height={380} />
      </section>
    </div>
  );
}

const Wall = () => (
  <svg className="smr-wall" width="270" height="300" viewBox="0 0 270 300" aria-hidden>
    <circle cx="70" cy="52" r="46" fill="#fff" stroke="#10131c" strokeWidth="6" />
    <path d="M70 52V24M70 52l20 12" stroke="#10131c" strokeWidth="6" strokeLinecap="round" />
    <rect x="16" y="124" width="218" height="170" rx="4" fill="#c98a4b" />
    <rect x="26" y="134" width="198" height="150" fill="#e9c48f" />
    <rect x="38" y="146" width="66" height="86" fill="#fff" />
    <text x="71" y="202" fill="#c71925">
      夢
    </text>
    <rect x="114" y="154" width="66" height="86" fill="#fff" />
    <text x="147" y="210" fill="#10131c">
      友
    </text>
    <circle cx="71" cy="148" r="5" fill="#1f4288" />
    <circle cx="147" cy="156" r="5" fill="#c71925" />
  </svg>
);

/** Semua bagian sesudah ruang kelas. again = siswa sudah punya pelajaran, jft = pintunya kelas program JFT, action = tombol di bangku kosong. */
export function SmartRoomStory({ again = false, jft = false, action }: { again?: boolean; jft?: boolean; action: ReactNode }) {
  const T = useText();
  return (
    <div className="smr">
      <Talk T={T} />
      <Languages T={T} />
      <Steps T={T} />
      <Trick T={T} />
      <View T={T} />
      <Books T={T} />
      <Doors T={T} jft={jft} />
      <section className="smr-seat" aria-labelledby="smr-t-seat">
        {/* eslint-disable-next-line @next/next/no-img-element -- hiasan dari /public */}
        <img src={`${ART}seat.svg`} alt="" width={1440} height={760} loading="lazy" />
        <div className="lp-wrap">
          <h2 id="smr-t-seat">
            <Lines of={T.seat.title} />
          </h2>
          <p className="smr-lead">{again ? T.seat.again : T.seat.body}</p>
          {action}
        </div>
      </section>
    </div>
  );
}

type P = { T: SmartRoomText };

function Head({ id, title, children }: { id: string; title: string[]; children: ReactNode }) {
  return (
    <div className="smr-hd">
      <h2 id={id}>
        <Lines of={title} />
      </h2>
      {children}
    </div>
  );
}

function Talk({ T }: P) {
  return (
    <>
      <section className="smr-two" data-testid="smart-room-talk">
        <div className="is-left">
          <h2>{T.you.title}</h2>
          <p className="smr-sub">{T.you.body}</p>
          <div className="smr-talk">
            <div className="smr-bub is-me">
              <Mixed of={T.you.ask} />
            </div>
            <div className="smr-bub is-ai">
              <Ja text={T.you.answer} />
            </div>
            <div className="smr-bub is-ai">
              <span className="smr-line" lang="ja">
                駅に着い<mark>たら</mark>、<br />
                電話してください。
              </span>
              {T.you.example}
            </div>
          </div>
        </div>
        <div className="smr-mid" aria-hidden>
          <div className="smr-halo" />
          {/* eslint-disable-next-line @next/next/no-img-element -- foto Sensei dari /public */}
          <img src="/home/sensei-ask.webp" alt="" loading="lazy" />
        </div>
        <div className="is-right">
          <h2>{T.sensei.title}</h2>
          <p className="smr-sub">{T.sensei.body}</p>
          <div className="smr-talk">
            <div className="smr-bub is-ai">
              {T.sensei.ask}
              <span className="smr-line" lang="ja">
                雨が<span className="smr-gap">&nbsp;</span>、行きません。
              </span>
              <Ja text={T.sensei.hint} />
            </div>
            <div className="smr-bub is-me">
              <span className="smr-line" lang="ja">
                降ったら
              </span>
            </div>
            <div className="smr-bub is-ai">
              <b>{T.sensei.right}</b> <Ja text={T.sensei.why} />
            </div>
          </div>
        </div>
        <p className="smr-eg">{T.sample}</p>
      </section>
      <section className="smr-facts">
        <div className="lp-wrap">
          {T.facts.map(([a, b]) => (
            <p key={a}>
              <b>{a}</b>
              {b}
            </p>
          ))}
        </div>
      </section>
    </>
  );
}

function Languages({ T }: P) {
  return (
    <section className="smr-lang" aria-labelledby="smr-t-lang">
      <div className="lp-wrap">
        <Head id="smr-t-lang" title={T.lang.title}>
          <p className="smr-lead">{T.lang.body}</p>
        </Head>
        <div className="smr-sign">
          <div className="smr-signin">
            <p className="smr-jp" lang="ja">
              <span>
                駅に着いたら、
                <br />
                電話してください。
              </span>
            </p>
            <dl translate="no">
              {[T.lang.own, ...SIGN.filter(([code]) => code !== T.lang.own[0])].map(([code, name, text]) => (
                <div key={code} lang={code}>
                  <dt>{name}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </div>
          <i aria-hidden />
          <i aria-hidden />
        </div>
        <ul className="smr-lgs" translate="no">
          {TRANSLATE_LANGS.map((x) => (
            <li key={x.code} lang={x.code}>
              {x.label}
            </li>
          ))}
        </ul>
        <p className="smr-fine">{T.lang.note}</p>
      </div>
    </section>
  );
}

function Steps({ T }: P) {
  const [at, setAt] = useState(3);
  const alt = fill(T.steps.shot, { s: STEP_JA[STEPS[at]] });
  return (
    <section className="smr-steps" aria-labelledby="smr-t-steps">
      <div className="lp-wrap">
        <Head id="smr-t-steps" title={T.steps.title}>
          <p className="smr-lead">{T.steps.body}</p>
        </Head>
        <picture className="smr-big">
          {at === 3 && <source media="(max-width: 820px)" srcSet={`${ART}ponsel.webp`} width={860} height={1314} />}
          <img src={`${ART}s${at}.webp`} alt={alt} width={1600} height={860} loading="lazy" data-testid="smart-room-shot" />
        </picture>
        <div className="smr-row5">
          {STEPS.map((s, i) => (
            <button key={s} type="button" aria-pressed={i === at} onClick={() => setAt(i)} data-testid={`smart-room-step-${s}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- tangkapan ruang dari /public */}
              <img src={`${ART}s${i}-520.webp`} alt="" width={520} height={280} loading="lazy" />
              <span lang="ja">{STEP_JA[s]}</span>
              <small>{T.steps.about[i]}</small>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function Trick({ T }: P) {
  return (
    <section className="smr-trick" aria-labelledby="smr-t-trick">
      <div className="lp-wrap">
        <Head id="smr-t-trick" title={T.trick.title}>
          <p className="smr-lead">{T.trick.body}</p>
        </Head>
        <div className="smr-tk">
          <div className="smr-kotsu">
            <span lang="ja">コツ</span>
            <h3>{T.trick.head}</h3>
            <p>
              <Mixed of={T.trick.first} />
            </p>
            <p>{T.trick.second}</p>
          </div>
          <div className="smr-paper">
            <div className="smr-ptop">
              <span lang="ja">文法</span>
              <span>{T.trick.paper}</span>
            </div>
            <div className="smr-pin">
              <p className="smr-ques" lang="ja">
                駅に（　）、電話してください。
              </p>
              <ol>
                {OPTIONS.map((x, i) => (
                  <li key={x} className={i === 1 ? "is-ok" : i === 0 ? "is-cut" : undefined}>
                    <i aria-hidden>{i + 1}</i>
                    <span className="smr-opt" lang="ja">
                      {x}
                    </span>
                    <span>{T.trick.options[i]}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
        <p className="smr-fine">{T.trick.note}</p>
      </div>
    </section>
  );
}

const VIEWS = [["video", 1500, 715], ["kamus", 1500, 806], ["latihan", 1500, 709]] as const;

function View({ T }: P) {
  return (
    <section className="smr-view" aria-labelledby="smr-t-view">
      <div className="lp-wrap">
        <Head id="smr-t-view" title={T.view.title}>
          <p className="smr-lead">{T.view.body}</p>
        </Head>
        {VIEWS.map(([name, w, h], i) => (
          <div key={name} className="smr-z">
            <div className="smr-pic">
              {/* eslint-disable-next-line @next/next/no-img-element -- tangkapan ruang dari /public */}
              <img src={`${ART}${name}.webp`} alt="" width={w} height={h} loading="lazy" />
            </div>
            <div>
              <h3>{T.view.items[i][0]}</h3>
              <p>{T.view.items[i][1]}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Books({ T }: P) {
  const cover = (level: number) => {
    const book = GRAMMAR_BOOKS.find((b) => b.level === level);
    return { name: fill(T.books.grammar, { l: `N${level}` }), src: `-n${level}`, size: book ? fill(T.books.size, { n: book.facts.patterns, w: book.facts.weeks }) : null };
  };
  const shelves = [[{ name: "Introduce to Japanese", src: "", size: fill(T.books.days, { n: INTRO_DAYS }) }, cover(4)], [cover(3), cover(2), cover(1)]];
  return (
    <section className="smr-cur" aria-labelledby="smr-t-cur" data-testid="smart-room-books">
      <div className="lp-wrap">
        <Head id="smr-t-cur" title={T.books.title}>
          <div>
            <p className="smr-lead">{T.books.body}</p>
            <Link href="/about/kurikulum" className="smr-ln">
              {T.books.link}
            </Link>
          </div>
        </Head>
        <div className="smr-shelves">
          {shelves.map((row) => (
            <div key={row.length} className={`is-${row.length}`}>
              <div className="smr-row">
                {row.map((b) => (
                  <div key={b.name} className="smr-cv">
                    {/* eslint-disable-next-line @next/next/no-img-element -- sampul dari /public */}
                    <img src={`/about/kurikulum-sampul${b.src}-532.webp`} alt={fill(T.books.cover, { b: b.name })} width={532} height={756} loading="lazy" />
                  </div>
                ))}
              </div>
              <div className="smr-plank" aria-hidden />
              <div className="smr-row smr-tags">
                {row.map((b) => (
                  <div key={b.name}>
                    <b>{b.name}</b>
                    {b.size && <small>{b.size}</small>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Doors({ T, jft }: P & { jft: boolean }) {
  const classes = ROOM_CLASSES.filter((c) => !jft || c.id !== "intro");
  return (
    <section className="smr-hall" id="kelas" aria-labelledby="smr-t-hall">
      <div className="lp-wrap">
        <Head id="smr-t-hall" title={jft ? T.doors.titleJft : T.doors.title}>
          <p className="smr-lead">{T.doors.body}</p>
        </Head>
      </div>
      <div className="smr-rail" aria-hidden />
      <div className="lp-wrap smr-doors" style={{ "--n": classes.length } as CSSProperties}>
        {classes.map((c) => {
          const [plate, letter, color] = DOORS[c.id];
          return (
            <Link key={c.id} href={classFrontHref(jft ? `/course/jft/${c.id}` : c.href)} data-testid={`class-pick-${c.id}`}>
              <span className="smr-plate" lang="ja">
                {plate}
              </span>
              <span className="smr-leaf" aria-hidden>
                <span className="smr-pane" lang="ja" style={{ background: color }}>
                  {letter}
                </span>
                <i />
              </span>
              <span className="smr-name">
                <b>{c.name}</b>
                {!jft && <span className="smr-lv">{c.id === "intro" ? <span>{T.doors.zero}</span> : LEVELS.map((l) => <span key={l}>{l}</span>)}</span>}
              </span>
            </Link>
          );
        })}
        {!jft && <p>{T.doors.note}</p>}
      </div>
    </section>
  );
}
