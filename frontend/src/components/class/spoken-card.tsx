"use client";

/**
 * Naskah acuan video Sensei (docs/104): kalimat yang benar-benar dibacakan, sumber subtitle dan sulih suara. Kartu tinjauan menunjukkan
 * kalimat yang salah didengar mesin beserta tulisan yang benar, dan panel naskah menunjukkan kode bahasa tiap kalimat sebelum video dibuat.
 */
import { useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, Languages, Loader2, Search } from "lucide-react";
import { timeText, type SpokenScript } from "@/lib/explainer-videos";
import { scriptPattern } from "@/lib/script-pattern";

type Tx = (key: string, vars?: Record<string, string | number>) => string;

function Lines({ rows }: { rows: { code: string; text: string }[] }) {
  return (
    <ol className="spk-lines">
      {rows.map((l, i) => (
        <li key={i}>
          <span className="spk-code">{l.code}</span> <span>{l.text}</span>
        </li>
      ))}
    </ol>
  );
}

export function SpokenCard({ s, live, dirty, busy, vx, onPlay, onApply, onFind, onPaste }: {
  s: SpokenScript;
  live: boolean;
  dirty: boolean;
  busy: string | null;
  vx: Tx;
  onPlay: (at: number) => void;
  onApply: () => void;
  onFind: () => void;
  onPaste: (text: string) => void;
}) {
  const sx: Tx = (key, vars) => vx(`spoken.${key}`, vars);
  const [text, setText] = useState("");
  const wait = busy === "spoken";
  return (
    <section className="mam-card exs-wide" aria-labelledby="spk-title" data-testid="spk-card" data-origin={s.origin ?? "none"} data-waiting={s.waiting}>
      <header className="mam-card-head">
        <h3 id="spk-title">
          <Languages className="size-4" aria-hidden /> {sx("title")}
        </h3>
        <span className={`exs-status is-${s.waiting ? "review" : s.exact ? "approved" : "generating"}`}>{sx(s.waiting ? "state.fix" : s.exact ? "state.exact" : "state.heard")}</span>
      </header>
      <p className="mam-hint">{s.origin ? sx(`from.${s.origin}`, { t: s.title }) : sx("from.none")}</p>
      {s.changed.length > 0 && <p className="spk-found">{sx(s.waiting ? "found" : "fixed", { n: s.changed.length })}</p>}
      {s.changed.length > 0 && (
        <ul className="spk-changes" data-testid="spk-changes">
          {s.changed.map((c, i) => (
            <li key={i}>
              <button type="button" className="mam-btn" onClick={() => onPlay(c.start)} aria-label={vx("captionAt", { t: timeText(c.start) })}>
                {timeText(c.start)}
              </button>
              <span>
                {c.before && <del>{c.before}</del>} <b>{c.after}</b>
              </span>
            </li>
          ))}
        </ul>
      )}
      {s.waiting && (
        <>
          {dirty && <p className="mam-hint is-warn">{sx("dirty")}</p>}
          <div className="exs-actions">
            <button type="button" className="dk-btn" onClick={onApply} disabled={!!busy || dirty} data-testid="spk-apply">
              {wait ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />} {sx("apply")}
            </button>
            <p className="mam-hint">{sx(live ? "applyLive" : "applyHint")}</p>
          </div>
        </>
      )}
      {s.lines.length > 0 && (
        <details>
          <summary>{sx("lines", { n: s.lines.length })}</summary>
          <Lines rows={s.lines.map((l, i) => ({ code: `${String(i + 1).padStart(2, "0")} ${l.lang.toUpperCase()}`, text: l.text }))} />
        </details>
      )}
      {s.origin !== "manabi" && s.origin !== "parent" && (
        <details open={!s.origin} data-testid="spk-paste-box">
          <summary>{sx("pasteTitle")}</summary>
          <p className="mam-hint">{sx("pasteHint")}</p>
          <label className="mam-field">
            <span className="sr-only">{sx("pasteTitle")}</span>
            <textarea rows={4} maxLength={20000} value={text} placeholder={sx("placeholder")} onChange={(e) => setText(e.target.value)} data-testid="spk-text" />
          </label>
          <div className="exs-actions">
            <button type="button" className="mam-btn" onClick={() => onPaste(text)} disabled={!!busy || dirty || !text.trim()} data-testid="spk-paste">
              <FileText className="size-4" aria-hidden /> {sx("paste")}
            </button>
            <button type="button" className="mam-btn" onClick={onFind} disabled={!!busy || dirty} data-testid="spk-find">
              {wait ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />} {sx("find")}
            </button>
          </div>
        </details>
      )}
    </section>
  );
}

/** Kode bahasa tiap kalimat, diperiksa sebelum suara dan video dibuat. */
export function ScriptPattern({ parts, lang, title, vx }: { parts: string[]; lang: string; title: string; vx: Tx }) {
  const sx: Tx = (key, vars) => vx(`spoken.${key}`, vars);
  const rows = scriptPattern(parts, lang, title);
  const bad = rows.filter((r) => r.issue);
  if (!rows.length) return null;
  return (
    <div className="exv-like spk-pattern" data-testid="spk-pattern" data-bad={bad.length}>
      <h4>{sx("patternTitle")}</h4>
      <p className="mam-hint">{sx("patternHint")}</p>
      {bad.length > 0 ? (
        <ul className="exs-issues">
          {bad.map((r) => (
            <li key={r.code}>
              <AlertTriangle className="size-4" aria-hidden />
              <span>
                <span className="spk-code">{r.code}</span> {r.text} <b>{sx(`issue.${r.issue}`, { w: r.word ?? "" })}</b>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="spk-ok">
          <CheckCircle2 className="size-4" aria-hidden /> {sx("patternOk", { n: rows.length })}
        </p>
      )}
      <details>
        <summary>{sx("lines", { n: rows.length })}</summary>
        <Lines rows={rows} />
      </details>
    </div>
  );
}
