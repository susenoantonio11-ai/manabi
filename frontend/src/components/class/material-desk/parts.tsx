"use client";

/** Bagian kecil yang dipakai semua meja di Tambah Materi (docs/131). */
import { useState, type ReactNode } from "react";
import { Check, TriangleAlert } from "lucide-react";
import type { DeskText } from "./desk-text";

export function Head({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="t-hd">
      <div>
        <h2 className="jh-serif">{title}</h2>
        {note && <p>{note}</p>}
      </div>
      {children}
    </div>
  );
}

export function Pick<V extends string | number>({ label, options, value, text, onPick, className = "", testId }: { label: string; options: readonly V[]; value: V | null; text: (v: V) => ReactNode; onPick: (v: V) => void; className?: string; testId: string }) {
  return (
    <div className={`t-sg ${className}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={o === value} onClick={() => onPick(o)} data-testid={`${testId}-${o}`}>
          {text(o)}
        </button>
      ))}
    </div>
  );
}

export function Rule({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="t-rl">
      <h3>{title}</h3>
      <div>{children}</div>
    </div>
  );
}

/** beside: nama kolom di kiri isiannya, sebaris dengan pilihan di atas dan di bawahnya. */
export function Field({ label, wide, beside, children }: { label: string; wide?: boolean; beside?: boolean; children: ReactNode }) {
  return (
    <label className={`t-f${wide ? " is-wide" : ""}${beside ? " t-lf" : ""}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function Tick({ checked, onChange, disabled, children, testId }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; children: ReactNode; testId: string }) {
  return (
    <label className="t-tick">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} data-testid={testId} />
      <span>{children}</span>
    </label>
  );
}

export type NoticeData = { tone: "ok" | "warn"; text: string; list?: string[] };
export function Notice({ tone, text, list, testId = "am-notice" }: NoticeData & { testId?: string }) {
  const Icon = tone === "ok" ? Check : TriangleAlert;
  return (
    <div className={`t-nt is-${tone}`} role={tone === "ok" ? "status" : "alert"} data-testid={testId}>
      <Icon aria-hidden />
      <div>
        <p>{text}</p>
        {!!list?.length && (
          <ul>
            {list.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Tombol yang tidak bisa dibatalkan bertanya dulu di tempatnya, bukan lewat jendela browser. */
export function Sure({ T, label, ask, onYes, disabled, testId, className = "t-ln" }: { T: DeskText; label: ReactNode; ask: string; onYes: () => void; disabled?: boolean; testId: string; className?: string }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button type="button" className={className} disabled={disabled} onClick={() => setOpen(true)} data-testid={testId}>
        {label}
      </button>
    );
  return (
    <span className="t-sure" role="alert">
      <span>{ask}</span>
      <button
        type="button"
        className="t-kc is-hi"
        onClick={() => {
          setOpen(false);
          onYes();
        }}
        data-testid={`${testId}-yes`}
      >
        {T.yes}
      </button>
      <button type="button" className="t-kc" onClick={() => setOpen(false)}>
        {T.cancel}
      </button>
    </span>
  );
}

export type StepState = "done" | "now" | "wait";
export function Steps({ items }: { items: { id: string; title: string; note: string; state: StepState }[] }) {
  return (
    <ol className="t-steps" data-testid="am-steps">
      {items.map((x, i) => (
        <li key={x.id} className={`is-${x.state}`} data-testid={`am-step-${x.id}`} aria-current={x.state === "now" ? "step" : undefined}>
          <i>{x.state === "done" ? <Check aria-hidden /> : i + 1}</i>
          <div>
            <b>{x.title}</b>
            <span>{x.note}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

export const message = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);
