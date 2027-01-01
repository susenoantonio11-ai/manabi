"use client";

/** Penjelasan jawaban yang belum ada (docs/134): dihitung, ditulis AI sebagai draf, lalu disetujui admin. Siswa hanya melihat yang disetujui. */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { AudioPlayer } from "@/components/media/audio-player";
import { QuestionImage } from "@/components/media/question-image";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { WHY_URL, sumOf, whyApproveSchema, whyDraftSchema, whyOverviewSchema, whyPageSchema, type WhyCell, type WhyDraft, type WhyOverview, type WhyPage } from "@/lib/explanations";
import { adminQuestionPath } from "@/lib/question-links";
import type { Category } from "@/lib/schemas";
import { KIND_JA, KIND_NAME, type DeskText } from "./desk-text";
import { Head, Notice, Pick, Sure, message, type NoticeData } from "./parts";
import { QuestionCard } from "./question-card";

const CATS: Category[] = ["kanji", "vocabulary", "grammar", "reading", "listening"];
const CAT_JA: Record<Category, string> = { kanji: "漢字", vocabulary: "語彙", grammar: "文法", reading: "読解", listening: "聴解" };
const COUNTS = [10, 25, 50, 100] as const;
const SHOWS = ["all", "look"] as const;
const PAGE = 10;
type Line = { exam: "jlpt" | "jft"; level: number | null; name: string };
type Scope = Line & { cat: Category };
const LINES: Line[] = [...[5, 4, 3, 2, 1].map((n) => ({ exam: "jlpt" as const, level: n, name: `N${n}` })), { exam: "jft", level: null, name: "JFT" }];
/** Soal JFT tidak dipisah per level, sama dengan tabel persediaan soal. */
const inLine = (c: WhyCell, l: Line) => c.exam === l.exam && (l.exam === "jft" || c.level === l.level);

/** Ringkasannya di Semua materi. */
export function WhySection({ T, onOpen }: { T: DeskText; onOpen: () => void }) {
  const R = T.reasons;
  const [data, setData] = useState<WhyOverview | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    api(WHY_URL, whyOverviewSchema).then((d) => alive && setData(d), () => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);
  const gone = data ? sumOf(data.cells, "missing") : 0;
  return (
    <section className="t-sc" data-testid="why-section">
      <Head title={R.title} note={!data ? (failed ? T.failed : T.loading) : gone ? fill(R.note, { a: gone, b: sumOf(data.cells, "total") }) : R.full}>
        {!!gone && (
          <button type="button" className="t-kc is-hi" onClick={onOpen} data-testid="why-open">
            {R.open}
          </button>
        )}
      </Head>
      {!!data?.ready && <p className="t-look">{fill(R.drafts, { n: data.ready })}</p>}
    </section>
  );
}

export function WhyDesk({ T, onBack }: { T: DeskText; onBack: () => void }) {
  const R = T.reasons;
  const [data, setData] = useState<WhyOverview | null>(null);
  const [page, setPage] = useState<WhyPage | null>(null);
  const [scope, setScope] = useState<Scope | null>(null);
  const [count, setCount] = useState<number>(COUNTS[0]);
  const [show, setShow] = useState<(typeof SHOWS)[number]>("all");
  const [shown, setShown] = useState(PAGE);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<NoticeData | null>(null);
  /** Hanya jawaban terakhir yang dipakai bila pilihan "Tampilkan" berganti selama memuat. */
  const turn = useRef(0);

  const loadPage = useCallback(async () => {
    const mine = ++turn.current;
    const d = await api(`${WHY_URL}/drafts?limit=${shown}${show === "look" ? "&look=true" : ""}`, whyPageSchema);
    if (mine === turn.current) setPage(d);
  }, [show, shown]);
  const loadData = useCallback(() => api(WHY_URL, whyOverviewSchema).then(setData), []);
  useEffect(() => {
    loadData().catch((err) => setError(message(err, T.failed)));
  }, [loadData, T]);
  const ready = data?.ready;
  useEffect(() => {
    loadPage().catch((err) => setError(message(err, T.failed)));
  }, [loadPage, ready, T]);
  const working = data?.working ?? 0;
  useEffect(() => {
    if (!working) return;
    const t = window.setInterval(() => loadData().catch(() => undefined), 2500);
    return () => window.clearInterval(t);
  }, [working, loadData]);

  async function run(name: string, work: () => Promise<void>) {
    setBusy(name);
    setError(null);
    setNote(null);
    try {
      await work();
      return true;
    } catch (err) {
      setError(message(err, T.notSaved));
      return false;
    } finally {
      setBusy(null);
    }
  }
  const write = (n: number, ai: boolean) =>
    run("write", async () => {
      setData(await api(`${WHY_URL}/write`, whyOverviewSchema, { method: "POST", body: { exam: scope?.exam ?? null, level: scope?.level ?? null, category: scope?.cat ?? null, count: n, ai } }));
      await loadPage();
    });
  const approve = (ids: string[], name: string) =>
    run(name, async () => {
      const out = await api(`${WHY_URL}/approve`, whyApproveSchema, { method: "POST", body: { ids } });
      setNote({ tone: out.skipped.length ? "warn" : "ok", text: fill(R.approved, { n: out.approved }), list: [...new Set(out.skipped.map((x) => R.skipped[x.code]))] });
      await Promise.all([loadData(), loadPage()]);
    });
  const change = (id: string, path: string, method: "PUT" | "POST", body: unknown) =>
    run(path ? `again-${id}` : id, async () => {
      const out = await api(`${WHY_URL}/drafts/${id}${path}`, whyDraftSchema, { method, body });
      setPage((p) => p && { ...p, items: p.items.map((x) => (x.question_id === id ? out : x)) });
      await loadPage();
    });
  const discard = (id: string) =>
    run(id, async () => {
      await api(`${WHY_URL}/drafts/${id}`, null, { method: "DELETE" });
      await Promise.all([loadData(), loadPage()]);
    });

  const back = (
    <button type="button" className="t-ln" onClick={onBack} data-testid="why-back">
      {R.back}
    </button>
  );
  if (!data)
    return (
      <>
        {back}
        {error ? <Notice tone="warn" text={error} /> : <p className="t-em">{T.loading}</p>}
      </>
    );

  const picked = scope ? data.cells.filter((c) => inLine(c, scope) && c.category === scope.cat) : data.cells;
  const todo = Math.min(sumOf(picked, "todo"), count);
  const open = Math.min(sumOf(picked, "open"), count);
  const mute = sumOf(picked, "no_script");
  const bare = sumOf(picked, "no_passage");
  const noLevel = data.cells.filter((c) => c.exam === "jlpt" && c.level === null && c.missing);
  const name = scope ? `${scope.name} ${T.cls[scope.cat]}` : R.everything;
  const go = (at: string) => (
    <button type="button" className="t-go" disabled={!!busy || !!working || !data.ai || !todo} onClick={() => write(todo, true)} data-testid={`${at}-write`}>
      {working ? fill(R.writing, { n: working }) : fill(R.write, { n: todo })}
    </button>
  );
  const good = page?.good ?? [];

  return (
    <div className="t-gd" data-testid="why-desk" data-working={working}>
      <div className="t-main">
        {back}
        {(!!data.ready || !!working || note) && (
          <section className="t-sc" data-testid="why-review">
            <Head title={R.review} note={R.reviewSub} />
            {!!working && (
              <div className="t-write" role="status" data-testid="why-writing">
                <b>{fill(R.writing, { n: working })}</b>
                <span>{R.writingNote}</span>
              </div>
            )}
            {note && <Notice {...note} testId="why-note" />}
            {!!data.ready && (
              <>
                <div className="t-row">
                  {!!good.length && <Sure key={good.length} T={T} className="t-kc is-hi" label={fill(R.approveGood, { n: good.length })} ask={fill(R.approveAsk, { n: good.length })} disabled={!!busy} onYes={() => approve(good, "good")} testId="why-approve-good" />}
                </div>
                <div className="t-pad">
                  <Pick
                    label={T.show}
                    options={SHOWS}
                    value={show}
                    text={(s) => R.shows[s]}
                    onPick={(s) => {
                      setShow(s);
                      setShown(PAGE);
                    }}
                    testId="why-show"
                  />
                </div>
                {!page ? <p className="t-em">{T.loading}</p> : !page.items.length && <p className="t-em">{R.noDraft}</p>}
                {page?.items.map((x, i) => (
                  <Draft key={x.question_id} T={T} x={x} no={i + 1} ai={data.ai} busy={busy} onApprove={() => approve([x.question_id], x.question_id)} onSave={(b) => change(x.question_id, "", "PUT", b)} onAgain={(text) => change(x.question_id, "/rewrite", "POST", { note: text })} onDiscard={() => discard(x.question_id)} />
                ))}
                {page && page.total > page.items.length && shown < 100 && (
                  <button type="button" className="t-kc" onClick={() => setShown((n) => Math.min(100, n + PAGE))}>
                    {fill(T.moreRows, { n: Math.min(PAGE, page.total - page.items.length) })}
                  </button>
                )}
              </>
            )}
          </section>
        )}
        <section className="t-sc">
          <Head title={R.table} note={R.tableSub} />
          <table className="t-shelf is-why" data-testid="why-table">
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
              {LINES.map((l) => (
                <tr key={l.name}>
                  <th scope="row">{l.name}</th>
                  {CATS.map((c) => {
                    const cells = data.cells.filter((x) => inLine(x, l) && x.category === c);
                    const total = sumOf(cells, "total");
                    const n = sumOf(cells, "missing");
                    const on = scope?.name === l.name && scope.cat === c;
                    return (
                      <td key={c}>
                        <button type="button" aria-pressed={on} disabled={!n} className={!total ? "is-none" : n ? "is-few" : "is-full"} aria-label={fill(R.cell, { x: `${l.name} ${T.cls[c]}`, a: n, b: total })} onClick={() => setScope(on ? null : { ...l, cat: c })} data-testid={`why-${l.name}-${c}`}>
                          {total ? n : "–"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {!!noLevel.length && <p className="t-kt">{fill(T.noLevelRow, { n: sumOf(noLevel, "missing") })}</p>}
          {!!mute && <p className="t-kt">{fill(R.noScript, { n: mute })}</p>}
          {!!bare && <p className="t-kt">{fill(R.noPassage, { n: bare })}</p>}
        </section>
      </div>
      <aside className="t-side">
        <div className="t-tk" data-testid="why-ticket">
          <div className="p1">
            <p className="k" lang="ja">
              {R.ticket}
            </p>
            <h2 className="jh-serif">{name}</h2>
            <p className="t-big">
              <b data-testid="why-missing">{sumOf(picked, "missing")}</b>
            </p>
            <p>{R.left}</p>
            <div className="t-pad">
              <Pick label={R.count} options={COUNTS} value={count} text={(n) => n} onPick={setCount} testId="why-count" />
              <p className="t-kt">
                {R.count}. {R.order}
              </p>
            </div>
          </div>
          <div className="p2">
            <ol className="t-flow">
              {R.flow.map((x, i) => (
                <li key={x}>
                  <i>{i + 1}</i>
                  {x}
                </li>
              ))}
            </ol>
            {go("why")}
            {!data.ai ? (
              <p className="t-kt">
                {T.aiOff}{" "}
                <Link href="/settings" className="t-ln">
                  {T.aiSettings}
                </Link>
              </p>
            ) : (
              !todo && !working && <p className="t-kt">{R.nothing}</p>
            )}
            {working ? (
              <button type="button" className="t-kc is-wide" disabled={!!busy} onClick={() => run("stop", async () => setData(await api(`${WHY_URL}/stop`, whyOverviewSchema, { method: "POST" })))} data-testid="why-stop">
                {R.stop}
              </button>
            ) : (
              <button type="button" className="t-kc is-wide" disabled={!!busy || !open} onClick={() => write(open, false)} data-testid="why-self">
                {R.self}
              </button>
            )}
            {!!data.failed && !working && <Notice tone="warn" text={fill(R.failed, { n: data.failed, x: data.error ?? "" })} testId="why-failed" />}
            {error && <Notice tone="warn" text={error} testId="why-error" />}
          </div>
        </div>
      </aside>
      <div className="t-br">
        <p>
          <b>{name}</b>
          {sumOf(picked, "missing")} {R.left}
        </p>
        {go("why-bar")}
      </div>
    </div>
  );
}

type Body = { explanation_id: string; translation_id: string; option_notes: string[]; key_point: string };

function Draft({ T, x, no, ai, busy, onApprove, onSave, onAgain, onDiscard }: { T: DeskText; x: WhyDraft; no: number; ai: boolean; busy: string | null; onApprove: () => void; onSave: (b: Body) => Promise<boolean>; onAgain: (note: string) => Promise<boolean>; onDiscard: () => void }) {
  const R = T.reasons;
  const { locale } = useI18n();
  const [again, setAgain] = useState<string | null>(null);
  const k = x.key_check;
  const type = x.question_type ?? "";
  const id = `why-q-${no}`;
  const rewriting = busy === `again-${x.question_id}`;
  return (
    <QuestionCard
      T={T}
      no={no}
      testId={id}
      fixed
      tone={k.state === "differ" || x.changed ? "look" : undefined}
      kind={
        <>
          {x.exam === "jft" ? "JFT" : x.level ? `N${x.level}` : ""} {T.cls[x.category]}
          {KIND_JA[type] && (
            <>
              , <span lang="ja">{KIND_JA[type]}</span> {KIND_NAME[locale][type]}
            </>
          )}
        </>
      }
      tags={
        <>
          {!!x.wrong && <span>{fill(R.wrong, { n: x.wrong })}</span>}
          <span>{x.by_ai ? T.byAi : T.byYou}</span>
          {x.edited && x.by_ai && <span>{T.edited}</span>}
          {x.by_ai && <span className={k.state === "match" ? "is-ok" : k.state === "differ" ? "is-look" : ""}>{T.key[k.state]}</span>}
        </>
      }
      q={{ passage: x.passage_ja, stem: x.stem_ja, target: x.target_text, options: x.options, answer: x.answer, explanation: x.explanation_id, translation: x.has_translation ? undefined : x.translation_id, notes: x.option_notes, point: x.key_point }}
      hasPassage={!!x.passage_ja}
      listening={x.category === "listening"}
      media={
        (x.audio_asset_id || x.image_asset_id || x.prompt_ja) && (
          <div className="t-media">
            {x.prompt_ja && <p lang="ja">{x.prompt_ja}</p>}
            {x.audio_asset_id && <AudioPlayer assetId={x.audio_asset_id} clip={x.audio_start_ms != null && x.audio_end_ms != null ? { start: x.audio_start_ms / 1000, end: x.audio_end_ms / 1000 } : null} />}
            {x.image_asset_id && <QuestionImage assetId={x.image_asset_id} alt={T.stem} />}
          </div>
        )
      }
      locked={rewriting}
      busy={!!busy}
      onSave={(q) => onSave({ explanation_id: q.explanation, translation_id: q.translation ?? "", option_notes: q.notes ?? [], key_point: q.point ?? "" })}
      checks={
        <>
          {x.changed ? <p className="t-look">{R.changed}</p> : !x.explanation_id && <p className="t-look">{R.empty}</p>}
          {k.state === "differ" && !x.changed && (
            <p className="t-look">
              {k.problem || (k.answer && k.answer !== x.answer ? fill(T.keyDiffer, { x: k.answer }) : k.others.length ? fill(T.keyOthers, { x: k.others.join(", ") }) : T.keyNone)}{" "}
              <Link href={adminQuestionPath(x.question_id)} className="t-ln">
                {R.fix}
              </Link>
            </p>
          )}
          {rewriting ? (
            <p className="t-kt" role="status">
              {R.writingOne}
            </p>
          ) : (
            again !== null && (
              <form
                className="t-swap"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await onAgain(again)) setAgain(null);
                }}
              >
                <input aria-label={T.rewritePh} placeholder={T.rewritePh} maxLength={500} value={again} onChange={(e) => setAgain(e.target.value)} />
                <button type="submit" className="t-kc is-hi" disabled={!!busy} data-testid={`${id}-again-go`}>
                  {R.againGo}
                </button>
                <button type="button" className="t-kc" onClick={() => setAgain(null)}>
                  {T.cancel}
                </button>
              </form>
            )
          )}
        </>
      }
      actions={
        <>
          <button type="button" className="t-kc is-ok" disabled={!!busy || x.changed || !x.explanation_id} onClick={onApprove} data-testid={`${id}-approve`}>
            {R.approve}
          </button>
          {ai && again === null && (
            <button type="button" className="t-kc" disabled={!!busy} onClick={() => setAgain("")} data-testid={`${id}-again`}>
              {R.again}
            </button>
          )}
          <Sure T={T} label={R.discard} ask={R.discardAsk} disabled={!!busy} onYes={onDiscard} testId={`${id}-discard`} />
        </>
      }
    />
  );
}
