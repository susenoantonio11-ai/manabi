"use client";

/** まとめ di akhir sesi Ruang Belajar (docs/127): hasil 20 soal dan langkah sesudahnya. Semua angkanya dari sesi ini. */
import Link from "next/link";
import type { ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { GuardNote } from "@/components/exam/exam-guard";
import { lessonHref } from "@/components/exam/result-parts";
import { examSetupHref } from "@/lib/exam-room";
import { withReturn } from "@/lib/exam-return";
import { materialPackHref } from "@/lib/flashcard-links";
import { prepPageHref } from "@/lib/prep-links";
import type { PracticeSession } from "@/lib/practice-schemas";
import { prepOf, readyAt, SESSION_SIZE, stateOf, type Room } from "./study-data";
import { spotHref, type Marked } from "./study-side";
import type { StudyText } from "./study-text";

type Props = { T: StudyText; s: PracticeSession; room: Room; name: string; words: Marked[]; onRepeat: () => void; onAlone: () => void; onMore: () => void; onBack: () => void };

export function StudyDone({ T, s, room, name, words, onRepeat, onAlone, onMore, onBack }: Props) {
  const of = (state: "alone" | "helped" | "again" | null) => s.items.filter((i) => stateOf(s, i) === state);
  const [alone, helped, again, empty] = [of("alone"), of("helped"), of("again"), of(null)];
  const jft = room.exam === "jft";
  const need = readyAt(s.items.length);

  // Pelajaran yang paling banyak memuat soal salah di sesi ini
  const lessons = new Map<string, { name: string; ids: string[] }>();
  for (const i of again) {
    const href = lessonHref(i, room.exam, room.exam === "jlpt" ? room.level : null);
    const char = new URLSearchParams(href.split("?")[1]).get("char");
    const at = lessons.get(href) ?? { name: i.grammar_ja ?? char ?? name, ids: [] };
    lessons.set(href, { ...at, ids: [...at.ids, i.question_id] });
  }
  const [lesson] = [...lessons].sort((a, b) => b[1].ids.length - a[1].ids.length);

  type Step = keyof StudyText["steps"];
  const steps: { key: Step; vars: Record<string, string | number>; to: string | (() => void) }[] = [];
  if (again.length) steps.push({ key: "again", vars: { n: again.length }, to: onRepeat });
  if (helped.length) steps.push({ key: "helped", vars: { n: helped.length }, to: onAlone });
  if (words.length) steps.push({ key: "words", vars: { n: words.length }, to: materialPackHref(words[0]) });
  if (lesson) steps.push({ key: "lesson", vars: { x: lesson[1].name, n: lesson[1].ids.length }, to: withReturn(lesson[0], spotHref(room, s.id, lesson[1].ids[0])) });
  steps.push(jft ? { key: "examJft", vars: { n: need, m: s.items.length }, to: examSetupHref("jft") } : { key: "exam", vars: { x: name, n: need, m: s.items.length }, to: examSetupHref("class", { level: room.level, category: room.all ? undefined : room.cat }) });
  // Sesi dari halaman Persiapan pulang ke analisisnya, soal berikutnya disusun di sana
  if (prepOf(s)) steps.push({ key: "prep", vars: { x: name }, to: prepPageHref({ exam: room.exam, level: room.level, cat: room.all ? null : room.cat }) });
  else steps.push({ key: "more", vars: { n: SESSION_SIZE }, to: onMore });

  const button = (to: string | (() => void), main: boolean, key: Step, label: ReactNode) => {
    const props = { className: main ? "rb-btn is-red" : "rb-btn", "data-testid": `done-${key}` };
    return typeof to === "string" ? (
      <Link href={to} {...props}>
        {label}
      </Link>
    ) : (
      <button type="button" onClick={to} {...props}>
        {label}
      </button>
    );
  };
  return (
    <section className="rb-done" data-testid="study-done">
      <GuardNote s={s} />
      <div className="rb-done-sum">
        <div className="rb-sums">
          {([["alone", alone, T.doneAlone], ["helped", helped, T.doneHelped], ["again", again, T.doneAgain]] as const).map(([state, list, label]) => (
            <div key={state} data-state={state}>
              <strong>{list.length}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <div className="rb-done-bar" aria-hidden>
          {([["alone", alone], ["helped", helped], ["again", again], ["empty", empty]] as const).map(([state, list]) => list.length > 0 && <i key={state} data-state={state} style={{ flexGrow: list.length }} />)}
        </div>
        <h2 className="jh-serif">{alone.length >= need ? (jft ? T.readyJft : T.readyTitle) : fill(jft ? T.almostJft : T.almost, { n: need - alone.length })}</h2>
        {empty.length > 0 && <p>{fill(T.notAll, { n: empty.length })}</p>}
        <button type="button" className="rb-btn" onClick={onBack} data-testid="done-back">
          {T.backToRoom}
        </button>
      </div>
      <ol>
        {steps.map(({ key, vars, to }, i) => {
          const [title, note, label] = T.steps[key];
          return (
            <li key={key}>
              <b className="jh-serif">{i + 1}</b>
              <p>
                <strong>{fill(title, vars)}</strong>
                {fill(note, vars)}
              </p>
              {button(to, i === 0, key, label)}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
