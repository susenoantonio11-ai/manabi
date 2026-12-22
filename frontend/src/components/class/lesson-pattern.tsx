"use client";

/**
 * Pola kalimat yang belum ada di daftar (docs/70): guru mengetik polanya, AI mengisi materi sesuai perintah atau guru mengisi
 * sendiri, lalu pola itu disimpan dan langsung terpilih untuk naskah AI dan video HeyGen. Khusus admin (/admin/explainers/patterns).
 */
import { useState } from "react";
import { z } from "zod";
import { AlertTriangle, Loader2, PenLine, Plus, Save, Sparkles, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { grammarDetailSchema, grammarItemSchema, type GrammarItem } from "@/lib/grammar-schemas";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
export type PatternProgram = "jlpt" | "jft";

const TEXTS = ["reading", "romaji", "category", "meaning_id", "meaning_en", "explanation_id", "explanation_en", "formation", "connections", "usage_notes", "nuance", "formality", "common_mistakes", "exam_tips"] as const;
const text = z.string().nullish().transform((v) => v ?? "");
const draftSchema = z.object({
  pattern: z.string(),
  ...(Object.fromEntries(TEXTS.map((f) => [f, text])) as Record<(typeof TEXTS)[number], typeof text>),
  similar: z.array(z.object({ pattern: z.string(), difference_id: text })),
  examples: z.array(z.object({ ja: z.string(), id: text, en: text })),
});
type Draft = z.infer<typeof draftSchema>;
const suggestSchema = z.object({ draft: draftSchema, ai_fields: z.array(z.string()) });
const savedSchema = z.object({ key: z.string(), item: grammarItemSchema, created: z.boolean() });
const EMPTY = Object.fromEntries(TEXTS.map((f) => [f, ""])) as Record<(typeof TEXTS)[number], string>;
const FIELDS: { id: "meaning_id" | "meaning_en" | "formation" | "explanation_id" | "explanation_en"; rows: number; need?: boolean }[] = [
  { id: "meaning_id", rows: 1, need: true },
  { id: "meaning_en", rows: 1 },
  { id: "formation", rows: 1 },
  { id: "explanation_id", rows: 3 },
  { id: "explanation_en", rows: 3 },
];
const bare = (s: string) => s.normalize("NFKC").replace(/[~～〜\s]/g, "").toLowerCase();
const fail = (e: unknown, other: string) => (e instanceof Error && e.message ? e.message : other);

export function LessonPattern({ program, level, selected, onSaved, onDeleted, tx, id }: { program: PatternProgram; level: number; /** Pola yang sedang dipilih di daftar. */ selected: GrammarItem | null; onSaved: (key: string, level: number) => void; onDeleted: () => void; tx: Tx; id: string }) {
  const px = (key: string, vars?: Record<string, string | number>) => tx(`newPattern.${key}`, vars);
  const [pattern, setPattern] = useState("");
  const [request, setRequest] = useState("");
  const [form, setForm] = useState<{ draft: Draft; ai: string[]; edit: string | null } | null>(null);
  const [busy, setBusy] = useState<"ai" | "save" | "edit" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  // Pola bawaan tidak bisa diubah, hanya yang ditambahkan lewat halaman ini
  const editable = selected && !selected.owned && selected.level_source === "user" ? selected : null;

  const run = async (what: typeof busy, job: () => Promise<void>) => {
    setBusy(what);
    setError(null);
    setNote(null);
    try {
      await job();
    } catch (e) {
      setError(fail(e, tx("failed")));
    } finally {
      setBusy(null);
    }
  };
  /** Pola yang sudah ada langsung dipilih, tanpa memanggil AI. */
  const known = async () => {
    const same = (await api(`/grammar?q=${encodeURIComponent(pattern.trim())}`, z.array(grammarItemSchema))).find((g) => !g.owned && bare(g.pattern) === bare(pattern));
    if (!same) return false;
    if (program === "jft" && !same.in_jft) await api("/admin/explainers/patterns", savedSchema, { method: "POST", body: { program, jlpt_level: same.jlpt_level, pattern: same.pattern } });
    setNote(px("exists", { p: same.pattern, n: same.jlpt_level }));
    setPattern("");
    onSaved(`grammar:${same.id}`, same.jlpt_level);
    return true;
  };
  const suggest = () =>
    run("ai", async () => {
      if (await known()) return;
      const d = await api("/admin/explainers/patterns/suggest", suggestSchema, { method: "POST", body: { pattern: pattern.trim(), jlpt_level: level, request: request.trim() } });
      setForm({ draft: d.draft, ai: d.ai_fields, edit: null });
    });
  const manual = () =>
    run("edit", async () => {
      if (await known()) return;
      setForm({ draft: { ...EMPTY, pattern: pattern.trim(), similar: [], examples: [{ ja: "", id: "", en: "" }] }, ai: [], edit: null });
    });
  const edit = () =>
    run("edit", async () => {
      if (!editable) return;
      const d = await api(`/grammar/${editable.id}`, grammarDetailSchema);
      setSure(false);
      setForm({ draft: draftSchema.parse(d), ai: Object.entries(d.field_origin).filter(([, o]) => o === "ai_generated").map(([f]) => f), edit: editable.id });
    });
  const save = () =>
    run("save", async () => {
      if (!form) return;
      const body = { ...form.draft, examples: form.draft.examples.filter((e) => e.ja.trim()), program, jlpt_level: level, ai_fields: form.ai };
      const d = await api(form.edit ? `/admin/explainers/patterns/${form.edit}` : "/admin/explainers/patterns", savedSchema, { method: form.edit ? "PUT" : "POST", body });
      setForm(null);
      setPattern("");
      setRequest("");
      setNote(px("saved", { p: d.item.pattern }));
      onSaved(d.key, d.item.jlpt_level);
    });
  const remove = () =>
    run("delete", async () => {
      if (!form?.edit) return;
      if (!sure) return setSure(true);
      await api(`/admin/explainers/patterns/${form.edit}`, null, { method: "DELETE" });
      setForm(null);
      onDeleted();
    });
  /** Kolom yang diubah guru tidak lagi dicatat sebagai buatan AI. */
  const patch = (p: Partial<Draft>) => setForm((f) => f && { ...f, draft: { ...f.draft, ...p }, ai: f.ai.filter((x) => !(x in p)) });
  const example = (i: number, p: Partial<Draft["examples"][number]>) => form && patch({ examples: form.draft.examples.map((e, j) => (j === i ? { ...e, ...p } : e)) });
  const spin = <Loader2 className="size-4 animate-spin" aria-hidden />;
  const ready = form && form.draft.pattern.trim() && form.draft.meaning_id.trim() && form.draft.examples.some((e) => e.ja.trim());

  return (
    <div className="exn mam-field is-wide" data-testid={`${id}-new`}>
      {!form ? (
        <>
          <label className="mam-field">
            <span>{px("label")}</span>
            <input lang="ja" maxLength={64} value={pattern} placeholder={px("placeholder")} onChange={(e) => setPattern(e.target.value)} data-testid={`${id}-new-pattern`} />
          </label>
          {pattern.trim() && (
            <>
              <label className="mam-field">
                <span>{px("request")}</span>
                <textarea rows={2} maxLength={1000} value={request} placeholder={px("requestPlaceholder")} onChange={(e) => setRequest(e.target.value)} data-testid={`${id}-new-request`} />
              </label>
              <p className="mam-hint">{px("where", { program: program.toUpperCase(), n: level })}</p>
              <div className="exs-actions">
                <button type="button" className="mam-btn is-primary" onClick={suggest} disabled={!!busy} data-testid={`${id}-new-ai`}>
                  {busy === "ai" ? spin : <Sparkles className="size-4" aria-hidden />} {px(busy === "ai" ? "writing" : "ai")}
                </button>
                <button type="button" className="mam-btn" onClick={manual} disabled={!!busy} data-testid={`${id}-new-manual`}>
                  <PenLine className="size-4" aria-hidden /> {px("manual")}
                </button>
              </div>
            </>
          )}
          {editable && !pattern.trim() && (
            <button type="button" className="mam-btn is-small" onClick={edit} disabled={!!busy} data-testid={`${id}-edit`}>
              {busy === "edit" ? spin : <PenLine className="size-4" aria-hidden />} {px("edit", { p: editable.pattern })}
            </button>
          )}
        </>
      ) : (
        <div className="exn-form" data-testid={`${id}-form`}>
          <p className="exn-title">
            <b lang="ja">{form.draft.pattern}</b>
            <small>
              {program.toUpperCase()} · N{level}
            </small>
          </p>
          <p className="mam-hint">{px(form.ai.length ? "checkAi" : "check")}</p>
          {FIELDS.map((f) => (
            <label key={f.id} className="mam-field">
              <span>
                {px(`fields.${f.id}`)} {f.need && <i>*</i>}
              </span>
              <textarea rows={f.rows} maxLength={f.rows > 1 ? 4000 : 600} value={form.draft[f.id]} onChange={(e) => patch({ [f.id]: e.target.value })} data-testid={`${id}-form-${f.id}`} />
            </label>
          ))}
          {form.draft.examples.map((e, i) => (
            <fieldset key={i} className="exn-example">
              <legend>{px("example", { n: i + 1 })}</legend>
              <input lang="ja" maxLength={400} value={e.ja} aria-label={px("exampleJa", { n: i + 1 })} placeholder="日本語" onChange={(ev) => example(i, { ja: ev.target.value })} data-testid={`${id}-form-ja-${i}`} />
              <input maxLength={600} value={e.id} aria-label={px("exampleId", { n: i + 1 })} placeholder="Indonesia" onChange={(ev) => example(i, { id: ev.target.value })} data-testid={`${id}-form-id-${i}`} />
              <input maxLength={600} value={e.en} aria-label={px("exampleEn", { n: i + 1 })} placeholder="English" onChange={(ev) => example(i, { en: ev.target.value })} />
              <button type="button" className="mam-icon-btn" onClick={() => patch({ examples: form.draft.examples.filter((_, j) => j !== i) })} disabled={form.draft.examples.length < 2} aria-label={px("removeExample", { n: i + 1 })}>
                <Trash2 className="size-4" aria-hidden />
              </button>
            </fieldset>
          ))}
          <button type="button" className="mam-btn is-small" onClick={() => patch({ examples: [...form.draft.examples, { ja: "", id: "", en: "" }] })} disabled={form.draft.examples.length >= 6}>
            <Plus className="size-4" aria-hidden /> {px("addExample")}
          </button>
          <div className="exs-actions">
            <button type="button" className="dk-btn" onClick={save} disabled={!ready || !!busy} data-testid={`${id}-form-save`}>
              {busy === "save" ? spin : <Save className="size-4" aria-hidden />} {px(form.edit ? "update" : "save")}
            </button>
            <button type="button" className="mam-btn" onClick={() => setForm(null)} disabled={!!busy}>
              <X className="size-4" aria-hidden /> {px("cancel")}
            </button>
            {form.edit && (
              <button type="button" className="mam-btn" onClick={remove} disabled={!!busy} data-testid={`${id}-form-delete`}>
                <Trash2 className="size-4" aria-hidden /> {sure ? tx("deleteSure") : tx("delete")}
              </button>
            )}
          </div>
        </div>
      )}
      {error && (
        <p className="mam-error" role="alert" data-testid={`${id}-new-error`}>
          <AlertTriangle className="inline size-4" aria-hidden /> {error}
        </p>
      )}
      {note && (
        <p className="mam-hint is-warn" role="status">
          {note}
        </p>
      )}
    </div>
  );
}
