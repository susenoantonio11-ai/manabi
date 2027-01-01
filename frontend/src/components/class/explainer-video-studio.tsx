"use client";

/**
 * Video avatar untuk papan Pembahasan di Add Material (docs/65): tulis satu naskah per bagian, salin ke HeyGen, unggah
 * videonya, periksa ucapan dan papan sama, setujui. Khusus guru/official/admin, semua endpoint /admin/explainer-videos = AdminUser.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCopy, Clock, Eye, Loader2, PenLine, Plus, RotateCcw, Sparkles, Save, Trash2, Video, XCircle } from "lucide-react";
import { z } from "zod";
import { ReadyScript } from "@/components/class/ready-script";
import { BoardAssistantCard } from "@/components/class/board-assistant-card";
import { BoardMaterialCard, MaterialField } from "@/components/class/board-material-card";
import { GestureCard } from "@/components/class/gesture-card";
import { BoardEditor, TimeField } from "@/components/class/board-editor";
import { ExplainerVideoFix } from "@/components/class/explainer-video-fix";
import { ExplainerVideoPlayer, type VideoControl } from "@/components/class/explainer-video-player";
import { MY_STYLE, NO_STYLE, SayList, ScriptText, StylePanel, stylePending } from "@/components/class/script-tools";
import { ScriptPattern, SpokenCard } from "@/components/class/spoken-card";
import { TipBox } from "@/components/class/material-desk/tip-card";
import type { DeskText } from "@/components/class/material-desk/desk-text";
import { Head, Pick, Rule } from "@/components/class/material-desk/parts";
import { Jump, MainButton, RoomHead, Ticket, Ways, WorkList, WorkRow, type BoardDesk, type VideoWay } from "@/components/class/video-desk";
import { SubtitleFill } from "@/components/class/material-desk/subtitle-fill";
import { VideoFolders } from "@/components/class/video-folders";
import { VideoDownload } from "@/components/class/video-download";
import { VideoMaker } from "@/components/class/video-maker";
import { api, ApiError } from "@/lib/api";
import {
  BOARD_KINDS,
  MATERIAL_MAX_MB,
  VIDEO_LIMIT,
  explainerVideoAdminSchema,
  explainerVideoItemsSchema,
  narration,
  partOf,
  plainCaptions,
  sendOwnVoice,
  timeText,
  uploadBoardMaterial,
  uploadExplainerVideo,
  type ExplainerVideoAdmin,
  type ExplainerVideoItem,
  type MakeBody,
  type MakeChoice,
  type SayAs,
  type ScriptDraft,
  type ScriptPart,
  type ScriptStyle,
  type VideoCaption,
  type VideoFix,
  type VideoScene,
} from "@/lib/explainer-videos";
import { EXPLAIN_LANGS, type ExplainLang, type ExplainMaterial, type ExplainSource } from "@/lib/explainers";
import { importConfigSchema } from "@/lib/import-schemas";
import { hasMark, plainText, speechSeconds, unknownMarks } from "@/lib/script-marks";
import { toWav } from "@/lib/voice-wav";
import type { SenseiVoice } from "@/lib/sensei-voice";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
const spokenAllSchema = z.object({ videos: z.number() });
type Notice = { tone: "ok" | "error"; text: string; /** Kesalahan kartu unggah ditulis di dekat tombolnya. */ near?: boolean };
const MAX_MB = 250;
/** Sama dengan MIN_MATCH di services/explainer_video.py. */
const MIN_MATCH = 75;
/** Lama video yang dituju AI saat menulis naskah, dalam detik. */
const LENGTHS = [60, 90, VIDEO_LIMIT];
const ACCEPT = "video/mp4,video/webm,video/quicktime";
const msg = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback);
const ignore = () => undefined;

const isQuestion = (kind: VideoScene["kind"]) => kind === "question" || kind === "arrange" || kind === "answer";
/** Berapa pilihan nomor untuk jenis papan itu. 0 = papan tanpa nomor. */
const pool = (s: ExplainSource, kind: VideoScene["kind"]) => (kind === "example" ? 9 : isQuestion(kind) ? s.questions.length : 0);
const kindsFor = (s: ExplainSource) => BOARD_KINDS.filter((kind) => !isQuestion(kind) || s.questions.length > 0);

type StudioProps = {
  T: DeskText;
  /** Daftar video, juga dipakai pemilih materi untuk menandai yang sudah punya video. null = belum terbaca. */
  items: ExplainerVideoItem[] | null;
  onItems: (d: ExplainerVideoItem[]) => void;
  /** Materi yang dipakai. Pola yang masih ditulis disimpan dulu, dan alasannya dilempar bila belum lengkap. */
  ensure: () => Promise<{ key: string; material?: ExplainMaterial }>;
  /** Pilihan program, level, dan materi, sama untuk semua cara. */
  picker: ReactNode;
  way: VideoWay;
  onWay: (w: VideoWay) => void;
  /** Materi yang terpilih, untuk kartu 動画票. title null = belum dipilih. */
  subject: { key: string | null; title: string | null; place: string };
  /** Papan bersuara: naskah AI tanpa avatar. */
  board: BoardDesk;
  onMaterial: (key: string, level: number, program: "jlpt" | "jft") => void;
  /** AI mungkin baru melengkapi isi materi yang kosong. */
  onFilled: () => void;
  tx: Tx;
};

export function ExplainerVideoStudio({ T, items, onItems, ensure, picker, way, onWay, subject, board: desk, onMaterial, onFilled, tx }: StudioProps) {
  const vx = useCallback<Tx>((key, vars) => tx(`video.${key}`, vars), [tx]);
  const [lang, setLang] = useState<ExplainLang>("ja");
  /** Video yang sedang dibuka di ruang tinjauan. Tetap terpasang saat kembali ke meja, supaya isian yang belum disimpan tidak hilang. */
  const [opened, setOpened] = useState(false);
  const [seconds, setSeconds] = useState(VIDEO_LIMIT);
  /** Naskah yang dibuka sebagai satu lembar kosong. */
  const [sheetFor, setSheetFor] = useState<string | null>(null);
  const [request, setRequest] = useState("");
  /** Naskah yang sudah pernah ditulis hanya diganti AI setelah tombolnya ditekan sekali lagi. */
  const [replace, setReplace] = useState<string | null>(null);
  const [choice, setChoice] = useState<MakeChoice>({ base: null, range: null, mode: "speed" });
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState<File | null>(null);
  /** Papan video unggahan: ditulis AI dari ucapannya (docs/89), atau dicocokkan dengan berkas materi (docs/75). */
  const [writer, setWriter] = useState<"ai" | "file">("ai");
  const notesInput = useRef<HTMLInputElement>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [current, setCurrent] = useState<ExplainerVideoAdmin | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const [offline, setOffline] = useState(false);
  const misses = useRef(0);
  const refresh = useCallback(
    () =>
      api("/admin/explainer-videos", explainerVideoItemsSchema)
        .then((d) => {
          misses.current = 0;
          setOffline(false);
          onItems(d);
        })
        // Status dibaca ulang tiap 4 detik. Satu yang gagal belum berarti server terputus.
        .catch(() => setOffline(++misses.current >= 3)),
    [onItems],
  );
  useEffect(() => void refresh(), [refresh]);

  // Selama server memproses, status dan persen dibaca ulang dari backend
  const pending = items?.some((x) => x.status === "processing") ?? false;
  const openId = current && (current.status === "processing" || current.refreshing || current.board?.status === "reading" || current.board?.ai === "wait" || current.assistant?.status === "wait" || current.maker?.track?.state === "making" || current.maker?.sample?.state === "making" || current.gestures?.status === "wait") ? current.id : null;
  useEffect(() => {
    if (!pending && !openId) return;
    const id = window.setInterval(() => {
      void refresh();
      if (openId) void api(`/admin/explainer-videos/${openId}`, explainerVideoAdminSchema).then((d) => setCurrent((c) => (c?.id === d.id && JSON.stringify(c) !== JSON.stringify(d) ? d : c))).catch(ignore);
    }, 4000);
    return () => window.clearInterval(id);
  }, [pending, openId, refresh]);
  // Penutup yang terulang dibuatkan versi perbaikan beberapa detik setelah videonya selesai: daftar dibaca sekali lagi
  const [was, setWas] = useState(false);
  if (pending && !was) setWas(true);
  useEffect(() => {
    if (pending || !was) return;
    const id = window.setTimeout(() => {
      setWas(false);
      void refresh();
    }, 8000);
    return () => window.clearTimeout(id);
  }, [pending, was, refresh]);

  // Setelah video selesai, materi pola diisi AI di server. Dibaca ulang sebentar sampai terisi
  const waiting = current?.status === "review" && current.material === "empty" ? current.id : null;
  const [waited, setWaited] = useState<string | null>(null);
  useEffect(() => {
    if (!waiting || waited === waiting) return;
    let left = 12;
    const id = window.setInterval(() => {
      if (left-- <= 0) return setWaited(waiting);
      void api(`/admin/explainer-videos/${waiting}`, explainerVideoAdminSchema).then((d) => d.material !== "empty" && setCurrent((c) => (c?.id === d.id ? d : c))).catch(ignore);
    }, 4000);
    return () => window.clearInterval(id);
  }, [waiting, waited]);

  const run = async (what: string, job: () => Promise<Notice | null>) => {
    const near = what === "upload" || what === "draft" || what === "sheet" || what === "write";
    setBusy(what);
    setNotice(null);
    try {
      const n = await job();
      setNotice(n && { ...n, near });
      return true;
    } catch (e) {
      setNotice({ tone: "error", text: msg(e, tx("failed")), near });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const write = (sheet = false) =>
    run(sheet ? "sheet" : "draft", async () => {
      const use = await ensure();
      const d = await api("/admin/explainer-videos/draft", explainerVideoAdminSchema, { method: "POST", body: { ...use, lang } });
      setSheetFor(sheet ? d.id : null);
      setCurrent(d);
      setOpened(true);
      await refresh();
      return null;
    });
  /** Naskah dari buku kurikulum menjadi naskah satu lembar yang bisa diubah (docs/144). Naskah lain untuk pola ini tidak disentuh. */
  const openReady = () =>
    run("ready", async () => {
      if (!subject.key) return null;
      setCurrent(await api("/admin/explainer-videos/draft", explainerVideoAdminSchema, { method: "POST", body: { key: subject.key, lang: "id", book: true } }));
      setSheetFor(null);
      setOpened(true);
      await refresh();
      return null;
    });
  /** AI menulis naskahnya, lalu langsung memasang gaya video HeyGen lama supaya nada dan gesturnya terlihat. */
  const compose = async (id: string, ask: string, over: boolean) => {
    setCurrent(await api(`/admin/explainer-videos/${id}/write`, explainerVideoAdminSchema, { method: "POST", body: { request: ask, seconds, replace: over } }));
    // Gaya yang gagal dipasang tetap terpilih di panel, dan dipasang lagi saat contoh atau suara dibuat
    await dress(id, MY_STYLE).then(setCurrent).catch(ignore);
  };
  /** AI menulis naskah dari materi dan berkas yang dilampirkan. */
  const writeAuto = () =>
    run("write", async () => {
      if (notes && notes.size > MATERIAL_MAX_MB * 1024 * 1024) return { tone: "error", text: vx("board.tooBig", { n: MATERIAL_MAX_MB }) };
      const use = await ensure();
      let d = await api("/admin/explainer-videos/draft", explainerVideoAdminSchema, { method: "POST", body: { ...use, lang } });
      if (notes) {
        setPct(0);
        try {
          d = await uploadBoardMaterial(d.id, notes, await uploadMode(), setPct);
        } finally {
          setPct(null);
        }
        setNotes(null);
        if (notesInput.current) notesInput.current.value = "";
      }
      setCurrent(d);
      setOpened(true);
      await refresh();
      // Hasil pindai dibaca beberapa detik di server. AI menulis setelah berkasnya terbaca
      for (let i = 0; d.board?.status === "reading" && i < 60; i++) {
        await new Promise((r) => window.setTimeout(r, 3000));
        d = await api(`/admin/explainer-videos/${d.id}`, explainerVideoAdminSchema);
      }
      if (d.board?.status === "reading") return { tone: "error", text: vx("make.stillReading") };
      if (d.board?.status === "failed") {
        setCurrent(d);
        return { tone: "error", text: d.board.error ?? tx("failed") };
      }
      try {
        await compose(d.id, request.trim(), replace === d.id);
      } catch (e) {
        if (e instanceof ApiError && e.code === "script_exists") setReplace(d.id);
        throw e;
      }
      setReplace(null);
      onFilled();
      return { tone: "ok", text: vx("make.written") };
    });
  /** Simpan naskah yang tampil, lalu buat suaranya. */
  const put = (id: string, d: ScriptDraft) => api(`/admin/explainer-videos/${id}/script`, explainerVideoAdminSchema, { method: "PUT", body: d }).then((saved) => {
      setSheetFor(null); // sejak tersimpan, bentuk lembarnya dibaca dari server
      setCurrent(saved);
      return saved;
    });
  /** Simpan naskah, lalu AI memilih tag nada, gestur, dan jedanya. */
  const dress = (id: string, style: ScriptStyle) => api(`/admin/explainer-videos/${id}/style`, explainerVideoAdminSchema, { method: "POST", body: style });
  const applyStyle = (d: ScriptDraft, style: ScriptStyle) =>
    run("style", async () => {
      if (!current) return null;
      await put(current.id, d);
      setCurrent(await dress(current.id, style));
      return { tone: "ok", text: vx(style.style === "none" ? "make.untagged" : "make.styled") };
    });
  const rewrite = () =>
    run("rewrite", async () => {
      if (!current) return null;
      await compose(current.id, "", true);
      return { tone: "ok", text: vx("make.likeDone") };
    });
  const ownVoice = (sound: Blob) =>
    run("own", async () => {
      if (!current) return null;
      const wav = await toWav(sound).catch(() => null);
      if (!wav) return { tone: "error", text: vx("make.ownUnreadable") };
      setCurrent(await sendOwnVoice(current.id, wav));
      return null;
    });
  /** style: gaya yang dipilih tetapi belum dipasang. Dipasang dulu, supaya suaranya pasti mengikuti pilihan di layar. */
  const makeVoice = (d: ScriptDraft, voice: string | null, style: ScriptStyle | null) =>
    run("voice", async () => {
      if (!current) return null;
      await put(current.id, d);
      if (style) setCurrent(await dress(current.id, style));
      setCurrent(await api(`/admin/explainer-videos/${current.id}/track`, explainerVideoAdminSchema, { method: "POST", body: { voice } }));
      return null;
    });
  /** Satu proses (docs/97): naskah dan gayanya dipasang dulu supaya bisa diperiksa sebelum saldo terpakai. */
  const prepare = (d: ScriptDraft, style: ScriptStyle | null) =>
    run("prepare", async () => {
      if (!current) return null;
      await put(current.id, d);
      setCurrent(style ? await dress(current.id, style) : await api(`/admin/explainer-videos/${current.id}`, explainerVideoAdminSchema));
      return { tone: "ok", text: vx("make.prepared") };
    });
  const makeSample = (d: ScriptDraft, voice: string, style: ScriptStyle | null) =>
    run("sample", async () => {
      if (!current) return null;
      await put(current.id, d);
      if (style) setCurrent(await dress(current.id, style));
      setCurrent(await api(`/admin/explainer-videos/${current.id}/sample`, explainerVideoAdminSchema, { method: "POST", body: { voice } }));
      return null;
    });
  const makeVideo = (d: ScriptDraft | null, body: MakeBody) =>
    run("make", async () => {
      if (!current) return null;
      if (d) await put(current.id, d); // rekaman sendiri tetap berlaku walau naskahnya diubah
      setCurrent(await api(`/admin/explainer-videos/${current.id}/make`, explainerVideoAdminSchema, { method: "POST", body }));
      await refresh();
      return { tone: "ok", text: vx("make.started") };
    });
  const saveScript = (d: ScriptDraft, copy: boolean) =>
    run("script", async () => {
      if (!current) return null;
      // Disalin dulu: browser hanya mengizinkan salin langsung setelah tombol ditekan
      if (copy) await navigator.clipboard.writeText(narration(d.parts));
      await put(current.id, d);
      return { tone: "ok", text: vx(copy ? "copied" : "scriptSaved") };
    });

  const upload = () =>
    run("upload", async () => {
      if (!file) {
        input.current?.focus();
        return { tone: "error", text: vx("pickFile") };
      }
      if (file.size > MAX_MB * 1024 * 1024) return { tone: "error", text: vx("tooBig", { n: MAX_MB }) };
      const assistant = writer === "ai";
      const sheet = assistant ? null : notes;
      if (sheet && sheet.size > MATERIAL_MAX_MB * 1024 * 1024) return { tone: "error", text: vx("board.tooBig", { n: MATERIAL_MAX_MB }) };
      const use = await ensure();
      const mode = await uploadMode();
      let lost: string | null = null;
      setPct(0);
      try {
        const d = await uploadExplainerVideo(file, { ...use, lang, assistant }, mode, setPct);
        setCurrent(d);
        setOpened(true);
        // Videonya sudah aman diproses. Berkas materi yang gagal terkirim bisa diunggah lagi dari tinjauan
        if (sheet) await uploadBoardMaterial(d.id, sheet, mode, setPct).then(setCurrent).catch((e) => (lost = msg(e, tx("failed"))));
      } finally {
        setPct(null);
      }
      setFile(null);
      setNotes(null);
      if (input.current) input.current.value = "";
      if (notesInput.current) notesInput.current.value = "";
      await refresh();
      return lost ? { tone: "error", text: vx("board.lost", { text: lost }) } : { tone: "ok", text: vx(assistant ? "assistant.uploaded" : sheet ? "board.uploadedBoth" : "uploaded") };
    });
  const uploadMode = async () => ((await api("/imports/config", importConfigSchema)).upload_mode === "s3" ? ("s3" as const) : ("direct" as const));
  const addMaterial = async (f: File) => {
    let ok = false;
    await run("board", async () => {
      if (!current) return null;
      setPct(0);
      try {
        setCurrent(await uploadBoardMaterial(current.id, f, await uploadMode(), setPct));
      } finally {
        setPct(null);
      }
      ok = true;
      return { tone: "ok", text: vx("board.uploaded") };
    });
    return ok;
  };
  const board = (method: "POST" | "DELETE") =>
    run("board", async () => {
      if (!current) return null;
      setCurrent(await api(`/admin/explainer-videos/${current.id}/board-material${method === "POST" ? "/sync" : ""}`, explainerVideoAdminSchema, { method }));
      return { tone: "ok", text: vx(method === "POST" ? "board.synced" : "board.removed") };
    });

  const assistant = (request: string | null) =>
    run("assistant", async () => {
      if (!current) return null;
      setCurrent(await api(`/admin/explainer-videos/${current.id}/assistant`, explainerVideoAdminSchema, request === null ? { method: "DELETE" } : { method: "POST", body: { request } }));
      return request === null ? { tone: "ok", text: vx("assistant.undone") } : null;
    });

  const open = (id: string) =>
    run("open", async () => {
      setCurrent(await api(`/admin/explainer-videos/${id}`, explainerVideoAdminSchema));
      setOpened(true);
      return null;
    });
  const act = (what: "approve" | "reject" | "retry") =>
    run(what, async () => {
      if (!current) return null;
      setCurrent(await api(`/admin/explainer-videos/${current.id}/${what}`, explainerVideoAdminSchema, { method: "POST" }));
      await refresh();
      return { tone: "ok", text: vx(`${what}Done`) };
    });
  const save = (scenes: VideoScene[], captions: VideoCaption[], publish: boolean) =>
    run("save", async () => {
      if (!current) return null;
      const body = { scenes, captions: plainCaptions(captions), publish };
      const d = await api(`/admin/explainer-videos/${current.id}`, explainerVideoAdminSchema, { method: "PATCH", body });
      setCurrent(d);
      await refresh();
      return { tone: "ok", text: vx(d.status === "approved" ? "saveLiveDone" : "saveDone") };
    });
  const closing = () =>
    run("fix", async () => {
      if (!current) return null;
      setCurrent(await api(`/admin/explainer-videos/${current.id}/closing`, explainerVideoAdminSchema, { method: "POST" }));
      await refresh();
      return { tone: "ok", text: vx("fix.started") };
    });
  /** Gestur tangan yang kaku: siapkan versi baru yang gerakannya diganti (docs/95). */
  const repair = () =>
    run("repair", async () => {
      if (!current) return null;
      setCurrent(await api(`/admin/explainer-videos/${current.id}/repair`, explainerVideoAdminSchema, { method: "POST" }));
      await refresh();
      return { tone: "ok", text: vx("make.repairReady") };
    });
  const fix = (fixes: VideoFix[]) =>
    run("fix", async () => {
      if (!current) return null;
      setCurrent(await api(`/admin/explainer-videos/${current.id}/fix`, explainerVideoAdminSchema, { method: "POST", body: { fixes } }));
      await refresh();
      return { tone: "ok", text: vx("fix.started") };
    });
  /** Naskah acuan (docs/104): teks ucapan yang salah didengar mesin diganti naskah yang benar-benar dibacakan. */
  const spoken = (what: "apply" | "find" | "paste", text = "") =>
    run("spoken", async () => {
      if (!current) return null;
      const d = await api(`/admin/explainer-videos/${current.id}/spoken${what === "paste" ? "" : `/${what}`}`, explainerVideoAdminSchema, what === "paste" ? { method: "PUT", body: { text } } : { method: "POST" });
      setCurrent(d);
      await refresh();
      return { tone: "ok", text: vx(what === "apply" ? "spoken.applied" : d.spoken.waiting ? "spoken.ready" : "spoken.matched") };
    });
  const wrong = items?.filter((x) => x.spoken === "fix").length ?? 0;
  const spokenAll = () =>
    run("spoken-all", async () => {
      const { videos } = await api("/admin/explainer-videos/spoken/apply", spokenAllSchema, { method: "POST" });
      if (current) setCurrent(await api(`/admin/explainer-videos/${current.id}`, explainerVideoAdminSchema));
      await refresh();
      return { tone: "ok", text: vx("spoken.appliedAll", { n: videos }) };
    });
  // Naskah video lama dicari di server setelah daftar dibuka, jadi daftarnya dibaca lagi dua kali
  const searching = items?.some((x) => x.status === "approved" && !x.spoken) ?? false;
  useEffect(() => {
    if (!searching) return;
    const ids = [8000, 30000].map((ms) => window.setTimeout(() => void refresh(), ms));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [searching, refresh]);
  const fillMaterial = () =>
    run("material", async () => {
      if (!current) return null;
      setCurrent(await api(`/admin/explainer-videos/${current.id}/material`, explainerVideoAdminSchema, { method: "POST" }));
      return { tone: "ok", text: vx("material.filled") };
    });
  const remove = () =>
    run("delete", async () => {
      if (!current) return null;
      await api(`/admin/explainer-videos/${current.id}`, null, { method: "DELETE" });
      setCurrent(null);
      setOpened(false);
      await refresh();
      return null;
    });

  const room = desk.open ? "board" : opened && current ? "video" : null;
  const back = () => {
    if (desk.open) return desk.onClose();
    setOpened(false);
    setReplace(null);
    setNotice(null);
  };
  const langName = (id: ExplainLang) => EXPLAIN_LANGS.find((l) => l.id === id)?.label ?? id;
  const videoRow = (x: ExplainerVideoItem) => (
    <WorkRow
      T={T}
      title={x.title}
      code={x.key}
      kind={x.kind}
      note={[T.video.videoKind, langName(x.lang), x.fixed > 0 && vx("fix.label", { n: x.fixed }), x.repair && vx("make.repairLabel")].filter(Boolean).join(", ")}
      mark={x.repair ? "exv-repaired" : x.fixed > 0 ? "exv-fixed" : undefined}
      chip={<Status x={x} tx={tx} />}
      active={x.id === current?.id}
      onOpen={() => void open(x.id)}
      testId="exv-open"
    />
  );
  const boardRow = (x: NonNullable<BoardDesk["items"]>[number]) => (
    <WorkRow
      T={T}
      title={x.title}
      code={x.key}
      kind={x.kind}
      note={`${T.video.boardKind}, ${tx(`modes.${x.mode}`)}`}
      chip={
        <span className={`exs-status is-${x.status}`} data-status={x.status}>
          {tx(`status.${x.status}`)}
        </span>
      }
      active={x.id === desk.currentId}
      onOpen={() => desk.onOpen(x.id)}
      testId="exs-open"
    />
  );
  const work = [
    ...(items ?? []).filter((x) => x.status !== "approved").map((x) => ({ id: x.id, at: x.created_at, row: videoRow(x) })),
    ...(desk.items ?? []).filter((x) => x.status !== "approved").map((x) => ({ id: x.id, at: x.created_at, row: boardRow(x) })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const liveBoards = (desk.items ?? []).filter((x) => x.status === "approved").map((x) => ({ id: x.id, row: boardRow(x) }));
  const liveVideos = (items ?? []).filter((x) => x.status === "approved");
  const steps = way === "board" ? T.video.boardSteps : [1, 2, 3].map((n) => vx(way === "auto" ? `make.step${n}` : writer === "ai" ? `assistant.step${n}` : `step${n}`));
  /** Tombol merah untuk cara yang dipilih. id berbeda di bar bawah ponsel. */
  const main = (bar = "") =>
    way === "board" ? (
      <MainButton busy={desk.writing} disabled={desk.busy || !desk.ready} onClick={desk.onWrite} testId={`exs-generate${bar}`}>
        {tx("generate")}
      </MainButton>
    ) : way === "auto" ? (
      <MainButton busy={busy === "write"} disabled={!!busy} onClick={() => void writeAuto()} testId={`exm-write${bar}`}>
        {vx(busy === "write" ? "make.writing" : "make.write")}
      </MainButton>
    ) : (
      <MainButton busy={busy === "upload"} disabled={!!busy} onClick={() => void upload()} testId={`exv-upload${bar}`}>
        {vx("upload")}
      </MainButton>
    );
  const told = room === "board" || (!room && desk.notice?.tone === "error" && way === "board") ? desk.notice : null;
  const near = !room && notice?.tone === "error" && notice.near;
  const say = (n: { tone: "ok" | "error"; text: string }, id: string) => (
    <div className={`mam-notice is-${n.tone}`} role={n.tone === "error" ? "alert" : "status"} data-testid={id}>
      {n.tone === "ok" ? <CheckCircle2 className="size-5" aria-hidden /> : <AlertTriangle className="size-5" aria-hidden />}
      <p>{n.text}</p>
    </div>
  );

  return (
    <div className="exs" data-testid="explainer-studio">
      {offline && (
        <p className="mam-hint is-warn" role="status" data-testid="exv-offline">
          {vx("offline")}
        </p>
      )}
      <div hidden={!!room} data-testid="exv-desk">
        {notice && !near && !room && say(notice, "exv-notice")}
        <div className="t-gd">
          <div className="t-main">
            <section id="lanjutkan" className="t-sc" data-testid="exv-work-card">
              <Head title={T.video.work} note={T.video.workNote} />
              {wrong > 0 && (
                <div className="exv-like" data-testid="spk-all">
                  <h4>{vx("spoken.allTitle", { n: wrong })}</h4>
                  <p className="mam-hint">{vx("spoken.allHint")}</p>
                  <div className="exs-actions">
                    <button type="button" className="mam-btn" onClick={() => void spokenAll()} disabled={!!busy} data-testid="spk-apply-all">
                      {busy === "spoken-all" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CheckCircle2 className="size-4" aria-hidden />} {vx("spoken.applyAll")}
                    </button>
                  </div>
                </div>
              )}
              {!items || !desk.items ? <p className="t-em">{tx("loading")}</p> : work.length ? <WorkList rows={work} testId="exv-work" /> : <p className="t-em">{T.video.workEmpty}</p>}
            </section>

            <section className="t-sc" data-testid="exv-make">
              <Head title={T.video.make} note={T.video.makeNote} />
              <Ways T={T} value={way} onPick={onWay} />
              <h3 className="v-sub jh-serif">{T.video.about}</h3>
              {picker}
              {way === "auto" && <ReadyScript T={T} materialKey={subject.key} busy={!!busy} opening={busy === "ready"} stamp={(items ?? []).filter((x) => x.key === subject.key).map((x) => x.id + x.status).join()} onOpen={() => void openReady()} />}
              <h3 className="v-sub jh-serif">{T.video.setup}</h3>
              {way === "board" ? (
                desk.options
              ) : (
                <>
                  <Rule title={vx("lang")}>
                    <Pick label={vx("lang")} options={EXPLAIN_LANGS.map((l) => l.id)} value={lang} text={langName} onPick={setLang} testId="exv-lang" />
                  </Rule>
                  {way === "auto" ? (
                    <Rule title={vx("make.length")}>
                      <Pick label={vx("make.length")} options={LENGTHS} value={seconds} text={(n) => vx("make.about", { t: clock(n) })} onPick={setSeconds} testId="exm-length" />
                    </Rule>
                  ) : (
                    <>
                      <label className="mam-field v-file">
                        <span>{vx("file")}</span>
                        <input
                          ref={input}
                          type="file"
                          accept={ACCEPT}
                          onChange={(e) => {
                            setFile(e.target.files?.[0] ?? null);
                            setNotice(null);
                          }}
                          data-testid="exv-file"
                        />
                        <small>{vx("tips", { n: MAX_MB })}</small>
                      </label>
                      <Rule title={vx("assistant.choice")}>
                        <Pick label={vx("assistant.choice")} options={["ai", "file"] as const} value={writer} text={(w) => vx(w === "ai" ? "assistant.title" : "assistant.byFile")} onPick={setWriter} className="is-long" testId="exv-writer" />
                        {writer === "ai" && <p className="mam-hint">{vx("assistant.uploadHint")}</p>}
                      </Rule>
                    </>
                  )}
                  {(way === "auto" || writer === "file") && (
                    <div className="v-file">
                      <MaterialField
                        label={vx("board.fileOptional")}
                        file={notes}
                        inputRef={notesInput}
                        testId="exv-material-file"
                        onPick={(f) => {
                          setNotes(f);
                          setNotice(null);
                        }}
                      />
                      <p className="mam-hint">
                        {vx(way === "auto" ? "make.fileHint" : "board.hint")} {vx("board.formats", { n: MATERIAL_MAX_MB })}
                      </p>
                    </div>
                  )}
                  {way === "auto" && (
                    <label className="mam-field exs-request">
                      <span>{tx("request")}</span>
                      <textarea rows={2} maxLength={1200} value={request} placeholder={tx("requestPlaceholder")} onChange={(e) => setRequest(e.target.value)} data-testid="exm-request" />
                    </label>
                  )}
                </>
              )}
            </section>
          </div>

          <Ticket
            facts={[
              [T.video.facts.material, subject.title ? <span lang="ja">{subject.title}</span> : T.video.unpicked],
              [T.video.facts.place, subject.place],
              [T.video.facts.way, T.video.ways[way].name],
              ...(way === "board" ? [] : ([[T.video.facts.lang, langName(lang)]] as [string, ReactNode][])),
              ...(way === "upload" ? ([[T.video.facts.file, file?.name ?? T.video.unpicked]] as [string, ReactNode][]) : []),
            ]}
            steps={steps}
          >
            {pct !== null && (
              <p className="exs-audio" role="status">
                <Loader2 className="size-5 animate-spin" aria-hidden /> {vx("uploading", { n: Math.round(pct) })}
              </p>
            )}
            {main()}
            {way === "auto" && (
              <button type="button" className="t-kc is-wide" onClick={() => void write(true)} disabled={!!busy} data-testid="exv-write-sheet">
                {vx("make.writeSheet")}
              </button>
            )}
            {way !== "board" && (
              <button type="button" className="t-kc is-wide" onClick={() => void write()} disabled={!!busy} data-testid="exv-write">
                {vx(way === "auto" ? "make.writeSelf" : "write")}
              </button>
            )}
            {near && notice && say(notice, "exv-make-error")}
            {told && !room && say(told, "exs-notice")}
            {way === "board" && <p className="t-kt">{tx("tokenHint")}</p>}
          </Ticket>
          <div className="t-br">
            <p>
              <b>{subject.title ?? T.video.unpicked}</b>
              {T.video.ways[way].name}
            </p>
            {main("-bar")}
          </div>
        </div>

        <section id="tayang" className="t-sc v-live" data-testid="exv-live">
          <Head title={`${T.video.live} (${liveVideos.length})`} note={T.video.liveNote} />
          {!items ? <p className="t-em">{tx("loading")}</p> : liveVideos.length ? <VideoFolders items={items} currentId={current?.id ?? null} tx={tx}>{videoRow}</VideoFolders> : <p className="t-em">{vx("listEmpty")}</p>}
        </section>
        {liveBoards.length > 0 && (
          <section className="t-sc" data-testid="exs-live">
            <Head title={`${T.video.liveBoard} (${liveBoards.length})`} />
            <WorkList rows={liveBoards} testId="exs-items" />
          </section>
        )}
        <SubtitleFill T={T} />
      </div>

      <div className="v-room" hidden={room !== "board"}>
        {desk.open && <RoomHead T={T} title={desk.open.title} note={T.video.boardKind} steps={T.video.boardStages} now={desk.open.status === "generating" ? 0 : desk.open.status === "approved" ? 2 : 1} onBack={back} />}
        {told && room && say(told, "exs-notice")}
        {desk.review}
      </div>
      <div className="v-room" hidden={room !== "video"}>
        {current && <RoomHead T={T} title={current.title} note={`${T.video.videoKind}, ${langName(current.lang)}`} steps={T.video.stages} now={{ draft: 0, processing: 1, approved: 3 }[current.status as string] ?? 2} onBack={back} />}
        {busy === "write" && (
          <p className="exs-wait" role="status" data-testid="exv-writing">
            <Loader2 className="size-5 animate-spin" aria-hidden /> {vx("make.writing")}
          </p>
        )}
        {notice && room === "video" && say(notice, "exv-notice")}
        {replace && replace === current?.id && busy !== "write" && (
          <button type="button" className="t-kc is-hi" onClick={() => void writeAuto()} disabled={!!busy} data-testid="exm-replace">
            {vx("make.replace")}
          </button>
        )}
      {current?.status === "draft" && current.maker?.repair && <RepairCard key={current.id} x={current} tx={tx} vx={vx} busy={busy} choice={choice} onChoice={(c) => setChoice((y) => ({ ...y, ...c }))} onMake={(body) => void makeVideo(null, body)} onBack={current.parent_id ? () => void open(current.parent_id!) : null} onDelete={remove} />}
      {current?.status === "draft" && !current.maker?.repair && <ScriptEditor key={`${current.id}-${sheetFor === current.id}-${JSON.stringify(current.script)}`} x={current} blank={sheetFor === current.id} tx={tx} vx={vx} busy={busy} onSave={saveScript} onDelete={remove} choice={choice} onChoice={(c) => setChoice((y) => ({ ...y, ...c }))} onVoice={makeVoice} onSample={makeSample} onOwn={ownVoice} onPrepare={prepare} onStyle={applyStyle} onRewrite={() => void rewrite()} onMake={makeVideo} />}
      {current && current.status !== "draft" && <VideoReview key={current.id} T={T} away={room !== "video"} x={current} tx={tx} vx={vx} busy={busy} pct={pct} onSpoken={(what, text) => void spoken(what, text)} onBoard={addMaterial} onAssistant={(request) => void assistant(request)} onBoardSync={() => void board("POST")} onBoardRemove={() => void board("DELETE")} onAct={act} onSave={save} onFix={fix} onRepair={() => void repair()} onClosing={closing} onDelete={remove} onTip={() => void api(`/admin/explainer-videos/${current.id}`, explainerVideoAdminSchema).then((d) => setCurrent((c) => (c?.id === d.id ? d : c))).catch(ignore)} filling={waiting !== null && waited !== waiting} onFill={fillMaterial} onMaterial={() => onMaterial(current.key, Number(current.source.level?.match(/[1-5]/)?.[0] ?? 5), current.material_program)} />}
      </div>
    </div>
  );
}

function Status({ x, tx }: { x: Pick<ExplainerVideoItem, "status" | "progress"> & { maker?: unknown }; tx: Tx }) {
  return (
    <span className={`exs-status is-${x.status === "processing" || x.status === "draft" ? "generating" : x.status}`} data-status={x.status}>
      {x.status === "processing" && typeof x.maker === "string" && (x.maker !== "base" || x.progress) ? tx(`video.make.short.${x.maker}`) : x.status === "processing" ? (x.progress ? tx("video.processing", { n: x.progress }) : tx("video.waiting")) : x.status === "draft" ? tx("video.draft") : tx(`status.${x.status}`)}
    </span>
  );
}

/** Jenis papan dan nomornya, sama untuk naskah dan urutan papan. */
function PartFields<P extends Omit<ScriptPart, "text">>({ part: p, n, source, tx, vx, onChange }: { part: P; n: number; source: ExplainSource; tx: Tx; vx: Tx; onChange: (p: Partial<Omit<ScriptPart, "text">>) => void }) {
  const count = pool(source, p.kind);
  const q = source.questions[(p.ref ?? 1) - 1];
  return (
    <>
      <select value={p.kind} aria-label={vx("boardN", { n })} onChange={(e) => onChange({ kind: e.target.value as ScriptPart["kind"], ref: pool(source, e.target.value as ScriptPart["kind"]) ? 1 : null, focus_option: null, order: [] })} data-testid={`exv-kind-${n - 1}`}>
        {kindsFor(source).map((kind) => (
          <option key={kind} value={kind}>
            {vx(`kinds.${kind}`)}
          </option>
        ))}
      </select>
      {count > 1 && (
        <select value={p.ref ?? 1} aria-label={vx("number")} onChange={(e) => onChange({ ref: Number(e.target.value), focus_option: null, order: [] })}>
          {Array.from({ length: count }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>
      )}
      {p.kind === "answer" && q && (
        <label>
          {tx("option")}
          <select value={p.focus_option ?? ""} onChange={(e) => onChange({ focus_option: e.target.value ? Number(e.target.value) : null })}>
            <option value="">-</option>
            {q.options.map((o, i) => (
              <option key={i} value={i + 1}>
                {i + 1}. {o.text}
              </option>
            ))}
          </select>
        </label>
      )}
      {p.kind === "arrange" && (
        <label>
          {tx("order")}
          <input key={p.order.join()} defaultValue={p.order.join(" ")} onBlur={(e) => onChange({ order: e.target.value.split(/\D+/).filter(Boolean).map(Number) })} />
        </label>
      )}
    </>
  );
}

/** 120 menjadi 2:00. */
const clock = (t: number) => `${Math.floor(Math.round(t) / 60)}:${String(Math.round(t) % 60).padStart(2, "0")}`;

/** Naskah untuk disunting: text memuat tag. */
const withTags = (script: ScriptPart[]): ScriptPart[] => script.map((p) => ({ ...p, text: p.rich ?? p.text, rich: undefined }));

/** Satu lembar menjadi bagian per baris, dan sebaliknya (docs/94). Lebih dari 80 baris: sisanya digabung di baris terakhir. */
const row = (text: string, kind: ScriptPart["kind"] = "points"): ScriptPart => ({ kind, ref: null, focus_option: null, order: [], text });
const fromSheet = (sheet: string): ScriptPart[] => {
  const lines = sheet.split("\n").map((l) => l.trim()).filter((l) => plainText(l));
  const all = lines.length > 80 ? [...lines.slice(0, 79), lines.slice(79).join(" ")] : lines;
  return (all.length ? all : [""]).map((l) => row(l));
};
const toSheet = (parts: ScriptPart[]) => parts.map((p) => p.text.trim()).filter(Boolean).join("\n");
/** Baris salam kembali menjadi salam tetap saat naskahnya dibagi lagi. */
const toParts = (sheet: string) => {
  const parts = fromSheet(sheet);
  return parts.map((p, i) => (i === 0 && /皆さん、?\s*こんにちは/.test(p.text) ? row(p.text, "opening") : i === parts.length - 1 && /今日の授業はここまで/.test(p.text) ? row(p.text, "closing") : p));
};

/** Mengganti gerakan tangan satu video. Suara dan papannya tidak bisa diubah di sini, jadi hanya gerakan dan biayanya yang dipilih. */
function RepairCard({ x, tx, vx, busy, choice, onChoice, onMake, onBack, onDelete }: { x: ExplainerVideoAdmin; tx: Tx; vx: Tx; busy: string | null; choice: MakeChoice; onChoice: (c: Partial<MakeChoice>) => void; onMake: (body: MakeBody) => void; /** Kembali ke video asalnya. */ onBack: (() => void) | null; onDelete: () => void }) {
  return (
    <section className="mam-card exs-wide" aria-labelledby="exr-title" data-testid="exr">
      <header className="mam-card-head">
        <h3 id="exr-title">
          <Video className="size-4" aria-hidden /> <span>
            {vx("make.repairLabel")}: <span lang="ja">{x.title}</span>
          </span>
        </h3>
      </header>
      <p className="mam-hint">{vx("make.repairIntro")}</p>
      <VideoMaker onPrepare={() => undefined} x={x} changed={false} blocked={false} busy={busy} choice={choice} onChoice={onChoice} chars={0} tones={false} hands={false} onVoice={ignore} onSample={ignore} onOwn={ignore} onMake={onMake} vx={vx} />
      <div className="exs-actions">
        {onBack && (
          <button type="button" className="mam-btn" onClick={onBack} disabled={!!busy} data-testid="exr-back">
            <RotateCcw className="size-4" aria-hidden /> {vx("make.repairBack")}
          </button>
        )}
        <button type="button" className="mam-btn" onClick={onDelete} disabled={!!busy} data-testid="exr-delete">
          <Trash2 className="size-4" aria-hidden /> {tx("delete")}
        </button>
      </div>
    </section>
  );
}

/** Satu naskah per bagian. Teks ini dibacakan avatar di HeyGen dan ditulis di papan, jadi keduanya selalu sama. */
function ScriptEditor({ x, blank, tx, vx, busy, onSave, onDelete, choice, onChoice, onVoice, onSample, onOwn, onPrepare, onStyle, onRewrite, onMake }: { x: ExplainerVideoAdmin; /** Dibuka lewat "Naskah utuh". */ blank: boolean; tx: Tx; vx: Tx; busy: string | null; onSave: (d: ScriptDraft, copy: boolean) => void; onDelete: () => void; choice: MakeChoice; onChoice: (c: Partial<MakeChoice>) => void; onVoice: (d: ScriptDraft, voice: string | null, style: ScriptStyle | null) => void; onSample: (d: ScriptDraft, voice: string, style: ScriptStyle | null) => void; onOwn: (sound: Blob) => void; onPrepare: (d: ScriptDraft, style: ScriptStyle | null) => void; onStyle: (d: ScriptDraft, s: ScriptStyle) => void; onRewrite: () => void; onMake: (d: ScriptDraft | null, body: MakeBody) => void }) {
  /** text di sini memuat tag. Kalimat tanpa tag untuk papan dihitung saat disimpan. */
  const [cut, setParts] = useState<ScriptPart[]>(() => withTags(x.script));
  /** Seluruh naskah di satu lembar. null = per bagian. */
  const [sheet, setSheet] = useState<string | null>(() => (x.maker?.sheet || (blank && x.maker?.written) ? toSheet(withTags(x.script)) : blank ? "" : null));
  const parts = sheet === null ? cut : fromSheet(sheet);
  const arrange = (whole: boolean) => {
    if (whole === (sheet !== null)) return;
    if (sheet !== null) setParts(toParts(sheet));
    setSheet(whole ? toSheet(cut) : null);
  };
  const [says, setSays] = useState<SayAs[]>(x.maker?.says ?? []);
  const [active, setActive] = useState<number | null>(null);
  const [showTags, setShowTags] = useState(true);
  const mx: Tx = (key, vars) => vx(`make.${key}`, vars);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmWrite, setConfirmWrite] = useState(false);
  const patch = (i: number, p: Partial<ScriptPart>) => setParts((s) => s.map((y, j) => (j === i ? { ...y, ...p } : y)));
  const insert = (i: number) => setParts((s) => [...s.slice(0, i), { kind: "points", ref: null, focus_option: null, order: [], text: "" }, ...s.slice(i)]);
  const empty = parts.filter((p) => !plainText(p.text)).length;
  const draft: ScriptDraft = { parts: parts.map((p) => ({ ...p, text: plainText(p.text), rich: p.text })), says: says.filter((s) => s.word.trim() && s.say.trim()), sheet: sheet !== null };
  const changed = JSON.stringify([parts, draft.says, draft.sheet]) !== JSON.stringify([withTags(x.script), x.maker?.says ?? [], !!x.maker?.sheet]);
  const seconds = parts.reduce((n, p) => n + speechSeconds(p.text, x.lang), 0);
  const over = seconds > VIDEO_LIMIT;
  const unknown = unknownMarks(parts.map((p) => p.text).join("\n"));
  const dollars = (mode: string) => `$${((seconds / 60) * (x.maker?.rates[mode] ?? 0)).toFixed(2)}`;
  const [style, setStyle] = useState<ScriptStyle>(() => x.maker?.style ?? (x.maker?.track || x.script.some((p) => p.rich) ? NO_STYLE : MY_STYLE));
  const pending = stylePending(style, x.maker?.style ?? null);
  const unwritten = style.style === "custom" && !style.custom.trim();
  const dressing = pending && !unwritten ? style : null;
  const tagged = (kind: "tone" | "gesture") => parts.some((p) => hasMark(p.text, kind));
  return (
    <section className="mam-card exs-wide" aria-labelledby="exv-script-title" data-testid="exv-script">
      <header className="mam-card-head">
        <h3 id="exv-script-title">
          <PenLine className="size-4" aria-hidden /> <span className="min-w-0">
            {sheet === null ? vx("scriptTitle") : mx("asSheetTitle")}: <span lang="ja">{x.title}</span> · {EXPLAIN_LANGS.find((l) => l.id === x.lang)?.label}
          </span>
        </h3>
        <Status x={x} tx={tx} />
      </header>
      <p className="mam-hint">{sheet === null ? vx("scriptHint") : mx("sheetHint")}</p>
      <div className="sct-bar">
        <div className="sct-pair" role="group" aria-label={mx("arrange")}>
          {[false, true].map((w) => (
            <button key={String(w)} type="button" aria-pressed={(sheet !== null) === w} className={(sheet !== null) === w ? "is-active" : ""} onClick={() => arrange(w)} disabled={!!busy} data-testid={w ? "exv-sheet" : "exv-parts"}>
              {mx(w ? "asSheet" : "asParts")}
            </button>
          ))}
        </div>
        <div className={`sct-length${over ? " is-over" : ""}`} role="status" data-testid="exv-length">
          <b>{mx("about2", { t: clock(seconds) })}</b>
          <span>{mx("limit", { t: clock(VIDEO_LIMIT) })}</span>
          {!!x.maker?.rates.speed && <span>{mx("aboutCost", { a: dollars("speed"), b: dollars("avatar-6") })}</span>}
        </div>
      </div>
      {over && (
        <div className="sct-over" data-testid="exv-over">
          <p className="mam-hint is-warn"><AlertTriangle className="inline size-4" aria-hidden /> {mx("tooLong", { t: clock(seconds - VIDEO_LIMIT) })}</p>
          {sheet === null && (
            <button type="button" className="mam-btn" onClick={() => (confirmWrite ? onRewrite() : setConfirmWrite(true))} disabled={!!busy} data-testid="exv-shorten">
              {busy === "rewrite" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <PenLine className="size-4" aria-hidden />} {mx(busy === "rewrite" ? "writing" : confirmWrite ? "likeSure" : "shorten")}
            </button>
          )}
        </div>
      )}
      {!!x.maker?.unsaid.length && (
        <div className="sct-over sct-unsaid" data-testid="exv-unsaid">
          <div className="sct-unsaid-list">
            <p className="mam-hint is-warn"><AlertTriangle className="inline size-4" aria-hidden /> {mx("unsaid", { n: x.maker.unsaid.length })}</p>
            <ul className="mnb-scroll">{x.maker.unsaid.map((t, i) => <li key={i} lang={/[\u3040-\u30ff\u3400-\u9fff]/.test(t) ? "ja" : undefined}>{t}</li>)}</ul>
          </div>
          <button type="button" className="mam-btn" onClick={() => (confirmWrite ? onRewrite() : setConfirmWrite(true))} disabled={!!busy} data-testid="exv-same">
            {busy === "rewrite" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <PenLine className="size-4" aria-hidden />} {mx(busy === "rewrite" ? "writing" : confirmWrite ? "likeSure" : "sameBoard")}
          </button>
        </div>
      )}
      {unknown.length > 0 && <p className="mam-hint is-warn" role="status" data-testid="exv-unknown">{mx("unknownTags", { t: unknown.slice(0, 5).join(" ") })}</p>}
      {x.maker?.written && x.maker.unsourced && (
        <p className="mam-hint is-warn mb-3" role="note" data-testid="exm-unsourced">
          <AlertTriangle className="inline size-4" aria-hidden /> {vx("make.unsourced")}
        </p>
      )}
      {x.board && (
        <p className="mam-hint" data-testid="exm-board">
          {vx("board.title")}: {x.board.filename}, {vx(`board.status.${x.board.status}`)}. {x.board.status === "ready" ? vx("board.waitVideo") : x.board.error}
        </p>
      )}
      {x.maker?.style?.style !== "mine" && (
        <div className="exv-like" data-testid="exv-like">
          <h4>{mx("likeTitle")}</h4>
          <p className="mam-hint">{mx("likeHint")}</p>
          <div className="exs-actions">
            <button type="button" className="dk-btn" onClick={() => onStyle(draft, MY_STYLE)} disabled={!!busy || empty > 0} data-testid="exv-like-style">
              {busy === "style" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />} {mx(busy === "style" ? "styling" : "likeStyle")}
            </button>
            {sheet === null && !over && (
            <button type="button" className="mam-btn" onClick={() => (confirmWrite ? onRewrite() : setConfirmWrite(true))} disabled={!!busy} data-testid="exv-like-write">
              {busy === "rewrite" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <PenLine className="size-4" aria-hidden />} {mx(busy === "rewrite" ? "writing" : confirmWrite ? "likeSure" : "likeWrite")}
            </button>
            )}
          </div>
        </div>
      )}
      {confirmWrite && !busy && (sheet === null || !!x.maker?.unsaid.length) && <p className="mam-hint is-warn" role="status" data-testid="exv-rewrite-warn">{mx("likeWarn")}</p>}
      <div className="sct-editor">
      <div className="sct-paper">
      <label className="mam-check sct-toggle">
        <input type="checkbox" checked={showTags} onChange={(e) => setShowTags(e.target.checked)} data-testid="sct-toggle" /> {mx("showTags")}
      </label>
      <p className="mam-hint">{mx(showTags ? "tagHint" : "tagHidden")}</p>
      {sheet !== null ? (
        <div className="sct-sheet">
        <ScriptText sheet value={sheet} locked={false} lang={x.lang} label={mx("asSheet")} testId="exv-sheet-text" showTags={showTags} active onFocus={() => undefined} onChange={setSheet} mx={mx} />
        </div>
      ) : (
      <>
      <ol className="exs-scenes exv-rows">
        {parts.map((p, i) => {
          const locked = p.kind === "opening" || p.kind === "closing";
          return (
            <li key={i}>
              <div className="exs-scene-head">
                <span className="exv-no">{i + 1}</span>
                {locked ? <b>{vx(`kinds.${p.kind}`)}</b> : <PartFields part={p} n={i + 1} source={x.source} tx={tx} vx={vx} onChange={(c) => patch(i, c)} />}
                {!locked && (
                  <button type="button" className="mam-icon-btn exv-remove" onClick={() => setParts((y) => y.filter((_, j) => j !== i))} disabled={parts.length < 2} aria-label={vx("removeBoard", { n: i + 1 })}>
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                )}
              </div>
              <ScriptText value={p.text} locked={locked} lang={locked ? "ja" : x.lang} label={vx("textOf", { n: i + 1 })} testId={`exv-text-${i}`} showTags={showTags} active={active === i} onFocus={() => setActive(i)} onChange={(text) => patch(i, { text })} mx={mx} />
            </li>
          );
        })}
      </ol>
      <button type="button" className="mam-btn" onClick={() => insert(parts.at(-1)?.kind === "closing" ? parts.length - 1 : parts.length)} disabled={parts.length >= 80} data-testid="exv-add-part">
        <Plus className="size-4" aria-hidden /> {vx("addPart")}
      </button>
      </>
      )}
      {empty > 0 && <p className="mam-hint exv-gap">{sheet === null ? vx("emptyParts", { n: empty }) : mx("sheetEmpty")}</p>}
      </div>
      <div className="sct-side">
        <ScriptPattern parts={parts.map((p) => p.text)} lang={x.lang} title={x.source.heading} vx={vx} />
        <StylePanel value={style} plain={!tagged("tone") && !tagged("gesture")} pending={pending} onChange={setStyle} busy={busy} blocked={empty > 0} onApply={(s) => onStyle(draft, s)} mx={mx} />
        <SayList says={says} script={draft.parts.map((p) => p.text).join("\n")} onChange={setSays} mx={mx} />
      </div>
      </div>
      <div className="exs-actions">
        <button type="button" className="dk-btn" onClick={() => onSave(draft, true)} disabled={!!busy || empty > 0} data-testid="exv-copy">
          {busy === "script" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ClipboardCopy className="size-4" aria-hidden />} {vx("copy")}
        </button>
        <button type="button" className="mam-btn" onClick={() => onSave(draft, false)} disabled={!!busy} data-testid="exv-script-save">
          <Save className="size-4" aria-hidden /> {tx("save")}
        </button>
        <button type="button" className="mam-btn" onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))} disabled={!!busy} data-testid="exv-script-delete">
          <Trash2 className="size-4" aria-hidden /> {confirmDelete ? tx("deleteSure") : tx("delete")}
        </button>
      </div>
      <VideoMaker x={x} changed={changed || !!dressing} blocked={empty > 0} busy={busy} choice={choice} onChoice={onChoice} chars={parts.reduce((n, p) => n + p.text.length, 0)} tones={tagged("tone") || (!!dressing && style.style !== "none")} hands={tagged("gesture")} onVoice={(voice) => onVoice(draft, voice, dressing)} onSample={(voice) => onSample(draft, voice, dressing)} onOwn={onOwn} onPrepare={() => onPrepare(draft, dressing)} onMake={(body) => onMake(changed ? draft : null, body)} vx={vx} />
    </section>
  );
}

function VideoReview({
  onTip,
  T,
  away,
  x,
  tx,
  vx,
  busy,
  pct,
  onSpoken,
  onAssistant,
  onBoard,
  onBoardSync,
  onBoardRemove,
  onAct,
  onSave,
  onFix,
  onRepair,
  onClosing,
  onDelete,
  filling,
  onFill,
  onMaterial,
}: {
  T: DeskText;
  /** コツ pola berubah: papannya dimuat ulang. */
  onTip: () => void;
  /** Ruangnya sedang ditutup: pemutar dilepas supaya suaranya berhenti, isian tetap ada. */
  away: boolean;
  x: ExplainerVideoAdmin;
  tx: Tx;
  vx: Tx;
  busy: string | null;
  pct: number | null;
  onSpoken: (what: "apply" | "find" | "paste", text?: string) => void;
  /** Minta AI menulis papan, null = kembalikan papan sebelumnya. */
  onAssistant: (request: string | null) => void;
  onBoard: (file: File) => Promise<boolean>;
  onBoardSync: () => void;
  onBoardRemove: () => void;
  onAct: (what: "approve" | "reject" | "retry") => void;
  /** true = tersimpan. */
  onSave: (scenes: VideoScene[], captions: VideoCaption[], publish: boolean) => Promise<boolean>;
  onFix: (fixes: VideoFix[]) => void;
  onRepair: () => void;
  onClosing: () => void;
  /** AI di server masih mengisi materi pola dari ucapan video. */
  filling: boolean;
  onFill: () => void;
  onMaterial: () => void;
  onDelete: () => void;
}) {
  const control = useRef<VideoControl | null>(null);
  const voiceRef = useRef<SenseiVoice | null>(null);
  // Papan baru dari AI atau berkas materi untuk video yang sudah tayang langsung terbuka di editor, tinggal diperiksa dan disimpan
  const start = x.assistant?.proposal ?? x.board?.proposal ?? x;
  const [scenes, setScenes] = useState(start.scenes);
  const [captions, setCaptions] = useState(start.captions);
  const [seen, setSeen] = useState(x);
  const [confirmDelete, setConfirmDelete] = useState(false);
  /** Edit langsung di papan (docs/88): tertutup, terbuka, atau kalimat ke berapa yang dipilih. */
  const [writing, setWriting] = useState<number | "open" | null>(null);
  // Hasil dari server menjadi isi editor
  if (seen !== x) {
    setSeen(x);
    // Status yang dibaca ulang berkala tidak menghapus isian yang sedang diketik
    if (JSON.stringify([seen.scenes, seen.captions, seen.board?.proposal, seen.assistant?.proposal]) !== JSON.stringify([x.scenes, x.captions, x.board?.proposal, x.assistant?.proposal])) {
      setScenes(start.scenes);
      setCaptions(start.captions);
      setWriting((w) => (w === null ? w : "open"));
    }
  }
  const dirty = JSON.stringify([scenes, plainCaptions(captions)]) !== JSON.stringify([x.scenes, plainCaptions(x.captions)]);
  // Pratinjau langsung memakai isi editor, urut waktu
  const preview = useMemo(() => ({ ...x, scenes: [...scenes].sort((a, b) => a.start - b.start), captions: [...captions].sort((a, b) => a.start - b.start) }), [x, scenes, captions]);
  const errors = x.issues.filter((i) => i.level === "error");
  const patch = (i: number, p: Partial<VideoScene>) => setScenes((s) => s.map((y, j) => (j === i ? { ...y, ...p } : y)));
  const now = () => Math.round((control.current?.time() ?? 0) * 10) / 10;
  const sorted = () => preview.scenes;
  /** Tulisan baru di papan pada detik video yang sedang dijeda. */
  const addNote = (text: string, role: "text" | "example") => setCaptions((all) => [...all, { start: now(), end: now() + 0.5, text, tokens: [], big: false, note: true, role, n: null, ai: null, look: null, art: null }].sort((a, b) => a.start - b.start));
  /** Teks bagian ini diganti dengan yang terdengar di video. */
  const takeHeard = (i: number) =>
    setCaptions((all) =>
      [...all.filter((c) => c.note || partOf(scenes, c) !== i), ...x.heard.filter((h) => partOf(scenes, h) === i).map((h) => ({ ...h, tokens: [], big: false, note: false, role: null, n: null, ai: null, look: null, art: null }))].sort((a, b) => a.start - b.start),
    );
  /** Kecocokan hanya berlaku untuk isi yang sudah tersimpan. */
  const match = (i: number) => (scenes.length === x.scenes.length && scenes[i].start === x.scenes[i].start ? x.match[i] : undefined);

  const del = (
    <button type="button" className="mam-btn" onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))} disabled={!!busy} data-testid="exv-delete">
      <Trash2 className="size-4" aria-hidden /> {confirmDelete ? tx("deleteSure") : tx("delete")}
    </button>
  );
  const ready = x.status !== "processing" && x.status !== "failed";
  /** Tahap pembuatan dari MANABI yang sedang berjalan. */
  const making = x.maker && x.maker.state !== "idle" && x.maker.state !== "done" ? x.maker.state : null;
  const material = (
    <BoardMaterialCard
      key={x.board?.filename ?? "none"}
      board={x.board}
      vx={vx}
      busy={busy}
      pct={pct}
      written={(text) => captions.some((c) => c.text === text)}
      onUpload={onBoard}
      onSync={onBoardSync}
      onRemove={onBoardRemove}
      onHear={ready ? (l) => control.current?.play(l.start ?? 0, (x.heard.find((h) => h.start >= (l.start ?? 0) - 0.05)?.end ?? (l.start ?? 0) + 4)) : null}
      onUse={(l) => setCaptions((all) => all.map((c) => (!c.note && Math.abs(c.start - (l.start ?? -9)) < 0.05 ? { ...c, text: l.text, tokens: [] } : c)))}
      onNote={(l) => addNote(l.text, "text")}
    />
  );
  const helper = (
    <BoardAssistantCard
      key={x.assistant?.request ?? ""}
      a={x.assistant}
      ready={ready}
      dirty={dirty}
      busy={busy}
      written={(text) => captions.some((c) => c.text === text)}
      vx={vx}
      onWrite={onAssistant}
      onUndo={() => onAssistant(null)}
      onNote={(text) => addNote(text, "example")}
    />
  );
  if (!ready)
    return (
      <>
      <section className="mam-card exs-wide" data-testid="exv-review" data-status={x.status}>
        <p className="exs-wait" role="status">
          {x.status === "processing" ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <AlertTriangle className="size-5" aria-hidden />}
          {x.status === "processing" ? (making && !(making === "base" && x.ahead !== null) ? vx(making === "wait" && x.maker?.mode?.startsWith("avatar") ? "make.now.waitAvatar" : `make.now.${making}`, { n: x.progress }) : x.ahead !== null ? vx(x.ahead ? "queued" : "next", { n: x.ahead }) : vx(x.fixes.length ? "fix.working" : "working", { n: x.progress })) : (x.error ?? tx("failed"))}
        </p>
        {x.maker?.retry && <p className="mam-hint is-warn" role="status" data-testid="exv-again">{vx("make.again", { e: x.maker.retry })}</p>}
        <div className="exs-actions">
          {x.status === "failed" && (
            <button type="button" className="dk-btn" onClick={() => onAct("retry")} disabled={!!busy} data-testid="exv-retry">
              <RotateCcw className="size-4" aria-hidden /> {vx("retry")}
            </button>
          )}
          {del}
          {x.download && <VideoDownload id={x.id} vx={vx} />}
        </div>
      </section>
      {helper}
      {material}
      </>
    );

  return (
    <>
      <Jump
        T={T}
        parts={[
          ["exv-review", T.video.parts.player],
          ["spk-card", T.video.parts.spoken],
          ["exa-card", T.video.parts.assistant],
          ["exb-card", T.video.parts.material],
          ["exg", T.video.parts.gesture],
          ...(x.captions.length > 0 ? ([["exv-fix", T.video.parts.fix]] as [string, string][]) : []),
          ["exv-editor", T.video.parts.order],
        ]}
      />
      <section className="mam-card exs-wide" aria-labelledby="exv-review-title" data-testid="exv-review" data-status={x.status}>
        <header className="mam-card-head">
          <h3 id="exv-review-title">
            <Eye className="size-4" aria-hidden /> {vx("reviewTitle")}: <span lang="ja">{x.title}</span> · {EXPLAIN_LANGS.find((l) => l.id === x.lang)?.label}
          </h3>
          <Status x={x} tx={tx} />
        </header>
        <ul className="exs-issues" data-testid="exv-issues">
          {x.stale && (
            <li className="is-warn">
              <AlertTriangle className="size-4" aria-hidden /> {vx("stale")}
            </li>
          )}
          {x.issues.map((i, n) => (
            <li key={n} className={`is-${i.level}`}>
              {i.level === "error" ? <XCircle className="size-4" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />}
              <span>
                {i.scene ? <b>{vx("boardN", { n: i.scene })}: </b> : null}
                {i.message}
              </span>
            </li>
          ))}
        </ul>
        <TipBox T={T} patternKey={x.key} onChanged={onTip} />
        {x.material && (
          <div className="exv-material" data-testid="exv-material" data-state={x.material}>
            <p>{vx(x.material === "auto" ? "material.auto" : filling ? "material.filling" : "material.empty")}</p>
            {x.material === "empty" && !filling && (
              <button type="button" className="mam-btn" onClick={onFill} disabled={!!busy} data-testid="exv-material-fill">
                {busy === "material" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />} {vx("material.fill")}
              </button>
            )}
            {!filling && (
              <button type="button" className="mam-btn" onClick={onMaterial} data-testid="exv-material-open">
                <PenLine className="size-4" aria-hidden /> {vx("material.open")}
              </button>
            )}
          </div>
        )}
        {x.refreshing && (
          <p className="exs-wait" role="status" data-testid="exv-refreshing">
            <Loader2 className="size-5 animate-spin" aria-hidden /> {vx("refreshing")}
          </p>
        )}
        {scenes.length > 0 && !away && (
          <BoardEditor
            captions={captions}
            onCaptions={setCaptions}
            open={writing}
            onOpen={(w) => {
              if (writing === null) control.current?.pause();
              setWriting(w);
            }}
            control={control}
            dirty={dirty}
            busy={busy}
            live={x.status === "approved"}
            onSave={() => onSave(sorted(), captions, false)}
            onUndo={() => {
              setScenes(x.scenes);
              setCaptions(x.captions);
              setWriting("open");
            }}
            vx={vx}
          >
            {(edit, tools) => <ExplainerVideoPlayer key={x.version} video={preview} sound={{ voiceRef, onSpeaking: ignore }} controlRef={control} edit={edit} tools={tools} />}
          </BoardEditor>
        )}
        <div className="exs-actions">
          <button type="button" className="dk-btn" onClick={() => (dirty ? void onSave(sorted(), captions, true) : onAct("approve"))} disabled={!!busy || (!dirty && errors.length > 0) || x.status === "approved"} data-testid="exv-approve">
            <CheckCircle2 className="size-4" aria-hidden /> {x.status === "approved" ? tx("isLive") : tx("approve")}
          </button>
          <button type="button" className="mam-btn" onClick={() => onAct("reject")} disabled={!!busy || x.status === "rejected"} data-testid="exv-reject">
            <XCircle className="size-4" aria-hidden /> {x.status === "approved" ? tx("unpublish") : tx("reject")}
          </button>
          {del}
          {x.download && <VideoDownload id={x.id} vx={vx} video={x.download_board ? x : undefined} dirty={dirty} live={x.status === "approved"} onSave={() => onSave(sorted(), captions, false)} />}
        </div>
        {x.status !== "approved" && (dirty || errors.length > 0) && (
          <p className="mam-hint is-warn" role="status" data-testid="exv-approve-why">
            <AlertTriangle className="inline size-4" aria-hidden /> {vx(dirty ? "approveSaves" : "approveBlocked")}
          </p>
        )}
      </section>

      <SpokenCard
        key={`${x.spoken.origin}-${x.spoken.waiting}`}
        s={x.spoken}
        live={x.status === "approved"}
        dirty={dirty && JSON.stringify([scenes, plainCaptions(captions)]) !== JSON.stringify([start.scenes, plainCaptions(start.captions)])}
        busy={busy}
        vx={vx}
        onPlay={(at) => control.current?.play(at, at + 5)}
        onApply={() => onSpoken("apply")}
        onFind={() => onSpoken("find")}
        onPaste={(text) => onSpoken("paste", text)}
      />

      {helper}
      {material}

      <GestureCard g={x.gestures} vx={vx} control={control} busy={busy} onRepair={onRepair} />

      {x.captions.length > 0 && <ExplainerVideoFix key={`${x.id}-${x.captions.length}`} x={x} vx={vx} busy={busy} dirty={dirty} control={control} onFix={onFix} onClosing={onClosing} />}

      <section className="mam-card exs-wide" aria-labelledby="exv-edit-title" data-testid="exv-editor">
        <header className="mam-card-head">
          <h3 id="exv-edit-title">
            <PenLine className="size-4" aria-hidden /> {vx("editTitle")}
          </h3>
        </header>
        <p className="mam-hint">{vx("editHint")}</p>
        <ol className="exs-scenes exv-rows">
          {scenes.map((s, i) => {
            const m = match(i);
            const low = m?.score != null && m.score < MIN_MATCH;
            return (
              <li key={i}>
                <div className="exs-scene-head">
                  <button type="button" className="mam-btn" onClick={() => control.current?.seek(s.start)} aria-label={vx("goto", { n: i + 1 })}>
                    {i + 1}
                  </button>
                  <TimeField value={s.start} label={vx("startOf", { n: i + 1 })} onChange={(start) => patch(i, { start })} />
                  <button type="button" className="mam-btn" onClick={() => patch(i, { start: now() })} data-testid={`exv-now-${i}`}>
                    <Clock className="size-4" aria-hidden /> {vx("useNow")}
                  </button>
                  <PartFields part={s} n={i + 1} source={x.source} tx={tx} vx={vx} onChange={(c) => patch(i, c)} />
                  {m?.score != null && (
                    <span className={`exs-status ${low && !s.checked ? "is-failed" : "is-approved"}`} data-testid={`exv-match-${i}`} data-score={m.score}>
                      {vx("match", { n: m.score })}
                    </span>
                  )}
                  <button type="button" className="mam-icon-btn exv-remove" onClick={() => setScenes((y) => y.filter((_, j) => j !== i))} disabled={scenes.length < 2} aria-label={vx("removeBoard", { n: i + 1 })}>
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
                {captions.map((c, j) =>
                  partOf(scenes, c) !== i || c.art ? null : (
                    <div key={j} className={`exv-line${c.note ? " is-note" : ""} is-pointed`}>
                      <button type="button" className="mam-btn" onClick={() => control.current?.seek(c.start)} aria-label={vx("captionAt", { t: timeText(c.start) })}>
                        {timeText(c.start)}
                      </button>
                      <textarea rows={1} lang={x.lang} value={c.text} aria-label={vx("captionN", { n: j + 1 })} onChange={(e) => setCaptions((y) => y.map((z, k) => (k === j ? { ...z, text: e.target.value, tokens: [] } : z)))} data-testid={`exv-line-${j}`} />
                      <label className="exv-onboard">
                        <input type="checkbox" checked={!!c.role} onChange={(e) => setCaptions((y) => y.map((z, k) => (k === j ? { ...z, role: e.target.checked ? (z.big ? "example" : "text") : null, n: null } : z)))} data-testid={`exv-onboard-${j}`} /> {vx("onBoard")}
                      </label>
                      {c.note && (
                        <button type="button" className="mam-icon-btn" onClick={() => {
                          setCaptions((y) => y.filter((_, k) => k !== j));
                          setWriting((w) => (w === null ? w : "open"));
                        }} aria-label={vx("board.removeNote")} title={vx("board.removeNote")}>
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      )}
                      {c.note && <small>{vx(c.ai ? `assistant.line.${c.ai}` : "board.note")}</small>}
                    </div>
                  ),
                )}
                {low && (
                  <div className="exv-heard" data-testid={`exv-heard-${i}`}>
                    <p>
                      <b>{vx("heard")}</b> <span lang={x.lang}>{m.heard || "-"}</span>
                    </p>
                    <button type="button" className="mam-btn" onClick={() => takeHeard(i)}>
                      {vx("useHeard")}
                    </button>
                    <label>
                      <input type="checkbox" checked={s.checked} onChange={(e) => patch(i, { checked: e.target.checked })} data-testid={`exv-checked-${i}`} /> {vx("checked")}
                    </label>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <button type="button" className="mam-btn" onClick={() => setScenes((s) => [...s, { start: now(), kind: "points", ref: null, focus_option: null, order: [], checked: false }])} disabled={scenes.length >= 80} data-testid="exv-add">
          <Plus className="size-4" aria-hidden /> {vx("add")}
        </button>

        <div className="exs-actions">
          <button type="button" className="mam-btn is-primary" onClick={() => onSave(sorted(), captions, false)} disabled={!dirty || !!busy} data-testid="exv-save">
            {busy === "save" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} {tx(x.status === "approved" ? "saveLive" : "save")}
          </button>
          {x.status !== "approved" && (
            <button type="button" className="mam-btn" onClick={() => onSave(sorted(), captions, true)} disabled={!dirty || !!busy} data-testid="exv-save-publish">
              <CheckCircle2 className="size-4" aria-hidden /> {tx("savePublish")}
            </button>
          )}
          <button
            type="button"
            className="mam-btn"
            onClick={() => {
              setScenes(x.scenes);
              setCaptions(x.captions);
              setWriting((w) => (w === null ? w : "open"));
            }}
            disabled={!dirty || !!busy}
          >
            <RotateCcw className="size-4" aria-hidden /> {tx("undo")}
          </button>
        </div>
      </section>
    </>
  );
}
