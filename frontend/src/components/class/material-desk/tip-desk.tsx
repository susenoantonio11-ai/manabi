"use client";

/** Meja コツ pola (docs/153): dihitung per level, ditulis AI sebagai draf dari materi polanya, lalu disetujui admin. */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { codeLessons, type PatternTip } from "@/lib/explainers";
import { TIP_URL, tipApproveSchema, tipOverviewSchema, tipPageSchema, tipSchema, type TipCell, type TipOverview, type TipPage } from "@/lib/pattern-tips";
import type { DeskText } from "./desk-text";
import { Head, Notice, Pick, Sure, Tick, message, type NoticeData } from "./parts";
import { TipCard, canApprove, needsLook } from "./tip-card";

/** Pengisian otomatis per tahap (docs/219). 0 = semua tanpa berhenti. */
const STAGES = [5, 10, 25, 50, 0] as const;
const COUNTS = [5, 10, 25, 50, 100] as const;
const SHOWS = ["draft", "look", "live"] as const;
const CLOCK = { id: "id-ID", en: "en-GB", ja: "ja-JP" } as const;
type Show = (typeof SHOWS)[number];
type Row = Omit<TipCell, "level"> & { name: string; level: number | null };

/** Pelajaran pola JFT, isinya ada di kode frontend. */
const jftLessons = () => codeLessons().flatMap(({ key, material }) => (key.startsWith("lesson:jft-grammar-") && material ? [{ key, material }] : []));
const freeOf = (d: TipOverview, lessons: ReturnType<typeof jftLessons>) => lessons.filter((x) => !d.jft[x.key] || d.jft[x.key] === "failed");
function rowsOf(d: TipOverview, lessons: ReturnType<typeof jftLessons>): Row[] {
  const free = freeOf(d, lessons).length;
  return [
    ...d.cells.map((c) => ({ ...c, name: `N${c.level}` })),
    { name: "JFT", level: null, total: lessons.length, live: lessons.filter((x) => d.jft[x.key] === "live").length, todo: free, open: free, thin: 0 },
  ];
}
const sum = (rows: Row[], key: "total" | "live" | "todo" | "open" | "thin") => rows.reduce((n, r) => n + r[key], 0);

/** Ringkasannya di Semua materi. */
export function TipSection({ T, onOpen }: { T: DeskText; onOpen: () => void }) {
  const K = T.kotsu;
  const [data, setData] = useState<TipOverview | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    api(TIP_URL, tipOverviewSchema).then(
      (d) => alive && setData(d),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, []);
  const rows = data ? rowsOf(data, jftLessons()) : [];
  const gone = sum(rows, "total") - sum(rows, "live");
  return (
    <section className="t-sc" data-testid="tip-section">
      <Head title={K.title} note={!data ? (failed ? T.failed : T.loading) : gone ? fill(K.note, { a: gone, b: sum(rows, "total") }) : K.full}>
        {data && (
          <button type="button" className={`t-kc${gone ? " is-hi" : ""}`} onClick={onOpen} data-testid="tip-open">
            {gone ? K.open : T.open}
          </button>
        )}
      </Head>
      {!!data?.ready && <p className="t-look">{fill(K.drafts, { n: data.ready })}</p>}
    </section>
  );
}

const autoRuns = ({ ai, auto: a }: TipOverview) => ai && a.on && a.left > 0 && !a.paused_until && a.used < a.limit;

/** Pola yang pembahasannya sudah disetujui diisi server sebagai draf, tanpa menunggu tombol. */
function AutoFill({ T, data, busy, onTurn }: { T: DeskText; data: TipOverview; busy: boolean; onTurn: (on: boolean, stage?: number) => void }) {
  const A = T.kotsu.auto;
  const { locale } = useI18n();
  const a = data.auto;
  const n = a.todo;
  const [size, setSize] = useState<number>(a.stage ?? 10);
  /** Tahap yang belum selesai, termasuk yang sedang jeda. Selain itu pilihannya terbuka untuk tahap berikutnya. */
  const going = a.on && a.left > 0;
  const m = a.limit * a.size;
  const state = () => {
    if (!data.ai) return T.kotsu.aiOff;
    if (!a.on) return fill(A.off, { n });
    if (!n) return a.stage === 0 ? A.done : A.doneStage;
    if (!going) return fill(a.stage ? A.stageDone : A.choose, { n });
    if (a.paused_until) return fill(A.paused, { t: new Date(a.paused_until).toLocaleTimeString(CLOCK[locale], { hour: "2-digit", minute: "2-digit" }), x: a.error ?? "" });
    if (a.used >= a.limit) return fill(A.limit, { n: a.left, m });
    if (data.working) return A.waiting;
    return `${a.stage ? fill(A.workingStage, { a: a.left, r: n - a.left }) : fill(A.working, { n, m })}${a.error ? ` ${fill(A.last, { x: a.error })}` : ""}`;
  };
  return (
    <section className="t-sc" data-testid="tip-auto" data-on={a.on} data-todo={n} data-left={a.left}>
      <Head title={A.title} note={a.total ? fill(A.note, { b: a.total }) : A.none} />
      {a.total > 0 && (
        <>
          <p className="t-auto" role="status" data-testid="tip-auto-state">
            {autoRuns(data) && !data.working && <Loader2 className="size-5 flex-none animate-spin" aria-hidden />}
            <span>{state()}</span>
          </p>
          {!going && n > 0 && <p className="t-kt">{size ? A.stageNote : A.allNote}</p>}
          {a.self_only > 0 && <p className="t-kt">{fill(A.own, { n: a.self_only })}</p>}
          <div className="t-row">
            {!going && n > 0 && (
              <>
                <Pick label={A.perStage} options={STAGES} value={size} text={(x) => x || A.all} onPick={setSize} testId="tip-stage" />
                <button type="button" className="t-kc is-hi" disabled={busy || !data.ai} onClick={() => onTurn(true, size)} data-testid="tip-auto-on">
                  {fill(size ? A.next : A.nextAll, { n: size ? Math.min(size, n) : n })}
                </button>
              </>
            )}
            {going && !!(a.paused_until || a.error) && (
              <button type="button" className="t-kc is-hi" disabled={busy || !data.ai} onClick={() => onTurn(true)} data-testid="tip-auto-again">
                {A.again}
              </button>
            )}
            {a.on && (going || a.stage === 0) && (
              <button type="button" className="t-kc" disabled={busy} onClick={() => onTurn(false)} data-testid="tip-auto-off">
                {A.stop}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export function TipDesk({ T, onBack }: { T: DeskText; onBack: () => void }) {
  const K = T.kotsu;
  const lessons = useMemo(() => jftLessons(), []);
  const [data, setData] = useState<TipOverview | null>(null);
  const [page, setPage] = useState<TipPage | null>(null);
  const [scope, setScope] = useState<string | null>(null);
  const [count, setCount] = useState<number>(10);
  const [show, setShow] = useState<Show>("draft");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<NoticeData | null>(null);
  /** Hanya jawaban terakhir yang dipakai bila pilihan "Tampilkan" berganti selama memuat. */
  const turn = useRef(0);

  const loadPage = useCallback(async () => {
    const mine = ++turn.current;
    const d = await api(`${TIP_URL}/drafts?show=${show}&limit=600`, tipPageSchema);
    if (mine === turn.current) setPage(d);
  }, [show]);
  const loadData = useCallback(() => api(TIP_URL, tipOverviewSchema).then((d) => setData(d)), []);
  useEffect(() => {
    loadData().catch((err) => setError(message(err, T.failed)));
  }, [loadData, T]);
  const ready = data?.ready;
  useEffect(() => {
    loadPage().catch((err) => setError(message(err, T.failed)));
  }, [loadPage, ready, T]);
  const working = data?.working ?? 0;
  const every = working ? 2500 : data && autoRuns(data) ? 15000 : 0;
  useEffect(() => {
    if (!every) return;
    const t = window.setInterval(() => loadData().catch(() => undefined), every);
    return () => window.clearInterval(t);
  }, [every, loadData]);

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
  const both = async () => void (await Promise.all([loadData(), loadPage()]));
  const write = (ai: boolean) =>
    run("write", async () => {
      if (!data) return;
      const body = scope === "JFT" ? { lessons: freeOf(data, lessons).slice(0, 50) } : { level: scope ? Number(scope[1]) : null };
      setData(await api(`${TIP_URL}/write`, tipOverviewSchema, { method: "POST", body: { ...body, count, ai } }));
      setShow("draft");
      await loadPage();
    });
  const approve = (keys: string[]) =>
    run("approve", async () => {
      const out = await api(`${TIP_URL}/approve`, tipApproveSchema, { method: "POST", body: { keys } });
      setNote({ tone: out.skipped.length ? "warn" : "ok", text: fill(K.approved, { n: out.approved }), list: [...new Set(out.skipped.map((x) => K.skipped[x.code]))] });
      await both();
    });
  const send = (name: string, path: string, method: "PUT" | "POST", key: string, body: object) =>
    run(name, async () => {
      const material = lessons.find((x) => x.key === key)?.material;
      await api(`${TIP_URL}${path}`, tipSchema, { method, body: { key, material, ...body } });
      await both();
    });
  const discard = (key: string) =>
    run("discard", async () => {
      await api(`${TIP_URL}/one?key=${encodeURIComponent(key)}`, null, { method: "DELETE" });
      await both();
    });

  const back = (
    <button type="button" className="t-ln" onClick={onBack} data-testid="tip-back">
      {T.reasons.back}
    </button>
  );
  if (!data)
    return (
      <>
        {back}
        {error ? <Notice tone="warn" text={error} /> : <p className="t-em">{T.loading}</p>}
      </>
    );

  const rows = rowsOf(data, lessons);
  // "Semua level" hanya pola di kelas Grammar. Pelajaran JFT ditulis lewat barisnya sendiri
  const levels = rows.filter((r) => (scope ? r.name === scope : r.level !== null));
  const most = scope === "JFT" ? Math.min(count, 50) : count;
  const todo = Math.min(sum(levels, "todo"), most);
  const open = Math.min(sum(levels, "open"), most);
  const thin = sum(levels, "thin");
  const left = sum(levels, "total") - sum(levels, "live");
  const name = scope ?? K.everything;
  const go = (at: string) => (
    <button type="button" className="t-go" disabled={!!busy || !!working || !data.ai || !todo} onClick={() => write(true)} data-testid={`${at}-write`}>
      {working ? fill(K.writing, { n: working }) : fill(K.write, { n: todo })}
    </button>
  );
  const good = page?.good ?? [];
  const live = sum(rows, "live");
  // Hanya draf yang sedang terlihat di daftar yang bisa terpilih. Yang kosong atau materinya berubah ditolak server juga
  const drafts = (page?.items ?? []).filter((x) => x.status === "ready");
  const able = drafts.filter(canApprove);
  const chosen = able.filter((x) => picked.has(x.key));
  const doubt = chosen.filter(needsLook).length;
  const asked = { n: chosen.length, d: doubt };

  return (
    <div className="t-gd" data-testid="tip-desk" data-working={working}>
      <div className="t-main">
        {back}
        <AutoFill T={T} data={data} busy={!!busy} onTurn={(on, stage) => void run("auto", async () => setData(await api(`${TIP_URL}/auto`, tipOverviewSchema, { method: "PUT", body: { on, stage } })))} />
        {(!!data.ready || !!working || !!live || note) && (
          <section className="t-sc" data-testid="tip-review">
            <Head title={K.review} note={K.reviewSub} />
            {!!working && (
              <div className="t-write" role="status" data-testid="tip-writing">
                <b>{fill(K.writing, { n: working })}</b>
                <span>{T.reasons.writingNote}</span>
              </div>
            )}
            {note && <Notice {...note} testId="tip-note" />}
            {!!good.length && (
              <div className="t-row">
                <Sure key={good.length} T={T} className="t-kc is-hi" label={fill(K.approveGood, { n: good.length })} ask={fill(K.approveAsk, { n: good.length })} disabled={!!busy} onYes={() => approve(good)} testId="tip-approve-good" />
              </div>
            )}
            <div className="t-pad">
              <Pick label={T.show} options={SHOWS} value={show} text={(s) => K.shows[s]} onPick={setShow} testId="tip-show" />
            </div>
            {!!drafts.length && (
              <div className="t-all is-tips" data-testid="tip-pick-bar">
                <Tick checked={!!able.length && chosen.length === able.length} disabled={!!busy || !able.length} onChange={(v) => setPicked(new Set(v ? able.map((x) => x.key) : []))} testId="tip-pick-all">
                  {fill(K.pickAll, { n: able.length })}
                </Tick>
                <Sure key={`${chosen.length}-${doubt}`} T={T} className="t-kc is-ok" label={fill(K.approvePicked, { n: chosen.length })} ask={fill(doubt ? K.pickedAsk : K.approveAsk, asked)} disabled={!!busy || !chosen.length} onYes={() => approve(chosen.map((x) => x.key))} testId="tip-approve-picked" />
                {!!doubt && <p className="t-kt">{fill(K.pickLook, { n: doubt })}</p>}
                {drafts.length > able.length && <p className="t-kt">{fill(K.pickSkip, { n: drafts.length - able.length })}</p>}
              </div>
            )}
            {!page ? <p className="t-em">{T.loading}</p> : !page.items.length && <p className="t-em">{K.none}</p>}
            {!!page?.items.length && (
              <div className="t-tips mnb-scroll" data-testid="tip-list" tabIndex={0} role="region" aria-label={K.review}>
                {page.items.map((x, i) => (
                  <TipCard
                    key={x.key}
                    T={T}
                    x={x}
                    no={i + 1}
                    ai={data.ai}
                    busy={!!busy}
                    rewriting={busy === `again-${x.key}`}
                    picked={picked.has(x.key)}
                    onPick={(v) =>
                      setPicked((old) => {
                        const next = new Set(old);
                        if (v) next.add(x.key);
                        else next.delete(x.key);
                        return next;
                      })
                    }
                    onApprove={() => approve([x.key])}
                    onSave={(content: PatternTip) => send("save", "/one", "PUT", x.key, { content })}
                    onAgain={(text) => send(`again-${x.key}`, "/one/rewrite", "POST", x.key, { note: text })}
                    onDiscard={() => discard(x.key)}
                  />
                ))}
              </div>
            )}
          </section>
        )}
        <section className="t-sc">
          <Head title={K.table} note={K.tableSub} />
          <table className="t-shelf is-why is-tips" data-testid="tip-table">
            <thead>
              <tr>
                <td />
                {K.cols.map((c) => (
                  <th key={c} scope="col">
                    <small>{c}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const n = r.total - r.live;
                const on = scope === r.name;
                return (
                  <tr key={r.name}>
                    <th scope="row">{r.name}</th>
                    <td>{r.total}</td>
                    <td data-testid={`tip-live-${r.name}`}>{r.live}</td>
                    <td>
                      <button type="button" aria-pressed={on} disabled={!n} className={!r.total ? "is-none" : n ? "is-few" : "is-full"} aria-label={fill(K.cell, { x: r.name, a: n, b: r.total })} onClick={() => setScope(on ? null : r.name)} data-testid={`tip-pick-${r.name}`}>
                        {r.total ? n : "–"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>
      <aside className="t-side">
        <div className="t-tk" data-testid="tip-ticket">
          <div className="p1">
            <p className="k" lang="ja">
              コツ票
            </p>
            <h2 className="jh-serif">{name}</h2>
            <p className="t-big">
              <b data-testid="tip-missing">{left}</b>
            </p>
            <p>{K.left}</p>
            <div className="t-pad">
              <Pick label={T.reasons.count} options={COUNTS} value={count} text={(n) => n} onPick={setCount} testId="tip-count" />
              <p className="t-kt">{T.reasons.count}</p>
            </div>
          </div>
          <div className="p2">
            <ol className="t-flow">
              {K.flow.map((x, i) => (
                <li key={x}>
                  <i>{i + 1}</i>
                  {x}
                </li>
              ))}
            </ol>
            {go("tip")}
            {!data.ai ? (
              <p className="t-kt">
                {K.aiOff}{" "}
                <Link href="/settings" className="t-ln">
                  {T.aiSettings}
                </Link>
              </p>
            ) : (
              !todo && !working && <p className="t-kt">{K.nothing}</p>
            )}
            {!!thin && <p className="t-kt">{fill(K.thin, { n: thin })}</p>}
            {working ? (
              <button type="button" className="t-kc is-wide" disabled={!!busy} onClick={() => run("stop", async () => setData(await api(`${TIP_URL}/stop`, tipOverviewSchema, { method: "POST" })))} data-testid="tip-stop">
                {T.reasons.stop}
              </button>
            ) : (
              <button type="button" className="t-kc is-wide" disabled={!!busy || !open} onClick={() => write(false)} data-testid="tip-self">
                {K.selfMany}
              </button>
            )}
            {!!data.failed && !working && <Notice tone="warn" text={fill(K.failed, { n: data.failed, x: data.error ?? "" })} testId="tip-failed" />}
            {error && <Notice tone="warn" text={error} testId="tip-error" />}
          </div>
        </div>
      </aside>
      <div className="t-br">
        <p>
          <b>{name}</b>
          {left} {K.left}
        </p>
        {go("tip-bar")}
      </div>
    </div>
  );
}
