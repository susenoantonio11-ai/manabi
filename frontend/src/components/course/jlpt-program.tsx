"use client";

/**
 * Persiapan & Simulasi Ujian JLPT (/course/jlpt), docs/209, desain disetujui user 2026-12-30: buku ujian di bagian atas, susunan ujian
 * per kertas dan 問題, dua syarat lulus yang bisa dicoba, urutan belajar yang hanya menautkan ke kelas yang sudah ada, aturan simulasi
 * dengan hasil simulasi terakhir milik siswa, lalu tujuan belajar. Susunan dari exam-format.ts, teks di jlpt-text.ts.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { z } from "zod";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import { CLASS_JA, CLASS_MASTER, LEVELS_ASC, PAPERS, countOf } from "@/components/exam/exam-format";
import "@/components/intro/intro-explain.css";
import "@/components/grammar/grammar-explain.css";
import { ClassBackButton } from "@/components/layout/page-back";
import { api } from "@/lib/api";
import { COURSE_LABEL_JLPT, PROGRAM_CRUMB, PROGRAMS_HREF } from "@/lib/course-labels";
import { examSetupHref, sessionHref, sessionScore } from "@/lib/exam-room";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import type { PracticeSession, SessionBrief } from "@/lib/practice-schemas";
import { prepClassHref, prepStartHref } from "@/lib/prep-links";
import { JlptExamBook } from "./jlpt-exam-book";
import { JLPT_TEXT, fill, type JlptCategory, type JlptGoal, type JlptScore, type JlptText } from "./jlpt-text";
import { scoreOf, useLastSession } from "./use-last-session";
import "./jft-program.css";
import "./jlpt-program.css";

const N = (level: number) => `N${level}`;
/** Urutan belajar: kata dulu, mendengar terakhir. */
const ORDER: JlptCategory[] = ["vocabulary", "kanji", "grammar", "reading", "listening"];
/** Nilai lulus dari 180. Sama dengan PASS_TOTAL di backend/app/services/mock_blueprint.py. */
const PASS_TOTAL: Record<number, number> = { 5: 80, 4: 90, 3: 95, 2: 90, 1: 100 };
/** Bagian nilai: N5 dan N4 dua bagian, N3 sampai N1 tiga bagian. */
const SCORES = (level: number): { key: JlptScore; max: number; min: number }[] =>
  level > 3
    ? [{ key: "language", max: 120, min: 38 }, { key: "listening", max: 60, min: 19 }]
    : [{ key: "words", max: 60, min: 19 }, { key: "reading", max: 60, min: 19 }, { key: "listening", max: 60, min: 19 }];
const LONGEST = Math.max(...LEVELS_ASC.map((l) => PAPERS[l].reduce((a, p) => a + p.minutes, 0)));
const minutesOf = (level: number) => PAPERS[level].reduce((a, p) => a + p.minutes, 0);
const questionsOf = (level: number, cat?: JlptCategory) => PAPERS[level].reduce((a, p) => a + p.mondai.reduce((b, m) => b + (!cat || m[2] === cat ? m[1] : 0), 0), 0);
/** Hanya level target yang dibaca dari GET /jlpt/overview. */
const targetSchema = z.object({ level: z.number().int().min(1).max(5) });
const isMock = (s: SessionBrief) => s.mode === "mock" && !!s.estimated_result?.level;

export function JlptProgram() {
  const { locale } = useI18n();
  const T = JLPT_TEXT[locale];
  useWidePage();
  const [picked, setPicked] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const last = useLastSession(isMock);
  useEffect(() => {
    let alive = true;
    // Level awal = level target siswa. Gagal dimuat = N5, pilihan siswa tetap berlaku
    api("/jlpt/overview", targetSchema).then((d) => alive && setTarget(d.level)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const level = picked ?? target ?? 5;
  const pick = <Levels T={T} level={level} pick={setPicked} />;
  return (
    <div className="ix gx jp jl" data-testid="jlpt-hub" data-level={level}>
      <section className="gx-hero" aria-labelledby="jl-title">
        <div className="mcl-crumbs">
          <ClassBackButton fallback={PROGRAMS_HREF} />
          <nav aria-label="Breadcrumb" className="mcl-crumb-list">
            <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
            <span aria-hidden>›</span>
            <strong aria-current="page">{COURSE_LABEL_JLPT}</strong>
          </nav>
        </div>
        <div className="lp-wrap gx-row">
          <div className="gx-say">
            <p className="ix-name">{COURSE_LABEL_JLPT} <span lang="ja">試験対策</span></p>
            <h1 id="jl-title"><span>{T.title[0]} </span><span>{T.title[1]}</span></h1>
            <p className="ix-lead">{T.lead}</p>
            <div className="ix-go">
              <a href="#urutan" className="ix-cta" data-testid="jlpt-start">{T.start}</a>
              <a href="#simulasi" data-testid="jlpt-see">{T.see}</a>
            </div>
          </div>
          <JlptExamBook T={T} />
        </div>
      </section>
      <Papers T={T} level={level} pick={pick} />
      <Pass T={T} level={level} />
      <Order T={T} level={level} pick={pick} />
      <Simulation T={T} level={level} last={last} />
      <Goal T={T} level={level} />
    </div>
  );
}

function Levels({ T, level, pick }: { T: JlptText; level: number; pick: (l: number) => void }) {
  return (
    <div className="jl-lv" role="group" aria-label={T.levels}>
      {LEVELS_ASC.map((l) => <button key={l} type="button" aria-pressed={l === level} onClick={() => pick(l)} data-testid={`jlpt-level-${l}`}>{N(l)}</button>)}
    </div>
  );
}

function Papers({ T, level, pick }: { T: JlptText; level: number; pick: React.ReactNode }) {
  const papers = PAPERS[level];
  const [open, setOpen] = useState(0);
  const cur = Math.min(open, papers.length - 1);
  const total = minutesOf(level);
  return (
    <section id="susunan" className="jl-sus" aria-labelledby="jl-sus" data-testid="jlpt-papers">
      <div className="lp-wrap">
        <div className="jl-hd">
          <div>
            <h2 id="jl-sus">{fill(T.paperTitle, { level: N(level), n: total })}</h2>
            <p className="ix-lead">{T.paperLead}</p>
          </div>
          {pick}
        </div>
        <div className="jl-time" style={{ width: `${(total / LONGEST) * 100}%` }} aria-hidden>
          {papers.map((p) => <span key={p.key} style={{ flexGrow: p.minutes }}><b>{fill(T.minutes, { n: p.minutes })}</b></span>)}
        </div>
        <div className="jl-tabs" role="group" aria-label={T.paperGroup}>
          {papers.map((p, i) => (
            <button key={p.key} type="button" aria-pressed={i === cur} onClick={() => setOpen(i)}>
              <b lang="ja">{p.short}</b>{fill(T.minutes, { n: p.minutes })}
            </button>
          ))}
        </div>
        <div className={papers.length === 2 ? "jl-papers is-two" : "jl-papers"}>
          {papers.map((p, i) => (
            <div key={p.key} className={`${p.key === "language" ? "is-wide" : ""} ${i === cur ? "is-open" : ""}`} data-testid={`jlpt-paper-${p.key}`}>
              <h3 lang="ja">{p.short}</h3>
              <p>{fill(T.paperSum, { name: T.paper[p.key], n: countOf(p), m: p.minutes })}</p>
              <ol>
                {p.mondai.map(([name, n]) => (
                  <li key={name}>
                    <div><b lang="ja" translate="no">{name}</b><span>{p.key === "listening" && name === "統合理解" ? T.longTalk : T.mondai[name]}</span></div>
                    <i>{fill(T.count, { n })}</i>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
        <p className="ix-note">{T.paperNote}</p>
      </div>
    </section>
  );
}

/** Nilai awal: totalnya cukup, tetapi satu bagian di bawah batas. */
const START: Record<number, number[]> = { 2: [80, 17], 3: [45, 18, 42] };

function Pass({ T, level }: { T: JlptText; level: number }) {
  const parts = SCORES(level);
  const [values, setValues] = useState(START);
  const mine = values[parts.length];
  const total = mine.reduce((a, b) => a + b, 0);
  const need = PASS_TOTAL[level];
  const low = parts.filter((p, i) => mine[i] < p.min).map((p) => T.score[p.key]).join(T.and);
  const enough = total >= need;
  const pass = enough && !low;
  const set = (i: number, v: number) => setValues((x) => ({ ...x, [parts.length]: x[parts.length].map((old, k) => (k === i ? v : old)) }));
  return (
    <section id="lulus" className="jl-pass" aria-labelledby="jl-pass" data-testid="jlpt-pass">
      <div className="lp-wrap">
        <div>
          <h2 id="jl-pass">{T.passTitle}</h2>
          {T.passLead.map((x) => <p key={x} className="ix-lead">{x}</p>)}
        </div>
        <div className="jl-calc">
          {parts.map((p, i) => (
            <div key={p.key} className="jl-slide">
              <label htmlFor={`jl-score-${p.key}`}>{T.score[p.key]}<small>{fill(T.least, p)}</small></label>
              <div>
                <i style={{ left: `calc(8px + (100% - 16px) * ${p.min / p.max})` }} />
                <input type="range" id={`jl-score-${p.key}`} min={0} max={p.max} value={mine[i]} onChange={(e) => set(i, Number(e.target.value))} data-testid={`jlpt-score-${p.key}`} />
              </div>
              <output htmlFor={`jl-score-${p.key}`}>{mine[i]}</output>
            </div>
          ))}
          <div className="jl-total">
            <p>{T.total}<small>{fill(T.least, { min: need, max: 180 })}</small></p>
            <div aria-hidden><i style={{ width: `${(total / 180) * 100}%` }} /><i className="is-line" style={{ left: `${(need / 180) * 100}%` }} /></div>
            <b data-testid="jlpt-total">{total}</b>
          </div>
          <div className="jl-verdict" aria-live="polite" data-testid="jlpt-verdict">
            <b className={pass ? "is-pass" : ""}>{pass ? T.passed : T.failed}</b>
            <p>{pass ? T.allGood : fill(enough ? T.totalOk : low ? T.bothLow : T.totalLow, { n: need - total, parts: low })}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Order({ T, level, pick }: { T: JlptText; level: number; pick: React.ReactNode }) {
  const at = { exam: "jlpt" as const, level, cat: null };
  const all = questionsOf(level);
  return (
    <section id="urutan" className="jl-order" aria-labelledby="jl-order" data-testid="jlpt-order">
      <div className="lp-wrap">
        <div className="jl-hd">
          <div>
            <h2 id="jl-order">{fill(T.orderTitle, { level: N(level) })}</h2>
            <p className="ix-lead">{T.orderLead}</p>
          </div>
          {pick}
        </div>
        <ol>
          {ORDER.map((cat) => (
            <li key={cat}>
              <span className="jl-k" lang="ja" aria-hidden>{CLASS_JA[cat]}</span>
              <h3>{T.cat[cat]}<small>{CLASS_MASTER[cat]}</small></h3>
              <p className="jl-why">{T.why[cat]}</p>
              <p className="jl-n"><b>{questionsOf(level, cat)}</b> {fill(T.of, { n: all })}</p>
              <p className="jl-to">
                <Link href={prepClassHref(at, cat)} data-testid={`jlpt-class-${cat}`}>{T.study}</Link>
                <Link href={prepStartHref({ ...at, cat })} data-testid={`jlpt-drill-${cat}`}>{fill(T.drill, { level: N(level) })}</Link>
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Persentase contoh, hanya tampil bila siswa belum punya simulasi JLPT dan selalu ditandai "Contoh hasil". Urutannya sama dengan ORDER. */
const EXAMPLE = [76, 71, 64, 44, 61];

function Simulation({ T, level, last }: { T: JlptText; level: number; last: PracticeSession | null | undefined }) {
  const { locale } = useI18n();
  const score = last && sessionScore(last);
  const mine = Boolean(last && score);
  // Langkah sesudah hasil mengikuti level simulasi itu, bukan level yang sedang dipilih
  const lv = (mine && last?.estimated_result?.level) || level;
  const rows = ORDER.map((cat, i) => ({ cat, pct: mine ? (scoreOf(last, [cat])?.pct ?? null) : EXAMPLE[i] }));
  const weak = rows.filter((r) => r.pct !== null).sort((a, b) => a.pct! - b.pct!)[0] ?? rows[0];
  const perfect = weak.pct === 100;
  const vars = { level: N(lv), part: T.cat[weak.cat] };
  const steps = [
    ...(last && score && !perfect ? [{ text: T.review, href: sessionHref(last) }] : []),
    { text: fill(T.drillPart, { ...vars, part: vars.part.toLowerCase() }), href: prepStartHref({ exam: "jlpt", level: lv, cat: weak.cat }) },
    { text: fill(mine ? T.again : T.first, vars), href: examSetupHref("jlpt", { level: lv }) },
  ];
  return (
    <section id="simulasi" className="jp-sim" aria-labelledby="jl-sim">
      <div className="lp-wrap">
        <div>
          <h2 id="jl-sim">{fill(T.simTitle, { level: N(level) })}</h2>
          <p className="ix-lead">{fill(T.simLead, { n: questionsOf(level), m: minutesOf(level) })}</p>
          <ol className="jp-rules">{T.rules.map(([rule, tip]) => <li key={rule}><b>{rule}</b> {tip}</li>)}</ol>
          <div className="ix-go">
            <Link href={examSetupHref("jlpt", { level })} className="ix-cta" data-testid="jlpt-exam">{fill(T.simGo, { level: N(level) })}</Link>
            <Link href={prepStartHref({ exam: "jlpt", level, cat: null })} data-testid="jlpt-prep">{T.simPrep}</Link>
          </div>
        </div>
        <div className="jp-result" aria-busy={last === undefined} data-testid="jlpt-result">
          {last === undefined ? null : (
            <>
              {last && score ? (
                <p className="jp-latest" data-testid="jlpt-score">
                  <b>{fill(T.latest, { level: N(lv), date: new Date(last.submitted_at ?? last.started_at).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" }) })}</b> {score.value} / {score.max}
                </p>
              ) : (
                <p className="jp-tag" data-testid="jlpt-example">{T.example}</p>
              )}
              <h3>{T.resultTitle}</h3>
              <div className="jp-bars">
                {rows.map((r) => (
                  <div key={r.cat} className={r === weak && !perfect ? "is-low" : ""} data-testid={`jlpt-bar-${r.cat}`}>
                    <span><b lang="ja">{CLASS_JA[r.cat]}</b><small>{r.pct === null ? T.untested : T.cat[r.cat]}</small></span>
                    <span className="jp-bar" aria-hidden><i style={{ width: `${r.pct ?? 0}%` }} /></span>
                    <b>{r.pct === null ? "–" : `${r.pct}%`}</b>
                  </div>
                ))}
              </div>
              <div className="jp-next" data-testid="jlpt-steps">
                <p>{perfect ? <><b>{T.perfect}</b> {T.keep}</> : <><b>{fill(T.weakest, vars)}</b> {T.from}</>}</p>
                <ol>{steps.map((s, i) => <li key={s.href}><i>{i + 1}</i><Link href={s.href}>{s.text}</Link></li>)}</ol>
              </div>
              <p className="ix-note">{T.scaleNote}</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

const GOALS: JlptGoal[] = ["work", "study", "live", "culture"];
const GOAL_KEY = "manabi.jlpt.goal";

/** Tujuan disimpan di perangkat. */
function Goal({ T, level }: { T: JlptText; level: number }) {
  const [goal, setGoal] = useState<JlptGoal>("work");
  useEffect(() => {
    try {
      const saved = GOALS.find((g) => g === window.localStorage.getItem(GOAL_KEY));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- penyimpanan perangkat baru bisa dibaca setelah tampil
      if (saved) setGoal(saved);
    } catch {
      // penyimpanan diblokir: pilihan berlaku sampai halaman ditutup
    }
  }, []);
  const choose = (g: JlptGoal) => {
    setGoal(g);
    try {
      window.localStorage.setItem(GOAL_KEY, g);
    } catch {
      // abaikan
    }
  };
  return (
    <section id="tujuan" className="gx-in jp-in" aria-labelledby="jl-in" data-testid="jlpt-goal">
      <div className="lp-wrap">
        <div>
          <h2 id="jl-in">{T.goalTitle}</h2>
          <p className="ix-lead">{T.goalBody}</p>
          <div className="jp-work" role="group" aria-label={T.goalGroup}>
            {GOALS.map((g) => <button key={g} type="button" aria-pressed={g === goal} onClick={() => choose(g)} data-testid={`jlpt-goal-${g}`}>{T.goals[g]}</button>)}
          </div>
        </div>
        <div className="jp-say" aria-live="polite">
          <p data-testid="jlpt-promise">{fill(T.sentence[goal], { level: N(level) })}</p>
          <div className="ix-go"><Link href={prepStartHref({ exam: "jlpt", level, cat: null })} className="ix-cta">{fill(T.goalGo, { level: N(level) })}</Link></div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- foto Sensei dari /public */}
        <img src="/home/sensei-welcome.webp" width={1126} height={1080} alt="Manabi Sensei" loading="lazy" />
      </div>
    </section>
  );
}
