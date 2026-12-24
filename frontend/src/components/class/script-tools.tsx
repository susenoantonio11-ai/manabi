"use client";

/**
 * Alat naskah video Sensei (docs/86): tag nada, gestur, dan jeda di dalam naskah, gaya bicara, dan perbaikan pelafalan.
 * Hanya pengaturan yang benar-benar diterima HeyGen atau dikerjakan MANABI yang ditampilkan.
 */
import { useLayoutEffect, useRef } from "react";
import { Hand, Loader2, Mic2, Pause, Plus, Sparkles, Trash2 } from "lucide-react";
import { STYLES, type SayAs, type ScriptStyle } from "@/lib/explainer-videos";
import { HAND_TAGS, PAUSES, TONES, fromHeyGen, insertMark, markSegments, plainText } from "@/lib/script-marks";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
const squash = (s: string) => plainText(s).replace(/\s+/g, "");

/** Satu bagian naskah. Tag diberi latar warna lewat lapisan di belakang kotak isian, jadi tetap bisa diketik biasa. */
export function ScriptText({ value, locked, lang, label, testId, showTags, active, onFocus, onChange, mx, sheet = false }: {
  /** Seluruh naskah di satu lembar. Tag bisa ditempel langsung dari HeyGen. */
  sheet?: boolean;
  value: string;
  /** Salam tetap: hanya tag yang boleh berubah. */
  locked: boolean;
  lang: string;
  label: string;
  testId: string;
  showTags: boolean;
  active: boolean;
  onFocus: () => void;
  onChange: (rich: string) => void;
  mx: Tx;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  /** Letak kursor sesudah tag disisipkan, dipasang begitu isinya berganti. */
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (caret.current === null) return;
    ref.current?.focus();
    ref.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);
  const shown = showTags ? value : sheet ? value.split("\n").map(plainText).join("\n") : plainText(value);
  const add = (mark: string) => {
    const el = ref.current;
    if (!el) return;
    const next = insertMark(value, el.selectionStart, mark);
    caret.current = next.caret;
    onChange(next.text);
  };
  const chip = (mark: string, text: string, kind: string) => (
    <button key={mark} type="button" className={`sct-chip is-${kind}`} onMouseDown={(e) => e.preventDefault()} onClick={() => add(`[${mark}]`)} title={`[${mark}]`} data-mark={mark}>
      {text}
    </button>
  );
  return (
    <>
      <div className={`sct-box${sheet ? " is-sheet" : ""}`}>
        <div className="sct-back" aria-hidden>
          {markSegments(shown).map((s, i) => (s.kind === "say" ? <span key={i}>{s.text}</span> : <mark key={i} className={`is-${s.kind}`}>{s.text}</mark>))}
          {"\u200b"}
        </div>
        <textarea
          ref={ref}
          maxLength={sheet ? 12000 : 5000}
          placeholder={sheet ? mx("sheetPlaceholder") : undefined}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text/plain");
            const clean = fromHeyGen(text);
            if (!sheet || clean === text) return;
            e.preventDefault();
            const { selectionStart: a, selectionEnd: b } = e.currentTarget;
            caret.current = a + clean.length;
            onChange(value.slice(0, a) + clean + value.slice(b));
          }}
          lang={lang}
          value={shown}
          readOnly={!showTags}
          aria-label={label}
          onFocus={onFocus}
          onChange={(e) => (!locked || squash(e.target.value) === squash(value)) && onChange(e.target.value)}
          data-testid={testId}
        />
      </div>
      {(active || sheet) && showTags && (
        <div className="sct-tools" data-testid="sct-tools">
          <div role="group" aria-label={mx("tone")}>
            <span><Mic2 className="size-3.5" aria-hidden /> {mx("tone")}</span>
            {TONES.map((t) => chip(t, mx(`tones.${t.replaceAll(" ", "_")}`), "tone"))}
          </div>
          <div role="group" aria-label={mx("gesture")}>
            <span><Hand className="size-3.5" aria-hidden /> {mx("gesture")}</span>
            {HAND_TAGS.map((t) => chip(t, mx(`hands.${t.replaceAll(" ", "_")}`), "gesture"))}
          </div>
          <div role="group" aria-label={mx("pause")}>
            <span><Pause className="size-3.5" aria-hidden /> {mx("pause")}</span>
            {PAUSES.map((n) => chip(`pause ${n}s`, mx("seconds", { n }), "pause"))}
          </div>
          {locked && <p className="mam-hint">{mx("lockedHint")}</p>}
        </div>
      )}
    </>
  );
}

export const NO_STYLE: ScriptStyle = { style: "none", intensity: "strong", gestures: true, custom: "" };
/** Pilihan awal untuk naskah yang belum bertag: meniru video HeyGen milik user. */
export const MY_STYLE: ScriptStyle = { ...NO_STYLE, style: "mine" };
/** Gaya yang dipilih berbeda dari yang sudah dipasang di naskah. */
export const stylePending = (s: ScriptStyle, saved: ScriptStyle | null) => {
  const now = saved ?? NO_STYLE;
  if (s.style === "none" || now.style === "none") return s.style !== now.style;
  return s.style !== now.style || s.intensity !== now.intensity || s.gestures !== now.gestures || (s.style === "custom" && s.custom.trim() !== now.custom.trim());
};

/** Gaya bicara seluruh naskah. AI hanya memilih tag, kalimatnya tidak berubah. */
export function StylePanel({ value: s, plain, pending, busy, blocked, onChange, onApply, mx }: { value: ScriptStyle; /** Naskahnya belum bertag nada atau gestur sama sekali. */ plain: boolean; /** Dipilih, tetapi belum dipasang di naskah. */ pending: boolean; busy: string | null; blocked: boolean; onChange: (s: ScriptStyle) => void; onApply: (s: ScriptStyle) => void; mx: Tx }) {
  const patch = (p: Partial<ScriptStyle>) => onChange({ ...s, ...p });
  const pair = <V extends string | boolean>(label: string, value: V, items: [V, string][], set: (v: V) => void, id: string) => (
    <div className="sct-row" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="sct-pair">
        {items.map(([v, text]) => (
          <button key={String(v)} type="button" aria-pressed={value === v} className={value === v ? "is-active" : ""} onClick={() => set(v)} data-testid={`sct-${id}-${v}`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
  const missing = s.style === "custom" && !s.custom.trim();
  /** Tanpa gaya di naskah tanpa tag: tidak ada yang berubah, jadi tombolnya dimatikan dengan alasannya. */
  const nothing = s.style === "none" && plain;
  // Kekuatan dan gestur hanya ada artinya bersama gaya
  const styled = s.style === "none" ? ({ style: "mine" } as const) : {};
  return (
    <section className="exm-step" aria-labelledby="sct-style" data-testid="sct-style">
      <h5 id="sct-style">{mx("styleTitle")}</h5>
      <div className="sct-styles" role="group" aria-label={mx("styleTitle")}>
        {STYLES.map((v) => (
          <button key={v} type="button" aria-pressed={s.style === v} className={s.style === v ? "is-active" : ""} onClick={() => patch({ style: v })} data-testid={`sct-style-${v}`}>
            {mx(`styles.${v}`)}
          </button>
        ))}
      </div>
      {s.style === "custom" && <textarea className="sct-custom" rows={2} maxLength={400} value={s.custom} placeholder={mx("customPlaceholder")} aria-label={mx("styles.custom")} onChange={(e) => patch({ custom: e.target.value })} data-testid="sct-custom" />}
      {pair(mx("intensity"), s.intensity, [["subtle", mx("subtle")], ["strong", mx("strong")]], (intensity) => patch({ ...styled, intensity }), "intensity")}
      {pair(mx("gesture"), s.gestures, [[false, mx("without")], [true, mx("with")]], (gestures) => patch({ ...styled, gestures }), "gestures")}
      <p className={`mam-hint${nothing ? " is-warn" : ""}`}>{nothing ? mx("nothing") : missing ? mx("customNeed") : blocked ? mx("needText") : mx(s.style === "none" ? "noneHint" : "styleHint")}</p>
      {pending && !missing && !blocked && <p className="mam-hint is-warn" role="status" data-testid="sct-waiting">{mx("styleWaiting", { s: mx(`styles.${s.style}`) })}</p>}
      <div className="exs-actions">
        <button type="button" className="dk-btn" disabled={!!busy || missing || blocked || nothing} onClick={() => onApply(s)} data-testid="sct-apply">
          {busy === "style" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />} {mx(busy === "style" ? "styling" : "apply")}
        </button>
      </div>
    </section>
  );
}

/** Kata yang salah dibaca mesin. Papan tetap memakai tulisan aslinya. */
export function SayList({ says, script, onChange, mx }: { says: SayAs[]; script: string; onChange: (s: SayAs[]) => void; mx: Tx }) {
  const patch = (i: number, p: Partial<SayAs>) => onChange(says.map((s, j) => (j === i ? { ...s, ...p } : s)));
  return (
    <section className="exm-step" aria-labelledby="sct-says" data-testid="sct-says">
      <h5 id="sct-says">{mx("sayTitle")}</h5>
      <p className="mam-hint">{mx("sayHint")}</p>
      {says.map((s, i) => (
        <div key={i} className="sct-say">
          <input value={s.word} maxLength={60} placeholder={mx("sayWord")} aria-label={mx("sayWord")} onChange={(e) => patch(i, { word: e.target.value })} data-testid={`sct-word-${i}`} />
          <input value={s.say} maxLength={120} placeholder={mx("sayAs")} aria-label={mx("sayAs")} onChange={(e) => patch(i, { say: e.target.value })} data-testid={`sct-say-${i}`} />
          <button type="button" className="mam-icon-btn" onClick={() => onChange(says.filter((_, j) => j !== i))} aria-label={mx("sayRemove", { n: i + 1 })}>
            <Trash2 className="size-4" aria-hidden />
          </button>
          {s.word.trim() && !script.includes(s.word.trim()) && <p className="mam-hint is-warn">{mx("sayMissing")}</p>}
        </div>
      ))}
      <button type="button" className="mam-btn" disabled={says.length >= 60} onClick={() => onChange([...says, { word: "", say: "" }])} data-testid="sct-say-add">
        <Plus className="size-4" aria-hidden /> {mx("sayAdd")}
      </button>
    </section>
  );
}
