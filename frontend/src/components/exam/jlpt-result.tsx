"use client";

/** Hasil Simulasi JLPT (docs/125): perkiraan nilai, lembar jawaban semua kertas, pelajaran untuk jawaban yang salah, dan waktu per kertas. */
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { isPreviewId } from "@/lib/exam-preview";
import { examOptionsHref } from "@/lib/exam-setup";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { PracticeSession } from "@/lib/practice-schemas";
import { PAPERS } from "./exam-format";
import { useFullView } from "./full-view";
import { useReading } from "./jlpt-tools";
import { PreviewNotice } from "./preview-notice";
import { AidedNote } from "./room-aids";
import { ResultAnalysis } from "./result-analysis";
import { isWrong, LessonCards, OpenedQuestion, roomClass, useOpened } from "./result-parts";
import { mondaiBlocks, PadLegend, PadRows, RoomHead, tagged } from "./room-parts";
import { ROOM_TEXT } from "./room-text";
import { useStartExam } from "./use-exam";

const minutes = (seconds: number) => Math.round(seconds / 60);

/** Nama pendek setiap kertas, selalu bahasa Jepang. */
export const paperNames = (s: PracticeSession) => s.timer?.sections.map((x) => (s.level && PAPERS[s.level]?.find((p) => p.section === x.key)?.short) || x.title) ?? [];

export function JlptResult({ s, onUpdate }: { s: PracticeSession; onUpdate: (s: PracticeSession) => void }) {
  const { t, locale } = useI18n();
  const T = ROOM_TEXT[locale];
  const [reading, setReading] = useReading();
  const view = useFullView();
  const { busy, start } = useStartExam();
  const [paper, setPaper] = useState(0);
  const opened = useOpened(s.items);
  const est = s.estimated_result?.version === 2 ? s.estimated_result : null;
  const level = s.level ?? 0;
  const names = paperNames(s);
  const sections = s.timer?.sections ?? [];

  const papers = sections.map((x, i) => {
    const items = s.items.filter((q) => q.section === x.key);
    const blocks = mondaiBlocks(items, (q) => (!isWrong(q) ? undefined : q.recovered ? "green" : "yellow"));
    return { ja: names[i], items, blocks, rows: tagged(blocks), right: items.filter((q) => q.answer?.is_correct).length, used: minutes(x.used_s), limit: minutes(x.limit_s) };
  });
  const rowOf = (id: string | undefined) => {
    for (const p of papers) for (const b of p.blocks) for (const r of b.rows) if (r.item.question_id === id) return { p, b, r };
  };
  const tagOf = new Map(papers.flatMap((p) => p.rows.map((r) => [r.item.question_id, r.tag] as const)));
  const left = s.items.filter((x) => isWrong(x) && !x.recovered);
  const retry = (ids: string[]) => void start({ type: "retry", ids: ids.slice(0, 100) });
  const now = rowOf(opened.item?.question_id);
  const tight = papers.find((p) => p.used >= p.limit);
  const verdict = est?.verdict ?? "undetermined";
  const pass = est?.pass_total ?? 0;
  const total = est?.total_estimate ?? 0;
  const said = verdict === "undetermined" ? "判定できません" : verdict === "pass" ? "合格ラインを超えました" : total < pass ? `合格ラインまで${pass - total}点` : "基準点に届かない部分があります";

  return (
    <div className={roomClass(view.on, !!opened.item?.passage_ja)} data-size={reading.size} data-testid="jlpt-simulation">
      <RoomHead T={T} title={fill(T.result, { x: fill(T.sim, { n: level }) })} ja="日本語能力試験　模擬試験" crumbs={[[examOptionsHref("jlpt", { level }), t("jlptSim.setupTitle")]]} here={T.simResult}>
        <PreviewNotice id={s.id} />
      </RoomHead>
      <AidedNote s={s} />
      {s.status === "abandoned" ? (
        <p className="rx-said" role="status">
          {T.stopped}
        </p>
      ) : (
        est && (
          <section className="rx-score is-sim" data-testid="mock-result">
            <div>
              <h2 lang="ja">判定の目安</h2>
              <strong className="jh-serif">
                {total}
                <small> / {est.total_max}</small>
              </strong>
              <p lang="ja" className="rx-verdict" data-testid="verdict" data-verdict={verdict}>
                {said}
              </p>
            </div>
            <div>
              <ul className="rx-bars">
                {est.sections.map((x) => {
                  const max = x.max ?? est.max_per_section;
                  return (
                    <li key={x.key ?? x.section}>
                      <span lang="ja">{x.section.replace("（文字・語彙・文法）", "")}</span>
                      <strong>{x.tested ? `${x.scaled_estimate}/${max}` : T.notTested}</strong>
                      <i aria-hidden>
                        <b style={{ width: `${((x.scaled_estimate ?? 0) / max) * 100}%` }} />
                        {x.tested && <em style={{ left: `${((x.min ?? 0) / max) * 100}%` }} />}
                      </i>
                    </li>
                  );
                })}
              </ul>
              <p>
                {verdict === "undetermined" ? T.noVerdict : fill(T.barNote, { l: level, p: pass })} {t("jlptSim.resultNote")}
              </p>
              <p className="rx-actions">
                {left.length > 0 && !isPreviewId(s.id) && (
                  <button type="button" className="rx-btn is-red" disabled={busy} onClick={() => retry(left.map((x) => x.question_id))} data-testid="result-retry">
                    {fill(T.redo, { n: left.length })} {busy && <Loader2 className="animate-spin" aria-hidden />}
                  </button>
                )}
                <Link href="/exam#pilih" className="rx-btn">
                  {T.another}
                </Link>
              </p>
            </div>
          </section>
        )
      )}

      <section className="rx-sheet is-papers is-result" data-testid="answer-pad" aria-label={T.sheet}>
        <div className="rx-sheet-top">
          <h2 lang="ja">解答用紙</h2>
          <b>
            {fill(T.papersN, { a: s.correct_count ?? 0, b: s.items.length })}. {T.press}
          </b>
        </div>
        {papers.length > 1 && (
          <div className="rx-tabs" role="group" aria-label={T.parts}>
            {papers.map((p, i) => (
              <button key={p.ja} type="button" aria-pressed={i === paper} onClick={() => setPaper(i)} data-testid={`paper-tab-${i}`}>
                <b lang="ja">{p.ja}</b> {p.right}/{p.items.length}
              </button>
            ))}
          </div>
        )}
        <div className="rx-sheets">
          {papers.map((p, i) => (
            <div key={p.ja} className={[i === paper && "is-open", p.items.length > 45 && "is-long"].filter(Boolean).join(" ")}>
              <h3 lang="ja">
                {p.ja}
                <b>
                  {p.right}/{p.items.length}
                </b>
              </h3>
              <PadRows T={T} blocks={p.blocks} current={opened.item?.question_id} onOpen={opened.open} />
            </div>
          ))}
        </div>
        <PadLegend T={T} items={["wrong", "recovered"]} />
      </section>

      <OpenedQuestion T={T} s={s} items={s.items} opened={opened} view={view} reading={reading} onReading={setReading} label={now?.b.ja ?? ""} note={now ? fill(T.of, { a: now.r.no, b: now.r.item.category === "listening" ? now.b.rows.length : now.p.items.length }) : ""} no={tagOf.get(opened.item?.question_id ?? "") ?? ""} busy={busy} onRetry={retry} />

      <div className="rx-cards is-result" data-testid="result-lessons">
        <LessonCards T={T} s={s} tagOf={(x) => tagOf.get(x.question_id) ?? ""} onDeeper={opened.open} />
        <section data-testid="paper-time">
          <h2 className="jh-serif">{T.paperTime}</h2>
          <dl>
            {papers.map((p) => (
              <div key={p.ja}>
                <dt lang="ja">{p.ja}</dt>
                <dd>{fill(T.usedOf, { a: p.used, b: p.limit })}</dd>
              </div>
            ))}
          </dl>
          {tight && <p>{fill(T.ranOut, { x: tight.ja })}</p>}
        </section>
      </div>
      {est && s.status !== "abandoned" && <ResultAnalysis T={T} s={s} tagOf={(x) => tagOf.get(x.question_id) ?? ""} onUpdate={onUpdate} />}
    </div>
  );
}
