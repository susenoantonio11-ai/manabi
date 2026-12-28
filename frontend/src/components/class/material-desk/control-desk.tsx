"use client";

/** Kendali semua materi (docs/131): yang menunggu admin, persediaan soal siswa per level dan kelas, lalu daftar lengkapnya. */
import { useEffect, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { studioListSchema, type StudioItem } from "@/lib/content-studio-schemas";
import { QUIZ_URL, quizListSchema, shelfSchema, type QuizExam, type QuizSummary, type Shelf } from "@/lib/quizzes";
import type { Category } from "@/lib/schemas";
import type { DeskText } from "./desk-text";
import { MeaningSection } from "./meaning-desk";
import { Head, Notice } from "./parts";
import { PackSection } from "./pack-section";
import { ReportSection } from "./report-section";
import { TipSection } from "./tip-desk";
import { WhySection } from "./why-desk";

const CATS: Category[] = ["kanji", "vocabulary", "grammar", "reading", "listening"];
const CAT_JA: Record<Category, string> = { kanji: "漢字", vocabulary: "語彙", grammar: "文法", reading: "読解", listening: "聴解" };
const STAGES = ["todo", "working", "review", "ready", "live", "off"] as const;
type Stage = (typeof STAGES)[number];
type Row = { id: string; quiz: boolean; title: string; sub: string; stage: Stage; failed: boolean; at: string };

const ofItem = (x: StudioItem): Stage => ({ uploaded: "todo", failed: "todo", processing: "working", needs_review: "review", ready_to_publish: "ready", published: "live", unpublished: "off", archived: "off" } as const)[x.stage];
const ofQuiz = (x: QuizSummary): Stage => (x.status === "writing" ? "working" : x.status === "published" ? (x.published < x.total ? "review" : "live") : x.status === "withdrawn" ? "off" : x.total && x.checked === x.total ? "ready" : "review");

export function ControlDesk({ T, onItem, onQuiz, onFill, onWhy, onTips, onMeaning, shown }: { T: DeskText; onMeaning: () => void; /** ?stage=, dari Ruang kendali. */ shown: string | null; onWhy: () => void; onTips: () => void; onItem: (id: string) => void; onQuiz: (id: string) => void; onFill: (exam: QuizExam, level: number, cat: Category) => void }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [failed, setFailed] = useState(false);
  const [stage, setStage] = useState<Stage | null>(STAGES.find((s) => s === shown) ?? null);
  const [q, setQ] = useState("");
  useEffect(() => {
    let alive = true;
    Promise.all([api("/content-studio/items", studioListSchema), api(QUIZ_URL, quizListSchema), api(`${QUIZ_URL}/shelf`, shelfSchema)])
      .then(([m, z, s]) => {
        if (!alive) return;
        setShelf(s);
        setRows(
          [
            ...m.items.map((x) => ({ id: x.id, quiz: false, title: x.title, sub: [x.jlpt_level && `N${x.jlpt_level}`, x.folder_path, x.question_count && fill(T.nQuestions, { n: x.question_count })].filter(Boolean).join(", "), stage: ofItem(x), failed: x.stage === "failed", at: x.updated_at })),
            ...z.map((x) => ({ id: x.id, quiz: true, title: x.title, sub: `${T.quizTag}, ${x.exam.toUpperCase()} N${x.jlpt_level}, ${T.cls[x.category]}, ${fill(T.nQuestions, { n: x.total })}`, stage: ofQuiz(x), failed: x.status === "failed", at: x.updated_at })),
          ].sort((a, b) => b.at.localeCompare(a.at)),
        );
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [T]);
  if (failed) return <Notice tone="warn" text={T.failed} />;
  if (!rows || !shelf) return <p className="t-em">{T.loading}</p>;

  const open = (r: Row) => (r.quiz ? onQuiz(r.id) : onItem(r.id));
  const waiting = rows.filter((r) => r.stage === "todo" || r.stage === "review" || r.stage === "ready");
  const word = q.trim().toLowerCase();
  const list = rows.filter((r) => (!stage || r.stage === stage) && (!word || `${r.title} ${r.sub}`.toLowerCase().includes(word)));
  const row = (r: Row) => (
    <li key={r.id}>
      <button type="button" onClick={() => open(r)}>
        <b>{r.title}</b>
        <span>{r.sub}</span>
      </button>
      <em className={`t-stage is-${r.stage}`}>{T.stages[r.stage]}</em>
      <button type="button" className="t-kc" onClick={() => open(r)}>
        {T.next[r.failed ? "failed" : r.stage]}
      </button>
    </li>
  );
  const count = (exam: QuizExam, level: number | null, cat: Category) => shelf.filter((s) => s.exam === exam && s.category === cat && (exam === "jft" || s.level === level)).reduce((n, s) => n + s.questions, 0);
  const lost = shelf.filter((s) => s.exam === "jlpt" && s.level === null).reduce((n, s) => n + s.questions, 0);
  const lines: { exam: QuizExam; level: number; name: string }[] = [...[5, 4, 3, 2, 1].map((n) => ({ exam: "jlpt" as const, level: n, name: `N${n}` })), { exam: "jft", level: 4, name: "JFT" }];

  return (
    <div className="t-ctl" data-testid="control-desk">
      <div className="t-cl">
        <ReportSection />
        <section id="menunggu" className="t-sc">
          <Head title={T.waiting} note={waiting.length ? fill(T.waitingN, { n: waiting.length }) : T.waitingNone} />
          {!!waiting.length && (
            <ul className="t-rows" data-testid="control-waiting">
              {waiting.slice(0, 5).map(row)}
            </ul>
          )}
        </section>
        <section id="daftar" className="t-sc">
          <Head title={T.list}>
            <input type="search" className="t-find" aria-label={T.search} placeholder={T.search} value={q} onChange={(e) => setQ(e.target.value)} data-testid="control-search" />
          </Head>
          <div className="t-sf" role="group" aria-label={T.show}>
            <button type="button" aria-pressed={!stage} onClick={() => setStage(null)}>
              {T.allStages} <b>{rows.length}</b>
            </button>
            {STAGES.map((s) => (
              <button key={s} type="button" aria-pressed={stage === s} onClick={() => setStage(s)} data-testid={`control-stage-${s}`}>
                {T.stages[s]} <b>{rows.filter((r) => r.stage === s).length}</b>
              </button>
            ))}
          </div>
          {list.length ? (
            <ul className="t-rows mnb-scroll" data-testid="control-list">
              {list.map(row)}
            </ul>
          ) : (
            <p className="t-em">{T.noItems}</p>
          )}
        </section>
      </div>
      <div className="t-cr">
        <section id="stok" className="t-sc">
          <Head title={T.shelf} note={T.shelfSub} />
          <table className="t-shelf" data-testid="control-shelf">
            <thead>
              <tr>
                <td />
                {CATS.map((c) => (
                  <th key={c} scope="col">
                    <span lang="ja">{CAT_JA[c]}</span>
                    <small>{T.cls[c]}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.name}>
                  <th scope="row">{l.name}</th>
                  {CATS.map((c) => {
                    const n = count(l.exam, l.level, c);
                    return (
                      <td key={c}>
                        <button type="button" className={n ? (n < 20 ? "is-few" : "is-full") : "is-none"} aria-label={`${fill(T.shelfFill, { x: `${l.name} ${T.cls[c]}` })}, ${fill(T.nQuestions, { n })}`} onClick={() => onFill(l.exam, l.level, c)} data-testid={`shelf-${l.name}-${c}`}>
                          {n}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {!!lost && <p className="t-kt">{fill(T.noLevelRow, { n: lost })}</p>}
        </section>
        <PackSection />
        <WhySection T={T} onOpen={onWhy} />
        <TipSection T={T} onOpen={onTips} />
        <MeaningSection T={T} onOpen={onMeaning} />
      </div>
    </div>
  );
}
