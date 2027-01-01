"use client";

/** Lima halaman persiapan ujian di panel kiri (docs/226). Semuanya mengikuti ujian dan pengaturan yang sedang dipilih. */
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { examSamplesHref } from "@/lib/exam-room";
import { practiceStartHref } from "@/lib/practice-links";
import { prepPageHref } from "@/lib/prep-links";
import { facts, Unfinished, type RoomProps } from "./parts";
import { Head } from "./settings";
import { JA } from "./virtual-text";

export function Info({ V, desk, data }: Pick<RoomProps, "V" | "desk" | "data">) {
  const n = desk.view.at === "info" ? desk.view.n : 0;
  const { T, S, face, rules, run, kind, act } = desk;
  const { guard } = rules;
  const R = V.rulesList;
  const list = [
    face.minutes === null ? R.noClock : R.clock,
    kind === "jlpt" && R.paper,
    rules.audio === "once" ? R.once : R.many,
    rules.aids.length ? R.help : R.noHelp,
    R[rules.reveal],
    R.saved,
    guard.on ? R.guard : R.guardOff,
    guard.on && guard.limit > 0 && guard.after === "submit" && fill(R.submit, { n: guard.limit }),
    guard.on && V.honest,
    R.practice,
  ].filter((x): x is string => !!x);
  const links = [
    ...(act === "prep" ? [{ href: prepPageHref(desk.at), text: V.links.analysis, id: "exam-prep-analysis" }] : []),
    { href: "/exam?tab=results", text: V.links.results, id: "exam-tab-results" },
    { href: examSamplesHref(), text: V.links.samples, id: "exam-tab-samples" },
    { href: "/exam?tab=settings", text: V.links.settings, id: "exam-tab-settings" },
  ];
  return (
    <div className="vs" data-testid="room-info" data-page={n}>
      <Head V={V} desk={desk} title={V.info[n]} ja={JA.info[n]} />
      {n === 0 && (
        <>
          <p className="vs-lead">
            <b>{face.name}</b>
            <span lang="ja">{face.ja}</span>
          </p>
          <dl className="vs-facts">
            {facts(V, desk).map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
          <p className="a-kt">{act === "prep" ? T.acts.prep[1] : kind === "jlpt" ? S.noteJlpt : kind === "jft" ? S.noteJft : kind === "class" ? S.noteClass : S.noteQuiz}</p>
          <Unfinished desk={desk} data={data} />
          <nav className="vs-links" aria-label={T.tools}>
            {links.map((l) => (
              <Link key={l.id} href={l.href} data-testid={l.id}>
                {l.text} <ChevronRight aria-hidden />
              </Link>
            ))}
          </nav>
          <h3>{V.quick}</h3>
          <nav className="vs-links" aria-label={V.quick}>
            {(["review", "random", "bookmark"] as const).map((m) => (
              <Link key={m} href={practiceStartHref(m)} data-testid={`exam-quick-${m}`}>
                {T.againLinks[m]} <ChevronRight aria-hidden />
              </Link>
            ))}
          </nav>
        </>
      )}
      {n === 1 && (
        <ul className="vs-list">
          {list.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
      {n === 2 && (
        <>
          <p className="vs-lead">
            <b>{face.name}</b>
          </p>
          <dl className="vs-comp" data-testid={act === "prep" ? "prep-rows" : "ticket-rows"}>
            {face.rows.map((r) => (
              <div key={r.ja ?? r.name}>
                <dt>
                  {r.name || r.ja} {r.name && r.ja && r.ja !== r.name && <span lang="ja">{r.ja}</span>}
                </dt>
                <dd>{r.value}</dd>
              </div>
            ))}
          </dl>
          {run.resuming && !run.chosen && <p className="a-kt">{S.setGone}</p>}
        </>
      )}
      {n === 3 && (
        <ol className="vs-list is-steps">
          {V.steps.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      )}
      {n === 4 && (
        <ul className="vs-list">
          {V.needs.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
