"use client";

/**
 * Halaman penjelasan Introduce to Japanese (/course/introduce-to-japanese), docs/163, desain disetujui user 2026-12-27: tujuan program,
 * kurikulum 13 minggu, empat gerbang, satu hari belajar, dan bukunya, lalu tombol yang langsung membuka Smart Classroom.
 * Terbuka untuk umum. Semua angka dan judul hari dari curriculum-data.ts, jadi sama dengan halaman Kurikulum dan bukunya.
 */
import Link from "next/link";
import { useState } from "react";
import { CURRICULUM_PATH, DAYS, FACTS, STAGES, WEEKS, type StageId } from "@/components/about/curriculum-data";
import { CURRICULUM_TEXT } from "@/components/about/curriculum-text";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/layout/page-back";
import { useVisitor } from "@/components/portal/student-session";
import { SourceLink } from "@/components/sources/source-link";
import { INTRO_ROOM } from "@/lib/class-doors";
import { COURSE_LABEL_JFT, COURSE_LABEL_JFT_JA, PROGRAM_CRUMB, PROGRAMS_HREF } from "@/lib/course-labels";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { SMART_CLASSROOM_HREF } from "@/lib/practice-links";
import { strokesOf } from "./intro-data";
import { INTRO_EXPLAIN_TEXT } from "./intro-explain-text";
import "./intro-explain.css";

const NAME = "Introduce to Japanese";
/** Papan stasiun setiap tahap. Kalimatnya ditulis untuk halaman ini, bukan salinan buku. Artinya: `says` di intro-explain-text.ts. */
const SIGNS: Record<StageId, { kana: string; kanji: string; ja: string }> = {
  1: { kana: "ね", kanji: "根", ja: "コーヒーを ください。" },
  2: { kana: "め", kanji: "芽", ja: "インドネシアから来ました。" },
  3: { kana: "は", kanji: "葉", ja: "今日、休んでもいいですか。" },
  4: { kana: "はさき", kanji: "葉先", ja: "今日からお世話になります。" },
};
/** Huruf atau kanji di kotak setiap minggu. */
const WEEK_SIGNS = [..."あぱメ人駅友働薬歌道台様話"];
const LETTER_WEEKS = 3;
const GATE_DAYS = [15, 30, 45, 65];
const GATE_MARKS = ["文字", "A1", "A2.1", "A2.2"];
const daysOf = (stage: StageId) => {
  const weeks = WEEKS.filter((w) => w.stage === stage);
  return { a: weeks[0].from, b: weeks[weeks.length - 1].to };
};

export function IntroExplain() {
  const { locale } = useI18n();
  const T = INTRO_EXPLAIN_TEXT[locale];
  const C = CURRICULUM_TEXT[locale];
  useWidePage();
  const enter = (
    <Link href={useVisitor() === "other" ? SMART_CLASSROOM_HREF : INTRO_ROOM} className="ix-cta" data-testid="intro-enter">
      {T.enter}
    </Link>
  );
  const [stage, setStage] = useState<StageId>(1);
  const [week, setWeek] = useState(5);
  const sign = SIGNS[stage];
  const name = (s: StageId) => `${SIGNS[s].kana} ${C.stages[s]}`;
  const w = WEEKS[week - 1];
  return (
    <div className="ix" data-testid="intro-hub">
      <section className="ix-hero" aria-labelledby="ix-title">
        <div className="mcl-crumbs">
          <ClassBackButton fallback={PROGRAMS_HREF} />
          <nav aria-label="Breadcrumb" className="mcl-crumb-list">
            <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
            <span aria-hidden>›</span>
            <strong aria-current="page">{NAME}</strong>
          </nav>
        </div>
        <div className="lp-wrap ix-row">
          <div className="ix-say">
            <p className="ix-name">
              {NAME} <span lang="ja">日本語入門</span>
            </p>
            <h1 id="ix-title">
              <span>{T.title[0]} </span>
              <span>{T.title[1]}</span>
            </h1>
            <p className="ix-lead">{T.lead}</p>
            <div className="ix-go">
              {enter}
              <a href="#tujuan">{T.read}</a>
            </div>
          </div>
          <div className="ix-sign" aria-live="polite" data-testid="intro-sign">
            <div className="ix-plate">
              <div className={sign.kana.length > 1 ? "is-long" : undefined}>
                <span className="ix-kana" lang="ja">
                  {sign.kana}
                </span>
                <p>
                  <b lang="ja">{sign.kanji}</b>
                  {C.stages[stage]}, <span>{fill(T.days, daysOf(stage))}</span>
                  <br />
                  {C.stageAims[stage]}
                </p>
              </div>
              <p className="ix-band">
                <span>{stage > 1 ? `← ${name((stage - 1) as StageId)}` : T.start}</span>
                <i />
                <span>{stage < 4 ? `${name((stage + 1) as StageId)} →` : T.end}</span>
              </p>
            </div>
            <div className="ix-poster">
              <small>{T.poster}</small>
              <b lang="ja">{sign.ja}</b>
              <span>{T.says[stage - 1]}</span>
            </div>
          </div>
        </div>
        <div className="ix-town" aria-hidden />
        <div className="ix-line">
          <div className="lp-wrap">
            <div className="ix-stops" role="group" aria-label={T.pickStage}>
              {STAGES.map((s) => (
                <button key={s} type="button" aria-pressed={s === stage} className={s < stage ? "is-past" : undefined} onClick={() => setStage(s)} data-testid={`intro-stage-${s}`}>
                  <i />
                  <b lang="ja">{SIGNS[s].kana}</b>
                  <span>
                    {C.stages[s]}
                    <span>, {fill(T.days, daysOf(s))}</span>
                  </span>
                  <small>{fill(T.short, daysOf(s))}</small>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="tujuan" aria-labelledby="ix-goal">
        <div className="lp-wrap ix-why">
          <h2 id="ix-goal">{T.goalTitle}</h2>
          <div>
            {T.goal.map((x) => (
              <p key={x} className="ix-lead">
                {x}
              </p>
            ))}
          </div>
          <dl>
            {T.fit.map(([who, what], i) => (
              <div key={who}>
                <dt>{who}</dt>
                <dd>
                  {what}
                  {i === 2 && (
                    <>
                      {" "}
                      <Link href="/course/jft">{locale === "ja" ? COURSE_LABEL_JFT_JA : COURSE_LABEL_JFT}</Link>
                      {locale === "ja" ? "" : "."}
                    </>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="kurikulum" className="ix-map" aria-labelledby="ix-map">
        <div className="lp-wrap">
          <div className="ix-head">
            <h2 id="ix-map">{T.mapTitle}</h2>
            <p className="ix-lead">{T.mapLead}</p>
          </div>
          <div className="ix-stages">
            {STAGES.map((s) => (
              <div key={s}>
                <h3>{C.stages[s]}</h3>
                <p>{C.stageAims[s]}</p>
                <div className={`ix-weeks is-${s}`}>
                  {WEEKS.filter((x) => x.stage === s).map((x) => (
                    <button key={x.n} type="button" aria-pressed={x.n === week} aria-label={`${fill(C.week, { n: x.n })}, ${C.weeks[x.n - 1]}`} onClick={() => setWeek(x.n)} data-testid={`intro-week-${x.n}`}>
                      <small>{x.n}</small>
                      <span lang="ja">{WEEK_SIGNS[x.n - 1]}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="ix-week" aria-live="polite" data-testid="intro-week">
            <div>
              <h3>{fill(C.week, { n: week })}</h3>
              <p>{C.weeks[week - 1]}</p>
              <p>{w.kanji ? fill(T.newKanji, { n: w.kanji }) : week <= LETTER_WEEKS ? T.lettersOnly : T.noKanji}</p>
              {C.bookLanguage && <p>{C.bookLanguage}</p>}
            </div>
            <ol>
              {DAYS.slice(w.from - 1, w.to).map((d) => (
                <li key={d.n}>
                  <span lang="ja">{d.k}</span>
                  <b>{fill(C.day, { n: d.n })}</b>
                  <span>{d.t}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section id="capaian" className="ix-gate" aria-labelledby="ix-gate">
        <div className="lp-wrap">
          <div className="ix-head">
            <h2 id="ix-gate">{T.gateTitle}</h2>
            <p className="ix-lead">{T.gateLead}</p>
          </div>
          <ol>
            {C.gates.map(([title, what, pass], i) => (
              <li key={title}>
                <p className="ix-route">
                  <span lang="ja">{GATE_MARKS[i]}</span>
                  <small>{fill(C.day, { n: GATE_DAYS[i] })}</small>
                </p>
                <h3>{title}</h3>
                <p>{what}</p>
                <p className="ix-pass">
                  <b>{T.pass}</b>
                  {pass}
                </p>
              </li>
            ))}
          </ol>
          <p className="ix-note">{C.gatesNote}</p>
        </div>
      </section>

      <section className="ix-day" aria-labelledby="ix-day">
        <div className="lp-wrap">
          <div className="ix-head">
            <h2 id="ix-day">{T.dayTitle}</h2>
            <p className="ix-lead">{T.dayLead}</p>
          </div>
          <ol>
            {C.sessions.map(([title, what]) => (
              <li key={title}>
                <i>{T.minutes}</i>
                <h3>{title}</h3>
                <p>{what}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="buku" className="ix-book" aria-labelledby="ix-book">
        <div className="lp-wrap">
          {/* eslint-disable-next-line @next/next/no-img-element -- srcset sendiri, gambar statis dari /public */}
          <img src="/about/kurikulum-sampul-532.webp" srcSet="/about/kurikulum-sampul-532.webp 532w, /about/kurikulum-sampul.webp 1064w" sizes="340px" width={532} height={756} alt={C.coverAlt} loading="lazy" />
          <div>
            <h2 id="ix-book">{T.bookTitle}</h2>
            <p className="ix-lead">{T.book}</p>
            <dl>
              {[FACTS.days, FACTS.letters, FACTS.kanji, FACTS.days + FACTS.letters].map((n, i) => (
                <div key={T.facts[i]}>
                  <dt>{n}</dt>
                  <dd>{T.facts[i]}</dd>
                </div>
              ))}
            </dl>
            <p className="ix-lead">{T.qr}</p>
            <Link href={CURRICULUM_PATH} data-testid="intro-curriculum">
              {T.curriculum}
            </Link>
          </div>
        </div>
      </section>

      <section id="masuk" className="ix-in" aria-labelledby="ix-in">
        <div className="lp-wrap">
          <div>
            <h2 id="ix-in">{T.inTitle}</h2>
            <p className="ix-lead">{T.inLead}</p>
            <div className="ix-go">{enter}</div>
            <p className="ix-note">
              <SourceLink to="kanjivg" />
            </p>
          </div>
          <svg viewBox="0 0 109 109" role="img" aria-label={T.letter}>
            <path className="ix-guide" d="M2 2H107V107H2ZM54.5 2V107M2 54.5H107" />
            {strokesOf("あ").map((d) => (
              <path key={d} className="is-ghost" d={d} />
            ))}
            {strokesOf("あ").map((d, i) => (
              <path key={d} className={`is-stroke is-${i + 1}`} pathLength={1} d={d} />
            ))}
          </svg>
          {/* eslint-disable-next-line @next/next/no-img-element -- foto Sensei dari /public */}
          <img src="/home/sensei-welcome.webp" width={1126} height={1080} alt={T.sensei} loading="lazy" />
        </div>
      </section>
    </div>
  );
}
