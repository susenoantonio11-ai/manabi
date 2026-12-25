"use client";

/** Tombol kecil yang dipakai di seluruh menu Atur ujianmu (docs/129). */
import type { ReactNode } from "react";
import type { SetupText } from "./setup-text";

export function Pick<V extends string | number>({ label, options, value, text, onPick, className = "", testId }: { label: string; options: readonly V[]; value: V | null; text: (v: V) => string; onPick: (v: V) => void; className?: string; testId: string }) {
  return (
    <div className={`a-sg ${className}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={o === value} onClick={() => onPick(o)} data-testid={`${testId}-${o}`}>
          {text(o)}
        </button>
      ))}
    </div>
  );
}

/** Satu tombol dasar, lalu pilihan yang boleh dipasang bersamaan. */
export function PickMany<V extends string>({ label, none, options, value, text, onPick, testId }: { label: string; none: string; options: readonly V[]; value: V[]; text: (v: V) => string; onPick: (v: V[]) => void; testId: string }) {
  return (
    <div className="a-mm" role="group" aria-label={label}>
      <button type="button" className="d" aria-pressed={!value.length} onClick={() => onPick([])} data-testid={`${testId}-none`}>
        {none}
      </button>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={value.includes(o)} onClick={() => onPick(value.includes(o) ? value.filter((x) => x !== o) : options.filter((x) => x === o || value.includes(x)))} data-testid={`${testId}-${o}`}>
          <i aria-hidden />
          {text(o)}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ T, value, text, min, max, onChange, testId }: { T: SetupText; value: number; text: string; min: number; max: number; onChange: (n: number) => void; testId: string }) {
  return (
    <div className="a-st" data-testid={testId}>
      <button type="button" aria-label={T.less} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 5))}>
        −
      </button>
      <output>{text}</output>
      <button type="button" aria-label={T.more} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 5))}>
        +
      </button>
    </div>
  );
}

export function Rule({ title, note, wide, children }: { title: string; note?: string | false | null; /** Isi selebar bagian ini, di bawah pilihannya. */ wide?: ReactNode; children: ReactNode }) {
  return (
    <div className="a-rl">
      <h3>{title}</h3>
      <div>
        {children}
        {note && <p className="a-kt">{note}</p>}
      </div>
      {wide}
    </div>
  );
}
