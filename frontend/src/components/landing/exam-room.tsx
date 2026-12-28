"use client";

/**
 * Bagian Smart Exam Room di /course/jlpt (docs/110, disetujui user 2026-12-25, sejak docs/197 tidak lagi di /course/jft): video dengan
 * sampul lambang MANABI di kiri, dan di kanan hasil simulasi: Analitik Ujian, Analisis Titik Lemah (kaca pembesar),
 * Pembahasan Ujian, Rekomendasi Belajar. Siswa yang punya simulasi selesai melihat hasilnya sendiri, yang lain melihat
 * contoh yang ditandai. Isi dan perhitungannya di exam-room-data.ts.
 */
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Maximize, Minimize, Volume2, VolumeX } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { examSetupHref, sessionHref, sessionType, SMART_EXAM_ROOM } from "@/lib/exam-room";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { usePageVideo, type PageVideo, type VideoSlot } from "@/lib/page-videos";
import type { PracticeSession } from "@/lib/practice-schemas";
import { EXAM_VIDEO } from "./home-data";
import { HOME_TEXT } from "./home-text";
import { clock, PAUSE, PLAY, usePlayer } from "./home-player";
import { EXAM_ROOM_TEXT, EXAMPLE, nextSteps, RADAR, reportOf, SKILLS, skillJa, solved, type ExamReport, type ExamRoomText } from "./exam-room-data";
import "./home.css";
import "./exam-room.css";

type Props = {
  slot: VideoSlot;
  /** Id judul, juga untuk aria-labelledby. */
  id: string;
  /** Baris kecil di atas judul (beranda: 五時間目). */
  jam?: string;
  body: ReactNode;
  /** Simulasi selesai terakhir. undefined = masih dimuat, null = belum ada. */
  last: PracticeSession | null | undefined;
  /** Tombol masuk di bawahnya. */
  href?: string;
  onDone?: () => void;
};

export function ExamRoom({ slot, id, jam, body, last, href, onDone }: Props) {
  const { locale } = useI18n();
  const T = EXAM_ROOM_TEXT[locale];
  const H = HOME_TEXT[locale];
  const custom = usePageVideo([slot]);
  const [failed, setFailed] = useState(false);
  return (
    <div className="er" data-testid="exam-room">
      <div className="er-head">
        <h2 id={id} className="hm-h2">
          {jam && (
            <span className="er-jam" lang="ja">
              {jam}
            </span>
          )}
          {SMART_EXAM_ROOM}
        </h2>
        <p>{body}</p>
      </div>
      <div className="er-grid">
        <div>
          <Screen T={T} custom={custom} onDone={onDone} setFailed={setFailed} />
          {failed && (
            <p className="er-note" role="alert">
              {T.failed}
            </p>
          )}
          <p className="er-note" data-testid="er-note">
            {H.exam.note}
          </p>
        </div>
        <Panel T={T} last={last} />
      </div>
      {href && (
        <Link href={href} className="hm-cta er-enter" data-testid="er-enter">
          {T.enter}
        </Link>
      )}
    </div>
  );
}

/** Video dengan kendali di dalam layarnya: putar, garis waktu, suara, layar penuh. Kendali menghilang saat video berjalan dan muncul lagi saat disentuh. */
function Screen({ T, custom, onDone, setFailed }: { T: ExamRoomText; custom: PageVideo | null | undefined; onDone?: () => void; setFailed: (x: boolean) => void }) {
  const { locale } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [idle, setIdle] = useState(false);
  const [muted, setMuted] = useState(false);
  const [full, setFull] = useState(false);
  const p = usePlayer(ref, (_, on) => on && onDone?.());
  const duration = custom?.duration ?? EXAM_VIDEO.duration;
  const hidden = p.playing && idle;
  const wake = () => {
    setIdle(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setIdle(true), 2500);
  };
  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === box.current && !!box.current);
    document.addEventListener("fullscreenchange", change);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      clearTimeout(timer.current);
    };
  }, []);
  const toggle = () => {
    setFailed(false);
    wake();
    p.toggle();
  };
  const fullscreen = () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    // iPhone hanya bisa membuka layar penuh dari videonya
    const v = ref.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (box.current?.requestFullscreen) void box.current.requestFullscreen().catch(() => undefined);
    else v?.webkitEnterFullscreen?.();
  };
  return (
    <div ref={box} className={hidden ? "er-screen is-idle" : "er-screen"} onPointerMove={wake} onFocus={wake} data-testid="er-screen">
      <video
        ref={ref}
        src={custom === undefined ? undefined : (custom?.url ?? EXAM_VIDEO.src)}
        poster={custom?.poster ?? EXAM_VIDEO.poster}
        preload="metadata"
        playsInline
        aria-label={`${T.video}. ${custom ? "" : T.poster}`}
        onPointerUp={(e) => {
          // Sentuhan pertama saat video berjalan hanya memunculkan kendali
          if (e.pointerType === "touch" && hidden) wake();
          else if (e.button === 0) toggle();
        }}
        {...p.bind}
        onEnded={p.restart}
        onError={() => setFailed(true)}
        data-testid="er-video"
      />
      <div className="er-bar" data-testid="er-bar">
        <button type="button" className="er-play" onClick={toggle} disabled={custom === undefined} aria-label={p.playing ? HOME_TEXT[locale].pause : T.play} data-testid="er-play">
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d={p.playing ? PAUSE : PLAY} />
          </svg>
        </button>
        <input
          type="range"
          min={0}
          max={duration}
          step={0.1}
          value={Math.min(p.time, duration)}
          onChange={(e) => {
            wake();
            p.seek(Number(e.target.value));
          }}
          style={{ "--at": `${(Math.min(p.time, duration) / duration) * 100}%` } as CSSProperties}
          aria-label={HOME_TEXT[locale].position}
          aria-valuetext={`${clock(p.time)} / ${clock(duration)}`}
          data-testid="er-seek"
        />
        <span className="er-clock">
          {clock(p.time)} / {clock(duration)}
        </span>
        <button
          type="button"
          className="er-tool"
          onClick={() => {
            if (ref.current) ref.current.muted = !muted;
            setMuted(!muted);
          }}
          aria-label={muted ? T.unmute : T.mute}
          data-testid="er-mute"
        >
          {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
        </button>
        <button type="button" className="er-tool" onClick={fullscreen} aria-label={full ? T.exitFull : T.full} data-testid="er-full">
          {full ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
        </button>
      </div>
    </div>
  );
}

function Panel({ T, last }: { T: ExamRoomText; last: Props["last"] }) {
  const { locale } = useI18n();
  const R = last ? reportOf(last) : EXAMPLE;
  const name = (k: (typeof RADAR)[number]) => T.skill[k] || skillJa(k);
  const exam = last && sessionType(last) === "jft" ? "jft" : "jlpt";
  const level = last?.estimated_result?.level ?? last?.level ?? 5;
  const learn = nextSteps(R.weakest, exam, level);
  const steps = [
    { mark: "学", text: [T.steps[0][0], last ? name(R.weakest) : T.steps[0][1]], href: learn[0] },
    { mark: "練", text: T.steps[1], href: learn[1] },
    { mark: "試", text: T.steps[2], href: examSetupHref(exam, { level: exam === "jlpt" ? level : null }) },
  ];
  return (
    <div className="er-panel" role="group" aria-label={T.panel} aria-busy={last === undefined} data-own={last ? "" : undefined} data-testid="er-panel">
      <section>
        <h3>
          {T.analytics}{" "}
          <span data-testid="er-source">
            {last ? fill(T.date, { date: new Date(last.submitted_at ?? last.started_at).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "short" }) }) : T.example}
          </span>
        </h3>
        <Radar R={R} T={T} label={RADAR.map((k) => `${name(k)} ${R.score[k] === null ? T.untested : `${R.score[k]}%`}`).join(", ")} />
      </section>
      <section>
        <h3>{T.weak}</h3>
        <Lens R={R} T={T} label={R.weak.length ? R.weak.slice(0, 3).map((w) => `${name(w.cat)}, ${w.ja}: ${fill(T.wrong, { n: w.n })}`).join(". ") : T.noWrong} />
      </section>
      <section data-testid="er-review">
        {last ? <Review T={T} R={R} last={last} name={R.review ? name(R.review.category) : ""} /> : <Sample T={T} name={name("grammar")} />}
      </section>
      <section>
        <h3>{T.next}</h3>
        <ol className="er-path">
          {steps.map((s) => {
            const inner = (
              <>
                <i lang="ja" aria-hidden>
                  {s.mark}
                </i>
                <span>
                  <b>{s.text[0]}</b> {s.text[1]}
                </span>
              </>
            );
            return <li key={s.mark}>{last ? <Link href={s.href}>{inner}</Link> : <div>{inner}</div>}</li>;
          })}
        </ol>
      </section>
    </div>
  );
}

const CX = 223;
const CY = 94;
const point = (i: number, r: number) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)].map((n) => Math.round(n * 10) / 10);
};
const ring = (r: number) => RADAR.map((_, i) => point(i, r).join()).join(" ");
/** Letak nama tiap sudut: x, y, perataan. Kotoba, Dokkai, dan Choukai satu baris, Bunpou dan Kanji dua baris. */
const NAME_AT = [
  [CX, 22, "middle"],
  [295, 68, "start"],
  [264, 149, "start"],
  [182, 149, "end"],
  [151, 68, "end"],
] as const;

function Radar({ R, T, label }: { R: ExamReport; T: ExamRoomText; label: string }) {
  const tested = RADAR.map((k, i) => ({ i, v: R.score[k] })).filter((x) => x.v !== null);
  const low = Math.min(...tested.map((x) => x.v!));
  return (
    <svg className="er-radar" viewBox="0 0 446 152" role="img" aria-label={label}>
      {[0.25, 0.5, 0.75, 1].map((t) => (
        <polygon key={t} points={ring(62 * t)} fill="none" stroke="#d5dbe3" />
      ))}
      {RADAR.map((k, i) => (
        <path key={k} d={`M${CX} ${CY}L${point(i, 62).join(" ")}`} stroke="#d5dbe3" />
      ))}
      <polygon points={tested.map((x) => point(x.i, (62 * x.v!) / 100).join()).join(" ")} fill="#c71925" fillOpacity=".12" stroke="#c71925" strokeWidth="2" strokeLinejoin="round" />
      {tested.map((x) => {
        const [cx, cy] = point(x.i, (62 * x.v!) / 100);
        return <circle key={x.i} cx={cx} cy={cy} r={x.v === low ? 6.5 : 4.5} fill="#c71925" stroke="#fff" strokeWidth="2" />;
      })}
      {RADAR.map((k, i) => {
        const [x, y, anchor] = NAME_AT[i];
        const two = i === 1 || i === 4;
        const v = R.score[k] === null ? "–" : `${R.score[k]}%`;
        return (
          <text key={k} x={x} y={y} textAnchor={anchor} fontSize="15">
            <tspan fontWeight="700">{skillJa(k)}</tspan> {T.skill[k]}{" "}
            <tspan x={two ? x : undefined} dy={two ? 20 : undefined} fontWeight="800" fontSize={two ? 17 : 15}>
              {v}
            </tspan>
          </text>
        );
      })}
    </svg>
  );
}

const LX = 243;
const LY = 70;
const LR = 54;

/** Setiap titik satu soal, merah = salah. Kaca pembesar menyorot kesalahan sejenis yang paling banyak. */
function Lens({ R, T, label }: { R: ExamReport; T: ExamRoomText; label: string }) {
  const [top, ...others] = R.weak;
  // Kemampuan dengan banyak soal: titik dibagi beberapa baris dan diperkecil supaya tetap muat
  const spots = SKILLS.map(({ key }, r) => {
    const n = R.dots[key].length;
    const lines = n <= 12 ? 1 : n <= 30 ? 2 : 3;
    const cols = Math.max(10, Math.ceil(n / lines));
    const dx = 132 / cols;
    const size = Math.min(1, dx / 13.2, 8.6 / (lines > 1 ? 11 : 1));
    return { key, dx, size, cols, at: (i: number) => [44 + (i % cols) * dx, 16 + r * 28 + (Math.floor(i / cols) - (lines - 1) / 2) * 8.6] };
  });
  const f = R.focus;
  const fs = f && spots.find((s) => s.key === f.cat)!;
  // Kesalahan yang disorot bisa berlanjut ke baris berikutnya: bingkainya mengikuti semua titiknya
  const pts = f && fs ? Array.from({ length: f.n }, (_, i) => fs.at(f.from + i)) : [];
  const pad = fs ? 9 * Math.max(fs.size, 0.62) : 9;
  const box = pts.length ? [Math.min(...pts.map((q) => q[0])) - pad, Math.min(...pts.map((q) => q[1])) - pad, Math.max(...pts.map((q) => q[0])) + pad, Math.max(...pts.map((q) => q[1])) + pad] : null;
  const word = top ? top.ja : T.perfect[0];
  return (
    <svg className="er-lens" viewBox="0 0 446 144" role="img" aria-label={label}>
      {box && <path d={`M${box[0] + pad} ${box[1]}L${LX - 10} ${LY - LR + 2}M${box[0] + pad} ${box[3]}L${LX - 10} ${LY + LR - 2}`} stroke="#8b95a1" strokeWidth="1.2" />}
      {SKILLS.map(({ key, ja }, r) => (
        <g key={key}>
          <text x="0" y={21 + r * 28} fontSize="14" fontWeight="700">
            {ja}
          </text>
          {R.dots[key].map((bad, i) => {
            const [x, y] = spots[r].at(i);
            return <circle key={i} cx={x} cy={y} r={(bad ? 5.6 : 4.6) * spots[r].size} fill={bad ? "#c71925" : "#d3d9e0"} />;
          })}
        </g>
      ))}
      {box && <rect x={box[0]} y={box[1]} width={box[2] - box[0]} height={box[3] - box[1]} rx={pad} fill="none" stroke="#111" strokeWidth="2" />}
      <path d={`M${LX + 40} ${LY + 40}L${LX + 64} ${LY + 66}`} stroke="#111" strokeWidth="12" strokeLinecap="round" />
      <circle cx={LX} cy={LY} r={LR} fill="#fff" stroke="#111" strokeWidth="6" />
      <circle cx={LX} cy={LY} r={LR - 5} fill="#c71925" fillOpacity=".1" />
      <text x={LX} y={LY + 2} textAnchor="middle" fontSize={Math.min(19, 92 / word.length)} fontWeight="700">
        {word}
      </text>
      <text x={LX} y={LY + 24} textAnchor="middle" fontSize="12.5">
        {top ? fill(T.times, { n: top.n }) : T.perfect[1]}
      </text>
      {others.length > 0 && (
        <text x="312" y="26" fontSize="13">
          {T.then}
        </text>
      )}
      {others.slice(0, 2).map((w, i) => (
        <g key={w.ja + w.cat}>
          {i > 0 && <path d="M312 66H446" stroke="#d5dbe3" />}
          <text x="312" y={54 + i * 34} fontSize={Math.min(15, 90 / w.ja.length)} fontWeight="700">
            {w.ja}
          </text>
          <text x="446" y={54 + i * 34} textAnchor="end" fontSize="13">
            {fill(T.wrong, { n: w.n })}
          </text>
        </g>
      ))}
    </svg>
  );
}

const CIRCLE = "M200 42C222 28 306 27 324 42C340 58 320 74 262 75C206 76 176 64 188 48C196 36 240 31 290 34";

/** Contoh pembahasan buatan MANABI: petunjuk di kalimat, panah ke jawaban, dan alasan pilihan lain keliru. */
function Sample({ T, name }: { T: ExamRoomText; name: string }) {
  return (
    <>
      <h3>
        {T.review} <span>{fill(T.question, { n: 23, part: name })}</span>
      </h3>
      <svg className="er-exp" viewBox="0 0 446 134" role="img" aria-label={T.alt}>
        <rect y="36" width="172" height="34" rx="4" fill="#cfe0f1" />
        <path d="M86 32C110 4 226 2 262 25M251 26l13 1-4-13" fill="none" stroke="#111" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <text y="61" className="er-serif" fontSize="21">
          <tspan x="2">あぶないですから、</tspan>
          <tspan x="196">さわらないで</tspan>
          <tspan x="328">ください。</tspan>
        </text>
        <path d={CIRCLE} fill="none" stroke="#c71925" strokeWidth="3.4" strokeLinecap="round" />
        <text x="2" y="94" fontSize="14">
          <tspan fontWeight="700">{T.clue[0]}</tspan> {T.clue[1]}
        </text>
        <text x="200" y="94" fontSize="14">
          <tspan fontWeight="700">{T.answer[0]}</tspan> {T.answer[1]}
        </text>
        <path d="M0 107H446" stroke="#d5dbe3" />
        <text x="2" y="127" fontSize="14">
          {T.picked[0]}{" "}
          <tspan fontWeight="700" fontSize="15">
            さわって
          </tspan>{" "}
          {T.picked[1]}
        </text>
      </svg>
    </>
  );
}

/** Satu soal yang salah milik siswa. Petunjuk di kalimat belum ditandai di data soal, jadi yang tampil penjelasan soalnya. */
function Review({ T, R, last, name }: { T: ExamRoomText; R: ExamReport; last: PracticeSession; name: string }) {
  const q = R.review;
  if (!q)
    return (
      <>
        <h3>{T.review}</h3>
        <p className="er-text">{R.weak.length ? <Link href={sessionHref(last)}>{T.review}</Link> : T.noWrong}</p>
      </>
    );
  const s = solved(q);
  return (
    <>
      <h3>
        {T.review} <Link href={sessionHref(last)}>{fill(T.question, { n: q.position, part: name })}</Link>
      </h3>
      <p className="er-sentence" lang="ja">
        {s.before}
        {s.mark && <mark>{s.mark}</mark>}
        {s.after}
      </p>
      <p className="er-text">
        {!s.mark && (
          <>
            <b>{T.answer[0]}</b> <span lang="ja">{s.answer}</span>{" "}
          </>
        )}
        {s.picked ? (
          <>
            {T.picked[0]} <b lang="ja">{s.picked}</b>.
          </>
        ) : (
          T.blank
        )}
      </p>
      {q.explanation && <p className="er-text is-why">{q.explanation}</p>}
    </>
  );
}
