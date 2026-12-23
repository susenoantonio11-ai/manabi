"use client";

/**
 * AI assistant for smartboard (docs/89). AI menulis papan dari ucapan video, tanpa berkas materi. Kartu ini menjalankannya dan
 * menunjukkan baris yang perlu diperiksa: yang ditambahkan AI dan contoh yang tidak terdengar di video.
 */
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, RotateCcw, Sparkles, StickyNote } from "lucide-react";
import type { BoardAssistant } from "@/lib/explainer-videos";

type Tx = (key: string, vars?: Record<string, string | number>) => string;

export function BoardAssistantCard({
  a,
  ready,
  dirty,
  busy,
  written,
  vx,
  onWrite,
  onUndo,
  onNote,
}: {
  a: BoardAssistant | null;
  /** Ucapan video sudah terbaca. */
  ready: boolean;
  /** Ada perubahan papan yang belum disimpan. */
  dirty: boolean;
  busy: string | null;
  /** Tulisan ini sudah ada di papan (isi editor). */
  written: (text: string) => boolean;
  vx: Tx;
  onWrite: (request: string) => void;
  onUndo: () => void;
  /** Tulis contoh ini di detik video yang sedang dijeda. */
  onNote: (text: string) => void;
}) {
  const ax: Tx = (key, vars) => vx(`assistant.${key}`, vars);
  const [request, setRequest] = useState(a?.request ?? "");
  const [sure, setSure] = useState(false);
  const wait = a?.status === "wait";
  const blocked = dirty && !a?.proposal;
  const skipped = a?.status === "ready" ? a.skipped.filter((s) => !written(s)) : [];
  return (
    <section className="mam-card exs-wide" aria-labelledby="exa-title" data-testid="exa-card" data-status={a?.status ?? "none"}>
      <header className="mam-card-head">
        <h3 id="exa-title">
          <Sparkles className="size-4" aria-hidden /> {ax("title")}
        </h3>
        {a && <span className={`exs-status is-${{ wait: "generating", ready: "approved", failed: "failed" }[a.status]}`}>{ax(`status.${a.status}`)}</span>}
      </header>
      <p className="mam-hint">{ax("hint")}</p>
      {wait && (
        <p className="exs-wait" role="status">
          <Loader2 className="size-5 animate-spin" aria-hidden /> {ax(ready ? "writing" : "waitVideo")}
        </p>
      )}
      {a?.status === "failed" && (
        <p className="mam-error" role="alert" data-testid="exa-error">
          <AlertTriangle className="inline size-4" aria-hidden /> {a.error}
        </p>
      )}
      {a?.status === "ready" && (
        <>
          <p className="exm-sum" role="status" data-testid="exa-summary">
            <CheckCircle2 className="size-4" aria-hidden /> <span>{ax("summary", { n: a.lines })}</span>
          </p>
          {a.proposal && (
            <p className="mam-hint is-warn" data-testid="exa-proposal">
              <AlertTriangle className="inline size-4" aria-hidden /> {ax("proposal")}
            </p>
          )}
          {a.added.length > 0 && (
            <>
              <h4 className="exm-h">{ax("addedTitle", { n: a.added.length })}</h4>
              <ul className="exm-lines">
                {a.added.map((text) => (
                  <li key={text} data-testid="exa-added">
                    <span className="exs-status">{ax("added")}</span>
                    <p>{text}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
          {skipped.length > 0 && (
            <>
              <h4 className="exm-h">{ax("skippedTitle", { n: skipped.length })}</h4>
              <ul className="exm-lines">
                {skipped.map((text) => (
                  <li key={text} data-testid="exa-skipped">
                    <span className="exs-status">{vx("board.state.missing")}</span>
                    <p>{text}</p>
                    <div className="exm-do">
                      <button type="button" className="mam-btn is-small" onClick={() => onNote(text)} disabled={!!busy}>
                        <StickyNote className="size-4" aria-hidden /> {vx("board.addNote")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
      {!wait && (
        <>
          <label className="mam-field exs-request">
            <span>{ax("request")}</span>
            <textarea rows={2} maxLength={1000} value={request} placeholder={ax("requestPlaceholder")} onChange={(e) => setRequest(e.target.value)} data-testid="exa-request" />
          </label>
          {blocked && <p className="mam-hint is-warn">{ax("saveFirst")}</p>}
          <div className="exs-actions">
            <button type="button" className="dk-btn" onClick={() => onWrite(request.trim())} disabled={!!busy || blocked} data-testid="exa-write">
              {busy === "assistant" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />} {ax(a?.status === "ready" ? "again" : "write")}
            </button>
            {a?.undo && (
              <button type="button" className="mam-btn" onClick={() => (sure ? onUndo() : setSure(true))} disabled={!!busy} data-testid="exa-undo">
                <RotateCcw className="size-4" aria-hidden /> {ax(sure ? "undoSure" : a.proposal ? "discard" : "undo")}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
