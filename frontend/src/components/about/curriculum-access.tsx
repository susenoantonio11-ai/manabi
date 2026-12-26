"use client";

/** Pilihan siapa yang boleh, dengan tombol Simpan yang berubah menjadi Tersimpan, sama dengan pengaturan di Smart Exam Room (docs/139). */
import { useState } from "react";
import type { CurriculumText } from "./curriculum-text";

type Props<A extends string> = { T: CurriculumText; name: string; title: string; labels: Record<A, string>; value: A; disabled?: boolean; save: (value: A) => Promise<unknown>; onSaved: () => void };

export function AccessChoice<A extends string>({ T, name, title, labels, value, disabled, save, onSaved }: Props<A>) {
  const [saved, setSaved] = useState(value);
  const [server, setServer] = useState(value);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (server !== value) {
    // Nilai dari server berubah: pilihan yang belum disimpan tetap dipertahankan
    setServer(value);
    setSaved(value);
    if (draft === saved) setDraft(value);
  }
  const changed = draft !== saved;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await save(draft);
      setSaved(draft);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset className="cu-access" disabled={disabled || busy}>
      <legend>{title}</legend>
      {(Object.keys(labels) as A[]).map((a) => (
        <label key={a}>
          <input type="radio" name={`cu-${name}`} checked={draft === a} onChange={() => setDraft(a)} data-testid={`cu-${name}-${a}`} />
          {labels[a]}
        </label>
      ))}
      <button type="button" className={`jh-btn${changed ? " is-black" : ""}`} disabled={!changed} onClick={() => void submit()} data-testid={`cu-${name}-save`}>
        {busy ? T.saving : changed ? T.save : T.saved}
      </button>
      {error && (
        <p role="alert" className="cu-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}
