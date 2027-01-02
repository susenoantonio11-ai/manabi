"use client";

/**
 * Meja impor di Tambah Materi (docs/50, docs/131): bahan, tujuan, jenis, isi, lalu kartu 教材票 dengan tiga langkah yang selalu
 * terlihat: Proses, Tinjau, Terbitkan. Backend tetap yang lama:
 * - uploadDocument / uploadMedia, lalu /content-studio/by-file dan PATCH /content-studio/items/{id};
 * - POST /content-studio/items/{id}/process hanya saat admin menekan Proses materi;
 * - /imports/candidates untuk tinjauan, POST /content-studio/items/{id}/publish untuk terbit.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Film, Headphones, Trash2, Upload } from "lucide-react";
import { z } from "zod";
import { fill } from "@/components/course/jlpt-text";
import { useUploadMode } from "@/components/media/media-picker";
import { api, ApiError } from "@/lib/api";
import { JLPT_CATEGORIES, processOutSchema, studioDetailSchema, type Category, type StudioDetail } from "@/lib/content-studio-schemas";
import { uploadDocument } from "@/lib/document-upload";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { PROGRAMS, destinationFromPath, findCourse, findProgram, folderChain, normalize, resolve, type Destination } from "@/lib/material-destinations";
import { JA_BLOCKS, TEMPLATES, findTemplate, type BlockId, type TemplateId } from "@/lib/material-templates";
import { fmtDuration, uploadMedia } from "@/lib/media-schemas";
import { AUDIO_EXTS, MAX_UPLOAD_MB, MEDIA_MAX_MB, VIDEO_EXTS, VIDEO_MAX_MB, extOf } from "@/lib/upload-types";
import type { DeskText } from "./desk-text";
import { NextButton, NextUp, useQueue, type Row } from "./next-up";
import { PackNumbers } from "./pack-parts";
import { Field, Head, Notice, Pick, Steps, Sure, Tick, message, type NoticeData, type StepState } from "./parts";
import { ReviewList, reviewJobs } from "./review-list";

const DOC_EXTS = ["pdf", "docx", "doc", "pptx", "xlsx", "txt"];
type Kind = "document" | "audio" | "video";
const kindOf = (name: string): Kind | null => {
  const e = extOf(name);
  return DOC_EXTS.includes(e) ? "document" : AUDIO_EXTS.includes(e) ? "audio" : VIDEO_EXTS.includes(e) ? "video" : null;
};
const LIMIT: Record<Kind, number> = { document: MAX_UPLOAD_MB, audio: MEDIA_MAX_MB, video: VIDEO_MAX_MB };
const KIND_ICON = { document: FileText, audio: Headphones, video: Film };
/** Status job yang sudah selesai (ekstraksi: JobStatus backend, transkripsi: status job worker). */
const JOB_FINAL = new Set(["awaiting_review", "completed", "failed", "cancelled", "done", "succeeded", "ready", "skipped"]);
const folderList = z.array(z.object({ id: z.string(), name: z.string(), path: z.string().optional() }));
const folderOut = z.object({ id: z.string() });
const TEMPLATE_JA: Record<TemplateId, string> = { video: "動画", listening: "聴解", reading: "読解", grammar: "文法", vocabulary: "語彙", kanji: "漢字", quiz: "練習", custom: "自由" };
const fmtSize = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const list2 = (s: string) => s.split("\n").map((l) => l.replace(/^[-•]\s*/, "").trim()).filter(Boolean);

/** Materi yang sudah disimpan tetapi belum pernah diproses tidak dianggap sedang berjalan. */
const isRunning = (x: StudioDetail) => x.stage === "processing" || x.jobs.some((j) => !JOB_FINAL.has(j.status));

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

export function ImportDesk({ T, dest, onDest, onNew, onQuiz, onNext }: { onNext: (r: Row) => void; T: DeskText; dest: Destination; onDest: (d: Destination) => void; onNew: () => void; onQuiz: (item: StudioDetail) => void }) {
  const { t, locale } = useI18n();
  const tx = useCallback((key: string, vars?: Record<string, string | number>) => t(`addMaterial.${key}` as I18nKey, vars), [t]);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const itemId = params.get("item");
  const upload = useUploadMode();
  const inputRef = useRef<HTMLInputElement>(null);

  const [method, setMethod] = useState<"upload" | "manual">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const [templateId, setTemplateId] = useState<TemplateId>(() => TEMPLATES.find((x) => x.subject !== "auto" && x.subject === dest.subject)?.id ?? "video");
  const [title, setTitle] = useState("");
  const [objectives, setObjectives] = useState("");
  const [description, setDescription] = useState("");
  const [blocks, setBlocks] = useState<Partial<Record<BlockId, string>>>({});
  const [mode, setMode] = useState<"local" | "ai">("local");
  const [consent, setConsent] = useState(false);
  const [rights, setRights] = useState(false);
  const [item, setItem] = useState<StudioDetail | null>(null);
  /** Tujuan diubah admin. Materi lama yang dibuka dari daftar tidak pindah folder sebelum ini benar. */
  const [moved, setMoved] = useState(false);
  const [busy, setBusy] = useState<"process" | "save" | "publish" | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const [lack, setLack] = useState<"process" | "save" | null>(null);
  const [student, setStudent] = useState(false);
  const template = findTemplate(templateId);
  const r = resolve(dest, locale);

  const loaded = item?.id ?? null;
  useEffect(() => {
    if (!itemId || itemId === loaded) return;
    let alive = true;
    api(`/content-studio/items/${itemId}`, studioDetailSchema)
      .then((d) => {
        if (!alive) return;
        setItem(d);
        setTitle(d.title);
        setDescription(d.description ?? "");
        setObjectives("");
        const from = destinationFromPath(d.folder_path, locale) ?? dest;
        onDest({ ...from, level: d.jlpt_level ?? from.level, subject: d.target_categories.length === 1 ? (d.target_categories[0] as Category) : "auto" });
      })
      .catch((err) => alive && setNotice({ tone: "warn", text: message(err, T.failed) }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya saat materi yang dibuka berganti, bukan tiap tujuan diubah
  }, [itemId, loaded]);

  const running = !!item && isRunning(item);
  const reload = useCallback(() => {
    if (loaded) api(`/content-studio/items/${loaded}`, studioDetailSchema).then(setItem, () => undefined);
  }, [loaded]);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(reload, 3000);
    return () => window.clearInterval(id);
  }, [running, reload]);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL pratinjau dibuat dari file lokal yang dipilih guru
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const patchDest = (p: Partial<Destination>) => {
    if (Object.keys(p).some((x) => x !== "level")) setMoved(true);
    onDest(normalize({ ...dest, ...p }));
  };
  function pickFile(f: File | undefined) {
    if (!f) return;
    setNotice(null);
    const kind = kindOf(f.name);
    if (!kind) return setFileError(tx("unsupported"));
    if (f.size > LIMIT[kind] * 1024 * 1024) return setFileError(tx("tooLarge", { mb: LIMIT[kind] }));
    setFileError(null);
    setDuration(null);
    setFile(f);
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 160));
  }
  const fileKind = file ? kindOf(file.name) : null;
  const FileIcon = KIND_ICON[fileKind ?? "document"];
  function chooseTemplate(id: TemplateId) {
    setTemplateId(id);
    // Isi awal mengikuti jenis bila kelasnya tidak punya isi tetap. Tampilan halaman kelas tidak berubah.
    if (!r.cls.subject && !r.course.subject) patchDest({ subject: findTemplate(id).subject });
  }

  const filled = template.blocks.filter((b) => b !== "objective" && (blocks[b] ?? "").trim());
  const manualText = [title.trim(), objectives.trim() && `[${tx("block.objective")}]\n${objectives.trim()}`, ...filled.map((b) => `[${tx(`block.${b}`)}]\n${blocks[b]!.trim()}`)].filter(Boolean).join("\n\n");
  const goals = list2(objectives);
  const fullDescription = [goals.length ? `${tx("block.objective")}:\n${goals.map((l) => `- ${l}`).join("\n")}` : "", description.trim()].filter(Boolean).join("\n\n").slice(0, 4000);

  // AI hanya membaca dokumen. Audio dan video selalu ditranskripsi mesin di server.
  const readable = item ? item.files.some((f) => f.source === "document") : method === "manual" || fileKind === "document" || !fileKind;
  const missing = (what: "process" | "save") =>
    [
      !item && method === "upload" && !file && T.need.file,
      !item && method === "manual" && !filled.length && T.need.content,
      !title.trim() && T.need.title,
      what === "process" && !dest.level && T.need.level,
      what === "process" && !rights && T.need.rights,
      what === "process" && mode === "ai" && readable && !consent && T.need.consent,
    ].filter((x): x is string => !!x);

  /** Unggah bila belum, lalu simpan judul, level, isi, dan foldernya. */
  async function store(): Promise<StudioDetail> {
    const folderId = !item || moved ? await ensureFolder(folderChain(dest, locale)) : null;
    const meta = {
      title: title.trim(),
      jlpt_level: dest.level,
      description: fullDescription || null,
      ...(!item || moved ? { target_categories: dest.subject === "auto" ? [] : [dest.subject] } : {}),
      ...(folderId ? { folder_id: folderId } : {}),
    };
    if (item) return api(`/content-studio/items/${item.id}`, studioDetailSchema, { method: "PATCH", body: meta });
    if (!upload || upload.mode === "unavailable") throw new Error(T.studioOff);
    const source = method === "upload" && file ? file : new File([manualText], `${title.trim().replace(/[^\p{L}\p{N} _-]+/gu, "").slice(0, 60).trim() || "materi-manabi"}.txt`, { type: "text/plain" });
    setPct(0);
    const isDoc = (kindOf(source.name) ?? "document") === "document";
    const up = isDoc ? await uploadDocument(source, upload.mode, upload.userId ?? null, folderId ?? "", setPct) : await uploadMedia(source, { folderId, mode: upload.mode, userId: upload.userId, onPct: setPct });
    const made = await api(`/content-studio/by-file/${isDoc ? "document" : "media"}/${up.id}`, studioDetailSchema);
    return api(`/content-studio/items/${made.id}`, studioDetailSchema, { method: "PATCH", body: meta });
  }

  async function run(what: "process" | "save", again = false) {
    setNotice(null);
    if (missing(what).length) return setLack(what);
    setLack(null);
    setBusy(what);
    try {
      const saved = await store();
      setItem(saved);
      setMoved(false);
      if (saved.id !== itemId) {
        const q = new URLSearchParams(params.toString());
        q.set("item", saved.id);
        router.replace(`${pathname}?${q}`, { scroll: false });
      }
      if (what === "save") return setNotice({ tone: "ok", text: item ? T.savedInfo : T.savedOnly });
      const out = await api(`/content-studio/items/${saved.id}/process`, processOutSchema, {
        method: "POST",
        body: { rights_confirmed: rights, extraction_mode: mode, use_ai: mode === "ai", ai_consent: mode === "ai" && consent, again },
      });
      setItem(out.item);
      const bad = out.started.filter((s) => s.status === "failed");
      setNotice(bad.length ? { tone: "warn", text: T.startedPart, list: bad.map((f) => f.message ?? f.kind) } : { tone: "ok", text: T.started });
    } catch (err) {
      setNotice({ tone: "warn", text: message(err, T.notSaved) });
    } finally {
      setBusy(null);
      setPct(null);
    }
  }

  async function publish() {
    if (!item || busy) return;
    setBusy("publish");
    setNotice(null);
    try {
      const d = await api(`/content-studio/items/${item.id}/publish`, studioDetailSchema, { method: "POST" });
      setItem(d);
      setNotice(d.publish_status === "published" && d.question_bank_id ? { tone: "ok", text: T.liveNow } : { tone: "warn", text: T.notConfirmed });
    } catch (err) {
      setNotice({ tone: "warn", text: message(err, T.notConfirmed) });
    } finally {
      setBusy(null);
    }
  }

  // ---- langkah di kartu
  const stage = running ? "processing" : item?.stage;
  const processed = !!item && !running && item.stage !== "uploaded" && item.stage !== "failed";
  const pending = item ? reviewJobs(item).reduce((n, j) => n + j.pending_review, 0) : 0;
  const live = item?.publish_status === "published";
  const others = useQueue(T, loaded, live);
  const now = live ? null : !processed ? "process" : pending ? "review" : "publish";
  const state = (id: string, done: boolean): StepState => (now === id ? "now" : done ? "done" : "wait");
  const blocking = item && processed && !live ? item.checklist.filter((c) => c.blocking && !c.ok) : [];
  const steps = [
    { id: "process", title: T.steps.process, state: state("process", processed), note: running ? T.stepNote.processing : item?.stage === "failed" ? T.stepNote.failed : processed ? T.stepNote.processed : T.stepNote.process },
    { id: "review", title: T.steps.review, state: state("review", processed && !pending), note: !processed ? T.stepNote.review : pending ? fill(T.stepNote.reviewN, { n: pending }) : T.stepNote.reviewed },
    { id: "publish", title: T.steps.publish, state: state("publish", !!live), note: live ? T.stepNote.published : T.stepNote.publish },
  ];
  const storageOff = upload?.mode === "unavailable" && !item;
  const lacking = lack ? missing(lack) : [];
  const folder = item && !moved ? (item.folder_path ?? "") : folderChain(dest, locale).join(" / ");

  const primary = (at: "am" | "bar") =>
    now === "review" ? (
      <a href="#am-review" className="t-go" data-testid={`${at}-go-review`}>
        {fill(T.goReview, { n: pending })}
      </a>
    ) : now === "publish" ? (
      <button type="button" className="t-go" onClick={publish} disabled={!item?.can_publish || !!busy} data-testid={`${at}-publish`}>
        {busy === "publish" ? T.publishing : T.publish}
      </button>
    ) : now === "process" ? (
      <button type="button" className="t-go" onClick={() => run("process")} disabled={!!busy || running || !upload || storageOff} data-testid={`${at}-process`}>
        {pct !== null && pct < 100 ? fill(T.uploading, { n: pct }) : running || busy === "process" ? T.processing : item?.stage === "failed" ? T.retry : T.process}
      </button>
    ) : others?.length ? (
      at === "bar" ? <NextButton T={T} next={others[0]} onOpen={onNext} testId="am-next-bar" /> : null
    ) : (
      <button type="button" className="t-go" onClick={onNew} data-testid={`${at}-new`}>
        {T.newOne}
      </button>
    );

  const reading = (
    <section className="t-sc">
      <Head title={T.reading} />
      {readable && (
        <>
          <div className="t-pad">
            <Pick label={T.reading} options={["local", "ai"] as const} value={mode} text={(m) => (m === "ai" ? T.readAi : T.readLocal)} onPick={setMode} testId="am-mode" />
            <p className="t-kt">{mode === "ai" ? T.readAiNote : T.readLocalNote}</p>
          </div>
          {mode === "ai" && (
            <Tick checked={consent} onChange={setConsent} testId="am-consent">
              {T.consent}
            </Tick>
          )}
        </>
      )}
      <Tick checked={rights} onChange={setRights} testId="am-rights">
        {T.rights}
      </Tick>
    </section>
  );

  return (
    <div className="t-gd" data-testid="add-material">
      <div className="t-main">
        {item ? (
          <>
            <section className="t-sc" data-testid="am-status">
              <Head title={T.result}>
                <span className={`t-stage is-${stage}`} data-stage={stage} data-testid="am-stage">
                  {tx(`stage.${stage}`)}
                </span>
              </Head>
              {item.stage === "failed" && item.stage_reason && <Notice tone="warn" text={item.stage_reason} testId="am-reason" />}
              <ul className="t-files">
                {item.files.map((f) => {
                  const Icon = f.file_type === "video" ? Film : f.file_type === "audio" ? Headphones : FileText;
                  const j = item.jobs.filter((x) => x.file_id === f.file_id).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
                  const open = !!j && !JOB_FINAL.has(j.status);
                  return (
                    <li key={`${f.source}-${f.file_id}`}>
                      <Icon aria-hidden />
                      <div>
                        <b>{f.title}</b>
                        <span>{j ? (j.error ?? (open ? (j.stage_message ?? T.processing) : j.status === "failed" ? T.stepNote.failed : T.stepNote.processed)) : T.savedOnly}</span>
                        {open && (
                          <span className="t-meter" role="progressbar" aria-valuenow={Math.round(j.progress)} aria-valuemin={0} aria-valuemax={100} aria-label={T.processing}>
                            <i style={{ width: `${Math.min(100, Math.max(3, j.progress))}%` }} />
                          </span>
                        )}
                      </div>
                      <em>{open ? `${Math.round(j.progress)}%` : fmtDuration(f.duration_seconds)}</em>
                    </li>
                  );
                })}
              </ul>
              <div className="t-row">
                <Link href={`/resources/content-studio/${item.id}`} className="t-kc" data-testid="am-open-studio">
                  {T.studio}
                </Link>
                {processed && (
                  <button type="button" className="t-kc" onClick={() => onQuiz(item)} data-testid="am-to-quiz">
                    {T.quizFrom}
                  </button>
                )}
              </div>
            </section>
            {processed && <ReviewList T={T} item={item} onChanged={reload} />}
          </>
        ) : (
          <section className="t-sc">
            <Head title={T.source} note={T.sourceNote} />
            <div className="t-pad">
              <Pick label={tx("method.label")} options={["upload", "manual"] as const} value={method} text={(m) => tx(`method.${m}`)} onPick={setMethod} testId="am-method" />
            </div>
            {method === "upload" && (
              <>
                <button
                  type="button"
                  className={`t-drop${drag ? " is-drag" : ""}`}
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
                  <Upload aria-hidden />
                  <b>
                    {tx("drop")} <u>{tx("clickUpload")}</u>
                  </b>
                  <span>{tx("formats", { doc: DOC_EXTS.join(", ").toUpperCase(), audio: AUDIO_EXTS.join(", ").toUpperCase(), video: VIDEO_EXTS.join(", ").toUpperCase(), docMb: MAX_UPLOAD_MB, audioMb: MEDIA_MAX_MB, videoMb: VIDEO_MAX_MB })}</span>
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
                {fileError && <Notice tone="warn" text={fileError} testId="am-file-error" />}
                {storageOff && <Notice tone="warn" text={T.studioOff} testId="am-storage-off" />}
                {file && fileKind && (
                  <ul className="t-files" data-testid="am-file">
                    <li>
                      <FileIcon aria-hidden />
                      <div>
                        <b>{file.name}</b>
                        <span>
                          {tx(`kind.${fileKind}`)}, {fmtSize(file.size)}
                          {duration ? `, ${fmtDuration(duration)}` : ""}
                        </span>
                      </div>
                      <button type="button" className="t-ic" onClick={() => setFile(null)} aria-label={tx("removeFile")} disabled={!!busy}>
                        <Trash2 aria-hidden />
                      </button>
                    </li>
                  </ul>
                )}
              </>
            )}
          </section>
        )}

        <section className="t-sc">
          <Head title={T.place} />
          <div className="t-fs">
            <Field label={tx("f.program")}>
              <select value={dest.program} onChange={(e) => patchDest({ program: e.target.value as Destination["program"], course: "", cls: "", module: "", lesson: "" })} data-testid="am-program">
                {PROGRAMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={tx("f.course")}>
              <select value={dest.course} onChange={(e) => patchDest({ course: e.target.value, cls: "", module: "", lesson: "" })} data-testid="am-course">
                {findProgram(dest.program).courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={tx("f.class")}>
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
            <Field label={tx("f.level")}>
              <select value={dest.level ?? ""} disabled={!!r.cls.level} onChange={(e) => patchDest({ level: e.target.value ? Number(e.target.value) : null })} data-testid="am-level">
                <option value="">{tx("chooseLevel")}</option>
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    N{n}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={tx("f.subject")}>
              <select value={dest.subject} onChange={(e) => patchDest({ subject: e.target.value as Category | "auto" })} data-testid="am-subject">
                <option value="auto">{tx("subjectAuto")}</option>
                {JLPT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {T.cls[c.id]} {c.ja}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {folder && <p className="t-kt">{tx("destinationNote", { path: folder })}</p>}
        </section>

        <section className="t-sc">
          <Head title={T.body} />
          {!item && (
            <div className="t-pad">
              <div className="t-tp" role="group" aria-label={T.kind}>
                {TEMPLATES.map((x) => (
                  <button key={x.id} type="button" aria-pressed={templateId === x.id} onClick={() => chooseTemplate(x.id)} data-testid={`am-template-${x.id}`}>
                    <span lang="ja">{TEMPLATE_JA[x.id]}</span>
                    <b>{tx(`tpl.${x.id}`)}</b>
                  </button>
                ))}
              </div>
              {method === "upload" && fileKind && !template.expects.includes(fileKind) && <p className="t-kt">{tx("templateMismatch")}</p>}
            </div>
          )}
          <div className="t-fs">
            <Field label={tx("f.title")} wide>
              <input value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} data-testid="am-title" />
            </Field>
            <Field label={tx("block.objective")} wide>
              <textarea rows={3} value={objectives} placeholder={tx("objectivePh")} onChange={(e) => setObjectives(e.target.value)} data-testid="am-objectives" />
            </Field>
            {method === "manual" && !item ? (
              template.blocks
                .filter((b) => b !== "objective")
                .map((b) => (
                  <Field key={b} label={tx(`block.${b}`)} wide>
                    <textarea rows={["passage", "content", "explanation", "script"].includes(b) ? 6 : 4} lang={JA_BLOCKS.includes(b) ? "ja" : undefined} value={blocks[b] ?? ""} placeholder={tx(`ph.${b}`)} onChange={(e) => setBlocks((x) => ({ ...x, [b]: e.target.value }))} data-testid={`am-block-${b}`} />
                  </Field>
                ))
            ) : (
              <Field label={tx("description")} wide>
                <textarea rows={3} value={description} maxLength={3000} onChange={(e) => setDescription(e.target.value)} data-testid="am-description" />
              </Field>
            )}
          </div>
        </section>

        {!live && !running && reading}

        <section className="t-sc" data-testid="am-preview">
          <button type="button" className="t-kc" aria-expanded={student} onClick={() => setStudent((x) => !x)} data-testid="am-preview-class">
            {student ? T.studentBack : T.student}
          </button>
          {student && (
            <div className="t-pv">
              <p>
                {[r.course.label, r.cls.label, r.moduleLabel, r.lessonLabel, dest.level && `N${dest.level}`].filter(Boolean).join(", ")}
              </p>
              <h3 className="jh-serif">{title.trim() || T.noTitle}</h3>
              {!!goals.length && (
                <div data-testid="am-pv-objective">
                  <b>{tx("block.objective")}</b>
                  <ul>
                    {goals.map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                </div>
              )}
              {!item && method === "upload" && file && objectUrl && (
                <div className="t-pv-media">
                  {fileKind === "video" ? (
                    <video src={objectUrl} controls preload="metadata" onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} data-testid="am-pv-video" />
                  ) : fileKind === "audio" ? (
                    <audio src={objectUrl} controls preload="metadata" onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} data-testid="am-pv-audio" />
                  ) : extOf(file.name) === "pdf" ? (
                    <iframe src={objectUrl} title={file.name} data-testid="am-pv-pdf" />
                  ) : (
                    <p>{tx("docPreviewAfter")}</p>
                  )}
                </div>
              )}
              {!item && method === "manual" &&
                filled.map((b) => (
                  <div key={b}>
                    <b>{tx(`block.${b}`)}</b>
                    <p lang={JA_BLOCKS.includes(b) ? "ja" : undefined}>{blocks[b]}</p>
                  </div>
                ))}
              {description.trim() && <p>{description}</p>}
              <p data-testid="am-pv-questions">{item ? tx("questionsFound", { n: item.question_count, g: item.gradable_count }) : tx("questionsAfter")}</p>
            </div>
          )}
        </section>
      </div>

      <aside className="t-side">
        {live && <NextUp T={T} rows={others} done onOpen={onNext} />}
        <div className="t-tk" data-testid="am-ticket">
          <div className="p1">
            <p className="k" lang="ja">
              {T.ticket}
            </p>
            <h2 className="jh-serif">{title.trim() || T.noTitle}</h2>
            <dl>
              <div>
                <dt>{T.facts.cls}</dt>
                <dd>{r.course.label === r.cls.label ? r.cls.label : `${r.course.label}, ${r.cls.label}`}</dd>
              </div>
              <div>
                <dt>{T.facts.level}</dt>
                <dd>{dest.level ? `N${dest.level}` : T.noLevel}</dd>
              </div>
              <div>
                <dt>{T.facts.subject}</dt>
                <dd>{dest.subject === "auto" ? T.subjectAuto : T.cls[dest.subject]}</dd>
              </div>
              <div>
                <dt>{T.facts.questions}</dt>
                <dd>{processed && item.question_count ? fill(T.found, { n: item.question_count, g: item.gradable_count }) : pending ? fill(T.nQuestions, { n: pending }) : T.none}</dd>
              </div>
            </dl>
          </div>
          <div className="p2">
            <Steps items={steps} />
            {primary("am")}
            {!live && (
              <button type="button" className="t-kc is-wide" onClick={() => run("save")} disabled={!!busy || running || !upload || storageOff} data-testid="am-save-draft">
                {busy === "save" ? T.saving : item ? T.saveInfo : T.saveOnly}
              </button>
            )}
            {!!lacking.length && <Notice tone="warn" text={T.needFirst} list={lacking} />}
            {notice && <Notice {...notice} />}
            {!!blocking.length && !pending && <Notice tone="warn" text={T.notReady} list={blocking.map((c) => T.gate[c.id] ?? c.message)} testId="am-blocking" />}
            {live && (
              <p className="t-live" data-testid="am-published">
                {T.liveNow}{" "}
                <Link href={r.cls.href} className="t-ln">
                  {T.classPage}
                </Link>
              </p>
            )}
            <PackNumbers T={T} id={item?.question_bank_id} live={live ? "live" : ""} />
            {processed && !live && readable && (
              <Sure T={T} label={T.processAgain} ask={T.processAgainNote} onYes={() => run("process", true)} disabled={!!busy} testId="am-process-again" />
            )}
            {item && (!live || !!others?.length) && (
              <button type="button" className="t-ln" onClick={onNew} data-testid="am-start-new">
                {T.newOne}
              </button>
            )}
          </div>
        </div>
        {!live && <NextUp T={T} rows={others} done={false} onOpen={onNext} />}
      </aside>
      <div className="t-br">
        <p>
          <b>{now ? T.steps[now] : tx("stage.published")}</b>
          {title.trim() || T.noTitle}
        </p>
        {primary("bar")}
      </div>
    </div>
  );
}
