"use client";

/**
 * Add Material (paket MANABI_Frontend_Material_Update_Package, docs/50). Satu workspace universal untuk semua kelas:
 * Import / Create manually -> Edit -> Preview -> Publish, di dalam ClassShell (Back, breadcrumb, tab kelas, alat
 * Peserta/Chat/Materi/Tugas).
 *
 * Hanya antarmuka baru di atas backend yang sudah ada, tanpa endpoint baru:
 * - Upload: uploadDocument (/uploads/presign + /imports/documents/blob) dan uploadMedia (/media/assets/blob).
 * - Item materi: GET /content-studio/by-file, PATCH /content-studio/items/{id} (judul, level, subjek, deskripsi,
 *   folder), POST /content-studio/items/{id}/process (ekstraksi dokumen atau transkripsi audio/video di AI Worker).
 * - Status: GET /content-studio/items/{id} (stage, jobs, checklist, can_publish), retry lewat /retry.
 * - Publish: POST /content-studio/items/{id}/publish = Save ke Question Bank + transfer Learning Material. Media
 *   Library tersinkron otomatis dari Question Bank (PR 103). Sukses hanya ditampilkan setelah respons backend.
 * - Create manually: isi editor dijadikan file .txt dan lewat pipeline dokumen yang sama (TXT didukung parser).
 * Semua endpoint di atas memakai AdminUser di backend, jadi akun learner ditolak 403 walau membuka URL langsung.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { z } from "zod";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clapperboard,
  ClipboardList,
  CloudUpload,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Headphones,
  Languages,
  Layers,
  LayoutList,
  ListChecks,
  Lock,
  PenLine,
  Plus,
  RotateCcw,
  Shapes,
  Target,
  Trash2,
} from "lucide-react";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { ExplainerStudio } from "@/components/class/explainer-studio";
import { SenseiChat } from "@/components/class/sensei-chat";
import { useAuth } from "@/components/auth/auth-provider";
import { useUploadMode } from "@/components/media/media-picker";
import { api, ApiError } from "@/lib/api";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { JLPT_CATEGORIES, studioDetailSchema, studioListSchema, processOutSchema, type Category, type StudioDetail, type StudioItem } from "@/lib/content-studio-schemas";
import { uploadDocument } from "@/lib/document-upload";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { uploadMedia } from "@/lib/media-schemas";
import {
  PROGRAMS,
  destinationFrom,
  findCourse,
  findProgram,
  folderChain,
  normalize,
  resolve,
  type Destination,
} from "@/lib/material-destinations";
import { JA_BLOCKS, TEMPLATES, findTemplate, type BlockId, type TemplateId } from "@/lib/material-templates";
import { AUDIO_EXTS, MAX_UPLOAD_MB, MEDIA_MAX_MB, VIDEO_EXTS, VIDEO_MAX_MB, extOf } from "@/lib/upload-types";

const k = (key: string) => key as I18nKey;
const DOC_EXTS = ["pdf", "docx", "doc", "pptx", "xlsx", "txt"];
type Kind = "document" | "audio" | "video";
const kindOf = (name: string): Kind | null => {
  const e = extOf(name);
  if (DOC_EXTS.includes(e)) return "document";
  if (AUDIO_EXTS.includes(e)) return "audio";
  if (VIDEO_EXTS.includes(e)) return "video";
  return null;
};
const LIMIT: Record<Kind, number> = { document: MAX_UPLOAD_MB, audio: MEDIA_MAX_MB, video: VIDEO_MAX_MB };
const RUNNING = new Set(["uploaded", "processing"]);
/** Status job yang sudah selesai (ekstraksi: JobStatus backend, transkripsi: status job worker). */
const JOB_FINAL = new Set(["awaiting_review", "completed", "failed", "cancelled", "done", "succeeded", "ready", "skipped"]);
const folderList = z.array(z.object({ id: z.string(), name: z.string(), path: z.string().optional() }));
const folderOut = z.object({ id: z.string() });

const TEMPLATE_ICON: Record<TemplateId, typeof Film> = {
  video: Film,
  listening: Headphones,
  reading: BookOpen,
  grammar: Layers,
  vocabulary: Languages,
  kanji: PenLine,
  quiz: ListChecks,
  custom: Plus,
};

function fmtDuration(s: number | null | undefined) {
  if (!s || !Number.isFinite(s)) return null;
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(Math.round(s % 60)).padStart(2, "0")}`;
}
const fmtSize = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Folder Media Library tujuan: cari per path, buat yang belum ada (POST /media/folders, 409 = sudah ada). */
async function ensureFolder(chain: string[]): Promise<string | null> {
  let all = await api("/media/folders", folderList);
  let parent: string | null = null;
  for (let i = 0; i < chain.length; i++) {
    const path = chain.slice(0, i + 1).join(" / ").toLowerCase();
    let hit = all.find((f) => (f.path ?? f.name).toLowerCase() === path);
    if (!hit) {
      try {
        const made: { id: string } = await api("/media/folders", folderOut, { method: "POST", body: { name: chain[i], parent_id: parent } });
        hit = { id: made.id, name: chain[i], path };
      } catch (err) {
        if (!(err instanceof ApiError) || err.status !== 409) throw err;
        all = await api("/media/folders", folderList);
        hit = all.find((f) => (f.path ?? f.name).toLowerCase() === path);
        if (!hit) throw err;
      }
    }
    parent = hit.id;
  }
  return parent;
}

/** Dibuka langsung tanpa konteks kelas: mulai dari pola kalimat JLPT N5, bukan pertemuan pertama kelas pengantar. */
const EXPLAIN_DEFAULT = destinationFrom(new URLSearchParams("program=jlpt&course=grammar&class=n5"));

export function AddMaterial() {
  const { t, locale } = useI18n();
  const tx = useCallback((key: string, vars?: Record<string, string | number>) => t(k(`addMaterial.${key}`), vars), [t]);
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const upload = useUploadMode();
  const inputRef = useRef<HTMLInputElement>(null);

  const [dest, setDest] = useState<Destination>(() => destinationFrom(new URLSearchParams(params.toString())));
  const [method, setMethod] = useState<"upload" | "manual">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const [templateId, setTemplateId] = useState<TemplateId>("video");
  const [title, setTitle] = useState("");
  const [objectives, setObjectives] = useState("");
  const [description, setDescription] = useState("");
  const [blocks, setBlocks] = useState<Partial<Record<BlockId, string>>>({});
  const [mode, setMode] = useState<"local" | "ai">("local");
  const [consent, setConsent] = useState(false);
  const [rights, setRights] = useState(false);
  const [item, setItem] = useState<StudioDetail | null>(null);
  const [busy, setBusy] = useState<"draft" | "publish" | "retry" | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "warn" | "error"; text: string; list?: string[]; live?: boolean } | null>(null);
  const [touched, setTouched] = useState(false);
  const [wide, setWide] = useState(false);
  const itemId = params.get("item");
  /** Bagian halaman: materi biasa atau naskah video pembahasan マナビ先生 (docs/60). Disimpan di URL. */
  const section = params.get("section") === "explainer" ? "explainer" : "material";
  const pickSection = (id: "material" | "explainer") => {
    const q = new URLSearchParams(params.toString());
    if (id === "explainer") q.set("section", id);
    else q.delete("section");
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  };
  const template = findTemplate(templateId);
  const r = resolve(dest, locale);

  // Item yang sudah dibuat (?item=) dimuat ulang: pindah halaman lalu kembali tetap melihat status job.
  useEffect(() => {
    if (!itemId) return;
    let alive = true;
    api(`/content-studio/items/${itemId}`, studioDetailSchema)
      .then((d) => {
        if (!alive) return;
        setItem(d);
        if (d.jlpt_level) setDest((x) => ({ ...x, level: x.level ?? d.jlpt_level }));
        setTitle((v) => v || d.title);
        setDescription((v) => v || d.description || "");
      })
      .catch((err) => alive && setNotice({ tone: "error", text: err instanceof Error ? err.message : tx("loadFailed") }));
    return () => {
      alive = false;
    };
  }, [itemId, tx]);

  // Polling status selama ekstraksi/transkripsi berjalan (pola sama dengan Content Studio, tanpa angka karangan).
  useEffect(() => {
    if (!item || !RUNNING.has(item.stage)) return;
    const id = window.setTimeout(() => {
      api(`/content-studio/items/${item.id}`, studioDetailSchema)
        .then(setItem)
        .catch(() => undefined);
    }, 4000);
    return () => window.clearTimeout(id);
  }, [item]);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL pratinjau dibuat dari file lokal yang dipilih guru
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const patchDest = (p: Partial<Destination>) => setDest((d) => normalize({ ...d, ...p }));

  function pickFile(f: File | undefined) {
    if (!f) return;
    setNotice(null);
    const kind = kindOf(f.name);
    if (!kind) {
      setFileError(tx("unsupported"));
      return;
    }
    if (f.size > LIMIT[kind] * 1024 * 1024) {
      setFileError(tx("tooLarge", { mb: LIMIT[kind] }));
      return;
    }
    setFileError(null);
    setDuration(null);
    setFile(f);
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 160));
  }
  const fileKind = file ? kindOf(file.name) : null;

  function chooseTemplate(id: TemplateId) {
    setTemplateId(id);
    const tpl = findTemplate(id);
    // Subjek awal mengikuti template bila kelas tidak punya subjek tetap. Layout kelas tidak berubah.
    if (!r.cls.subject && !r.course.subject) patchDest({ subject: tpl.subject });
  }

  const manualText = useMemo(() => {
    const parts = [title.trim()];
    if (objectives.trim()) parts.push(`[${tx("block.objective")}]\n${objectives.trim()}`);
    for (const b of template.blocks) {
      if (b === "objective") continue;
      const v = (blocks[b] ?? "").trim();
      if (v) parts.push(`[${tx(`block.${b}`)}]\n${v}`);
    }
    return parts.filter(Boolean).join("\n\n");
  }, [title, objectives, blocks, template, tx]);
  const manualFilled = template.blocks.some((b) => b !== "objective" && (blocks[b] ?? "").trim());

  const fullDescription = [objectives.trim() ? `${tx("block.objective")}:\n${objectives.trim().split("\n").map((l) => `- ${l.replace(/^[-•]\s*/, "")}`).join("\n")}` : "", description.trim()]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 4000);

  const missing: string[] = [];
  if (!item) {
    if (method === "upload" && !file) missing.push(tx("missing.file"));
    if (method === "manual" && !manualFilled) missing.push(tx("missing.content"));
    if (!rights) missing.push(tx("missing.rights"));
    if (mode === "ai" && consent === false && (method === "manual" || fileKind === "document")) missing.push(tx("missing.consent"));
  }
  if (!title.trim()) missing.push(tx("missing.title"));
  if (!dest.level) missing.push(tx("missing.level"));
  const storageOff = upload?.mode === "unavailable";

  const metaBody = (folderId: string | null) => ({
    title: title.trim(),
    jlpt_level: dest.level,
    target_categories: dest.subject === "auto" ? [] : [dest.subject],
    description: fullDescription || null,
    ...(folderId ? { folder_id: folderId } : {}),
  });

  async function saveDraft() {
    setTouched(true);
    setNotice(null);
    if (missing.length) {
      setNotice({ tone: "warn", text: tx("completeFirst"), list: missing, live: true });
      return;
    }
    if (!upload || upload.mode === "unavailable") return;
    setBusy("draft");
    try {
      const folderId = await ensureFolder(folderChain(dest, locale));
      if (item) {
        const d = await api(`/content-studio/items/${item.id}`, studioDetailSchema, { method: "PATCH", body: metaBody(folderId) });
        setItem(d);
        setNotice({ tone: "ok", text: tx("draftUpdated") });
        return;
      }
      const source =
        method === "upload" && file
          ? file
          : new File([manualText], `${(title.trim().replace(/[^\p{L}\p{N} _-]+/gu, "").slice(0, 60) || "manabi-material").trim()}.txt`, { type: "text/plain" });
      const kind = kindOf(source.name) ?? "document";
      setPct(0);
      let src: "document" | "media";
      let fileId: string;
      if (kind === "document") {
        const doc = await uploadDocument(source, upload.mode, upload.userId ?? null, folderId ?? "", setPct);
        src = "document";
        fileId = doc.id;
      } else {
        const a = await uploadMedia(source, { folderId, mode: upload.mode, userId: upload.userId, onPct: setPct });
        src = "media";
        fileId = a.id;
      }
      setPct(100);
      let d = await api(`/content-studio/by-file/${src}/${fileId}`, studioDetailSchema);
      d = await api(`/content-studio/items/${d.id}`, studioDetailSchema, { method: "PATCH", body: metaBody(folderId) });
      const out = await api(`/content-studio/items/${d.id}/process`, processOutSchema, {
        method: "POST",
        body: { rights_confirmed: rights, extraction_mode: mode, use_ai: mode === "ai", ai_consent: mode === "ai" && consent },
      });
      setItem(out.item);
      const failed = out.started.filter((s) => s.status === "failed");
      setNotice(
        failed.length
          ? { tone: "warn", text: tx("processPartial"), list: failed.map((f) => f.message ?? f.kind) }
          : { tone: "ok", text: tx("draftSaved") },
      );
      const q = new URLSearchParams(params.toString());
      q.set("item", d.id);
      router.replace(`${pathname}?${q.toString()}`, { scroll: false });
    } catch (err) {
      setNotice({ tone: "error", text: err instanceof Error ? err.message : tx("saveFailed") });
    } finally {
      setBusy(null);
      setPct(null);
    }
  }

  async function retry() {
    if (!item) return;
    setBusy("retry");
    try {
      setItem(await api(`/content-studio/items/${item.id}/retry`, studioDetailSchema, { method: "POST" }));
    } catch (err) {
      setNotice({ tone: "error", text: err instanceof Error ? err.message : tx("saveFailed") });
    } finally {
      setBusy(null);
    }
  }

  async function publish() {
    if (!item || busy) return;
    setBusy("publish");
    setNotice(null);
    try {
      const d = await api(`/content-studio/items/${item.id}/publish`, studioDetailSchema, { method: "POST" });
      setItem(d);
      if (d.publish_status === "published" && d.question_bank_id) setNotice({ tone: "ok", text: tx("published") });
      else if (d.publish_status === "published") setNotice({ tone: "warn", text: tx("publishedNoQb") });
      else setNotice({ tone: "warn", text: tx("publishNotConfirmed") });
    } catch (err) {
      const checks = err instanceof ApiError && Array.isArray(err.extra?.checks) ? (err.extra.checks as string[]) : undefined;
      setNotice({ tone: "error", text: err instanceof Error ? err.message : tx("publishFailed"), list: checks });
    } finally {
      setBusy(null);
    }
  }

  const published = item?.publish_status === "published";
  const step = !item ? 1 : published ? 5 : item.stage === "ready_to_publish" ? 3 : 2;
  const blocking = item ? item.checklist.filter((c) => c.blocking && !c.ok) : [];

  const classHref = r.cls.href;
  const goTab = (id: string) => {
    if (id === "material") return;
    const sep = classHref.includes("?") ? "&" : "?";
    router.push(`${classHref}${sep}tab=${id}${dest.lesson && r.cls.modules ? `&lesson=${dest.lesson}` : ""}`);
  };

  const workspace = (
    <div className={`mam-grid${wide ? " is-wide" : ""}`} data-testid="add-material">
      <div className="mam-steps" aria-label={tx("stepsLabel")} data-testid="am-steps">
        {(["import", "edit", "preview", "publish"] as const).map((s, i) => {
          const n = i + 1;
          const state = step > n || (n === 4 && published) ? "done" : step === n ? "current" : "todo";
          return (
            <div key={s} className={`mam-step is-${state}`} data-testid={`am-step-${s}`}>
              <span className="mam-step-n">{state === "done" ? <CheckCircle2 className="size-4" aria-hidden /> : n}</span>
              <span>
                <b>{tx(`step.${s}`)}</b>
                <small>{tx(`step.${s}Sub`)}</small>
              </span>
            </div>
          );
        })}
      </div>

      <section className="mam-card mam-editor" aria-labelledby="am-import-title">
        <header className="mam-card-head">
          <h3 id="am-import-title">
            <FileText className="size-4" aria-hidden />
            {tx("importTitle")}
          </h3>
        </header>

        {!item && (
          <div className="mam-method" role="tablist" aria-label={tx("method.label")}>
            {(["upload", "manual"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={method === m}
                className={`mam-method-btn${method === m ? " is-active" : ""}`}
                onClick={() => setMethod(m)}
                data-testid={`am-method-${m}`}
              >
                {m === "upload" ? <CloudUpload className="size-4" aria-hidden /> : <PenLine className="size-4" aria-hidden />}
                {tx(`method.${m}`)}
              </button>
            ))}
          </div>
        )}

        {!item && method === "upload" && (
          <>
            <button
              type="button"
              className={`mam-drop${drag ? " is-drag" : ""}`}
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                pickFile(e.dataTransfer.files[0]);
              }}
              disabled={!!busy}
              data-testid="am-dropzone"
            >
              <CloudUpload className="size-6" aria-hidden />
              <span>
                {tx("drop")} <u>{tx("clickUpload")}</u>
              </span>
              <small>
                {tx("formats", {
                  doc: DOC_EXTS.map((x) => x.toUpperCase()).join(", "),
                  audio: AUDIO_EXTS.map((x) => x.toUpperCase()).join(", "),
                  video: VIDEO_EXTS.map((x) => x.toUpperCase()).join(", "),
                  docMb: MAX_UPLOAD_MB,
                  audioMb: MEDIA_MAX_MB,
                  videoMb: VIDEO_MAX_MB,
                })}
              </small>
            </button>
            <input
              ref={inputRef}
              type="file"
              hidden
              accept={[...DOC_EXTS, ...AUDIO_EXTS, ...VIDEO_EXTS].map((x) => `.${x}`).join(",")}
              onChange={(e) => {
                pickFile(e.target.files?.[0]);
                e.target.value = "";
              }}
              data-testid="am-file-input"
            />
            {fileError && <p className="mam-error" role="alert">{fileError}</p>}
            {storageOff && <p className="mam-error">{tx("storageOff")}</p>}
            {file && (
              <div className="mam-file" data-testid="am-file">
                <span className="mam-file-icon">
                  {fileKind === "video" ? <Film className="size-5" aria-hidden /> : fileKind === "audio" ? <Headphones className="size-5" aria-hidden /> : <FileText className="size-5" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <b title={file.name}>{file.name}</b>
                  <small>
                    {tx(`kind.${fileKind}`)} · {fmtSize(file.size)}
                    {fmtDuration(duration) && ` · ${fmtDuration(duration)}`}
                    {pct !== null && ` · ${tx("uploading", { pct })}`}
                    {pct === null && ` · ${tx("notUploaded")}`}
                  </small>
                </span>
                <button type="button" className="mam-icon-btn" onClick={() => setFile(null)} aria-label={tx("removeFile")} disabled={!!busy}>
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            )}
          </>
        )}

        {item && <ItemStatus item={item} tx={tx} onRetry={retry} busy={busy === "retry"} />}

        <h4 className="mam-section">
          <Target className="size-4" aria-hidden />
          {tx("destination")}
        </h4>
        <div className="mam-fields">
          <Field label={tx("f.program")} required>
            <select value={dest.program} onChange={(e) => patchDest({ program: e.target.value as Destination["program"], course: "", cls: "", module: "", lesson: "" })} data-testid="am-program">
              {PROGRAMS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tx("f.course")} required>
            <select value={dest.course} onChange={(e) => patchDest({ course: e.target.value, cls: "", module: "", lesson: "" })} data-testid="am-course">
              {findProgram(dest.program).courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tx("f.class")} required>
            <select value={dest.cls} onChange={(e) => patchDest({ cls: e.target.value, module: "", lesson: "" })} data-testid="am-class">
              {findCourse(findProgram(dest.program), dest.course).classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tx("f.module")}>
            {r.cls.modules ? (
              <select value={dest.module} onChange={(e) => patchDest({ module: e.target.value, lesson: "" })} data-testid="am-module">
                {r.cls.modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {locale === "id" ? m.label.id : m.label.en}
                    {m.lessons.length === 0 ? ` (${tx("soon")})` : ""}
                  </option>
                ))}
              </select>
            ) : (
              <input value={dest.module} maxLength={80} placeholder={tx("optional")} onChange={(e) => patchDest({ module: e.target.value })} data-testid="am-module" />
            )}
          </Field>
          <Field label={tx("f.lesson")}>
            {r.cls.modules && !r.freeText ? (
              <select value={dest.lesson} onChange={(e) => patchDest({ lesson: e.target.value })} data-testid="am-lesson">
                {(r.cls.modules.find((m) => m.id === dest.module)?.lessons ?? []).map((l) => (
                  <option key={l.id} value={l.id}>
                    {locale === "id" ? l.label.id : l.label.en}
                  </option>
                ))}
              </select>
            ) : (
              <input value={dest.lesson} maxLength={80} placeholder={tx("newLesson")} onChange={(e) => patchDest({ lesson: e.target.value })} data-testid="am-lesson" />
            )}
          </Field>
          <Field label={tx("f.subject")} required>
            <select value={dest.subject} onChange={(e) => patchDest({ subject: e.target.value as Category | "auto" })} data-testid="am-subject">
              <option value="auto">{tx("subjectAuto")}</option>
              {JLPT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {t(k(`addMaterial.subject.${c.id}`))} {c.ja}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tx("f.level")} required>
            <select
              value={dest.level ?? ""}
              disabled={!!r.cls.level}
              onChange={(e) => patchDest({ level: e.target.value ? Number(e.target.value) : null })}
              data-testid="am-level"
              aria-invalid={touched && !dest.level}
            >
              <option value="">{tx("chooseLevel")}</option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  N{n}
                </option>
              ))}
            </select>
          </Field>
          <Field label={tx("f.title")} required wide>
            <input value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} aria-invalid={touched && !title.trim()} data-testid="am-title" />
          </Field>
        </div>
        <p className="mam-hint">{tx("destinationNote", { path: folderChain(dest, locale).join(" / ") })}</p>

        <h4 className="mam-section">
          <Shapes className="size-4" aria-hidden />
          {tx("template")}
        </h4>
        <div className="mam-templates" role="radiogroup" aria-label={tx("template")}>
          {TEMPLATES.map((tp) => {
            const Icon = TEMPLATE_ICON[tp.id];
            return (
              <button
                key={tp.id}
                type="button"
                role="radio"
                aria-checked={templateId === tp.id}
                className={`mam-template${templateId === tp.id ? " is-active" : ""}`}
                onClick={() => chooseTemplate(tp.id)}
                data-testid={`am-template-${tp.id}`}
              >
                {templateId === tp.id && <CheckCircle2 className="mam-template-check size-4" aria-hidden />}
                <Icon className="size-5" aria-hidden />
                <b>{tx(`tpl.${tp.id}`)}</b>
                <small>{tx(`tpl.${tp.id}Sub`)}</small>
              </button>
            );
          })}
        </div>
        <p className="mam-hint">{tx("templateNote")}</p>
        {method === "upload" && fileKind && !template.expects.includes(fileKind) && !item && <p className="mam-hint is-warn">{tx("templateMismatch")}</p>}

        <h4 className="mam-section">
          <PenLine className="size-4" aria-hidden />
          {tx("content")}
        </h4>
        <div className="mam-fields">
          <Field label={tx("block.objective")} wide>
            <textarea rows={3} value={objectives} placeholder={tx("objectivePh")} onChange={(e) => setObjectives(e.target.value)} data-testid="am-objectives" />
          </Field>
          {method === "manual" && !item ? (
            template.blocks
              .filter((b) => b !== "objective")
              .map((b) => (
                <Field key={b} label={tx(`block.${b}`)} wide>
                  <textarea
                    rows={b === "passage" || b === "content" || b === "explanation" || b === "script" ? 6 : 4}
                    lang={JA_BLOCKS.includes(b) ? "ja" : undefined}
                    value={blocks[b] ?? ""}
                    placeholder={tx(`ph.${b}`)}
                    onChange={(e) => setBlocks((x) => ({ ...x, [b]: e.target.value }))}
                    data-testid={`am-block-${b}`}
                  />
                </Field>
              ))
          ) : (
            <Field label={tx("description")} wide>
              <textarea rows={3} value={description} maxLength={3000} onChange={(e) => setDescription(e.target.value)} data-testid="am-description" />
            </Field>
          )}
        </div>
        {method === "manual" && !item && <p className="mam-hint">{tx("manualNote")}</p>}
        {item && (
          <p className="mam-hint">
            {tx("editInStudio")}{" "}
            <Link href={`/resources/content-studio/${item.id}`} className="mam-link" data-testid="am-open-studio">
              {tx("openStudio")} <ExternalLink className="inline size-3.5" aria-hidden />
            </Link>
          </p>
        )}

        {!item && (
          <div className="mam-checks">
            <fieldset className="mam-mode">
              <legend>{tx("extraction")}</legend>
              {(["local", "ai"] as const).map((m) => (
                <label key={m}>
                  <input type="radio" name="am-mode" checked={mode === m} onChange={() => setMode(m)} data-testid={`am-mode-${m}`} />
                  {tx(`mode.${m}`)}
                </label>
              ))}
            </fieldset>
            {mode === "ai" && (method === "manual" || fileKind === "document") && (
              <label className="mam-check">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} data-testid="am-consent" />
                {tx("consent")}
              </label>
            )}
            <label className="mam-check">
              <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} aria-invalid={touched && !rights} data-testid="am-rights" />
              {tx("rights")}
            </label>
          </div>
        )}
      </section>

      <section className="mam-card mam-preview" aria-labelledby="am-preview-title" data-testid="am-preview">
        <header className="mam-card-head">
          <h3 id="am-preview-title">
            <Eye className="size-4" aria-hidden />
            {tx("preview")}
          </h3>
          <span className="mam-chip">{tx("studentView")}</span>
        </header>
        <div className="mam-pv-class">
          <h4>
            Class: {r.cls.label} {r.cls.ja && <span lang="ja">({r.cls.ja})</span>}
          </h4>
          <p>
            {[r.course.label, r.moduleLabel, r.lessonLabel].filter(Boolean).join(" · ")}
            {dest.level ? ` · N${dest.level}` : ""}
          </p>
        </div>
        <h5 className="mam-pv-title">{title.trim() || tx("untitled")}</h5>
        {objectives.trim() && (
          <div className="mam-pv-objective" data-testid="am-pv-objective">
            <b>
              <Target className="size-4" aria-hidden />
              {tx("block.objective")}
            </b>
            <ul>
              {objectives
                .split("\n")
                .map((l) => l.replace(/^[-•]\s*/, "").trim())
                .filter(Boolean)
                .map((l, i) => (
                  <li key={i}>
                    <CheckCircle2 className="size-3.5" aria-hidden />
                    {l}
                  </li>
                ))}
            </ul>
          </div>
        )}
        {method === "upload" && file && objectUrl && (
          <div className="mam-pv-media">
            {fileKind === "video" ? (
              <video src={objectUrl} controls preload="metadata" onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} data-testid="am-pv-video" />
            ) : fileKind === "audio" ? (
              <audio src={objectUrl} controls preload="metadata" onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} data-testid="am-pv-audio" />
            ) : extOf(file.name) === "pdf" ? (
              <iframe src={objectUrl} title={file.name} data-testid="am-pv-pdf" />
            ) : (
              <p className="mam-note">{tx("docPreviewAfter")}</p>
            )}
          </div>
        )}
        {item && !file && (
          <ul className="mam-pv-files">
            {item.files.map((f) => (
              <li key={`${f.source}-${f.file_id}`}>
                {f.file_type === "video" ? <Film className="size-4" aria-hidden /> : f.file_type === "audio" ? <Headphones className="size-4" aria-hidden /> : <FileText className="size-4" aria-hidden />}
                <span>{f.title}</span>
                {fmtDuration(f.duration_seconds) && <small>{fmtDuration(f.duration_seconds)}</small>}
              </li>
            ))}
          </ul>
        )}
        {method === "manual" && !item &&
          template.blocks
            .filter((b) => b !== "objective" && (blocks[b] ?? "").trim())
            .map((b) => (
              <div key={b} className="mam-pv-block">
                <b>{tx(`block.${b}`)}</b>
                <p lang={JA_BLOCKS.includes(b) ? "ja" : undefined}>{blocks[b]}</p>
              </div>
            ))}
        {description.trim() && (method === "upload" || item) && <p className="mam-pv-desc">{description}</p>}
        <div className="mam-pv-questions" data-testid="am-pv-questions">
          <b>
            <ClipboardList className="size-4" aria-hidden />
            {tx("questions")}
          </b>
          <p>{item ? tx("questionsFound", { n: item.question_count, g: item.gradable_count }) : tx("questionsAfter")}</p>
        </div>
        {!file && !item && method === "upload" && !objectives.trim() && <p className="mam-note">{tx("previewEmpty")}</p>}
      </section>

      <footer className="mam-footer">
        <p className="mam-footnote">
          <Layers className="size-4" aria-hidden />
          {tx("publishNote")}
        </p>
        <div className="mam-actions">
          <button type="button" className="mam-btn" onClick={saveDraft} disabled={!!busy || !upload || storageOff || published} data-testid="am-save-draft">
            {busy === "draft" ? tx("saving") : item ? tx("updateDraft") : tx("saveDraft")}
          </button>
          <button type="button" className="mam-btn" onClick={() => setWide((w) => !w)} aria-pressed={wide} data-testid="am-preview-class">
            {wide ? tx("previewBack") : tx("previewClass")}
          </button>
          <button
            type="button"
            className="mam-btn is-primary"
            onClick={publish}
            disabled={!item || !item.can_publish || !!busy || published}
            title={!item ? tx("publishNeedDraft") : !item.can_publish ? blocking.map((c) => c.message).join(" · ") : undefined}
            data-testid="am-publish"
          >
            {busy === "publish" ? tx("publishing") : published ? tx("isPublished") : tx("publish")}
          </button>
        </div>
        {notice && !(notice.live && missing.length === 0) && (
          <div className={`mam-notice is-${notice.tone}`} role={notice.tone === "error" ? "alert" : "status"} data-testid="am-notice">
            {notice.tone === "ok" ? <CheckCircle2 className="size-4" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />}
            <div>
              <p>{notice.text}</p>
              {(notice.live ? missing : notice.list ?? []).length > 0 && (
                <ul>
                  {(notice.live ? missing : notice.list ?? []).map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
        {item && !published && blocking.length > 0 && !RUNNING.has(item.stage) && (
          <div className="mam-notice is-warn" data-testid="am-blocking">
            <Lock className="size-4" aria-hidden />
            <div>
              <p>{tx("notReady")}</p>
              <ul>
                {blocking.map((c) => (
                  <li key={c.id}>{c.message}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {published && item && <PublishedState item={item} tx={tx} classHref={classHref} />}
      </footer>
    </div>
  );

  const tools: ClassTool[] = [
    {
      id: "participants",
      title: t(k("classShell.participants")),
      content: (
        <div className="mcl-drawer-stack">
          {user && (
            <div className="mcl-person">
              <span className="mcl-avatar">{user.display_name.slice(0, 2).toUpperCase()}</span>
              <div>
                <b>{user.display_name}</b>
                <small>{t(k(user.role === "admin" ? "intro.roleAdmin" : "intro.roleStudent"))}</small>
              </div>
            </div>
          )}
          <p className="mcl-note">{t(k("intro.participantsNote"))}</p>
        </div>
      ),
    },
    {
      id: "chat",
      title: t(k("classShell.chat")),
      // eslint-disable-next-line @next/next/no-img-element -- aset resmi MANABI Sensei dari /public
      icon: <img src={MANABI_SENSEI.icon} alt="" className="mcl-sensei" width={34} height={34} />,
      content: (
        <SenseiChat
          context={`Add Material · ${r.course.label} · ${r.cls.label}`}
          suggestions={[t(k("sensei.sugExplain")), t(k("sensei.sugGrammar")), t(k("sensei.sugVocab"))]}
        />
      ),
    },
    { id: "materials", title: t(k("classShell.materials")), content: <DestinationMaterials chain={folderChain(dest, locale)} tx={tx} /> },
    {
      id: "assignments",
      title: t(k("classShell.assignments")),
      content: (
        <div className="mcl-empty">
          <LayoutList className="size-6" aria-hidden />
          <b>{t(k("intro.noAssignments"))}</b>
          <p>{t(k("intro.noAssignmentsNote"))}</p>
        </div>
      ),
    },
  ];

  const crumbs = [
    { label: "Course", href: "/course" },
    { label: "Course", href: "/course" },
    { label: r.course.label, href: r.course.href },
    { label: `Class: ${r.cls.label}`, href: classHref },
    { label: tx("title") },
  ];

  return (
    <ClassShell
      backFallback={classHref}
      virtualClass={false}
      crumbs={crumbs}
      eyebrow={tx("eyebrow")}
      title={tx("title")}
      subtitle={
        <>
          <span className="mam-badge" data-testid="am-access">
            <Lock className="size-3.5" aria-hidden />
            {tx("access")}
          </span>{" "}
          {tx("subtitle")}
        </>
      }
      tabs={[
        { id: "class", label: "Class", content: null },
        { id: "slide", label: "Slide", content: null },
        { id: "material", label: t(k("classShell.materials")), content: (
          <>
            <div className="mam-method mam-section-pick" role="tablist" aria-label={tx("title")}>
              {(["material", "explainer"] as const).map((id) => (
                <button key={id} type="button" role="tab" aria-selected={section === id} className={`mam-method-btn${section === id ? " is-active" : ""}`} onClick={() => pickSection(id)} data-testid={`am-section-${id}`}>
                  {id === "material" ? <FileText className="size-4" aria-hidden /> : <Clapperboard className="size-4" aria-hidden />}
                  {t(k(id === "material" ? "explainer.sectionMaterial" : "explainer.sectionExplainer"))}
                </button>
              ))}
            </div>
            {section === "explainer" ? <ExplainerStudio dest={params.has("program") || dest.program !== "foundation" ? dest : EXPLAIN_DEFAULT} explainKey={params.get("explain")} explainType={params.get("type")} /> : workspace}
          </>
        ) },
        { id: "practice", label: t(k("intro.practiceTab")), content: null },
      ]}
      tab="material"
      onTab={goTab}
      tools={tools}
      canAddMaterial={false}
      addMaterialHref=""
    />
  );
}

function Field({ label, required, wide, children }: { label: string; required?: boolean; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`mam-field${wide ? " is-wide" : ""}`}>
      <span>
        {label}
        {required && <i aria-hidden> *</i>}
      </span>
      {children}
    </label>
  );
}

type Tx = (key: string, vars?: Record<string, string | number>) => string;

/** Status nyata item Content Studio: tahap, job ekstraksi/transkripsi (progress dari backend), retry. */
function ItemStatus({ item, tx, onRetry, busy }: { item: StudioDetail; tx: Tx; onRetry: () => void; busy: boolean }) {
  const running = RUNNING.has(item.stage);
  const canRetry = item.jobs.some((j) => j.retryable && j.status === "failed");
  return (
    <div className="mam-status" data-testid="am-status">
      <div className="mam-status-head">
        <b>{item.title}</b>
        <span className={`mam-stage is-${item.stage}`} data-stage={item.stage} data-testid="am-stage">
          {tx(`stage.${item.stage}`)}
        </span>
      </div>
      {item.stage_reason && <p className="mam-note">{item.stage_reason}</p>}
      {item.jobs.length === 0 && running && <p className="mam-note">{tx("waitingJob")}</p>}
      <ul className="mam-jobs">
        {item.jobs.map((j) => (
          <li key={j.id}>
            <span className="min-w-0 flex-1">
              <b>
                {tx(`job.${j.kind}`)} · {j.file_title}
              </b>
              <small>{j.error ?? j.stage_message ?? j.status.replace(/_/g, " ")}</small>
            </span>
            {!JOB_FINAL.has(j.status) && j.progress > 0 ? (
              <span className="mam-job-pct">
                <span className="mam-track">
                  <i style={{ width: `${Math.min(100, Math.max(0, j.progress))}%` }} />
                </span>
                {Math.round(j.progress)}%
              </span>
            ) : (
              <small className="mam-job-state">{j.status.replace(/_/g, " ")}</small>
            )}
          </li>
        ))}
      </ul>
      {canRetry && (
        <button type="button" className="mam-btn is-small" onClick={onRetry} disabled={busy} data-testid="am-retry">
          <RotateCcw className="size-3.5" aria-hidden />
          {tx("retry")}
        </button>
      )}
    </div>
  );
}

function PublishedState({ item, tx, classHref }: { item: StudioDetail; tx: Tx; classHref: string }) {
  return (
    <div className="mam-published" data-testid="am-published">
      <p>
        <CheckCircle2 className="size-4" aria-hidden />
        <b>{tx("isPublished")}</b>
      </p>
      <ul>
        <li>
          {tx("dist.learning")}: <b>{tx("dist.ok")}</b>
        </li>
        <li>
          {tx("dist.qb")}: <b>{item.question_bank_id ? tx("dist.ok") : tx("dist.missing")}</b>
          {item.question_bank_id && (
            <>
              {" "}
              <Link href="/resources/question-bank" className="mam-link">
                {tx("open")}
              </Link>
            </>
          )}
        </li>
        <li>
          {tx("dist.media")}: <b>{item.question_bank_id ? tx("dist.auto") : tx("dist.missing")}</b>{" "}
          <Link href="/resources/media-library" className="mam-link">
            {tx("open")}
          </Link>
        </li>
      </ul>
      <Link href={classHref} className="mam-link">
        {tx("backToClass")}
      </Link>
    </div>
  );
}

/** Materi yang sudah ada di folder tujuan kelas ini (GET /content-studio/items, disaring per folder_path). */
function DestinationMaterials({ chain, tx }: { chain: string[]; tx: Tx }) {
  const [items, setItems] = useState<StudioItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const prefix = chain.slice(0, 3).join(" / ").toLowerCase();
  useEffect(() => {
    let alive = true;
    api("/content-studio/items", studioListSchema)
      .then((d) => alive && setItems(d.items.filter((x) => (x.folder_path ?? "").toLowerCase().startsWith(prefix))))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [prefix]);
  if (failed) return <p className="mcl-note">{tx("loadFailed")}</p>;
  if (!items) return <p className="mcl-note">{tx("loading")}</p>;
  if (!items.length)
    return (
      <div className="mcl-empty">
        <FileText className="size-6" aria-hidden />
        <b>{tx("noMaterials")}</b>
        <p>{tx("noMaterialsNote")}</p>
      </div>
    );
  return (
    <ul className="mam-dest-list" data-testid="am-dest-materials">
      {items.map((x) => (
        <li key={x.id}>
          <Link href={`/course/add-material?item=${x.id}`}>
            <b>{x.title}</b>
            <small>
              {x.folder_path} · {tx(`stage.${x.stage}`)}
            </small>
          </Link>
        </li>
      ))}
    </ul>
  );
}

