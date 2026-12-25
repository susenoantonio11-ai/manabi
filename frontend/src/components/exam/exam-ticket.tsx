"use client";

/**
 * Pemilih kegiatan dan kartu ujian 受験票 (docs/120). Kartu selalu mengikuti pilihan. Tamu melihat format ujiannya, siswa melihat
 * jumlah soal yang benar-benar siap. Soal belum cukup = tombolnya mati dengan alasan tertulis.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { fill } from "@/components/course/jlpt-text";
import { COURSE_LABEL_JFT_JA, COURSE_LABEL_JLPT_JA } from "@/lib/course-labels";
import { EXAM_TYPE_JA, jlptOptionsHref, MIN_MOCK_QUESTIONS, mockPlan, SCALES, type ExamType, type Scale } from "@/lib/exam-room";
import { openPreview } from "@/lib/exam-preview";
import { practiceStartHref } from "@/lib/practice-links";
import type { Category } from "@/lib/schemas";
import type { Activity, ExamCenterText } from "./exam-center-text";
import { CLASS_EXAM_MINUTES, CLASS_EXAM_SIZES, CLASS_JA, CLASS_MASTER, countOf, EXAM_CLASSES, JFT_FULL, JFT_PART, JFT_PARTS, JFT_TARGETS, LEVELS_ASC, PAPERS, QUIZ_SIZES } from "./exam-format";
import { enterFullscreen, exitFullscreen } from "./fullscreen";
import { useExamAccess, useExamSettings, useJftPool, useMockAvailability, useQuestionPool, useStartExam, type StartRequest } from "./use-exam";

export type Ticket = { act: Activity; exam: "jlpt" | "jft"; level: number; target: number; length: Scale | "part"; part: number; cat: Category | null; size: number };
export const TICKET_TYPE: Record<ExamType, Partial<Ticket>> = { jlpt: { act: "sim", exam: "jlpt" }, jft: { act: "sim", exam: "jft" }, class: { act: "class" }, quiz: { act: "quiz" } };
const ACTS: Activity[] = ["prep", "sim", "class", "quiz"];
const JLPT_LENGTHS = [...(Object.keys(SCALES) as Scale[]), "part"] as const;
const CORNER: Record<Activity, string> = { prep: "準備", sim: "受験票", class: "受験票", quiz: "小テスト" };

type Row = { name: string; ja?: string; value: string };
type Side = { label: string; value: string };
type Plan = {
  name: string;
  ja: string;
  rows: Row[];
  note: string;
  side: [Side, Side];
  button: string;
  /** Persiapan membuka halaman, bukan ujian. */
  href?: string;
  /** Permintaan ke server. null = belum bisa dimulai. */
  start?: StartRequest | null;
  /** Ruang yang sama dengan soal contoh, hanya untuk akun official (docs/122). Belum ada selama soal nyata masih dihitung. */
  sample?: Parameters<typeof openPreview>[0];
  /** Kabar tentang jumlah soal yang siap. */
  status?: string;
};
type Props = { T: ExamCenterText; ticket: Ticket; set: (patch: Partial<Ticket>) => void; ring: () => void };

export function ExamPicker({ T, ticket, set, ring }: Props) {
  const { act, exam } = ticket;
  const byLevel = act === "class" || act === "quiz" || exam === "jlpt";
  const parts = exam === "jlpt" ? PAPERS[ticket.level].map((p) => T.part[p.key]) : T.jftPart;
  const lengths = exam === "jlpt" ? JLPT_LENGTHS : (["full", "part"] as const);
  const plan = usePlan(T, ticket);
  return (
    <section id="pilih" className="jh-panel ec-pick" aria-labelledby="ec-pick-title" data-testid="exam-pick">
      <div>
        <h2 id="ec-pick-title" className="jh-serif jh-h2">
          {T.pickTitle}
        </h2>
        <div role="group" aria-label={T.activity} className="ec-set is-acts">
          {ACTS.map((a) => (
            <button key={a} type="button" aria-pressed={a === act} onClick={() => set({ act: a, size: 1 })} data-testid={`pick-act-${a}`}>
              <b>{T.acts[a][0]}</b>
              <span>{T.acts[a][1]}</span>
            </button>
          ))}
        </div>
        {act === "prep" || act === "sim" ? (
          <Options title={T.exam} options={["jlpt", "jft"] as const} value={exam} text={(x) => x.toUpperCase()} onPick={(x) => set({ exam: x, length: "full", part: 0 })} testId="pick-exam" />
        ) : (
          <Options title={T.klass} cols={3} options={[...EXAM_CLASSES, "all"] as const} value={ticket.cat ?? "all"} text={(c) => (c === "all" ? T.all : T.cls[c])} onPick={(c) => set({ cat: c === "all" ? null : c })} testId="pick-class" />
        )}
        {byLevel ? (
          <Options title={T.level} cols={5} options={LEVELS_ASC} value={ticket.level} text={(l) => `N${l}`} onPick={(level) => set({ level, part: 0 })} testId="pick-level" />
        ) : (
          <Options title={T.target} cols={3} options={[0, 1, 2]} value={ticket.target} text={(i) => JFT_TARGETS[i]} onPick={(target) => set({ target })} testId="pick-target" />
        )}
        {act === "sim" && <Options title={T.length} cols={exam === "jlpt" ? 4 : 2} options={lengths} value={lengthOf(ticket)} text={(x) => T.lengths[x]} onPick={(length) => set({ length })} testId="pick-length" />}
        {act === "sim" && lengthOf(ticket) === "part" && <Options title={T.partPick} options={parts.map((_, i) => i)} value={partOf(ticket)} text={(i) => parts[i]} onPick={(part) => set({ part })} testId="pick-part" />}
        {(act === "class" || act === "quiz") && (
          <Options title={T.length} cols={3} options={[0, 1, 2]} value={ticket.size} text={(i) => fill(T.questionsN, { n: (act === "quiz" ? QUIZ_SIZES : CLASS_EXAM_SIZES)[i] })} onPick={(size) => set({ size })} testId="pick-size" />
        )}
        {act === "sim" && exam === "jlpt" && (
          <p className="ec-links">
            <Link href={jlptOptionsHref(ticket.level)} data-testid="exam-options">
              {T.detail}
            </Link>
          </p>
        )}
        {act === "quiz" && (
          <nav className="ec-links" aria-label={T.again}>
            {(["review", "random", "bookmark"] as const).map((m) => (
              <Link key={m} href={practiceStartHref(m)} data-testid={`exam-quick-${m}`}>
                {T.againLinks[m]}
              </Link>
            ))}
          </nav>
        )}
      </div>
      <TicketCard T={T} ticket={ticket} plan={plan} ring={ring} />
    </section>
  );
}

const lengthOf = (t: Ticket) => (t.exam === "jft" && t.length !== "part" ? "full" : t.length);
const partOf = (t: Ticket) => Math.min(t.part, (t.exam === "jlpt" ? PAPERS[t.level] : JFT_PARTS).length - 1);

function Options<V extends string | number>({ title, options, value, text, onPick, cols = 2, testId }: { title: string; options: readonly V[]; value: V; text: (v: V) => string; onPick: (v: V) => void; cols?: number; testId: string }) {
  return (
    <>
      <h3>{title}</h3>
      <div role="group" aria-label={title} className={`ec-set is-${cols}`}>
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={o === value} onClick={() => onPick(o)} data-testid={`${testId}-${o}`}>
            {text(o)}
          </button>
        ))}
      </div>
    </>
  );
}

/** Isi kartu dari pilihan dan jumlah soal nyata. */
function usePlan(T: ExamCenterText, t: Ticket): Plan {
  const { access } = useExamAccess();
  const [settings] = useExamSettings();
  const isMock = t.act === "sim" && t.exam === "jlpt";
  const isJft = t.act === "sim" && t.exam === "jft";
  const isClass = t.act === "class" || t.act === "quiz";
  const unverified = settings.unverified;
  const avail = useMockAvailability(access && isMock ? { level: t.level, include_unverified_keys: unverified } : null);
  const jft = useJftPool(access && isJft);
  const filters = { categories: t.cat ? [t.cat] : [], level: t.level, include_unverified_keys: unverified };
  const matching = useQuestionPool(access && isClass ? filters : null);

  const minutes = (n: number) => fill(T.minutes, { n });
  const text = T.ticket[t.act];
  const examName = t.exam === "jlpt" ? `JLPT N${t.level}` : "JFT";
  const loading = (x: unknown) => (!access ? undefined : x === undefined ? T.loading : x === null ? T.loadError : undefined);

  if (t.act === "prep") {
    const jlpt = t.exam === "jlpt";
    const goal = jlpt ? `N${t.level}` : JFT_TARGETS[t.target];
    return {
      name: fill(text.name, { x: jlpt ? examName : `JFT ${goal}` }),
      ja: jlpt ? COURSE_LABEL_JLPT_JA : COURSE_LABEL_JFT_JA,
      rows: EXAM_CLASSES.map((c) => ({ name: T.cls[c], ja: CLASS_JA[c], value: CLASS_MASTER[c] })),
      note: T.notePrep,
      side: [{ label: T.study, value: T.fiveClasses }, { label: jlpt ? T.lv : T.target, value: goal }],
      button: T.openPrep,
      href: jlpt ? `/course/jlpt/n${t.level}` : "/course/jft",
    };
  }

  const part = lengthOf(t) === "part";
  if (isMock) {
    const papers = part ? [PAPERS[t.level][partOf(t)]] : PAPERS[t.level];
    const scale: Scale = t.length === "part" ? "full" : t.length;
    const cats = papers.flatMap((p) => p.cats);
    const plan = avail && mockPlan(avail, cats, scale, null);
    const want = plan ? plan.rows.reduce((a, r) => a + r.target, 0) : papers.reduce((a, p) => a + Math.round(countOf(p) * SCALES[scale]), 0);
    const ready = !!plan && plan.total >= MIN_MOCK_QUESTIONS;
    // Belum bisa dimulai = kartu menampilkan format ujiannya
    const mins = papers.map((p) => ready ? (plan.rows.find((r) => r.key === p.section)?.minutes ?? 0) : Math.round(p.minutes * SCALES[scale]));
    return {
      name: fill(text.name, { x: examName }),
      ja: EXAM_TYPE_JA.jlpt,
      rows: papers.map((p, i) => ({ name: T.part[p.key], ja: p.short, value: mins[i] ? minutes(mins[i]) : fill(T.questionsN, { n: 0 }) })),
      note: `${part ? T.notePart : T.noteSim} ${T.notOfficial}`,
      side: [{ label: T.time, value: minutes(mins.reduce((a, m) => a + m, 0)) }, { label: T.count, value: fill(ready ? T.questionsN : T.about, { n: ready ? plan.total : want }) }],
      button: T.enter,
      start: ready ? { type: "jlpt", body: { level: t.level, categories: cats, scale, ai_analysis: settings.aiAnalysis, include_unverified_keys: unverified, audio_replay: "once" } } : null,
      sample: avail === undefined ? undefined : { type: "jlpt", level: t.level, title: "", cats, minutes: 0 },
      status: loading(avail) ?? (!plan ? undefined : !ready ? fill(T.tooFew, { n: plan.total }) : plan.total < want ? fill(T.fewer, { n: plan.total, m: want }) : undefined),
    };
  }
  if (isJft) {
    const at = partOf(t);
    const chosen = part ? [JFT_PARTS[at]] : JFT_PARTS;
    const goal = part ? JFT_PART : JFT_FULL;
    const cats = chosen.flatMap((p) => p.cats).filter((c) => !jft || jft.counts[c]);
    const pool = jft ? cats.reduce((a, c) => a + jft.counts[c], 0) : 0;
    const got = jft ? Math.min(goal.questions, pool) : goal.questions;
    const mins = got ? Math.max(3, Math.round((goal.minutes * got) / goal.questions)) : goal.minutes;
    return {
      name: fill(text.name, { x: examName }),
      ja: EXAM_TYPE_JA.jft,
      rows: chosen.map((p, i) => ({ name: T.jftPart[part ? at : i], ja: p.ja, value: fill(T.partN, { n: (part ? at : i) + 1 }) })),
      note: `${fill(T.noteTarget, { t: JFT_TARGETS[t.target] })} ${part ? `${T.notePart} ` : ""}${T.notOfficial}`,
      side: [{ label: part ? T.timeAbout : T.time, value: minutes(mins) }, { label: T.count, value: fill(got && jft ? T.questionsN : T.about, { n: got || goal.questions }) }],
      button: T.enter,
      start: jft && pool ? { type: "jft", pool: jft, categories: cats, count: got, minutes: mins, unverified } : null,
      sample: jft === undefined ? undefined : { type: "jft", level: 5, title: `${EXAM_TYPE_JA.jft} (${T.sampleTag})`, cats: chosen.flatMap((p) => p.cats), minutes: goal.minutes },
      status: loading(jft) ?? (!jft ? undefined : !pool ? fill(T.tooFew, { n: 0 }) : got < goal.questions ? fill(T.fewer, { n: got, m: goal.questions }) : undefined),
    };
  }
  const quiz = t.act === "quiz";
  const count = (quiz ? QUIZ_SIZES : CLASS_EXAM_SIZES)[t.size];
  const got = matching ? Math.min(count, matching) : count;
  const mins = quiz ? 0 : Math.max(3, Math.round((CLASS_EXAM_MINUTES[t.size] * got) / count));
  return {
    name: fill(text.name, { x: t.cat ? T.cls[t.cat] : T.all }),
    ja: `${quiz ? "クイズ" : "クラス試験"} ${t.cat ? CLASS_JA[t.cat] : "全科目"}`,
    rows: [[T.lv, `N${t.level}`], ...(quiz ? T.quizRows : T.classRows)].map(([name, value]) => ({ name, value })),
    note: quiz ? T.noteQuiz : T.noteClass,
    side: [{ label: T.time, value: quiz ? T.relaxed : minutes(mins) }, { label: T.count, value: fill(T.questionsN, { n: got }) }],
    button: quiz ? T.startQuiz : T.enter,
    start: matching ? { type: quiz ? "quiz" : "class", filters, count: got, minutes: mins } : null,
    sample: matching === undefined ? undefined : { type: quiz ? "quiz" : "class", level: t.level, title: `${fill(text.name, { x: t.cat ? T.cls[t.cat] : T.all })} N${t.level} (${T.sampleTag})`, cats: t.cat ? [t.cat] : [], minutes: quiz ? 0 : CLASS_EXAM_MINUTES[t.size] },
    status: loading(matching) ?? (matching === 0 ? fill(T.tooFew, { n: 0 }) : matching && matching < count ? fill(quiz ? T.fewerPlain : T.fewer, { n: matching, m: count }) : undefined),
  };
}

function TicketCard({ T, ticket, plan, ring }: { T: ExamCenterText; ticket: Ticket; plan: Plan; ring: () => void }) {
  const { user } = useAuth();
  const { access, loading, gateHref } = useExamAccess();
  const { busy, start } = useStartExam();
  const [tested, setTested] = useState(false);
  const router = useRouter();
  const sample = user?.role === "admin" ? plan.sample : undefined;
  const openSample = () => sample && router.push(openPreview(sample));
  const gate = !plan.href && !access && !loading;
  const go = async () => {
    if (!plan.start) return;
    const mock = plan.start.type === "jlpt";
    if (mock) enterFullscreen(); // harus langsung dari klik, sebelum menunggu server
    if (!(await start(plan.start)) && mock) exitFullscreen();
  };
  return (
    <div className="ec-ticket" data-testid="exam-ticket">
      <div className="ec-ticket-main">
        <div className="ec-ticket-top">
          <span lang="ja">{CORNER[ticket.act]}</span>
          <span>{T.ticket[ticket.act].corner}</span>
        </div>
        <p className="jh-serif ec-ticket-name" aria-live="polite" data-testid="ticket-name">
          {plan.name}
        </p>
        <p lang="ja">{plan.ja}</p>
        <dl>
          {[{ name: T.owner, value: user?.display_name ?? T.ownerEmpty } as Row, ...plan.rows].map((r) => (
            <div key={r.name}>
              <dt>
                {r.name} {r.ja && r.ja !== r.name && <span lang="ja">{r.ja}</span>}
              </dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
        <p className="ec-ticket-note">{plan.note}</p>
        {plan.href || gate ? (
          <Link href={plan.href ?? gateHref} className="jh-btn is-red" data-testid="setup-start">
            {plan.button} <ArrowRight aria-hidden />
          </Link>
        ) : (
          <button type="button" className="jh-btn is-red" disabled={busy || (!plan.start && !sample)} onClick={plan.start ? go : openSample} data-testid="setup-start">
            {plan.button} {busy ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRight aria-hidden />}
          </button>
        )}
        <p className="ec-ticket-status" aria-live="polite" data-testid="setup-note">
          {gate ? T.gate : plan.status}
        </p>
        {sample && !gate && (
          <p className="ec-ticket-sample">
            {plan.start ? null : `${T.sampleOpen} `}
            <button type="button" onClick={openSample} data-testid="setup-sample">
              {T.sampleSee}
            </button>
          </p>
        )}
      </div>
      <div className="ec-stub">
        <dl>
          {plan.side.map((s, i) => (
            <div key={i}>
              <dt>{s.label}</dt>
              <dd className={i ? undefined : "jh-serif"} data-testid={i ? "setup-got" : "setup-minutes"}>
                {s.value}
              </dd>
            </div>
          ))}
        </dl>
        <div className={tested ? "ec-stamp is-done" : "ec-stamp"} lang="ja" aria-hidden>
          音声
          <br />
          確認
        </div>
        <button
          type="button"
          className="ec-btn"
          onClick={() => {
            ring();
            setTested(true);
          }}
          data-testid="exam-bell-test"
        >
          {tested ? T.stampAgain : T.stamp}
        </button>
      </div>
    </div>
  );
}
