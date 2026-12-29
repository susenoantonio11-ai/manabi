"use client";

/** Satu コツ pola: dibaca, diubah dalam tiga bahasa, lalu disetujui (docs/153). Dipakai meja コツ dan tinjauan naskah serta video. */
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { PatternTip } from "@/lib/explainers";
import { TIP_URL, tipApproveSchema, tipSchema, type Tip } from "@/lib/pattern-tips";
import { fill } from "@/components/course/jlpt-text";
import type { DeskText } from "./desk-text";
import { Field, Notice, Sure, message } from "./parts";

const LANGS = ["id", "en", "ja"] as const;

/** Draf yang boleh disetujui, sama dengan penjaganya di server. */
export const canApprove = (x: Tip) => x.status === "ready" && !x.changed && !!x.content.id;
export const needsLook = (x: Tip) => x.by_ai && x.review.state === "differ";

export type TipActions = { onApprove: () => void; onSave: (c: PatternTip) => Promise<boolean>; onAgain: (note: string) => Promise<boolean>; onDiscard: () => void };

export function TipCard({ T, x, no, ai, busy, rewriting, picked, onPick, onApprove, onSave, onAgain, onDiscard }: TipActions & { T: DeskText; x: Tip; no?: number; ai: boolean; busy: boolean; rewriting: boolean; /** Hanya di meja コツ, untuk menyetujui banyak sekaligus. */ picked?: boolean; onPick?: (on: boolean) => void }) {
  const K = T.kotsu;
  const [draft, setDraft] = useState<PatternTip | null>(null);
  const [again, setAgain] = useState<string | null>(null);
  const id = `tip-${no ?? "one"}`;
  const waiting = x.status === "ready";
  const writing = x.status === "queued" || x.status === "writing" || rewriting;
  const doubt = waiting && (x.review.state === "differ" || x.changed);
  return (
    <article className={`t-q${doubt ? " is-look" : x.status === "done" ? " is-ok" : ""}`} data-testid={id} data-status={x.status}>
      <header>
        {onPick && waiting && <input type="checkbox" className="t-tipck" checked={canApprove(x) && !!picked} disabled={busy || !canApprove(x)} onChange={(e) => onPick(e.target.checked)} aria-label={fill(K.pickOne, { x: x.pattern })} data-testid={`${id}-pick`} />}
        {no && <b className="t-no">{no}</b>}
        <span className="t-kd">
          {x.level ? `N${x.level} ` : x.key.startsWith("lesson:") ? "JFT " : ""}
          <span lang="ja">{x.pattern}</span>
        </span>
        <span className="t-tags">
          {x.status !== "none" && x.content.id && <span>{x.by_ai ? T.byAi : T.byYou}</span>}
          {x.edited && x.by_ai && <span>{T.edited}</span>}
          {waiting && x.by_ai && <span className={x.review.state === "match" ? "is-ok" : x.review.state === "differ" ? "is-look" : ""}>{K.check[x.review.state]}</span>}
          <span className={x.live ? "is-ok" : ""}>{x.live ? K.shown : K.hidden}</span>
        </span>
      </header>
      {draft ? (
        <form
          className="t-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await onSave(draft)) setDraft(null);
          }}
        >
          {LANGS.map((l) => (
            <Field key={l} label={K.langs[l]} wide>
              <textarea rows={2} lang={l} maxLength={400} value={draft[l]} onChange={(e) => setDraft({ ...draft, [l]: e.target.value })} data-testid={`${id}-${l}`} />
            </Field>
          ))}
          {x.status === "done" && <p className="t-kt">{K.liveEdit}</p>}
          <div className="t-row">
            <button type="submit" className="t-kc is-hi" disabled={busy} data-testid={`${id}-save`}>
              {busy ? T.saving : T.save}
            </button>
            <button type="button" className="t-kc" onClick={() => setDraft(null)}>
              {T.cancel}
            </button>
          </div>
        </form>
      ) : (
        <>
          <dl className="t-why">
            {[
              [T.meaning, x.meaning],
              [K.formula, x.formation],
              [K.basis, x.basis],
            ].map(
              ([a, b]) =>
                b && (
                  <div key={a}>
                    <dt>{a}</dt>
                    <dd>{b}</dd>
                  </div>
                ),
            )}
            {LANGS.map(
              (l) =>
                x.content[l] && (
                  <div key={l} className="is-tip">
                    <dt>
                      <span lang="ja">コツ</span>, {K.langs[l]}
                    </dt>
                    <dd lang={l}>{x.content[l]}</dd>
                  </div>
                ),
            )}
          </dl>
          {writing ? (
            <p className="t-kt" role="status">
              {K.writingOne}
            </p>
          ) : x.status === "failed" ? (
            <p className="t-look">{x.error}</p>
          ) : x.changed ? (
            <p className="t-look">{waiting ? K.changed : K.changedLive}</p>
          ) : !x.content.id ? (
            <p className="t-look">{K.empty}</p>
          ) : (
            waiting && x.review.state === "differ" && <p className="t-look">{x.review.problem || K.check.differ}</p>
          )}
          {waiting && x.live && <p className="t-kt">{K.replaces}</p>}
          {again !== null && (
            <form
              className="t-swap"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await onAgain(again)) setAgain(null);
              }}
            >
              <input aria-label={T.rewritePh} placeholder={T.rewritePh} maxLength={500} value={again} onChange={(e) => setAgain(e.target.value)} />
              <button type="submit" className="t-kc is-hi" disabled={busy} data-testid={`${id}-again-go`}>
                {K.withAi}
              </button>
              <button type="button" className="t-kc" onClick={() => setAgain(null)}>
                {T.cancel}
              </button>
            </form>
          )}
          {!writing && (
            <footer className="t-row">
              {waiting && (
                <button type="button" className="t-kc is-ok" disabled={busy || !canApprove(x)} onClick={onApprove} data-testid={`${id}-approve`}>
                  {K.approve}
                </button>
              )}
              {ai && again === null && (
                <button type="button" className="t-kc" disabled={busy} onClick={() => setAgain("")} data-testid={`${id}-again`}>
                  {x.content.id ? K.again : K.withAi}
                </button>
              )}
              <button type="button" className="t-kc" disabled={busy} onClick={() => setDraft(x.content)} data-testid={`${id}-edit`}>
                {x.content.id ? T.edit : K.self}
              </button>
              {x.status === "ready" && <Sure T={T} label={K.discard} ask={K.discardAsk} disabled={busy} onYes={onDiscard} testId={`${id}-discard`} />}
              {x.status === "done" && <Sure T={T} label={K.withdraw} ask={K.withdrawAsk} disabled={busy} onYes={onDiscard} testId={`${id}-withdraw`} />}
            </footer>
          )}
        </>
      )}
    </article>
  );
}

/** Kartu コツ di halaman tinjauan naskah dan video. Hanya untuk pola di Grammar Library. */
export function TipBox({ T, patternKey, onChanged }: { T: DeskText; patternKey: string; /** Papan di halaman tinjauan dimuat ulang. */ onChanged: () => void }) {
  const K = T.kotsu;
  const [x, setX] = useState<Tip | null>(null);
  const [busy, setBusy] = useState<"again" | "other" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isPattern = patternKey.startsWith("grammar:");
  const at = `${TIP_URL}/one?key=${encodeURIComponent(patternKey)}`;
  useEffect(() => {
    if (!isPattern) return;
    let alive = true;
    api(at, tipSchema).then(
      (d) => alive && setX(d),
      (e) => alive && setError(message(e, T.failed)),
    );
    return () => {
      alive = false;
    };
  }, [at, isPattern, T]);
  if (!isPattern) return null;
  const run = async (name: "again" | "other", work: () => Promise<Tip>) => {
    setBusy(name);
    setError(null);
    try {
      setX(await work());
      onChanged();
      return true;
    } catch (e) {
      setError(message(e, T.notSaved));
      return false;
    } finally {
      setBusy(null);
    }
  };
  const send = (path: string, method: "PUT" | "POST", body: object) => api(`${TIP_URL}${path}`, tipSchema, { method, body: { key: patternKey, ...body } });
  return (
    <section className="t-tipbox" data-testid="tip-box">
      <h3>{K.title}</h3>
      {error && <Notice tone="warn" text={error} testId="tip-error" />}
      {x && (
        <TipCard
          T={T}
          x={x}
          ai
          busy={!!busy}
          rewriting={busy === "again"}
          onSave={(content) => run("other", () => send("/one", "PUT", { content }))}
          onAgain={(note) => run("again", () => send("/one/rewrite", "POST", { note }))}
          onApprove={() =>
            void run("other", async () => {
              const out = await api(`${TIP_URL}/approve`, tipApproveSchema, { method: "POST", body: { keys: [patternKey] } });
              if (out.skipped.length) throw new Error(K.skipped[out.skipped[0].code]);
              return api(at, tipSchema);
            })
          }
          onDiscard={() =>
            void run("other", async () => {
              await api(at, null, { method: "DELETE" });
              return api(at, tipSchema);
            })
          }
        />
      )}
    </section>
  );
}
