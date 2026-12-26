"use client";

/** Tinjau soal hasil impor langsung di Tambah Materi (docs/131): alur dan aturannya tetap /imports/candidates. */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import type { StudioDetail } from "@/lib/content-studio-schemas";
import { approveOutSchema, candidateListSchema, candidateSchema, type Candidate, type CandidateData } from "@/lib/import-schemas";
import type { DeskText } from "./desk-text";
import { Head, Notice, message, type NoticeData } from "./parts";
import { QuestionCard } from "./question-card";

const PAGE = 10;
/** Job ekstraksi terbaru tiap berkas, sama dengan yang dihitung server sebagai "perlu ditinjau". */
export function reviewJobs(item: StudioDetail) {
  const last = new Map<string, StudioDetail["jobs"][number]>();
  for (const j of item.jobs) if (j.kind === "extraction" && (last.get(j.file_id)?.created_at ?? "") < j.created_at) last.set(j.file_id, j);
  return [...last.values()];
}
/** Jawabannya pasti: dipilih guru, atau tertulis di berkas aslinya. Saran AI belum pasti. */
const sure = (c: Candidate) => !!c.data?.correct_position && (c.data.answer_confirmed || c.answer_source === "document");
const ready = (c: Candidate) => sure(c) && !c.duplicate_question_id;

export function ReviewList({ T, item, onChanged }: { T: DeskText; item: StudioDetail; onChanged: () => void }) {
  const jobs = reviewJobs(item).filter((j) => j.pending_review > 0);
  const key = jobs.map((j) => j.id).join(",");
  const [list, setList] = useState<Candidate[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<NoticeData | null>(null);
  const [shown, setShown] = useState(PAGE);
  const alive = useRef(true);

  const load = useCallback(() => {
    if (!key) return;
    Promise.all(key.split(",").map((id) => api(`/imports/jobs/${id}/candidates`, candidateListSchema)))
      .then((all) => {
        if (!alive.current) return;
        setFailed(false);
        setList(all.flatMap((x) => x.items).filter((c) => c.review_status === "pending"));
      })
      .catch(() => alive.current && setFailed(true));
  }, [key]);
  useEffect(() => {
    alive.current = true;
    load();
    return () => {
      alive.current = false;
    };
  }, [load]);

  async function run(id: string, work: () => Promise<void>) {
    setBusy(id);
    setNote(null);
    try {
      await work();
      return true;
    } catch (err) {
      setNote({ tone: "warn", text: message(err, T.notSaved) });
      return false;
    } finally {
      setBusy(null);
    }
  }
  const save = (c: Candidate, data: CandidateData) =>
    run(c.id, async () => {
      const out = await api(`/imports/candidates/${c.id}`, candidateSchema, { method: "PATCH", body: data });
      setList((l) => l && l.map((x) => (x.id === c.id ? out : x)));
    });
  const approve = (ids: string[], id: string) =>
    run(id, async () => {
      let skipped: { id: string; reason: string }[] = [];
      for (let i = 0; i < ids.length; i += 200) {
        const out = await api("/imports/candidates/approve", approveOutSchema, { method: "POST", body: { ids: ids.slice(i, i + 200) } });
        skipped = skipped.concat(out.skipped);
      }
      const left = new Set(skipped.map((x) => x.id));
      setList((l) => l && l.filter((x) => !ids.includes(x.id) || left.has(x.id)));
      if (skipped.length) setNote({ tone: "warn", text: fill(T.skipped, { n: skipped.length }), list: [...new Set(skipped.map((x) => x.reason))] });
      onChanged();
    });
  const reject = (id: string) =>
    run(id, async () => {
      await api("/imports/candidates/reject", null, { method: "POST", body: { ids: [id] } });
      setList((l) => l && l.filter((x) => x.id !== id));
      onChanged();
    });

  if (!key) return null;
  const good = (list ?? []).filter(ready);
  return (
    <section className="t-sc" id="am-review" data-testid="am-review">
      <Head title={T.review} note={T.reviewSub}>
        <Link href={`/import/jobs/${jobs[0].id}`} className="t-ln" data-testid="am-full-review">
          {T.fullReview}
        </Link>
      </Head>
      {failed ? (
        <Notice tone="warn" text={T.failed} />
      ) : !list ? (
        <p className="t-em">{T.loading}</p>
      ) : (
        <>
          <div className="t-bar">
            <button type="button" className="t-kc is-hi" disabled={!good.length || !!busy} onClick={() => approve(good.map((c) => c.id), "all")} data-testid="am-approve-ready">
              {good.length ? fill(T.approveReady, { n: good.length }) : T.noReady}
            </button>
          </div>
          {note && <Notice {...note} testId="am-review-note" />}
          {list.slice(0, shown).map((c, i) => {
            const d = c.data;
            if (!d)
              return (
                <article key={c.id} className="t-q is-look">
                  <header>
                    <b className="t-no">{c.number ?? i + 1}</b>
                  </header>
                  <p>{T.broken}</p>
                  <div className="t-pas">
                    <p lang="ja">{c.source_excerpt}</p>
                  </div>
                  <footer className="t-row">
                    <Link href={`/import/jobs/${jobs[0].id}`} className="t-kc">
                      {T.fullReview}
                    </Link>
                    <button type="button" className="t-ln" disabled={!!busy} onClick={() => reject(c.id)}>
                      {T.reject}
                    </button>
                  </footer>
                </article>
              );
            const shared = c.passage?.text.replace(/<\/?u>/g, "");
            return (
              <QuestionCard
                key={c.id}
                T={T}
                no={i + 1}
                testId={`am-cand-${i + 1}`}
                kind={T.cls[d.category]}
                tone={ready(c) ? undefined : "look"}
                q={{ passage: shared ?? d.passage_ja ?? "", stem: d.stem_ja, target: d.target_text ?? "", options: d.options, answer: d.correct_position ?? 0, explanation: d.explanation ?? "" }}
                hasPassage={!!d.passage_ja || d.category === "reading" || d.category === "listening"}
                lockPassage={!!shared}
                listening={d.category === "listening"}
                locked={false}
                busy={busy === c.id || busy === "all"}
                onAnswer={(n) => save(c, { ...d, correct_position: n, answer_confirmed: true })}
                onSave={(q) =>
                  save(c, {
                    ...d,
                    passage_ja: shared ? d.passage_ja : q.passage.trim() || null,
                    stem_ja: q.stem,
                    target_text: q.target.trim() || null,
                    options: q.options,
                    correct_position: q.answer || null,
                    // Kunci yang tidak disentuh tetap berstatus seperti semula: saran AI tidak otomatis menjadi pasti.
                    answer_confirmed: q.answer === d.correct_position ? d.answer_confirmed : !!q.answer,
                    explanation: q.explanation.trim() || null,
                  })
                }
                checks={
                  <>
                    {!d.correct_position ? <p className="t-look">{T.noKey}</p> : !sure(c) && (
                      <p className="t-look">
                        {T.aiKey}{" "}
                        <button type="button" className="t-ln" onClick={() => save(c, { ...d, answer_confirmed: true })} data-testid={`am-cand-${i + 1}-confirm`}>
                          {T.right} {d.correct_position}
                        </button>
                      </p>
                    )}
                    {c.duplicate_question_id && <p className="t-look">{T.twin}</p>}
                  </>
                }
                actions={
                  <>
                    <button type="button" className="t-kc is-ok" disabled={!!busy || !sure(c)} onClick={() => approve([c.id], c.id)} data-testid={`am-cand-${i + 1}-approve`}>
                      {T.approve}
                    </button>
                    <button type="button" className="t-kc" disabled={!!busy} onClick={() => reject(c.id)} data-testid={`am-cand-${i + 1}-reject`}>
                      {T.reject}
                    </button>
                  </>
                }
              />
            );
          })}
          {list.length > shown && (
            <button type="button" className="t-kc" onClick={() => setShown((n) => n + PAGE)}>
              {fill(T.moreN, { n: Math.min(PAGE, list.length - shown) })}
            </button>
          )}
        </>
      )}
    </section>
  );
}
