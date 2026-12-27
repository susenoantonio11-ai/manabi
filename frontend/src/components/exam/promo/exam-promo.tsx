"use client";

/**
 * Bagian promosi Smart Exam Room (/exam), desain disetujui user 2026-12-27 17:05 dan 17:11 WIB (docs/158). Tamu melihat semuanya: video
 * ruang ujian, papan ruang, jumlah soal, latihan, hasil, lalu papan 合格発表. Siswa melihatnya di bawah kartu ujian, tanpa papan ruang
 * karena ruangnya dipilih di kartunya.
 */
import Link from "next/link";
import { useRef, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { examSamplesHref, examSetupHref, SMART_EXAM_ROOM } from "@/lib/exam-room";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { clock, usePageVideo } from "@/lib/page-videos";
import { countOf, JFT_FULL, JFT_PARTS, LEVELS_ASC, PAPERS, type Paper } from "../exam-format";
import type { ExamCenterText } from "../exam-center-text";
import { ExamStock } from "./exam-stock";
import { EXAM_PROMO_TEXT, type ExamPromoText } from "./exam-promo-text";
import { SHOTS, TOUR, type ShotName } from "./shots";
import "@/components/class/smart-room/smart-room.css";
import "./exam-promo.css";

const ART = "/exam/promo/";
type P = { X: ExamPromoText };

/** Tangkapan hasil yang asli dalam bahasa situs. phone = gambar lain untuk layar sempit. */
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

/** Video ruang ujian yang sebenarnya. Lima bagiannya hanya untuk video bawaan, karena detik di video pengganti tidak diketahui. */
function Tour({ X, guest }: P & { guest: boolean }) {
  const { locale } = useI18n();
  const custom = usePageVideo(["exam-promo"]);
  const tour = TOUR[locale];
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const play = (at?: number) => {
    const el = video.current;
    if (!el) return;
    if (at !== undefined) {
      el.currentTime = at;
      setTime(at);
    }
    setStarted(true);
    setFailed(false);
    void el.play().catch(() => undefined);
  };
  const now = tour.marks.findLastIndex((m) => time >= m - 0.05);
  const Title = guest ? "h1" : "h2";
  return (
    <section className="exm-tour" aria-labelledby="exm-title">
      <div className="lp-wrap">
        <div className="exm-tour-row">
          <Title id="exm-title">{X.hero}</Title>
          <p className="smr-lead">{custom ? X.leadOwn : fill(X.lead, { s: Math.round(tour.seconds) })}</p>
          <Actions X={X} guest={guest} />
          <div className="exm-screen" data-testid="exam-tour">
            <video
              // Bahasa situs berganti = berkas lain, jadi pemutarnya dibuat ulang
              key={custom?.url ?? locale}
              ref={video}
              src={custom === undefined ? undefined : (custom?.url ?? `${ART}ruang-${locale}.mp4`)}
              poster={custom?.poster ?? `${ART}ruang-${locale}.webp`}
              preload="none"
              playsInline
              controls={started}
              aria-label={`${X.play}, ${SMART_EXAM_ROOM}`}
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onEnded={() => setStarted(false)}
              onError={() => {
                setFailed(true);
                setStarted(false);
              }}
            />
            {!started && (
              <button type="button" onClick={() => play()} disabled={custom === undefined} aria-label={X.play} data-testid="exam-tour-play">
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M7 4l14 8-14 8z" />
                </svg>
              </button>
            )}
          </div>
        </div>
        {failed && <p role="alert">{X.failed}</p>}
        {custom === null && (
          <ol className="exm-marks">
            {X.chapters.map((name, i) => (
              <li key={name}>
                <button type="button" aria-current={now === i ? "step" : undefined} onClick={() => play(tour.marks[i])} data-testid={`exam-mark-${i}`}>
                  <b>{clock(tour.marks[i])}</b>
                  {name}
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

const minutesOf = (level: number) => PAPERS[level].reduce((a, p) => a + p.minutes, 0);
/** Nomor ruang di papan petunjuk. 0 = JFT. */
const ROOMS: [no: number, level: number][] = [...LEVELS_ASC.map((l, i): [number, number] => [101 + i, l]), [201, 0]];
const levelName = (level: number) => (level ? `JLPT N${level}` : "JFT");

function Rooms({ X, T }: P & { T: ExamCenterText }) {
  const R = X.rooms;
  const [level, setLevel] = useState(3);
  const no = ROOMS.find((r) => r[1] === level)![0];
  const pace = (p: Paper) => {
    if (p.key === "listening") return R.sound;
    const s = Math.round((p.minutes * 60) / countOf(p));
    // Dibulatkan ke lima detik begitu lewat satu menit
    const near = Math.round(s / 5) * 5;
    return s < 60 ? fill(R.about, { n: s }) : fill(near % 60 ? R.aboutMin : R.aboutMin0, { m: Math.floor(near / 60), n: near % 60 });
  };
  return (
    <section className="exm-rooms" aria-labelledby="exm-t-rooms">
      <div className="lp-wrap">
        <div className="exm-signboard">
          <svg viewBox="0 0 64 64" aria-hidden>
            <path d="M8 32h46M35 11l21 21-21 21" />
          </svg>
          <div>
            <b lang="ja">試験会場</b>
            <h2 id="exm-t-rooms">{R.title}</h2>
          </div>
          <p>{R.body}</p>
        </div>
        <div className="exm-guide">
          <div className="exm-list">
            <p>
              <b lang="ja">教室案内</b>
              {R.pick}
            </p>
            {ROOMS.map(([n, l]) => (
              <button key={n} type="button" aria-pressed={l === level} onClick={() => setLevel(l)} data-testid={`room-${l || "jft"}`}>
                <b>{n}</b>
                <strong>{fill(R.sim, { x: levelName(l) })}</strong>
                <span>{fill(R.total, { n: l ? minutesOf(l) : JFT_FULL.minutes })}</span>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M3 12h17M13 5l7 7-7 7" />
                </svg>
              </button>
            ))}
          </div>
          <div className="exm-notice" aria-live="polite" data-testid="room-notice">
            <h3>
              <span>{no}</span>
              <b lang="ja">模擬試験　{level ? `N${level}` : "JFT"}</b>
            </h3>
            {level ? (
              <ol>
                {PAPERS[level].map((p, i) => (
                  <li key={p.key}>
                    <b>{clock(PAPERS[level].slice(0, i).reduce((a, x) => a + x.minutes, 0))}</b>
                    <div>
                      <strong lang="ja">{p.short}</strong>
                      <span>{pace(p)}</span>
                    </div>
                    <span>{fill(T.minutes, { n: p.minutes })}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <>
                <ol className="is-jft">
                  {JFT_PARTS.map((p, i) => (
                    <li key={p.ja}>
                      <b>{i + 1}</b>
                      <strong lang="ja">{p.ja}</strong>
                    </li>
                  ))}
                </ol>
                <p>{R.jft}</p>
              </>
            )}
            <ul>
              {R.rules.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <Link href={level ? examSetupHref("jlpt", { level }) : examSetupHref("jft")} data-testid="room-open">
              {R.open}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Urutannya sama dengan X.study.items. */
const WAYS = [
  { ja: "準備", href: "/exam?type=prep#pilih", id: "prep" },
  { ja: "小テスト", href: examSetupHref("quiz"), id: "quiz" },
  { ja: "クラス試験", href: examSetupHref("class"), id: "class" },
];

function Study({ X }: P) {
  const S = X.study;
  return (
    <section className="exm-study" aria-labelledby="exm-t-study">
      <div className="lp-wrap">
        <div>
          <h2 id="exm-t-study">{S.title}</h2>
          <ul>
            {WAYS.map((w, i) => (
              <li key={w.id}>
                <Link href={w.href} data-testid={`promo-way-${w.id}`}>
                  <b lang="ja">{w.ja}</b>
                  <span>
                    <strong>{S.items[i][0]}</strong>
                    {S.items[i][1]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href={examSamplesHref()} className="exm-link" data-testid="exam-to-samples">
            {S.samples}
          </Link>
        </div>
        <table>
          <caption className="sr-only">{S.caption}</caption>
          <thead>
            <tr>
              <td />
              <th scope="col">{S.prep}</th>
              <th scope="col">{S.sim}</th>
            </tr>
          </thead>
          <tbody>
            {S.rows.map(([name, a, b]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{a}</td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Result({ X }: P) {
  return (
    <section className="exm-result" aria-labelledby="exm-t-result">
      <div className="lp-wrap">
        <div>
          <h2 id="exm-t-result">{X.result.title}</h2>
          <p className="smr-lead">{X.result.body}</p>
          <p className="smr-fine">{X.result.note}</p>
        </div>
        <div>
          <Shot name="nilai" phone="nilai-hp" alt={X.result.score} />
          <Shot name="analisis" alt={X.result.analysis} />
        </div>
      </div>
    </section>
  );
}

const MINE = 3051;
/** Nomor peserta di papan contoh. Nomor yang dilewati = tidak lulus, seperti di papan aslinya. */
const PASSED = [
  3002, 3005, 3006, 3008, 3009, 3010, 3011, 3012, 3013, 3015, 3016, 3017, 3019, 3020, 3021, 3022, 3024, 3025, 3026, 3027, 3028, 3029, 3030, 3031, 3033, 3037, 3039, 3040, 3041, 3042, 3045, 3046, 3047, 3049,
  MINE, 3053, 3054, 3055, 3057, 3059, 3060, 3062, 3063, 3065, 3066, 3067, 3068, 3069, 3070, 3071, 3072, 3073, 3074, 3075, 3077, 3080, 3081, 3082, 3084, 3086, 3089, 3091, 3093, 3094, 3096, 3097, 3098, 3099,
  3100, 3101, 3107, 3109,
];
const TICKET = [["受験番号", MINE], ["氏名", "Manabi"], ["試験", "N3"]];

function Board({ X, guest }: P & { guest: boolean }) {
  return (
    <section className="exm-pass" aria-labelledby="exm-t-pass">
      <div className="lp-wrap">
        <div>
          <h2 id="exm-t-pass">{X.board.title}</h2>
          <p className="smr-lead">{X.board.body}</p>
          <Actions X={X} guest={guest} />
          <dl lang="ja" data-testid="exam-promo-ticket">
            {TICKET.map(([a, b]) => (
              <div key={a}>
                <dt>{a}</dt>
                <dd>{b}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="exm-board">
          <p lang="ja">
            <b>合格発表</b> N3
          </p>
          <ol aria-hidden>
            {PASSED.map((n) => (
              <li key={n} className={n === MINE ? "is-mine" : undefined}>
                {n}
              </li>
            ))}
          </ol>
          <small>{X.board.note}</small>
        </div>
      </div>
    </section>
  );
}

/** guest = halaman promosi lengkap. Selain itu kartu ujiannya sudah tampil di atas bagian ini. */
export function ExamPromo({ T, locale, guest }: { T: ExamCenterText; locale: AuthLocale; guest: boolean }) {
  const X = EXAM_PROMO_TEXT[locale];
  return (
    <div className="smr exm" data-testid={guest ? "exam-promo-guest" : "exam-promo"}>
      <Tour X={X} guest={guest} />
      {guest && <Rooms X={X} T={T} />}
      <ExamStock X={X} T={T} />
      <Study X={X} />
      <Result X={X} />
      <Board X={X} guest={guest} />
    </div>
  );
}
