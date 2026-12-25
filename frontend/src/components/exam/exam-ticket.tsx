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
import { EXAM_TYPE_JA, MIN_MOCK_QUESTIONS, mockPlan, SCALES, type ExamType, type Scale } from "@/lib/exam-room";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { openPreview } from "@/lib/exam-preview";
import { examOptionsHref, type SetupKind } from "@/lib/exam-setup";
import { practiceStartHref } from "@/lib/practice-links";
import type { Category } from "@/lib/schemas";
import type { PlanLength } from "@/components/class/class-plan";
import type { Activity, ExamCenterText } from "./exam-center-text";
import { CLASS_EXAM_MINUTES, CLASS_EXAM_SIZES, CLASS_JA, countOf, EXAM_CLASSES, JFT_FULL, JFT_PART, JFT_PARTS, JFT_TARGETS, LEVELS_ASC, PAPERS, QUIZ_SIZES } from "./exam-format";
import { Options } from "./exam-options";
import { PrepCard, PrepOptions } from "./exam-prep";
import { enterFullscreen, exitFullscreen } from "./fullscreen";
import { useExamAccess, useExamSettings, useJftPool, useMockAvailability, useQuestionPool, useStartExam, type RoomData, type StartRequest } from "./use-exam";
import { PREP_TEXT, type PrepWay } from "./prep-text";
import { usePrep } from "./use-prep";

export type Ticket = { act: Activity; exam: "jlpt" | "jft"; level: number; target: number; length: Scale | "part"; part: number; cat: Category | null; size: number; way: PrepWay; minutes: PlanLength; drill: number };
export const TICKET_TYPE: Record<ExamType | "prep", Partial<Ticket>> = { prep: { act: "prep" }, jlpt: { act: "sim", exam: "jlpt" }, jft: { act: "sim", exam: "jft" }, class: { act: "class" }, quiz: { act: "quiz" } };
/** Kegiatan yang memakai kartu ujian. Persiapan punya kartunya sendiri (exam-prep.tsx). */
type Exam = Exclude<Activity, "prep">;
const ACTS: Activity[] = ["prep", "sim", "class", "quiz"];
const JLPT_LENGTHS = [...(Object.keys(SCALES) as Scale[]), "part"] as const;
const CORNER: Record<Exam, string> = { sim: "受験票", class: "受験票", quiz: "小テスト" };

type Row = { name: string; ja?: string; value: string };
type Side = { label: string; value: string };
type Plan = {
  name: string;
  ja: string;
  rows: Row[];
  note: string;
  side: [Side, Side];
  button: string;
  /** Permintaan ke server. null = belum bisa dimulai. */
  start?: StartRequest | null;
  /** Ruang yang sama dengan soal contoh, hanya untuk akun official (docs/123). Belum ada selama soal nyata masih dihitung. */
  sample?: Parameters<typeof openPreview>[0];
  /** Kabar tentang jumlah soal yang siap. */
  status?: string;
};
type Props = { T: ExamCenterText; ticket: Ticket; set: (patch: Partial<Ticket>) => void; ring: () => void; sessions: RoomData["sessions"] };

export function ExamPicker({ T, ticket, set, ring, sessions }: Props) {
  const { act, exam } = ticket;
  const byLevel = act === "class" || act === "quiz" || exam === "jlpt";
  const parts = exam === "jlpt" ? PAPERS[ticket.level].map((p) => T.part[p.key]) : T.jftPart;
  const lengths = exam === "jlpt" ? JLPT_LENGTHS : (["full", "part"] as const);
  const { locale } = useI18n();
  const { access } = useExamAccess();
  const plan = usePlan(T, ticket);
  const inPrep = act === "prep";
  const setup: SetupKind = act === "sim" ? exam : act;
  const prep = usePrep({ on: access && inPrep, exam, level: ticket.level, cat: ticket.cat, questions: ticket.way === "exam", sessions });
  return (
    <section id="pilih" className="jh-panel ec-pick" aria-labelledby="ec-pick-title" data-testid="exam-pick">
      <div>
        <h2 id="ec-pick-title" className="jh-serif jh-h2">
          {inPrep ? PREP_TEXT[locale].title : T.pickTitle}
        </h2>
        <div role="group" aria-label={T.activity} className="ec-set is-acts">
          {ACTS.map((a) => (
            <button key={a} type="button" aria-pressed={a === act} onClick={() => set({ act: a, size: 1 })} data-testid={`pick-act-${a}`}>
              <b>{T.acts[a][0]}</b>
              <span>{T.acts[a][1]}</span>
            </button>
          ))}
        </div>
        {inPrep ? (
          <PrepOptions T={T} ticket={ticket} set={set} prep={prep} />
        ) : act === "sim" ? (
          <Options title={T.exam} options={["jlpt", "jft"] as const} value={exam} text={(x) => x.toUpperCase()} onPick={(x) => set({ exam: x, length: "full", part: 0 })} testId="pick-exam" />
        ) : (
          <Options title={T.klass} cols={3} options={[...EXAM_CLASSES, "all"] as const} value={ticket.cat ?? "all"} text={(c) => (c === "all" ? T.all : T.cls[c])} onPick={(c) => set({ cat: c === "all" ? null : c })} testId="pick-class" />
        )}
        {inPrep ? null : byLevel ? (
          <Options title={T.level} cols={5} options={LEVELS_ASC} value={ticket.level} text={(l) => `N${l}`} onPick={(level) => set({ level, part: 0 })} testId="pick-level" />
        ) : (
          <Options title={T.target} cols={3} options={[0, 1, 2]} value={ticket.target} text={(i) => JFT_TARGETS[i]} onPick={(target) => set({ target })} testId="pick-target" />
        )}
        {act === "sim" && <Options title={T.length} cols={exam === "jlpt" ? 4 : 2} options={lengths} value={lengthOf(ticket)} text={(x) => T.lengths[x]} onPick={(length) => set({ length })} testId="pick-length" />}
        {act === "sim" && lengthOf(ticket) === "part" && <Options title={T.partPick} options={parts.map((_, i) => i)} value={partOf(ticket)} text={(i) => parts[i]} onPick={(part) => set({ part })} testId="pick-part" />}
        {(act === "class" || act === "quiz") && (
          <Options title={T.length} cols={3} options={[0, 1, 2]} value={ticket.size} text={(i) => fill(T.questionsN, { n: (act === "quiz" ? QUIZ_SIZES : CLASS_EXAM_SIZES)[i] })} onPick={(size) => set({ size })} testId="pick-size" />
        )}
        <p className="ec-links">
          <Link href={examOptionsHref(setup, { exam, level: ticket.level, category: act === "sim" ? null : ticket.cat })} data-testid="exam-options">
            {T.detail}
          </Link>
          <Link href={examOptionsHref(setup, { exam, level: ticket.level, category: act === "sim" ? null : ticket.cat, mine: true })} data-testid="exam-saved">
            {T.savedSets}
          </Link>
        </p>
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
      {plan ? <TicketCard T={T} act={plan.act} plan={plan} ring={ring} /> : <PrepCard T={T} ticket={ticket} set={set} prep={prep} />}
    </section>
  );
}

const lengthOf = (t: Ticket) => (t.exam === "jft" && t.length !== "part" ? "full" : t.length);
const partOf = (t: Ticket) => Math.min(t.part, (t.exam === "jlpt" ? PAPERS[t.level] : JFT_PARTS).length - 1);

/** Isi kartu dari pilihan dan jumlah soal nyata. */
function usePlan(T: ExamCenterText, t: Ticket): (Plan & { act: Exam }) | null {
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
  if (t.act === "prep") return null;
  const act = t.act;
  const text = T.ticket[act];
  const examName = t.exam === "jlpt" ? `JLPT N${t.level}` : "JFT";
  const loading = (x: unknown) => (!access ? undefined : x === undefined ? T.loading : x === null ? T.loadError : undefined);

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
      act,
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
      act,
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
    act,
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

function TicketCard({ T, act, plan, ring }: { T: ExamCenterText; act: Exam; plan: Plan; ring: () => void }) {
  const { user } = useAuth();
  const { access, loading, gateHref } = useExamAccess();
  const { busy, start } = useStartExam();
  const [tested, setTested] = useState(false);
  const router = useRouter();
  const sample = user?.role === "admin" ? plan.sample : undefined;
  const openSample = () => sample && router.push(openPreview(sample));
  const gate = !access && !loading;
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
          <span lang="ja">{CORNER[act]}</span>
          <span>{T.ticket[act].corner}</span>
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
        {gate ? (
          <Link href={gateHref} className="jh-btn is-red" data-testid="setup-start">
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
