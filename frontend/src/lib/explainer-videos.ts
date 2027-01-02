/** Video avatar di papan Pembahasan (docs/65), mis. hasil HeyGen yang diunggah guru/official/admin. */
import { z } from "zod";
import { api, ApiError } from "@/lib/api";
import { explainSourceSchema, type ExplainLang, type ExplainMaterial, type ExplainScene } from "@/lib/explainers";
import { uploadToS3 } from "@/lib/s3-upload";

const lang = z.enum(["id", "ja", "en"]);
const token = z.object({ s: z.string(), r: z.string().nullable().optional() });
export const BOARD_KINDS = ["opening", "intro", "pattern", "example", "compare", "points", "question", "arrange", "answer", "summary", "closing"] as const;

/** Satu bagian: jenis papan dan nomornya. */
const part = z.object({ kind: z.enum(BOARD_KINDS), ref: z.number().nullable(), focus_option: z.number().nullable(), order: z.array(z.number()) });
const scriptPartSchema = part.extend({ text: z.string(), /** Kalimat yang sama dengan tag nada, gestur, dan jeda (docs/86). Kosong = tanpa tag. */ rich: z.string().optional() });
const videoSceneSchema = part.extend({ start: z.number(), checked: z.boolean().default(false) });
export const POINT_ROLES = ["meaning", "group", "change", "form", "example", "text", "when", /** Soal latihan dan jawabannya (docs/100). */ "quiz", "key", "points", "summary", /** Tulisan bebas, simbol, atau sketsa (docs/98). */ "art"] as const;
/** Warna kapur di papan hijau (docs/98). Nilainya hanya di globals.css (--chalk-*). */
export const CHALKS = ["white", "yellow", "pink", "red", "blue", "green", "orange"] as const;
export const SHAPES = ["arrow", "curve", "line", "wave", "circle", "box", "check", "cross", "triangle", "star", "bracket", "bubble"] as const;
/** Gambar kapur siap pakai (docs/100), bentuknya di board-sketches.ts. */
export const SKETCHES = ["ask", "talk", "person", "idea", "clock", "calendar", "house", "school", "office", "book", "pencil", "camera", "food", "drink", "train", "phone", "money", "shopping", "sun", "rain", "heart", "stop", "run", "mountain"] as const;
export const LABELS = ["title", "use", "when", "form", "example", "quiz", "points", "summary"] as const;
const chalk = z.enum(CHALKS);
/** Tempat dan warna yang diatur admin di papan. x dan y kosong = mengikuti susunan papan. */
const lookSchema = z.object({ x: z.number().nullable().default(null), y: z.number().nullable().default(null), size: z.number().default(1), color: chalk.nullable().default(null), marks: z.array(z.object({ start: z.number(), end: z.number(), color: chalk })).default([]) });
const artSchema = z.object({ kind: z.enum(["pen", "label", ...SHAPES, ...SKETCHES]), of: z.enum(LABELS).nullable().default(null), w: z.number().default(0), h: z.number().default(0), turn: z.number().default(0), strokes: z.array(z.array(z.number())).default([]) });
export type Chalk = z.infer<typeof chalk>;
export type BoardLook = z.infer<typeof lookSchema>;
export type BoardArt = z.infer<typeof artSchema>;
export type BoardLabel = (typeof LABELS)[number];
export const captionSchema = z.object({ start: z.number(), end: z.number(), text: z.string(), tokens: z.array(token).default([]), big: z.boolean().default(false), /** Catatan dari berkas materi, dibahas dengan kata lain (docs/75). */ note: z.boolean().default(false), /** Tempat poin di papan (docs/78, docs/79). null = hanya diucapkan, tidak ditulis di papan. */ role: z.enum(POINT_ROLES).nullable().default(null), /** Urutan baris di berkas materi. */ n: z.number().nullable().default(null), /** Ditulis AI (docs/89): said = dibahas di video, added = ditambahkan AI. */ ai: z.enum(["said", "added"]).nullable().default(null), look: lookSchema.nullable().default(null), art: artSchema.nullable().default(null) });
export const MATERIAL_MAX_MB = 50;
const boardSchema = z.object({
  filename: z.string(),
  status: z.enum(["reading", "ready", "failed"]),
  error: z.string().nullable(),
  warnings: z.array(z.string()),
  pages: z.number(),
  read: z.number(),
  /** Menunggu giliran di AI Worker. */
  queued: z.boolean(),
  ai: z.enum(["wait", "done", "off"]).nullable(),
  lines: z.array(z.object({ text: z.string(), state: z.enum(["same", "fixed", "close", "note", "missing"]), start: z.number().nullable(), heard: z.string() })),
  /** Papan baru untuk video yang sudah tayang, menunggu diperiksa dan disimpan. */
  proposal: z.object({ scenes: z.array(videoSceneSchema), captions: z.array(captionSchema) }).nullable(),
});
/** AI assistant for smartboard (docs/89). */
const assistantSchema = z.object({
  status: z.enum(["wait", "ready", "failed"]),
  error: z.string().nullable(),
  request: z.string(),
  lines: z.number(),
  /** Baris yang tidak dibahas di video. */
  added: z.array(z.string()),
  /** Contoh yang tidak terdengar, jadi tidak ditulis. */
  skipped: z.array(z.string()),
  /** Papan baru untuk video yang sudah tayang, menunggu diperiksa dan disimpan. */
  proposal: z.object({ scenes: z.array(videoSceneSchema), captions: z.array(captionSchema) }).nullable(),
  undo: z.boolean(),
});
export type BoardAssistant = z.infer<typeof assistantSchema>;
/** Naskah asli yang dibacakan di video, sumber subtitle dan sulih suara (docs/104). */
const spokenSchema = z.object({
  /** null = teksnya masih hasil dengar mesin. */
  origin: z.enum(["manabi", "heygen", "paste", "parent"]).nullable(),
  exact: z.boolean(),
  title: z.string(),
  score: z.number().nullable(),
  /** Teks yang benar menunggu dipasang. */
  waiting: z.boolean(),
  changed: z.array(z.object({ start: z.number(), before: z.string(), after: z.string() })),
  lines: z.array(z.object({ lang: z.string(), text: z.string() })),
});
export type SpokenScript = z.infer<typeof spokenSchema>;
export type BoardMaterial = z.infer<typeof boardSchema>;
export type BoardLine = BoardMaterial["lines"][number];
export const explainerVideoSchema = z.object({
  id: z.string(),
  key: z.string(),
  title: z.string(),
  lang,
  source: explainSourceSchema,
  scenes: z.array(videoSceneSchema),
  captions: z.array(captionSchema),
  width: z.number().nullable(),
  height: z.number().nullable(),
  duration: z.number().nullable(),
  keyed: z.boolean(),
  /** Sensei seluruh badan atau setengah badan, dibaca server (docs/238). null = belum terbaca. */
  framing: z.enum(["full", "bust"]).nullable().default(null),
  /** Mesin suara yang wajib disebut bila video memakai suara MANABI. */
  voice: z.string().nullable(),
  /** Tautan putarnya, ikut di daftar siswa supaya videonya tidak menunggu satu permintaan lagi (docs/246). */
  url: z.string().nullish(),
});
export const explainerVideoListSchema = z.array(explainerVideoSchema);
const status = z.enum(["draft", "processing", "review", "approved", "rejected", "failed", "archived"]);
/** Kode tetap gestur (G) dan ekspresi (E) Sensei, sama dengan services/gesture_codes.py (docs/83). Jangan diubah atau dipakai ulang. */
export const GESTURE_CODES = ["GS", "GW", "GB", "GD", "GP", "GL", "GT", "GO", "GM", "GJ"] as const;
export const EXPRESSION_CODES = ["EN", "ES", "EG", "EA", "EF"] as const;
const span = { start: z.number(), end: z.number() };
const gesturesSchema = z.object({
  status: z.enum(["wait", "done", "failed"]),
  on: z.enum(["original", "result"]).nullable(),
  gestures: z.array(z.object({ ...span, code: z.enum(GESTURE_CODES), quality: z.enum(["good", "fair", "stiff"]), still: z.number() })),
  expressions: z.array(z.object({ ...span, code: z.enum(EXPRESSION_CODES) })),
  bases: z.array(z.object({ ...span, gestures: z.array(z.enum(GESTURE_CODES)), expression: z.enum(EXPRESSION_CODES) })),
});
export type SenseiGestures = z.infer<typeof gesturesSchema>;
/** Tahap membuat video dari MANABI lewat HeyGen (docs/82). */
export const MAKING = ["base", "submit", "wait", "fetch"] as const;
const mode = z.enum(["speed", "precision", "avatar-6-turbo", "avatar-6", "avatar-v"]);
export const STYLES = ["none", "mine", "auto", "friendly", "confident", "excited", "sincere", "casual", "custom"] as const;
const styleSchema = z.object({ style: z.enum(STYLES), intensity: z.enum(["subtle", "strong"]), gestures: z.boolean(), custom: z.string() });
/** Biaya nyata menurut selisih saldo HeyGen. */
const paid = z.object({ cost: z.number(), unit: z.string() });
const sayAsSchema = z.object({ word: z.string(), say: z.string() });
export type ScriptStyle = z.infer<typeof styleSchema>;
/** Cara baca satu kata, hanya untuk suara. */
export type SayAs = z.infer<typeof sayAsSchema>;
/** Avatar di akun HeyGen yang gerakannya bisa diarahkan. */
export const avatarsSchema = z.object({ items: z.array(z.object({ id: z.string(), name: z.string(), image: z.string().nullable(), modes: z.array(mode) })), /** Pengaturan di video terakhir yang dibuat user di HeyGen sendiri. */ like: z.object({ avatar: z.string(), mode: mode.nullable(), voice: z.string().nullable(), title: z.string() }).nullable().default(null), note: z.string().nullable() });
export type MakerAvatars = z.infer<typeof avatarsSchema>;
const makerSchema = z.object({
  state: z.enum(["idle", "base", "submit", "wait", "fetch", "done"]),
  written: z.boolean(),
  /** Isi materinya ditulis AI tanpa berkas sumber. */
  unsourced: z.boolean(),
  /** Alasan percobaan terakhir kembali menjadi naskah. */
  error: z.string().nullable(),
  mode: mode.nullable(),
  direct: z.boolean().default(false),
  /** Gangguan yang sedang dicoba lagi oleh server. */
  retry: z.string().nullable().default(null),
  says: z.array(sayAsSchema),
  style: styleSchema.nullable(),
  track: z.object({ id: z.string(), state: z.enum(["making", "ready", "failed"]), done: z.number(), total: z.number(), seconds: z.number().nullable(), error: z.string().nullable(), /** Voice ID di HeyGen, kosong = suara MANABI. */ voice: z.string().nullable(), /** Rekaman suara admin sendiri. */ own: z.boolean() }).nullable(),
  /** Contoh satu kalimat dengan suara yang sama dengan video HeyGen (docs/90). */
  sample: z.object({ id: z.string(), state: z.enum(["making", "ready", "failed"]), voice: z.string(), error: z.string().nullable(), cost: paid.nullable(), old: z.boolean().default(false) }).nullable(),
  stale: z.boolean().default(false),
  /** Naskah ditulis sebagai satu lembar utuh (docs/94). */
  sheet: z.boolean().default(false),
  /** Hanya gerakannya yang diganti, suara dan papannya dari video asal (docs/95). */
  repair: z.boolean().default(false),
  /** Perkiraan dolar per menit tiap mode. */
  rates: z.record(z.string(), z.number()).default({}),
  /** Tulisan papan yang belum diucapkan naskah ini, jadi tidak akan ada di papan videonya (docs/217). */
  unsaid: z.array(z.string()).default([]),
});
export const makerVoicesSchema = z.object({ items: z.array(z.object({ id: z.string(), name: z.string(), preview: z.string().nullable(), same: z.boolean() })), char_price: z.number(), minute: paid.nullable(), note: z.string().nullable() });
export type MakerVoices = z.infer<typeof makerVoicesSchema>;
export const motionBasesSchema = z.array(z.object({ id: z.string(), title: z.string(), lang, duration: z.number(), status, url: z.string(), good: z.tuple([z.number(), z.number()]).nullable() }));
export const videoPriceSchema = z.object({ mode, seconds: z.number(), cost: z.number(), unit: z.string(), official: z.boolean(), balance: z.string().nullable(), key_ready: z.boolean(), note: z.string().nullable(), /** Tanda naskah yang dihitung, dikirim kembali saat Buat video. */ mark: z.string().nullable().default(null) });
export type MakeMode = z.infer<typeof mode>;
export type MotionBase = z.infer<typeof motionBasesSchema>[number];
export type VideoPrice = z.infer<typeof videoPriceSchema>;
/** Pilihan gerakan dan mutu, tetap tersimpan selama halaman terbuka walau naskahnya disimpan ulang. */
export type MakeChoice = { /** Suara, mulut, dan gestur dibuat HeyGen dalam satu proses (docs/97). */ direct?: boolean; base: string | null; range: { id: string; start: number; end: number } | null; mode: MakeMode; /** undefined = belum dipilih, null = suara MANABI. */ voice?: string | null; /** Asal suara: dibuat dari naskah, diunggah, atau direkam. */ source?: "write" | "upload" | "record"; motion?: "base" | "avatar"; avatar?: string; avatarMode?: MakeMode };
/** Yang dikirim saat tombol Buat video ditekan. */
export type MakeBody = { mode: MakeMode; track: string; base_id?: string; start?: number; end?: number; avatar_id?: string; direct?: boolean; voice?: string };
export type ScriptDraft = { parts: ScriptPart[]; says: SayAs[]; sheet: boolean };
/** Batas lama video dari naskah AI, dalam detik. Sama dengan LIMIT di services/video_maker.py. */
export const VIDEO_LIMIT = 70;
/** Sama dengan MIN_BASE di services/video_maker.py. */
export const MIN_BASE = 5;
export const explainerVideoAdminSchema = explainerVideoSchema.extend({
  maker: makerSchema.nullable(),
  gestures: gesturesSchema.nullable(),
  board: boardSchema.nullable(),
  assistant: assistantSchema.nullable(),
  spoken: spokenSchema,
  status,
  filename: z.string(),
  size_bytes: z.number(),
  progress: z.number(),
  /** Video di depannya di antrean. null = tidak sedang menunggu. */
  ahead: z.number().nullable(),
  error: z.string().nullable(),
  issues: z.array(z.object({ level: z.enum(["error", "warn"]), scene: z.number().nullable(), message: z.string() })),
  stale: z.boolean(),
  script: z.array(scriptPartSchema),
  heard: z.array(z.object({ start: z.number(), end: z.number(), text: z.string() })),
  match: z.array(z.object({ score: z.number().nullable(), heard: z.string() })),
  parent_id: z.string().nullable(),
  /** Latarnya sedang dirapikan ulang di server dari berkas asli, isi dan statusnya tidak berubah (docs/73). */
  refreshing: z.boolean(),
  /** Berkas videonya bisa diunduh (docs/99). */
  download: z.boolean().default(false),
  /** Bisa diunduh lengkap dengan papannya (docs/101). */
  download_board: z.boolean().default(false),
  version: z.number(),
  /** Pola yang dibuat saat mengunggah: empty = belum terisi, auto = diisi AI dari ucapan video, null = sudah diperiksa. */
  material: z.enum(["empty", "auto"]).nullable(),
  material_program: z.enum(["jlpt", "jft"]),
  fixes: z.array(z.object({ line: z.number(), action: z.enum(["voice", "cut", "drop"]), text: z.string() })),
  created_at: z.string(),
});
export const explainerVideoItemsSchema = z.array(
  z.object({ id: z.string(), key: z.string(), kind: z.string(), title: z.string(), level: z.string().nullish(), lang, status, progress: z.number(), maker: z.enum(MAKING).nullable(), fixed: z.number(), repair: z.boolean().default(false), spoken: z.enum(["exact", "fix"]).nullish(), created_at: z.string() }),
);
/** Satu kalimat yang diperbaiki tanpa render ulang (docs/70). */
export type VideoFix = { line: number; action: "voice" | "cut"; text: string; speak: string; start: number; end: number; exact: boolean };
const urlSchema = z.object({ url: z.string(), expires_in: z.number() });

export type ExplainerVideo = z.infer<typeof explainerVideoSchema>;
export type ExplainerVideoAdmin = z.infer<typeof explainerVideoAdminSchema>;
export type ExplainerVideoItem = z.infer<typeof explainerVideoItemsSchema>[number];
/** Menambahkan tanda video avatar ke nama materi di pemilih. */
export type VideoMark = (key: string, label: string) => string;
const HAS = ["approved", "review", "processing"] as const;
/** Keadaan video terbaik tiap materi. Naskah yang belum menjadi video dan video yang gagal atau ditolak tidak dihitung. */
export function videoStates(items: ExplainerVideoItem[]): Map<string, (typeof HAS)[number]> {
  const out = new Map<string, (typeof HAS)[number]>();
  for (const s of [...HAS].reverse()) for (const x of items) if (x.status === s) out.set(x.key, s);
  return out;
}
export type ScriptPart = z.infer<typeof scriptPartSchema>;
export type VideoScene = z.infer<typeof videoSceneSchema>;
export type VideoCaption = z.infer<typeof captionSchema>;
/** Isi papan yang disimpan. Furigana dan ukuran tulisan dihitung server. */
export const plainCaptions = (c: VideoCaption[]) => c.map(({ start, end, text, note, role, n, ai, look, art }) => ({ start, end, text, note, role, n, ai, look, art }));

/** Tautan dari daftar, dipakai selama masih jauh dari batas 4 jamnya. */
const LINK_MS = 3_600_000;
const links = new Map<string, { url: string; at: number }>();
/** fresh = tautan yang ada gagal diputar, minta yang baru. */
export const videoUrl = async (id: string, fresh = false) => {
  const known = links.get(id);
  if (known && !fresh && Date.now() - known.at < LINK_MS) return known.url;
  links.delete(id);
  return (await api(`/study/explainers/videos/${id}/url`, urlSchema)).url;
};

let warm: HTMLVideoElement | null = null;
let warmed = "";
/**
 * Video pelajaran yang sedang dibuka mulai diambil selagi siswa membaca tab Materi, jadi Pembahasan langsung bisa diputar (docs/246).
 * Ponsel dan mode hemat data hanya mengambil bagian awalnya.
 */
export function warmVideo(v: ExplainerVideo) {
  if (!v.url) return;
  if (!links.has(v.id) || Date.now() - links.get(v.id)!.at > LINK_MS) links.set(v.id, { url: v.url, at: Date.now() });
  if (warmed === v.id) return;
  warmed = v.id;
  if (v.framing !== "bust") for (const x of ["room-4", "desk-4"]) new Image().src = `/classroom/studio/${x}.webp`;
  coolVideo();
  const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  warm = document.createElement("video");
  warm.crossOrigin = "anonymous";
  warm.muted = true;
  warm.preload = saving || window.innerWidth < 900 ? "metadata" : "auto";
  warm.src = links.get(v.id)!.url;
}
/** Pemutarnya sudah memegang videonya sendiri, atau pelajarannya berganti. */
export function coolVideo(forget = false) {
  if (forget) warmed = "";
  warm?.removeAttribute("src");
  warm?.load();
  warm = null;
}

export const sampleUrl = (id: string) => api(`/admin/explainer-videos/${id}/sample-url`, urlSchema).then((d) => d.url);
const downloadSchema = z.object({ state: z.enum(["ready", "making", "draw"]), url: z.string().nullable(), upload: z.object({ url: z.string(), fields: z.record(z.string(), z.string()) }).nullish() });
/** making = berkasnya sedang dibuatkan server, tanyakan lagi sebentar lagi. */
export const videoDownload = (id: string) => api(`/admin/explainer-videos/${id}/download`, downloadSchema);
/** Lengkap dengan papan (docs/101). draw = papannya digambar halaman ini lalu dikirim. look: tampilan papan berubah di versi situs yang baru. */
export const boardDownload = (id: string, locale: string) => api(`/admin/explainer-videos/${id}/download-board?look=${encodeURIComponent(`${process.env.BUILD_STAMP ?? ""}-${locale}`)}`, downloadSchema);
export const trackUrl = (id: string) => api(`/admin/explainer-videos/${id}/track-url`, urlSchema).then((d) => d.url);

/** Suara rekaman sendiri, sudah berupa WAV. */
export async function sendOwnVoice(id: string, wav: Blob): Promise<ExplainerVideoAdmin> {
  const form = new FormData();
  form.append("file", wav, "suara.wav");
  const res = await fetch(`/api/v1/admin/explainer-videos/${id}/track-audio`, { method: "POST", body: form, credentials: "same-origin" });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "error", json?.error?.message ?? res.statusText);
  return explainerVideoAdminSchema.parse(json);
}

/** Nomor bagian yang sedang tampil pada detik t. Daftar selalu urut waktu. */
export const activeAt = (items: { start: number }[], t: number) => Math.max(0, items.findLastIndex((x) => x.start <= t + 0.02));

/** Bagian yang memiliki kalimat itu: yang tampil di tengah ucapannya. Sama dengan part_of di services/video_board.py. */
export const partOf = (scenes: { start: number }[], c: { start: number; end: number }) => Math.max(0, scenes.findLastIndex((s) => s.start <= (c.start + c.end) / 2));

export const isAsked = (s: { kind: string }) => ["question", "arrange", "answer"].includes(s.kind);

/** Papan soal memakai komponen yang sama dengan pembahasan bersuara. */
export const boardScene = (s: VideoScene): ExplainScene => ({
  ...s,
  points: [],
  say: { id: "", ja: "", en: "" },
  say_tokens: [],
});

/** Seluruh naskah per bagian, siap ditempel ke HeyGen. */
export const narration = (parts: ScriptPart[]) => parts.map((p) => p.text.trim()).filter(Boolean).join("\n\n");

export const timeText = (t: number) => `${Math.floor(t / 60)}:${(Math.round((t % 60) * 10) / 10).toFixed(1).padStart(4, "0")}`;
/** "1:05.5", "65.5", atau "1:05" menjadi detik. null = tidak terbaca. */
export function parseTime(text: string): number | null {
  const m = /^(?:(\d+):)?(\d+(?:[.,]\d+)?)$/.exec(text.trim());
  return m ? Number(m[1] ?? 0) * 60 + Number(m[2].replace(",", ".")) : null;
}

/** Berkas materi untuk papan video ini. Server membaca isinya lalu menyusun papan sesuai ucapan. */
export async function uploadBoardMaterial(id: string, file: File, mode: "s3" | "direct", onPct: (n: number) => void): Promise<ExplainerVideoAdmin> {
  const path = `/admin/explainer-videos/${id}/board-material`;
  if (mode === "s3") {
    const pathname = await uploadToS3(file, "board", onPct);
    return api(path, explainerVideoAdminSchema, { method: "POST", body: { pathname, filename: file.name } });
  }
  // Development: storage lokal lewat backend
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`/api/v1${path}/upload`, { method: "POST", body: form, credentials: "same-origin" });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "error", json?.error?.message ?? res.statusText);
  return explainerVideoAdminSchema.parse(json);
}

export async function uploadExplainerVideo(
  file: File,
  target: { key: string; lang: ExplainLang; material?: ExplainMaterial; /** Papannya ditulis AI dari ucapan video. */ assistant: boolean },
  mode: "s3" | "direct",
  onPct: (n: number) => void,
): Promise<ExplainerVideoAdmin> {
  if (mode === "s3") {
    const pathname = await uploadToS3(file, "media", onPct);
    return api("/admin/explainer-videos", explainerVideoAdminSchema, { method: "POST", body: { ...target, pathname, filename: file.name } });
  }
  // Development: storage lokal lewat backend
  const form = new FormData();
  form.append("key", target.key);
  form.append("lang", target.lang);
  form.append("assistant", String(target.assistant));
  if (target.material) form.append("material", JSON.stringify(target.material));
  form.append("file", file);
  const res = await fetch("/api/v1/admin/explainer-videos/upload", { method: "POST", body: form, credentials: "same-origin" });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "error", json?.error?.message ?? res.statusText);
  return explainerVideoAdminSchema.parse(json);
}
