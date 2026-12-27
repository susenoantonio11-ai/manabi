"use client";

/**
 * Lembar jawaban 解答用紙 di atas kertas bertitik, dan jalan pulang untuk tiap jawaban yang salah (docs/120): nomor kuning, kenapa
 * salah, pelajaran, kuis ulang, lalu nomornya menjadi hijau. Kertasnya menampilkan satu 問題 saja (user 2026-12-27 19:33 WIB). Isinya simulasi JLPT terakhir siswa per level. Belum ada satu pun =
 * contoh N3 yang ditandai contoh, dan kuis ulangnya bisa dicoba langsung di halaman ini.
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { TYPE_JA } from "@/components/landing/exam-room-data";
import { withReturn } from "@/lib/exam-return";
import { isFinished, sessionHref } from "@/lib/exam-room";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";
import type { Category } from "@/lib/schemas";
import type { ExamCenterText } from "./exam-center-text";
import { CLASS_JA, CLASS_MASTER, countOf, LEVELS_ASC, PAPERS, SAMPLE_LEVEL, SAMPLE_MISSES, type Paper } from "./exam-format";
import { GOUKAKU_DOTS } from "./goukaku";
import { lessonPage } from "./result-parts";
import { useExamSession, useStartExam, type RoomData } from "./use-exam";

type Miss = {
  id: string;
  cat: Category;
  mondai: number;
  no: number;
  stem: string;
  target: string | null;
  picked: string | null;
  correct: string;
  why: string | null;
  lesson: string;
  href: string;
  back: boolean;
  /** Tidak ada di contoh: kuis ulangnya dijawab di tempat. */
  question?: string;
};
/** Satu baris nomor. picked dan answer mulai dari 1, 0 = kosong. */
type Row = { no: number | "例"; options: number; picked: number; answer: number; miss?: Miss };
type Block = { ja: string; rows: Row[] };
type Sheet = { paper: Paper; total: number; blocks: Block[] };

/** Isian contoh yang tetap sama di setiap tampilan. */
const filler = (a: number, b: number, c: number, options: number) => {
  let x = (a * 73 + b * 179 + c * 283) >>> 0;
  x = Math.imul(x ^ (x >>> 7), 2654435761) >>> 0;
  return 1 + ((x >>> 16) % options);
};

/** Format satu level. sample = terisi dengan contoh jawaban, kosong untuk level yang belum ada hasilnya. */
function formatSheets(level: number, sample: Miss[] | null): Sheet[] {
  return PAPERS[level].map((paper, p) => {
    const listening = paper.key === "listening";
    let last = 0;
    const blocks = paper.mondai.map(([ja, count, , options = 4], q): Block => {
      const first = listening ? 1 : last + 1;
      last += count;
      const numbers: Row["no"][] = [...(listening ? (["例"] as const) : []), ...Array.from({ length: count }, (_, i) => first + i)];
      return {
        ja,
        rows: numbers.map((no): Row => {
          const fixed = no === "例" ? 0 : no;
          const at = sample && fixed ? SAMPLE_MISSES.findIndex((m) => m.paper === p && m.mondai === q && m.no === no) : -1;
          if (at >= 0) return { no, options, picked: SAMPLE_MISSES[at].picked, answer: SAMPLE_MISSES[at].key, miss: sample![at] };
          const answer = filler(p + 1, q + 2, fixed + 1, options);
          return { no, options, picked: sample || no === "例" ? answer : 0, answer };
        }),
      };
    });
    return { paper, total: countOf(paper), blocks };
  });
}

/** Lembar dari simulasi siswa: kertas mengikuti kategori soal, 問題 mengikuti tipe soalnya. */
function realSheets(T: ExamCenterText, s: PracticeSession, level: number): Sheet[] {
  return PAPERS[level]
    .map((paper): Sheet => {
      const items = s.items.filter((i) => paper.cats.includes(i.category));
      const groups = new Map<string, SessionItem[]>();
      for (const i of items) {
        const ja = (i.question_type && TYPE_JA[i.question_type]) || CLASS_JA[i.category];
        groups.set(ja, [...(groups.get(ja) ?? []), i]);
      }
      let last = 0;
      const blocks = [...groups].map(([ja, list], q): Block => {
        if (paper.key === "listening") last = 0;
        return { ja, rows: list.map((i) => realRow(T, i, level, q, ++last)) };
      });
      return { paper, total: items.length, blocks };
    })
    .filter((x) => x.total);
}

function realRow(T: ExamCenterText, i: SessionItem, level: number, mondai: number, no: number): Row {
  const at = (id: string | null | undefined) => i.options.findIndex((o) => o.id === id);
  const picked = at(i.answer?.selected_option_id);
  const answer = at(i.answer?.correct_option_id);
  const row = { no, options: Math.max(i.options.length, 3), picked: picked + 1, answer: answer + 1 };
  if (i.answer?.is_correct || answer < 0) return row;
  return {
    ...row,
    miss: {
      id: i.question_id,
      question: i.question_id,
      cat: i.category,
      mondai: mondai + 1,
      no,
      stem: i.stem_ja,
      target: i.target_text,
      picked: i.options[picked]?.text_ja ?? null,
      correct: i.options[answer].text_ja,
      why: i.explanation,
      lesson: fill(T.lessonFor, { x: T.cls[i.category], l: `N${level}` }),
      href: lessonPage(i.category, "jlpt", level),
      back: i.recovered,
    },
  };
}

export function ExamSheet({ T, data, signedIn }: { T: ExamCenterText; data: RoomData; signedIn: boolean }) {
  const latest = useMemo(() => {
    const by = new Map<number, string>();
    const at = (s: { submitted_at: string | null; started_at: string }) => s.submitted_at ?? s.started_at;
    for (const s of [...(data.sessions ?? [])].filter((x) => x.mode === "mock" && x.level && isFinished(x)).sort((a, b) => at(b).localeCompare(at(a)))) if (!by.has(s.level!)) by.set(s.level!, s.id);
    return by;
  }, [data.sessions]);
  const [asked, setLevel] = useState<number | null>(null);
  const [paperAt, setPaper] = useState<number | null>(null);
  const [mondaiAt, setMondai] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  /** Nomor contoh yang sudah dijawab benar lewat kuis ulang di halaman ini. */
  const [solved, setSolved] = useState<string[]>([]);
  const { busy, start } = useStartExam();

  const level = asked ?? [...latest.keys()][0] ?? SAMPLE_LEVEL;
  const id = latest.get(level) ?? null;
  const session = useExamSession(id);
  const waiting = (signedIn && data.sessions === undefined) || (!!id && session === undefined);
  const isSample = !waiting && !latest.size && level === SAMPLE_LEVEL;

  const sheets = useMemo(() => {
    if (session) return realSheets(T, session, level);
    if (!isSample) return formatSheets(level, null);
    return formatSheets(
      level,
      SAMPLE_MISSES.map((m, i) => ({
        id: `sample-${i}`,
        cat: m.cat,
        mondai: m.mondai + 1,
        no: m.no,
        stem: m.stem,
        target: null,
        picked: m.pickedText,
        correct: m.keyText,
        why: T.misses[i][0],
        lesson: T.misses[i][1],
        href: lessonPage(m.cat, "jlpt", SAMPLE_LEVEL),
        back: !!m.back || solved.includes(`sample-${i}`),
      })),
    );
  }, [T, session, level, isSample, solved]);

  const filled = !!session || isSample;
  const misses = sheets.map((s) => s.blocks.flatMap((b) => b.rows.flatMap((r) => r.miss ?? [])));
  const all = misses.flat();
  const left = all.filter((m) => !m.back);
  const total = sheets.reduce((a, s) => a + s.total, 0);
  // Kertas pertama yang masih punya jawaban salah dibuka lebih dulu
  const shown = Math.min(paperAt ?? Math.max(0, misses.findIndex((m) => m.some((x) => !x.back))), Math.max(0, sheets.length - 1));
  const sheet = sheets[shown];
  const pick = (list: Miss[]) => list.find((m) => m.id === open) ?? list.find((m) => !m.back) ?? list[0];
  // 問題 yang dibuka: pilihan siswa, atau yang masih punya jawaban salah
  const at = mondaiAt ?? (pick(misses[shown] ?? [])?.mondai ?? 1) - 1;
  const block = sheet?.blocks[at];
  const missesOf = (b: Block) => b.rows.flatMap((r) => r.miss ?? []);
  const miss = block && pick(missesOf(block));
  const retry = (ids: string[]) => start({ type: "retry", ids: ids.slice(0, 100) });

  return (
    <section id="hasil" className="smr ec ec-answer" aria-labelledby="ec-hasil">
      <div className="lp-wrap">
        <div className="ec-hd">
          <h2 id="ec-hasil">{T.sheetTitle}</h2>
          <p className="smr-lead">{T.sheetBody}</p>
        </div>
        <div className={filled ? "ec-answer-row" : undefined}>
          <div className="ec-sheet" data-testid="exam-sheet" data-sample={isSample}>
            <div className="ec-sheet-top">
              <div>
                <h3 lang="ja">解答用紙</h3>
                <p aria-live="polite" data-testid="sheet-score">
                  <b>{waiting ? T.loading : filled ? fill(T.sheetScore, { l: `N${level}`, a: total - all.length, b: total }) : fill(T.sheetFormat, { l: `N${level}`, n: total })}</b>
                  <br />
                  {!waiting && (filled ? T.sheetLegend : fill(T.sheetEmpty, { l: `N${level}` }))}
                </p>
                <div role="group" aria-label={T.sheetLevel} className="ec-tabs is-5">
                  {LEVELS_ASC.map((l) => (
                    <button
                      key={l}
                      type="button"
                      aria-pressed={l === level}
                      onClick={() => {
                        setLevel(l);
                        setPaper(null);
                        setMondai(null);
                        setOpen(null);
                      }}
                      data-testid={`sheet-level-${l}`}
                    >
                      N{l}
                    </button>
                  ))}
                </div>
              </div>
              <svg viewBox="100 80 760 390" role="img" aria-label={T.goukaku}>
                <path d={GOUKAKU_DOTS} />
              </svg>
            </div>
            <div role="group" aria-label={T.sheetPapers} className={`ec-sheet-papers is-${sheets.length}`}>
              {sheets.map((s, i) => (
                <button key={s.paper.key} type="button" aria-pressed={i === shown} onClick={() => (setPaper(i), setMondai(null))} data-testid={`sheet-paper-${i}`}>
                  <span lang="ja">{s.paper.ja}</span>
                  <b>{filled ? `${s.total - misses[i].length}/${s.total}` : fill(T.questionsN, { n: s.total })}</b>
                </button>
              ))}
            </div>
            {block && (
              <div className="ec-sheet-body">
                <div role="group" aria-label={T.sheetParts} className="ec-parts">
                  <span lang="ja">問題</span>
                  {sheet.blocks.map((b, q) => {
                    const wrong = missesOf(b);
                    return (
                      <button key={b.ja} type="button" aria-pressed={q === at} aria-label={`問題${q + 1} ${b.ja}`} className={!wrong.length ? undefined : wrong.some((m) => !m.back) ? "is-wrong" : "is-back"} onClick={() => setMondai(q)} data-testid={`sheet-part-${q}`}>
                        {q + 1}
                      </button>
                    );
                  })}
                </div>
                <div className="ec-block">
                  <h4 lang="ja">
                    <b>問題{at + 1}</b> <span>{block.ja}</span>
                  </h4>
                  <div className="ec-rows">
                    {block.rows.map((r) => (
                      <NumberRow key={r.no} T={T} row={r} mondai={at + 1} on={!!r.miss && r.miss.id === miss?.id} onPick={setOpen} />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
          {filled && (
            <div className="ec-way">
              <div className="ec-home">
                <p aria-live="polite" data-testid="sheet-home">
                  <b>{!all.length ? T.perfect : left.length ? fill(T.home, { a: all.length - left.length, b: all.length }) : T.homeAll}</b>
                </p>
                {!isSample && left.length > 0 && (
                  <button type="button" className="jh-btn is-line" disabled={busy} onClick={() => retry(left.map((m) => m.question!))} data-testid="sheet-retry-all">
                    {fill(T.retryAll, { n: left.length })}
                  </button>
                )}
              </div>
              {miss && (
                <Path
                  key={miss.id}
                  T={T}
                  miss={miss}
                  busy={busy}
                  resultHref={session ? sessionHref(session) : null}
                  onRetry={miss.question ? () => retry([miss.question!]) : null}
                  onSolved={() => {
                    setOpen(miss.id);
                    setSolved((x) => [...x, miss.id]);
                  }}
                />
              )}
              {!miss && all.length > 0 && <p className="ec-perfect">{T.partPerfect}</p>}
            </div>
          )}
        </div>
        <p className="jh-source">
          {isSample && <b data-testid="sheet-sample">{T.sheetSample} </b>}
          {T.sheetNote}
        </p>
      </div>
    </section>
  );
}

function NumberRow({ T, row, mondai, on, onPick }: { T: ExamCenterText; row: Row; mondai: number; on: boolean; onPick: (id: string) => void }) {
  const { miss } = row;
  const bubbles = Array.from({ length: row.options }, (_, i) => i + 1).map((n) => (
    <i key={n} className={n === row.picked ? "is-mine" : miss && n === row.answer ? "is-key" : undefined}>
      {n}
    </i>
  ));
  const cells = (
    <>
      <span lang="ja">{row.no}</span>
      {bubbles}
    </>
  );
  if (!miss) return <div className="ec-no">{cells}</div>;
  return (
    <button type="button" className={miss.back ? "ec-no is-back" : "ec-no"} aria-pressed={on} aria-label={fill(miss.back ? T.sheetNoBack : T.sheetNo, { q: `問題${mondai}`, n: row.no })} onClick={() => onPick(miss.id)} data-testid="sheet-miss">
      {cells}
    </button>
  );
}

/** Garis dari nomor yang ditekan sampai cap 合格. */
function Path({ T, miss, busy, resultHref, onRetry, onSolved }: { T: ExamCenterText; miss: Miss; busy: boolean; resultHref: string | null; /** null = contoh, dijawab di tempat. */ onRetry: (() => void) | null; onSolved: () => void }) {
  const [trying, setTrying] = useState(false);
  const [wrong, setWrong] = useState(false);
  const cut = miss.target ? miss.stem.indexOf(miss.target) : -1;
  const where = fill(T.where, { q: `問題${miss.mondai}`, n: miss.no });
  return (
    <div className={miss.back ? "ec-path is-back" : "ec-path"} data-testid="sheet-path">
      <div className="ec-path-q">
        <p className="ec-path-no">
          <span aria-hidden>{miss.no}</span>
          <b>{where}</b> {T.cls[miss.cat]}
        </p>
        <p className="ec-path-stem" lang="ja">
          {cut < 0 ? (
            miss.stem
          ) : (
            <>
              {miss.stem.slice(0, cut)}
              <u>{miss.target}</u>
              {miss.stem.slice(cut + miss.target!.length)}
            </>
          )}
        </p>
        <dl>
          <div>
            <dt>{T.yours}</dt>
            <dd>{miss.picked ? <span lang="ja">{miss.picked}</span> : T.unanswered}</dd>
          </div>
          <div className="is-key">
            <dt>{T.correct}</dt>
            <dd lang="ja">{miss.correct}</dd>
          </div>
        </dl>
        {resultHref && (
          <p className="ec-links">
            <Link href={resultHref}>{T.openResult}</Link>
          </p>
        )}
      </div>
      <ol aria-label={T.path}>
        <li>
          <span className="ec-node" aria-hidden />
          <p>
            <b>{T.why}</b>
            <br />
            {miss.why ?? T.noWhy}
          </p>
        </li>
        <li>
          <span className="ec-node" aria-hidden />
          <p>
            <b>{fill(T.learn, { x: CLASS_MASTER[miss.cat] })}</b>
            <br />
            {miss.lesson}
          </p>
          <Link href={withReturn(miss.href, "/exam")} className="ec-btn is-dark" data-testid="path-lesson">
            {T.openLesson} <ArrowRight aria-hidden />
          </Link>
        </li>
        <li>
          <span className="ec-node" aria-hidden />
          <p aria-live="polite">
            <b>{T.retry}</b>
            <br />
            {miss.back ? T.retryDone : wrong ? T.notYet : T.retryBody}
          </p>
          {!miss.back && !trying && (
            <button type="button" className="ec-btn" disabled={busy} onClick={onRetry ?? (() => setTrying(true))} data-testid="path-retry">
              {T.retryGo} {busy && <Loader2 className="animate-spin" aria-hidden />}
            </button>
          )}
          {!miss.back && trying && (
            <div className="ec-try">
              {[miss.picked ?? "", miss.correct].map((o) => (
                <button key={o} type="button" className="ec-btn" lang="ja" onClick={() => (o === miss.correct ? onSolved() : setWrong(true))} data-testid={o === miss.correct ? "path-right" : "path-wrong"}>
                  {o}
                </button>
              ))}
            </div>
          )}
        </li>
        <li>
          <span className="ec-node is-goal" lang="ja" aria-hidden>
            合格
          </span>
          <p aria-live="polite" data-testid="path-end">
            <b>{T.arrive}</b> {miss.back && <Check aria-hidden />}
            <br />
            {miss.back ? T.arriveDone : T.arriveBody}
          </p>
        </li>
      </ol>
    </div>
  );
}
