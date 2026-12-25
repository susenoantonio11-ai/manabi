"use client";

/**
 * Jadwal mingguan dari tanggal ujian (docs/120). Tiga masa: sampai 8 minggu, sampai 3 minggu, dan menjelang ujian. Dua kemampuan
 * terlemah siswa mendapat hari tambahan berwarna kuning. Belum ada jawaban = contoh yang ditandai.
 */
import Link from "next/link";
import { useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import type { Category } from "@/lib/schemas";
import type { ExamCenterText } from "./exam-center-text";
import { CLASS_JA, EXAM_CLASSES } from "./exam-format";
import type { Ticket } from "./exam-ticket";
import type { RoomData } from "./use-exam";

const DAY = 864e5;
type Task = keyof ExamCenterText["task"];
const TASK_JA: Record<Task, string> = { quiz: "小テスト", again: "復習", class: "クラス", part: "一部", half: "模試", full: "模試", rest: "休み" };
const TASK_TONE: Partial<Record<Task, string>> = { class: "is-blue", part: "is-blue", half: "is-navy", full: "is-navy", rest: "is-rest" };
/** w = terlemah, x = terlemah kedua, a b c = sisanya, - = tanpa pelajaran. Senin sampai Minggu. */
const LESSONS = ["abwxwc-", "wcxbwx-", "wxbcx--"];
const TASKS: Task[][] = [
  ["quiz", "quiz", "quiz", "quiz", "quiz", "class", "rest"],
  ["quiz", "again", "quiz", "again", "quiz", "class", "half"],
  ["again", "again", "part", "again", "part", "rest", "full"],
];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** Minggu pertama Juli atau Desember berikutnya, jadwal JLPT yang biasa. Hanya contoh tanggal. */
function usualDate(today: Date) {
  for (const [year, month] of [[0, 6], [0, 11], [1, 6]].map(([y, m]) => [today.getFullYear() + y, m])) {
    const first = new Date(year, month, 1);
    const day = addDays(first, (7 - first.getDay()) % 7);
    if (day > today) return day;
  }
  return addDays(today, 180);
}

export function ExamGoal({ T, ticket, planner }: { T: ExamCenterText; ticket: Ticket; planner: RoomData["planner"] }) {
  const { locale } = useI18n();
  const [picked, setPicked] = useState<string | null>(null);
  const [asked, setAsked] = useState<number | null>(null);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const planned = planner?.plan?.ends_on && planner.plan.ends_on > iso(today) ? planner.plan.ends_on : null;
  const value = picked ?? planned ?? iso(usualDate(today));
  const exam = new Date(`${value}T00:00:00`);
  const valid = !Number.isNaN(exam.getTime()) && exam >= today;
  const days = valid ? Math.round((exam.getTime() - today.getTime()) / DAY) : 0;

  const marks = [today, addDays(exam, -56), addDays(exam, -21), exam];
  const phases = [0, 1, 2].map((i) => ({ from: marks[i] < today ? today : marks[i], to: i === 2 ? exam : addDays(marks[i + 1], -1), ok: valid && (marks[i + 1] > today || (i === 2 && days === 0)) }));
  const at = asked !== null && phases[asked].ok ? asked : Math.max(0, phases.findIndex((p) => p.ok));
  const date = (d: Date, year = false) => d.toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "short", ...(year && { year: "numeric" }) });

  const measured = (planner?.summary.accuracy ?? []).filter((a) => a.accuracy_pct !== null).sort((a, b) => a.accuracy_pct! - b.accuracy_pct!).map((a) => a.category as Category);
  const [w, x] = [...new Set<Category>([...measured, "grammar", "listening"])];
  const [a, b, c] = EXAM_CLASSES.filter((k) => k !== w && k !== x);
  const lesson: Record<string, Category | undefined> = { w, x, a, b, c };
  const monday = new Date(2024, 0, 1);
  const week = [...LESSONS[at]].map((code, i) => ({
    day: addDays(monday, i).toLocaleDateString(INTL_LOCALE[locale], { weekday: "long" }),
    cat: lesson[code],
    extra: (code === "w" || code === "x") && LESSONS[at].indexOf(code) < i,
    task: TASKS[at][i],
  }));
  const name = ticket.exam === "jft" ? "JFT" : `JLPT N${ticket.level}`;
  const save = new URLSearchParams({ tab: "buat", ...(ticket.exam === "jlpt" && { level: String(ticket.level) }), ...(valid && { exam: value }) });

  return (
    <section id="tujuan" className="jh-panel ec-goal" aria-labelledby="ec-goal-title" data-testid="exam-goal">
      <div className="ec-goal-top">
        <h2 id="ec-goal-title" className="jh-serif jh-h2 is-big">
          {T.goalTitle}
        </h2>
        <div>
          <label htmlFor="ec-date">
            {fill(T.goalDate, { x: name })} {!picked && !planned && T.goalSample}
          </label>
          <input
            id="ec-date"
            type="date"
            value={value}
            min={iso(today)}
            onChange={(e) => {
              setPicked(e.target.value);
              setAsked(null);
            }}
            data-testid="goal-date"
          />
          <p aria-live="polite" data-testid="goal-left">
            {valid ? fill(T.goalLeft, { d: days, w: Math.floor(days / 7) }) : T.goalBad}
          </p>
        </div>
      </div>
      <div className="ec-goal-card">
        <div role="group" aria-label={T.phase} className="ec-tabs is-3">
          {phases.map((p, i) => (
            <button key={i} type="button" aria-pressed={p.ok && i === at} disabled={!p.ok} onClick={() => setAsked(i)} data-testid={`goal-phase-${i}`}>
              <span>{T.phases[i]}</span>
              <small>{p.ok ? fill(T.phaseRange, { a: date(p.from), b: date(p.to, true) }) : T.phasePast}</small>
            </button>
          ))}
        </div>
        <p aria-live="polite">{T.phaseNote[at]}</p>
        <ul className="ec-week">
          {week.map((d) => (
            <li key={d.day}>
              <b>{d.day}</b>
              <div className={d.extra ? "is-extra" : d.cat ? undefined : "is-rest"}>
                <span lang="ja">{d.cat ? CLASS_JA[d.cat] : TASK_JA.rest}</span>
                {locale !== "ja" && <small>{d.cat ? T.cls[d.cat] : T.noLesson}</small>}
              </div>
              <div className={TASK_TONE[d.task]}>
                <span lang="ja">{TASK_JA[d.task]}</span>
                <small>{T.task[d.task]}</small>
              </div>
            </li>
          ))}
        </ul>
        <div className="ec-goal-foot">
          <p>
            <i aria-hidden /> {measured.length ? T.weakOwn : T.weakSample}
          </p>
          <Link href={`/planner?${save}`} className="jh-btn is-black" data-testid="goal-save">
            {T.savePlan}
          </Link>
        </div>
      </div>
    </section>
  );
}
