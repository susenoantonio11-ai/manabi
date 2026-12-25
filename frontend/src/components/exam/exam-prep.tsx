"use client";

/**
 * Pilihan dan kartu Persiapan 準備 di Smart Exam Room (docs/126, desain disetujui user 2026-12-25): ujian, kelas, level, dan cara
 * belajar dipilih di tempat, kartunya langsung ikut berubah. Tujuan tombolnya hanya di lib/prep-links.ts.
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChevronRight } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { PLAN_COLOR, PLAN_JA, PLAN_LENGTHS, PLANS } from "@/components/class/class-plan";
import { fill } from "@/components/course/jlpt-text";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { prepDrillHref, prepExamHref, prepLessonHref, prepMixedHref } from "@/lib/prep-links";
import type { Category } from "@/lib/schemas";
import type { ExamCenterText } from "./exam-center-text";
import { CLASS_JA, CLASS_MASTER, EXAM_CLASSES, LEVELS_ASC, PAPERS } from "./exam-format";
import { Options } from "./exam-options";
import type { Ticket } from "./exam-ticket";
import { PREP_TEXT, type PrepWay } from "./prep-text";
import { useExamAccess } from "./use-exam";
import type { Prep } from "./use-prep";

type Props = { T: ExamCenterText; ticket: Ticket; set: (patch: Partial<Ticket>) => void; prep: Prep };
type Row = { name?: string; ja?: string; value: string; valueJa?: boolean; pick?: Category; meter?: number };
const WAYS: PrepWay[] = ["lesson", "drill", "exam"];
const ROAD = [["準備", "prep"], ["クラス試験", "class"], ["模擬試験", "sim"]] as const;

export function PrepOptions({ T, ticket, set, prep }: Props) {
  const { locale } = useI18n();
  const P = PREP_TEXT[locale];
  const { exam, cat, way } = ticket;
  const { weakest } = prep;
  const [before, after] = P.suggest.split("{x}");
  const drills = cat ? P.drills[cat] : P.mixed;
  return (
    <>
      <Options title={T.exam} options={["jlpt", "jft"] as const} value={exam} text={(x) => x.toUpperCase()} onPick={(x) => set({ exam: x, length: "full", part: 0 })} testId="pick-exam" />
      <Options title={T.klass} cols={3} options={[...EXAM_CLASSES, "all"] as const} value={cat ?? "all"} text={(c) => (c === "all" ? T.all : T.cls[c])} onPick={(c) => set({ cat: c === "all" ? null : c, drill: 0 })} testId="pick-class" />
      {weakest && weakest !== cat && (
        <p className="ec-suggest" data-testid="prep-suggest">
          {before}
          <b>{T.cls[weakest]}</b>
          {after}{" "}
          <button type="button" onClick={() => set({ cat: weakest, drill: 0 })}>
            {fill(P.pick, { x: T.cls[weakest] })}
          </button>
        </p>
      )}
      {exam === "jlpt" && <Options title={T.level} cols={5} options={LEVELS_ASC} value={ticket.level} text={(l) => `N${l}`} onPick={(level) => set({ level, part: 0 })} testId="pick-level" />}
      <Options title={P.way} cols={3} options={WAYS} value={way} text={(w) => P.ways[w]} onPick={(w) => set({ way: w })} testId="pick-way" />
      {way === "lesson" && <Options title={P.minutes} cols={3} options={PLAN_LENGTHS} value={ticket.minutes} text={(n) => fill(T.minutes, { n })} onPick={(minutes) => set({ minutes })} testId="pick-minutes" />}
      {way === "drill" && exam === "jlpt" && <Options title={P.drill} cols={3} options={[0, 1, 2]} value={ticket.drill} text={(i) => drills[i][0]} onPick={(drill) => set({ drill })} testId="pick-drill" />}
    </>
  );
}

/** Isi kartu dari pilihan dan data belajar siswa. */
function usePrepCard({ T, ticket, set, prep }: Props) {
  const { locale } = useI18n();
  const { user } = useAuth();
  const { access } = useExamAccess();
  const P = PREP_TEXT[locale];
  const { exam, cat, level, way, minutes } = ticket;
  const { study, ready } = prep;
  const jft = exam === "jft";
  const E = exam.toUpperCase();
  const goal = jft ? E : `N${level}`;
  const num = (n: number) => n.toLocaleString(INTL_LOCALE[locale]);
  const at = { exam, cat: prep.cat, level, next: prep.next?.at };

  const owner: Row = { name: T.owner, value: user?.display_name ?? T.ownerEmpty };
  const own: Row[] = cat ? [owner, { name: P.klass, value: jft ? `${T.cls[cat]} JFT` : CLASS_MASTER[cat] }] : [];
  const progress = (c: Category) => {
    const s = study?.[c];
    return !s ? "" : !s.total ? P.none : fill(jft ? P.ofMeetings : P.of[c], { a: num(s.done), b: num(s.total) });
  };
  /** Semua kelas: setiap baris adalah tombol pilih kelas. */
  const classes = (value: (c: Category) => string): Row[] => EXAM_CLASSES.map((c) => ({ name: T.cls[c], ja: CLASS_JA[c], value: value(c), pick: c }));
  const card = {
    P,
    name: `${cat ? T.cls[cat] : P.all} ${goal}`,
    ja: `${cat ? CLASS_JA[cat] : "全科目"} ${goal} 対策`,
    plan: false,
    disabled: false,
    side: [
      { label: T.time, value: fill(T.minutes, { n: minutes }) },
      { label: jft ? P.exam : T.lv, value: goal },
    ],
    instead: undefined as { text: string; go: () => void } | undefined,
  };
  const start = fill(prep.weakest === prep.cat ? P.allWeak : P.allFirst, { x: T.cls[prep.cat] });
  const empty = !!cat && study?.[cat].total === 0;
  // Kelas Choukai JFT belum punya audio, jadi diarahkan ke kelas yang sudah bisa dipakai
  const noAudio = jft && empty && cat === "listening";
  const toN5 = { text: P.useN5, go: () => set({ exam: "jlpt", level: 5, cat: "listening", drill: 0 }) };
  const studyStatus = !access ? undefined : study === undefined ? P.loading : study === null ? P.loadError : noAudio ? P.noAudio : undefined;
  const studied = { disabled: empty, status: studyStatus, instead: noAudio ? toN5 : undefined };

  if (way === "lesson") {
    const s = cat && study?.[cat];
    const { next } = prep;
    const rows: Row[] = [...own];
    if (cat && s) rows.push({ name: jft ? P.finished : P.mastered, value: progress(cat), meter: s.total ? s.done / s.total : undefined });
    if (cat && s && s.total && next !== undefined) {
      const nth = next?.n && fill(jft ? P.meetingN : P.nextN[cat], { n: next.n });
      const finished = s.done >= s.total || next === null;
      if (finished || nth || next?.ja) rows.push({ name: P.next, value: finished ? P.allDone : nth || next!.ja!, valueJa: !finished && !nth });
    }
    return { ...card, ...studied, plan: true, rows: cat ? rows : classes(progress), note: cat ? (jft ? P.carriedJft : P.carried) : start, button: P.enterClass, href: prepLessonHref(at, minutes) };
  }
  if (way === "drill") {
    const [drill, what] = (cat ? P.drills[cat] : P.mixed)[ticket.drill];
    const total = cat && study?.[cat].total;
    const rows: Row[] = jft && !cat ? classes(progress) : [...(cat ? own : [owner])];
    if (!jft) rows.push({ name: drill, value: what });
    if (cat && total) rows.push({ name: P.material, value: jft ? P.materialJft : fill(P.stock[cat], { b: num(total), l: goal }) });
    if (cat || !jft) rows.push({ name: P.answers, value: P.instant });
    const mixed = !cat && !jft;
    return { ...card, ...studied, rows, note: cat ? P.drillNote : jft ? start : P.mixedNote, button: P.startDrill, href: mixed ? prepMixedHref(ticket.drill, level) : prepDrillHref(at, ticket.drill), side: [{ label: T.time, value: P.noLimit }, card.side[1]] };
  }
  const total = ready ? (cat ? (ready[cat] ?? 0) : EXAM_CLASSES.reduce((a, c) => a + (ready[c] ?? 0), 0)) : undefined;
  const none = total === 0;
  const mondai = cat && !jft ? PAPERS[level].flatMap((p) => p.mondai).filter((m) => m[2] === cat) : [];
  return {
    ...card,
    rows: cat ? [...own, ...mondai.map(([ja, n]): Row => ({ ja, value: fill(P.inExam, { n }) }))] : classes((c) => (!ready ? "" : ready[c] ? fill(P.readyN, { n: ready[c] }) : P.noQuestions)),
    note: !cat ? P.examAll : jft ? P.examNoteJft : fill(P.examNote, { x: T.cls[cat], l: goal }),
    button: fill(P.openExam, { x: E }),
    href: prepExamHref(at),
    // Akun official tetap bisa masuk, di dalamnya ada tombol soal contoh (docs/123)
    disabled: none && user?.role !== "admin",
    status: !access ? undefined : ready === undefined ? T.loading : ready === null ? P.loadErrorExam : none ? (jft && cat === "listening" ? P.noAudio : fill(P.noExam, { x: E })) : undefined,
    instead: !none ? undefined : jft && cat === "listening" ? toN5 : { text: P.useDrill, go: () => set({ way: "drill", drill: 0 }) },
    side: [{ label: P.ready, value: total ? fill(T.questionsN, { n: num(total) }) : none ? P.notYet : "…" }, card.side[1]],
  };
}

export function PrepCard(props: Props) {
  const { T, ticket, set } = props;
  const { access, loading, gateHref } = useExamAccess();
  const card = usePrepCard(props);
  const { P } = card;
  const gate = !access && !loading;
  const label: ReactNode = (
    <>
      {card.button} <ArrowRight aria-hidden />
    </>
  );
  return (
    <div className="ec-ticket" data-testid="exam-ticket">
      <div className="ec-ticket-main">
        <div className="ec-ticket-top">
          <span lang="ja">準備</span>
          <span>{T.ticket.prep.corner}</span>
        </div>
        <p className="jh-serif ec-ticket-name" aria-live="polite" data-testid="ticket-name">
          {card.name}
        </p>
        <p lang="ja">{card.ja}</p>
        <dl className="ec-prep-rows" data-testid="prep-rows">
          {card.rows.map((r) => (
            <div key={r.name ?? r.ja}>
              <dt>
                {r.name} {r.ja && r.ja !== r.name && <span lang="ja">{r.ja}</span>}
              </dt>
              <dd lang={r.valueJa ? "ja" : undefined}>
                {r.pick ? (
                  <button type="button" className="ec-row-pick" aria-label={`${fill(P.pick, { x: T.cls[r.pick] })}${r.value && `, ${r.value}`}`} onClick={() => set({ cat: r.pick, drill: 0 })} data-testid={`prep-row-${r.pick}`}>
                    {r.value} <ChevronRight aria-hidden />
                  </button>
                ) : (
                  r.value
                )}
              </dd>
              {r.meter !== undefined && (
                <dd className="ec-meter" aria-hidden>
                  <i style={{ width: `${r.meter * 100}%` }} />
                </dd>
              )}
            </div>
          ))}
        </dl>
        {card.plan && (
          <div className="ec-plan" data-testid="prep-plan">
            <b>{fill(P.plan, { n: ticket.minutes })}</b>
            <ol>
              {PLANS[ticket.minutes].map(([key, n]) => (
                <li key={key}>
                  <b style={{ background: PLAN_COLOR[key][0], color: PLAN_COLOR[key][1] }}>{n}</b>
                  <span lang="ja">{PLAN_JA[key]}</span>
                  <span>{P.steps[key]}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        <p className="ec-ticket-note">{card.note}</p>
        {!gate && card.disabled ? (
          <button type="button" className="jh-btn is-red" disabled data-testid="setup-start">
            {label}
          </button>
        ) : (
          <Link href={gate ? gateHref : card.href} className="jh-btn is-red" data-testid="setup-start">
            {label}
          </Link>
        )}
        <p className="ec-ticket-status" aria-live="polite" data-testid="setup-note">
          {gate ? T.gate : card.status}{" "}
          {!gate && card.instead && (
            <button type="button" className="ec-instead" onClick={card.instead.go} data-testid="prep-instead">
              {card.instead.text}
            </button>
          )}
        </p>
      </div>
      <div className="ec-stub is-prep">
        <dl>
          {card.side.map((s, i) => (
            <div key={i}>
              <dt>{s.label}</dt>
              <dd className={i ? undefined : "jh-serif"} data-testid={i ? "setup-got" : "setup-minutes"}>
                {s.value}
              </dd>
            </div>
          ))}
        </dl>
        <nav className="ec-road" aria-label={P.road}>
          <b>{P.road}</b>
          <ol>
            {ROAD.map(([ja, act], i) => (
              <li key={act}>
                <button type="button" aria-pressed={act === "prep"} onClick={() => set({ act, size: 1 })} data-testid={`prep-road-${act}`}>
                  <span lang="ja">{ja}</span>
                  {P.roads[i]}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </div>
  );
}
