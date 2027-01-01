/** Ruang kendali akun official (docs/172): bentuk data /admin/control-room dan akun sendiri di /auth. */
import { z } from "zod";
import { api } from "./api";

export const CONTROL_ROOM_HREF = "/ruang-kendali";
const URL = "/admin/control-room";

const itemSchema = z.object({
  title: z.string().nullable(),
  kind: z.string().nullable(),
  level: z.number().nullable(),
  count: z.number().nullable(),
  total: z.number().nullable(),
  state: z.string().nullable(),
  note: z.string().nullable(),
  at: z.string().nullable(),
  href: z.string().nullable(),
});
export type BoardItem = z.infer<typeof itemSchema>;

export const LINES = {
  materials: ["todo", "reading", "review", "live"],
  questions: ["writing", "review", "live", "reported"],
  videos: ["script", "making", "review", "live"],
  explanations: ["missing", "writing", "approve", "live"],
  students: ["accounts", "noprogram", "learning", "passed"],
} as const;
export type LineKey = keyof typeof LINES;

const stationSchema = z.object({ key: z.string(), count: z.number(), waiting: z.boolean(), items: z.array(itemSchema) });
export type Station = z.infer<typeof stationSchema>;
const boardSchema = z.object({ at: z.string(), lines: z.array(z.object({ key: z.enum(Object.keys(LINES) as [LineKey, ...LineKey[]]), stations: z.array(stationSchema) })) });
export type Board = z.infer<typeof boardSchema>;
export const loadBoard = () => api(URL, boardSchema);

export const ROOMS = ["n5", "n4", "n3", "n2", "n1", "jft"] as const;
const switchesSchema = z.object({
  background: z.enum(["warm", "white"]),
  levels: z.array(z.string()),
  public_book: z.boolean(),
  download: z.boolean(),
  subtitles: z.boolean(),
  tips: z.boolean(),
  voice: z.string().nullable(),
});
export type Switches = z.infer<typeof switchesSchema>;
export const loadSwitches = () => api(`${URL}/switches`, switchesSchema);

/** Setiap sakelar disimpan lewat endpoint halamannya sendiri, jadi aturannya tetap satu. */
export const SAVE: { [K in keyof Switches]: (v: Switches[K]) => Promise<unknown> } = {
  background: (v) => api("/admin/site/landing-theme", null, { method: "PUT", body: { background: v } }),
  levels: (v) => api("/admin/site/exam-stock", null, { method: "PUT", body: { shown: v } }),
  public_book: (v) => api("/admin/curriculum/access", null, { method: "PUT", body: { access: v ? "public" : "students" } }),
  download: (v) => api("/admin/curriculum/download-access", null, { method: "PUT", body: { access: v ? "students" : "official" } }),
  subtitles: (v) => api("/admin/subtitles", null, { method: "PUT", body: { on: v } }),
  tips: (v) => api("/admin/pattern-tips/auto", null, { method: "PUT", body: { on: v } }),
  voice: (v) => api("/admin/official-voice", null, { method: "PUT", body: { voice: v } }),
};

const voiceSchema = z.object({ items: z.array(z.object({ id: z.string(), name: z.string() })), note: z.string().nullable(), cost: z.number() });
export const loadVoice = () => api("/admin/official-voice", voiceSchema);

const machineSchema = z.object({
  calls: z.number(),
  errors: z.number(),
  uses: z.array(z.object({ purpose: z.string(), calls: z.number() })),
  worker: z.enum(["on", "off", "lost"]),
  working: z.number(),
  queued: z.number(),
  voices: z.array(z.string()),
  mail: z.boolean(),
  captcha: z.boolean().default(false),
  login_fails: z.number().default(0),
  login_places: z.number().default(0),
});
export type Machine = z.infer<typeof machineSchema>;
export const loadMachine = () => api(`${URL}/machine`, machineSchema);

const heygenSchema = z.object({ configured: z.boolean(), balance: z.string().nullable(), message: z.string().nullable() });
export type HeyGen = z.infer<typeof heygenSchema>;
export const loadHeyGen = () => api("/admin/ai-keys/heygen", heygenSchema);

const studentSchema = z.object({
  id: z.string(),
  name: z.string(),
  student_id: z.string().nullable(),
  joined_at: z.string(),
  programs: z.array(z.object({ program: z.string(), level: z.string().nullable() })),
  last_at: z.string().nullable(),
  days: z.number(),
  idle: z.boolean(),
});
export type StudentRow = z.infer<typeof studentSchema>;
export const loadStudents = () => api(`${URL}/students`, z.array(studentSchema));

const devicesSchema = z.array(z.object({ id: z.string(), user_agent: z.string(), active_at: z.string(), current: z.boolean() }));
export type Device = z.infer<typeof devicesSchema>[number];
export const loadDevices = () => api("/auth/devices", devicesSchema);
/** Tanpa id = semua perangkat selain yang sedang dipakai. */
export const signOutDevice = (id?: string) => api(`/auth/devices${id ? `?only=${id}` : ""}`, devicesSchema, { method: "DELETE" });

/** Pindah antara akun official dan mode lihat sebagai siswa. Halaman dimuat ulang supaya semua data ikut hak yang baru. */
export async function viewAsStudent(on: boolean) {
  await api("/auth/view", null, { method: "POST", body: { on } });
  window.location.assign(on ? "/" : CONTROL_ROOM_HREF);
}
