"use client";

/**
 * Pemilih materi per jenis (docs/81): kanji, kosakata, reading, listening, huruf dasar, percakapan. Daftarnya data nyata dari
 * server ditambah pertemuan yang isinya ada di kode. Materi yang belum ada ditulis di sini juga: diisi AI, diisi sendiri, atau
 * dibiarkan kosong bila isinya sudah ada di video HeyGen. Pola kalimat memakai pemilihnya sendiri (lesson-pattern.tsx).
 */
import { useEffect, useState } from "react";
import { z } from "zod";
import { AlertTriangle, Loader2, PenLine, Plus, Save, Search, Sparkles, Trash2, X } from "lucide-react";
import type { PatternResolve } from "@/components/class/lesson-pattern";
import { api } from "@/lib/api";
import type { VideoMark } from "@/lib/explainer-videos";
import type { CodeLesson } from "@/lib/explainers";
import { MATERIAL_CATEGORIES, type MaterialKind, type MaterialProgram } from "@/lib/material-types";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
const choiceSchema = z.object({
  key: z.string(),
  label: z.string(),
  detail: z.string(),
  group: z.enum(["topic", "library", "bank", "exam"]),
  category: z.string().nullable(),
  source: z.string().nullable(),
  questions: z.number(),
  level: z.number().nullable(),
  empty: z.boolean(),
});
const listSchema = z.object({ items: z.array(choiceSchema), total: z.number() });
type MaterialList = z.infer<typeof listSchema>;
type Choice = z.infer<typeof choiceSchema>;

const TEXTS = ["text_ja", "meaning_id", "meaning_en", "translation_id", "translation_en"] as const;
type TextField = (typeof TEXTS)[number];
const draftSchema = z.object({
  ...(Object.fromEntries(TEXTS.map((f) => [f, z.string()])) as Record<TextField, z.ZodString>),
  items: z.array(z.object({ ja: z.string(), id: z.string(), en: z.string() })),
  ai_fields: z.array(z.string()),
});
const topicSchema = draftSchema.extend({ key: z.string(), id: z.string(), created: z.boolean(), title: z.string(), jlpt_level: z.number().nullable(), category: z.string().nullable() });
type Draft = z.infer<typeof draftSchema>;
const blankItem = () => ({ ja: "", id: "", en: "" });
const EMPTY: Draft = { text_ja: "", meaning_id: "", meaning_en: "", translation_id: "", translation_en: "", items: [], ai_fields: [] };
const bare = (s: string) => s.normalize("NFKC").replace(/\s/g, "").toLowerCase();
const fail = (e: unknown, other: string) => (e instanceof Error && e.message ? e.message : other);
const SEARCHED: MaterialKind[] = ["kanji", "vocabulary"];
/** Jenis yang isinya daftar kata, tanpa teks utama. */
const LISTED: MaterialKind[] = ["vocabulary", "kana"];

export function MaterialPick({ mark, id, kind, program, level, onLevel, category, onCategory, value, onPick, lessons, register, tx }: { /** Menandai materi yang sudah punya video avatar. */ mark: VideoMark; id: "exs" | "exv"; kind: MaterialKind; program: MaterialProgram; level: number; onLevel: (n: number) => void; category: string | null; onCategory: (c: string | null) => void; value: string | null; onPick: (key: string | null) => void; /** Pertemuan yang isinya ada di kode, sudah disaring untuk program dan jenis ini. */ lessons: CodeLesson[]; register: (id: string, resolve: PatternResolve | null) => void; tx: Tx }) {
  const mx = (key: string, vars?: Record<string, string | number>) => tx(`material.${key}`, vars);
  const [q, setQ] = useState("");
  const [tick, setTick] = useState(0);
  const searched = SEARCHED.includes(kind);
  const query = new URLSearchParams({ kind, program, level: String(level), ...(category ? { category } : {}), ...(searched && q.trim() ? { q: q.trim() } : {}) }).toString();
  const [data, setData] = useState<{ query: string; list: MaterialList | null } | null>(null);
  useEffect(() => {
    let alive = true;
    const wait = window.setTimeout(() => {
      api(`/admin/explainers/materials?${query}`, listSchema)
        .then((list) => alive && setData({ query, list }))
        .catch(() => alive && setData({ query, list: null }));
    }, searched && q ? 300 : 0);
    return () => {
      alive = false;
      window.clearTimeout(wait);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- q dan searched sudah termuat di query; tick/value = daftar berubah setelah simpan
  }, [query, tick, value]);

  const loading = data?.query !== query;
  const items = data?.list?.items ?? [];
  const extra = lessons.filter((l) => !category || l.category === category);
  const groupLabel = (c: Choice) => (c.group === "exam" ? (c.source ?? mx("groups.exam")) : mx(`groups.${c.group}`));
  const groups = [...new Set(items.map(groupLabel))];
  const total = (data?.list?.total ?? 0) + extra.length;
  const known = !value || items.some((c) => c.key === value) || extra.some((l) => l.key === value);
  const text = (c: Choice) =>
    [c.label, c.detail, c.group === "bank" && c.category ? mx(`cat.${c.category}`) : "", c.questions && c.group === "bank" ? tx("nQuestions", { n: c.questions }) : "", c.group === "bank" && !c.level ? mx("noLevel") : "", c.empty ? mx("inVideo") : ""].filter(Boolean).join(" · ");
  const cats = MATERIAL_CATEGORIES[kind];

  return (
    <>
      {kind !== "kana" && (
        <label className="mam-field">
          <span>{tx("level")}</span>
          <select value={level} onChange={(e) => onLevel(Number(e.target.value))} data-testid={`${id}-level`}>
            {(program === "jft" ? [5, 4] : [5, 4, 3, 2, 1]).map((n) => (
              <option key={n} value={n}>
                {program === "jft" ? `${n === 5 ? "A1" : "A2"} (N${n})` : `N${n}`}
              </option>
            ))}
          </select>
        </label>
      )}
      {cats && (
        <label className="mam-field">
          <span>{mx(`catLabel.${kind}`)}</span>
          <select value={category ?? ""} onChange={(e) => onCategory(e.target.value || null)} data-testid={`${id}-category`}>
            <option value="">{mx("allCats")}</option>
            {cats.map((c) => (
              <option key={c} value={c}>
                {mx(`cat.${c}`)}
              </option>
            ))}
          </select>
        </label>
      )}
      {searched && (
        <label className="mam-field">
          <span>
            <Search className="inline size-3.5" aria-hidden /> {mx(`search.${kind}`)}
          </span>
          <input value={q} maxLength={64} onChange={(e) => setQ(e.target.value)} data-testid={`${id}-material-search`} />
        </label>
      )}
      <label className="mam-field is-wide">
        <span>{mx(`pick.${kind}`)}</span>
        <select value={value ?? ""} onChange={(e) => onPick(e.target.value || null)} data-testid={`${id}-material`}>
          <option value="">{loading ? tx("loading") : data?.list === null ? tx("failed") : total ? tx("choose") : mx("none")}</option>
          {!known && !loading && <option value={value ?? ""}>{mx("current")}</option>}
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {items
                .filter((c) => groupLabel(c) === g)
                .map((c) => (
                  <option key={c.key} value={c.key}>
                    {mark(c.key, text(c))}
                  </option>
                ))}
            </optgroup>
          ))}
          {[...new Set(extra.map((l) => l.group))].map((g) => (
            <optgroup key={g} label={g}>
              {extra
                .filter((l) => l.group === g)
                .map((l) => (
                  <option key={l.key} value={l.key}>
                    {mark(l.key, l.label)}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      {!loading && (
        <p className="mam-hint" data-testid={`${id}-material-hint`}>
          {data?.list && searched && data.list.total > items.length ? mx("limited", { n: items.length, t: data.list.total }) : mx("count", { n: total })}
          {kind === "reading" && ` ${mx("lengthNote")}`}
        </p>
      )}
      {kind !== "kanji" && kind !== "grammar" && kind !== "question" && (
        <TopicForm
          key={`${kind}-${program}`}
          id={id}
          kind={kind}
          program={program}
          level={level}
          category={category}
          selected={value?.startsWith("topic:") ? value.slice(6) : null}
          same={(title) => items.find((c) => c.group === "topic" && bare(c.label) === bare(title))?.key ?? null}
          onSaved={(key) => {
            onPick(key);
            setTick((x) => x + 1);
          }}
          onDeleted={() => {
            onPick(null);
            setTick((x) => x + 1);
          }}
          register={register}
          tx={tx}
        />
      )}
    </>
  );
}

/** Materi baru yang ditulis guru, dan mengubah materi tulisan guru yang sedang dipilih. */
function TopicForm({ id, kind, program, level, category, selected, same, onSaved, onDeleted, register, tx }: { id: "exs" | "exv"; kind: MaterialKind; program: MaterialProgram; level: number; category: string | null; selected: string | null; same: (title: string) => string | null; onSaved: (key: string) => void; onDeleted: () => void; register: (id: string, resolve: PatternResolve | null) => void; tx: Tx }) {
  const mx = (key: string, vars?: Record<string, string | number>) => tx(`material.${key}`, vars);
  const px = (key: string, vars?: Record<string, string | number>) => tx(`newPattern.${key}`, vars);
  const video = id === "exv";
  const [title, setTitle] = useState("");
  const [request, setRequest] = useState("");
  const [form, setForm] = useState<{ draft: Draft; edit: { id: string; level: number | null; category: string | null } | null } | null>(null);
  const [busy, setBusy] = useState<"ai" | "save" | "edit" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const fields = TEXTS.filter((f) => !LISTED.includes(kind) || f.startsWith("meaning"));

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
  const place = () => ({ kind, program, jlpt_level: kind === "kana" ? null : form?.edit ? form.edit.level : level, category: form?.edit ? form.edit.category : category, title: title.trim() });
  const accept = (key: string, text: string) => {
    setForm(null);
    setTitle("");
    setRequest("");
    setNote(text);
    onSaved(key);
    return key;
  };
  /** Judul yang sudah ada langsung dipilih, tanpa memanggil AI. */
  const known = () => {
    const key = same(title);
    return key && accept(key, mx("exists", { t: title.trim() }));
  };
  const ask = () => api("/admin/explainers/topics/suggest", draftSchema, { method: "POST", body: { ...place(), request: request.trim() } });
  const suggest = () =>
    run("ai", async () => {
      if (known()) return;
      setForm({ draft: await ask(), edit: null });
    });
  const manual = () => {
    setError(null);
    if (!known()) setForm({ draft: { ...EMPTY, items: [blankItem()] }, edit: null });
  };
  /** AI hanya mengisi kolom yang masih kosong, tulisan guru tidak diubah. */
  const complete = () =>
    run("ai", async () => {
      if (!form) return;
      const d = await ask();
      const old = form.draft;
      const added = fields.filter((f) => !old[f].trim() && d[f]);
      const items = old.items.some((x) => x.ja.trim()) ? old.items : d.items;
      setForm({ ...form, draft: { ...old, ...Object.fromEntries(added.map((f) => [f, d[f]])), items, ai_fields: [...new Set([...old.ai_fields, ...added, ...(items === d.items ? ["items"] : [])])] } });
    });
  const edit = () =>
    run("edit", async () => {
      if (!selected) return;
      const d = await api(`/admin/explainers/topics/${selected}`, topicSchema);
      setSure(false);
      setTitle(d.title);
      setForm({ draft: { ...draftSchema.parse(d), items: d.items.length ? d.items : [blankItem()] }, edit: { id: d.id, level: d.jlpt_level, category: d.category } });
    });
  /** empty: isinya dilengkapi nanti, dari ucapan video atau oleh AI saat naskahnya ditulis. */
  const store = async (empty = video) => {
    if (!title.trim()) throw new Error(mx("needTitle"));
    const draft = form?.draft ?? EMPTY;
    const items = draft.items.filter((x) => x.ja.trim());
    if (!draft.text_ja.trim() && !items.length && !empty) throw new Error(mx(LISTED.includes(kind) ? "needItems" : "needText"));
    const target = form?.edit;
    const d = await api(target ? `/admin/explainers/topics/${target.id}` : "/admin/explainers/topics", topicSchema, { method: target ? "PUT" : "POST", body: { ...draft, items, ...place(), from_video: empty } });
    return accept(d.key, mx(d.text_ja || d.items.length ? "saved" : "savedEmpty", { t: d.title }));
  };
  const save = () => run("save", async () => void (await store()));
  const resolve: PatternResolve = async () => {
    if (form?.edit) return null;
    if (form) {
      setError(null);
      return store(true);
    }
    if (!title.trim()) return null;
    const key = known();
    if (key) return key;
    return store(true);
  };
  useEffect(() => {
    register(id, resolve);
    return () => register(id, null);
  });
  const remove = () =>
    run("delete", async () => {
      if (!form?.edit) return;
      if (!sure) return setSure(true);
      await api(`/admin/explainers/topics/${form.edit.id}`, null, { method: "DELETE" });
      setForm(null);
      setTitle("");
      onDeleted();
    });
  /** Kolom yang diubah guru tidak lagi dicatat sebagai buatan AI. */
  const patch = (p: Partial<Draft>) => setForm((f) => f && { ...f, draft: { ...f.draft, ...p, ai_fields: f.draft.ai_fields.filter((x) => !(x in p)) } });
  const item = (i: number, p: Partial<Draft["items"][number]>) => form && patch({ items: form.draft.items.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const spin = <Loader2 className="size-4 animate-spin" aria-hidden />;

  return (
    <div className="exn mam-field is-wide" data-testid={`${id}-topic`}>
      {(!form || form.edit) && (
        <label className="mam-field">
          <span>{form ? mx("title") : mx(`write.${kind}`)}</span>
          <input maxLength={120} value={title} placeholder={mx(`placeholder.${kind}`)} onChange={(e) => setTitle(e.target.value)} data-testid={`${id}-topic-title`} />
        </label>
      )}
      {!form ? (
        <>
          {title.trim() && (
            <>
              <p className="mam-hint">{mx(video ? "whereVideo" : "where")}</p>
              <label className="mam-field">
                <span>{px("request")}</span>
                <textarea rows={2} maxLength={1000} value={request} placeholder={mx("requestPlaceholder")} onChange={(e) => setRequest(e.target.value)} data-testid={`${id}-topic-request`} />
              </label>
              <div className="exs-actions">
                <button type="button" className="mam-btn" onClick={suggest} disabled={!!busy} data-testid={`${id}-topic-ai`}>
                  {busy === "ai" ? spin : <Sparkles className="size-4" aria-hidden />} {px(busy === "ai" ? "writing" : "ai")}
                </button>
                <button type="button" className="mam-btn" onClick={manual} disabled={!!busy} data-testid={`${id}-topic-manual`}>
                  <PenLine className="size-4" aria-hidden /> {px("manual")}
                </button>
              </div>
            </>
          )}
          {selected && !title.trim() && (
            <button type="button" className="mam-btn is-small" onClick={edit} disabled={!!busy} data-testid={`${id}-topic-edit`}>
              {busy === "edit" ? spin : <PenLine className="size-4" aria-hidden />} {mx("edit")}
            </button>
          )}
        </>
      ) : (
        <div className="exn-form" data-testid={`${id}-topic-form`}>
          {!form.edit && (
            <p className="exn-title">
              <b>{title}</b>
            </p>
          )}
          <p className="mam-hint">{mx(form.draft.ai_fields.length ? "checkAi" : video ? "checkVideo" : "check")}</p>
          {fields.map((f) => (
            <label key={f} className="mam-field">
              <span>{mx(`fields.${f}`)}</span>
              <textarea rows={f === "text_ja" ? 7 : f.startsWith("translation") ? 4 : 2} lang={f === "text_ja" ? "ja" : undefined} maxLength={f === "text_ja" ? 6000 : f.startsWith("translation") ? 8000 : 600} value={form.draft[f]} onChange={(e) => patch({ [f]: e.target.value })} data-testid={`${id}-topic-${f}`} />
            </label>
          ))}
          {form.draft.items.map((x, i) => (
            <fieldset key={i} className="exn-example">
              <legend>{mx("item", { n: i + 1 })}</legend>
              <input lang="ja" maxLength={400} value={x.ja} aria-label={`${mx("item", { n: i + 1 })} 日本語`} placeholder="日本語" onChange={(e) => item(i, { ja: e.target.value })} data-testid={`${id}-topic-ja-${i}`} />
              <input maxLength={600} value={x.id} aria-label={`${mx("item", { n: i + 1 })} Indonesia`} placeholder="Indonesia" onChange={(e) => item(i, { id: e.target.value })} data-testid={`${id}-topic-id-${i}`} />
              <input maxLength={600} value={x.en} aria-label={`${mx("item", { n: i + 1 })} English`} placeholder="English" onChange={(e) => item(i, { en: e.target.value })} />
              <button type="button" className="mam-icon-btn" onClick={() => patch({ items: form.draft.items.filter((_, j) => j !== i) })} aria-label={mx("removeItem", { n: i + 1 })}>
                <Trash2 className="size-4" aria-hidden />
              </button>
            </fieldset>
          ))}
          <button type="button" className="mam-btn is-small" onClick={() => patch({ items: [...form.draft.items, blankItem()] })} disabled={form.draft.items.length >= 12}>
            <Plus className="size-4" aria-hidden /> {mx("addItem")}
          </button>
          <div className="exs-actions">
            <button type="button" className="dk-btn" onClick={save} disabled={!!busy} data-testid={`${id}-topic-save`}>
              {busy === "save" ? spin : <Save className="size-4" aria-hidden />} {form.edit ? px("update") : mx("save")}
            </button>
            <button type="button" className="mam-btn" onClick={complete} disabled={!!busy} data-testid={`${id}-topic-complete`}>
              {busy === "ai" ? spin : <Sparkles className="size-4" aria-hidden />} {px(busy === "ai" ? "writing" : "complete")}
            </button>
            <button
              type="button"
              className="mam-btn"
              onClick={() => {
                if (form.edit) setTitle("");
                setForm(null);
              }}
              disabled={!!busy}
            >
              <X className="size-4" aria-hidden /> {px("cancel")}
            </button>
            {form.edit && (
              <button type="button" className="mam-btn" onClick={remove} disabled={!!busy} data-testid={`${id}-topic-delete`}>
                <Trash2 className="size-4" aria-hidden /> {sure ? tx("deleteSure") : tx("delete")}
              </button>
            )}
          </div>
        </div>
      )}
      {error && (
        <p className="mam-error" role="alert" data-testid={`${id}-topic-error`}>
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
