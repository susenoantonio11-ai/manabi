"use client";

/**
 * Pola kalimat yang belum ada di daftar (docs/70): guru mengetik polanya, AI mengisi materi sesuai perintah atau guru mengisi
 * sendiri, lalu pola itu disimpan dan langsung terpilih untuk naskah AI dan video HeyGen. Khusus admin (/admin/explainers/patterns).
 */
import { useEffect, useState } from "react";
import { z } from "zod";
import { AlertTriangle, Loader2, PenLine, Plus, Save, Sparkles, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { grammarDetailSchema, grammarItemSchema, type GrammarItem } from "@/lib/grammar-schemas";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
export type PatternProgram = "jlpt" | "jft";
/** Menyelesaikan pola yang masih ditulis sebelum tombol lain memakainya. null = tidak ada pola yang sedang ditulis. */
export type PatternResolve = () => Promise<string | null>;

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

export function LessonPattern({ program, level, selected, fresh, onTyped, onSaved, onDeleted, register, video = false, tx, id }: { program: PatternProgram; level: number; /** Pola yang sedang dipilih di daftar. */ selected: GrammarItem | null; /** Nama pola yang dipilih dari katalog, langsung mengisi kolom tulis. */ fresh: string | null; onTyped: () => void; onSaved: (key: string, level: number) => void; onDeleted: () => void; register: (id: string, resolve: PatternResolve | null) => void; /** Kartu HeyGen: materinya sudah ada di video, jadi semua isian opsional. */ video?: boolean; tx: Tx; id: string }) {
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

  const [seen, setSeen] = useState(fresh);
  if (fresh !== seen) {
    setSeen(fresh);
    // Pilihan dibatalkan (level diganti atau pola lain dipilih): kolomnya dikosongkan, kecuali guru sudah mengetik sendiri
    if (fresh || pattern === seen) {
      setPattern(fresh ?? "");
      setForm(null);
      setError(null);
      setNote(null);
    }
  }

  // Pola yang sudah ada tetap di levelnya sendiri walau dipilih dari daftar level lain
  const formLevel = form?.edit && selected ? selected.jlpt_level : level;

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
  const known = async (): Promise<string | null> => {
    const same = (await api(`/grammar?q=${encodeURIComponent(pattern.trim())}`, z.array(grammarItemSchema))).find((g) => !g.owned && bare(g.pattern) === bare(pattern));
    if (!same) return null;
    if (program === "jft" && !same.in_jft) await api("/admin/explainers/patterns", savedSchema, { method: "POST", body: { program, jlpt_level: same.jlpt_level, pattern: same.pattern } });
    setNote(px("exists", { p: same.pattern, n: same.jlpt_level }));
    setPattern("");
    onSaved(`grammar:${same.id}`, same.jlpt_level);
    return `grammar:${same.id}`;
  };
  const blank = () => setForm({ draft: { ...EMPTY, pattern: pattern.trim(), similar: [], examples: [{ ja: "", id: "", en: "" }] }, ai: [], edit: null });
  const suggest = () =>
    run("ai", async () => {
      if (await known()) return;
      const d = await api("/admin/explainers/patterns/suggest", suggestSchema, { method: "POST", body: { pattern: pattern.trim(), jlpt_level: level, request: request.trim() } });
      setForm({ draft: d.draft, ai: d.ai_fields, edit: null });
    });
  const manual = () =>
    run("edit", async () => {
      if (await known()) return;
      blank();
    });
  /** AI hanya mengisi kolom yang masih kosong, tulisan guru tidak diubah. */
  const complete = () =>
    run("ai", async () => {
      if (!form) return;
      const d = await api("/admin/explainers/patterns/suggest", suggestSchema, { method: "POST", body: { pattern: form.draft.pattern, jlpt_level: level, request: request.trim() } });
      const added = TEXTS.filter((f) => !form.draft[f].trim() && d.draft[f]);
      const noExample = !form.draft.examples.some((e) => e.ja.trim());
      setForm({
        ...form,
        draft: {
          ...form.draft,
          ...Object.fromEntries(added.map((f) => [f, d.draft[f]])),
          examples: noExample ? d.draft.examples : form.draft.examples,
          similar: form.draft.similar.length ? form.draft.similar : d.draft.similar,
        },
        ai: [...new Set([...form.ai, ...d.ai_fields.filter((f) => (added as string[]).includes(f) || (f === "examples" && noExample))])],
      });
    });
  const edit = () =>
    run("edit", async () => {
      if (!editable) return;
      const d = await api(`/grammar/${editable.id}`, grammarDetailSchema);
      setSure(false);
      setForm({ draft: draftSchema.parse(d), ai: Object.entries(d.field_origin).filter(([, o]) => o === "ai_generated").map(([f]) => f), edit: editable.id });
    });
  /** empty: isinya dilengkapi nanti, dari ucapan video atau oleh AI saat naskahnya ditulis. */
  const store = async (empty = video): Promise<string> => {
    if (!form) throw new Error(px("needMeaning"));
    if (!form.draft.meaning_id.trim() && (!empty || form.edit)) {
      document.querySelector<HTMLElement>(`[data-testid=${id}-form-meaning_id]`)?.focus();
      throw new Error(px("needMeaning"));
    }
    const body = { ...form.draft, examples: form.draft.examples.filter((e) => e.ja.trim()), program, jlpt_level: formLevel, ai_fields: form.ai };
    return send(form.edit ? `/admin/explainers/patterns/${form.edit}` : "/admin/explainers/patterns", form.edit ? "PUT" : "POST", { ...body, from_video: empty });
  };
  const send = async (path: string, method: "PUT" | "POST", body: Record<string, unknown>): Promise<string> => {
    const d = await api(path, savedSchema, { method, body });
    setForm(null);
    setPattern("");
    setRequest("");
    setNote(px(d.item.meaning_id ? "saved" : "savedEmpty", { p: d.item.pattern }));
    onSaved(d.key, d.item.jlpt_level);
    return d.key;
  };
  const save = () => run("save", async () => void (await store()));
  const resolve: PatternResolve = async () => {
    if (form && !form.edit) {
      setError(null);
      return store(true);
    }
    if (form || !pattern.trim()) return null;
    const key = await known();
    if (key) return key;
    return send("/admin/explainers/patterns", "POST", { pattern: pattern.trim(), program, jlpt_level: level, from_video: true });
  };
  useEffect(() => {
    register(id, resolve);
    return () => register(id, null);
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

  return (
    <div className="exn mam-field is-wide" data-testid={`${id}-new`}>
      {!form ? (
        <>
          <label className="mam-field">
            <span>{px(fresh ? "picked" : "label")}</span>
            <input lang="ja" maxLength={64} value={pattern} placeholder={px("placeholder")} onChange={(e) => {
                setPattern(e.target.value);
                onTyped();
              }} data-testid={`${id}-new-pattern`} />
          </label>
          {pattern.trim() && (
            <>
              <p className="mam-hint">{px(video ? "whereVideo" : "where", { program: program.toUpperCase(), n: level })}</p>
              <label className="mam-field">
                <span>{px("request")}</span>
                <textarea rows={2} maxLength={1000} value={request} placeholder={px("requestPlaceholder")} onChange={(e) => setRequest(e.target.value)} data-testid={`${id}-new-request`} />
              </label>
              <div className="exs-actions">
                <button type="button" className="mam-btn" onClick={suggest} disabled={!!busy} data-testid={`${id}-new-ai`}>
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
              {program.toUpperCase()} · N{formLevel}
            </small>
          </p>
          <p className="mam-hint">{px(form.ai.length ? "checkAi" : video && !form.edit ? "checkVideo" : "check")}</p>
          {FIELDS.map((f) => (
            <label key={f.id} className="mam-field">
              <span>
                {px(`fields.${f.id}`)} {f.need && (!video || form.edit) && <i>*</i>}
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
            <button type="button" className="dk-btn" onClick={save} disabled={!!busy} data-testid={`${id}-form-save`}>
              {busy === "save" ? spin : <Save className="size-4" aria-hidden />} {px(form.edit ? "update" : "save")}
            </button>
            <button type="button" className="mam-btn" onClick={complete} disabled={!!busy} data-testid={`${id}-form-ai`}>
              {busy === "ai" ? spin : <Sparkles className="size-4" aria-hidden />} {px(busy === "ai" ? "writing" : "complete")}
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
