"use client";

/**
 * Berkas materi untuk papan video HeyGen (docs/75). Guru mengunggah materinya, server mencocokkannya dengan ucapan lalu
 * menyusun papan. Kartu ini melaporkan tiap baris materi: ditulis, dibetulkan, dicatat, atau belum terdengar di video.
 */
import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, Loader2, Play, RotateCcw, StickyNote, Trash2, Upload } from "lucide-react";
import { MATERIAL_MAX_MB, timeText, type BoardLine, type BoardMaterial } from "@/lib/explainer-videos";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
const WRITTEN = ["same", "fixed", "note"];

/** Isian berkas materi, sama di kartu unggah dan di tinjauan video. Semua jenis berkas bisa dipilih, isinya diperiksa server. */
export function MaterialField({ label, file, onPick, inputRef, testId }: { label: string; file: File | null; onPick: (f: File | null) => void; inputRef: React.RefObject<HTMLInputElement | null>; testId: string }) {
  return (
    <label className="mam-field is-wide">
      <span>{label}</span>
      <input ref={inputRef} type="file" onChange={(e) => onPick(e.target.files?.[0] ?? null)} data-testid={testId} data-picked={!!file} />
    </label>
  );
}

export function BoardMaterialCard({
  board,
  vx,
  busy,
  pct,
  written,
  onUpload,
  onSync,
  onRemove,
  onHear,
  onUse,
  onNote,
}: {
  board: BoardMaterial | null;
  vx: Tx;
  busy: string | null;
  pct: number | null;
  /** Tulisan ini sudah ada di papan (isi editor). */
  written: (text: string) => boolean;
  onUpload: (file: File) => Promise<boolean>;
  onSync: () => void;
  onRemove: () => void;
  /** null = video belum siap diputar atau diedit. */
  onHear: ((line: BoardLine) => void) | null;
  onUse: (line: BoardLine) => void;
  onNote: (line: BoardLine) => void;
}) {
  const bx = (key: string, vars?: Record<string, string | number>) => vx(`board.${key}`, vars);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const send = async () => {
    setProblem(null);
    if (!file) {
      input.current?.focus();
      return setProblem(bx("pick"));
    }
    if (file.size > MATERIAL_MAX_MB * 1024 * 1024) return setProblem(bx("tooBig", { n: MATERIAL_MAX_MB }));
    if (!(await onUpload(file))) return;
    setFile(null);
    if (input.current) input.current.value = "";
  };
  const lines = board?.lines ?? [];
  const count = (...states: BoardLine["state"][]) => lines.filter((l) => states.includes(l.state)).length;
  const check = lines.filter((l) => l.state !== "same" && l.state !== "fixed");
  const fixed = lines.filter((l) => l.state === "fixed");
  const row = (l: BoardLine, i: number) => {
    const on = written(l.text);
    return (
      <li key={i} data-state={l.state} data-testid="exb-line">
        <span className={`exs-status ${WRITTEN.includes(l.state) || on ? "is-approved" : ""}`}>{bx(`state.${on && !WRITTEN.includes(l.state) ? "used" : l.state}`)}</span>
        <div>
          <p>{l.text}</p>
          {l.heard && (
            <small>
              {bx("heard")} {l.heard}
            </small>
          )}
        </div>
        {onHear && (
          <div className="exm-do">
            {l.start !== null && (
              <button type="button" className="mam-btn is-small" onClick={() => onHear(l)}>
                <Play className="size-4" aria-hidden /> {timeText(l.start)}
              </button>
            )}
            {l.state === "close" && !on && (
              <button type="button" className="mam-btn is-small" onClick={() => onUse(l)} disabled={!!busy} data-testid="exb-use">
                {bx("use")}
              </button>
            )}
            {l.state === "missing" && !on && (
              <button type="button" className="mam-btn is-small" onClick={() => onNote(l)} disabled={!!busy} data-testid="exb-note">
                <StickyNote className="size-4" aria-hidden /> {bx("addNote")}
              </button>
            )}
          </div>
        )}
      </li>
    );
  };

  return (
    <section className="mam-card exs-wide" aria-labelledby="exb-title" data-testid="exb-card" data-status={board?.status ?? "none"} data-ai={board?.ai ?? ""}>
      <header className="mam-card-head">
        <h3 id="exb-title">
          <FileText className="size-4" aria-hidden /> {bx("title")}
        </h3>
        {board && (
          <span className={`exs-status is-${{ reading: "generating", ready: "approved", failed: "failed" }[board.status]}`}>{bx(`status.${board.status}`)}</span>
        )}
      </header>
      <p className="mam-hint">{bx("hint")}</p>
      {board && (
        <p className="exm-file">
          <FileText className="size-4" aria-hidden /> <b>{board.filename}</b>
        </p>
      )}
      {board?.status === "reading" && (
        <p className="exs-wait" role="status">
          <Loader2 className="size-5 animate-spin" aria-hidden /> {board.queued ? bx("queued") : board.pages > board.read ? bx("scanning", { a: board.read, b: board.pages }) : bx("reading")}
        </p>
      )}
      {board?.status === "failed" && (
        <p className="mam-error" role="alert" data-testid="exb-error">
          <AlertTriangle className="inline size-4" aria-hidden /> {board.error}
        </p>
      )}
      {board?.warnings.map((w) => (
        <p key={w} className="mam-hint">
          <AlertTriangle className="inline size-4" aria-hidden /> {w}
        </p>
      ))}
      {board?.status === "ready" && !lines.length && <p className="mam-hint">{bx("waitVideo")}</p>}
      {lines.length > 0 && (
        <>
          <p className="exm-sum" role="status" data-testid="exb-summary">
            <CheckCircle2 className="size-4" aria-hidden /> <span>
              {bx("summary", { a: count("same", "fixed"), n: lines.length })}
              {count("fixed") > 0 && bx("summaryFixed", { n: count("fixed") })}
              {count("note") > 0 && bx("summaryNotes", { n: count("note") })}
            </span>
          </p>
          {board?.proposal && (
            <p className="mam-hint is-warn" data-testid="exb-proposal">
              <AlertTriangle className="inline size-4" aria-hidden /> {bx("proposal")}
            </p>
          )}
          {board?.ai === "wait" && (
            <p className="exs-audio" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden /> {bx("aiWait")}
            </p>
          )}
          {board?.ai === "off" && <p className="mam-hint">{bx("aiOff")}</p>}
          {check.length > 0 && (
            <>
              <h4 className="exm-h">{bx("checkTitle", { n: check.length })}</h4>
              <ul className="exm-lines">{check.map(row)}</ul>
            </>
          )}
          {fixed.length > 0 && (
            <details className="exm-more">
              <summary>{bx("fixedTitle", { n: fixed.length })}</summary>
              <ul className="exm-lines">{fixed.map(row)}</ul>
            </details>
          )}
        </>
      )}
      <div className="mam-fields exs-fields">
        <MaterialField label={bx(board ? "replace" : "file")} file={file} inputRef={input} testId="exb-file" onPick={(f) => {
            setFile(f);
            setProblem(null);
          }} />
      </div>
      <p className="mam-hint">{bx("formats", { n: MATERIAL_MAX_MB })}</p>
      {problem && (
        <p className="mam-error" role="alert">
          <AlertTriangle className="inline size-4" aria-hidden /> {problem}
        </p>
      )}
      {busy === "board" && pct !== null && (
        <p className="exs-audio" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden /> {vx("uploading", { n: Math.round(pct) })}
        </p>
      )}
      <div className="exs-actions">
        <button type="button" className="dk-btn" onClick={() => void send()} disabled={!!busy} data-testid="exb-upload">
          {busy === "board" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />} {bx("upload")}
        </button>
        {lines.length > 0 && (
          <button type="button" className="mam-btn" onClick={onSync} disabled={!!busy} data-testid="exb-sync">
            <RotateCcw className="size-4" aria-hidden /> {bx("sync")}
          </button>
        )}
        {board && (
          <button type="button" className="mam-btn" onClick={() => (sure ? onRemove() : setSure(true))} disabled={!!busy} data-testid="exb-remove">
            <Trash2 className="size-4" aria-hidden /> {bx(sure ? "removeSure" : "remove")}
          </button>
        )}
      </div>
    </section>
  );
}
