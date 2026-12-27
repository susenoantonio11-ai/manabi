/** Yang dikerjakan tanpa internet dikirim ke server begitu tersambung, sesuai urutannya. */
import { api, ApiError, offline } from "./api";
import { atom } from "./atom";

export type Job = { kind: "note"; course: string; key: string; title: string; href: string; page: Record<string, unknown>; steps: string[]; /** Yang baru ditulis siswa di ponsel ini, menang atas isi lama. */ own?: { sentence?: string; free?: string }; /** Pelajarannya belum tentu selesai. */ open?: boolean } | { kind: "send"; path: string; method: "POST" | "PUT"; body: unknown };
export const outbox = atom<Job[]>("outbox", [], true);

type Note = { page: Record<string, unknown> & { steps?: string[]; sentence?: string; free?: string } };
const run: { [K in Job["kind"]]: (job: Extract<Job, { kind: K }>) => Promise<unknown> } = {
  // Halaman catatan ditimpa seluruhnya oleh server, jadi tulisan siswa di web dibaca dulu dan ikut dikirim lagi
  async note(j) {
    const old = await api<Note | null>(`/study/notes/one?key=${encodeURIComponent(j.key)}`);
    const mine = Object.fromEntries(Object.entries(old?.page ?? {}).filter(([, v]) => (Array.isArray(v) ? v.length : v)));
    const steps = [...new Set([...(old?.page.steps ?? []), ...j.steps])];
    return api("/study/notes", { method: "PUT", body: { course: j.course, lesson_key: j.key, title: j.title.slice(0, 200), href: j.href, page: { ...j.page, ...mine, ...j.own, steps }, finished: !j.open } });
  },
  send: (j) => api(j.path, { method: j.method, body: j.body }),
};

let busy = false;
export async function flush() {
  if (busy) return;
  busy = true;
  try {
    for (let job = outbox.get()[0]; job; job = outbox.get()[0]) {
      try {
        await (run[job.kind] as (j: Job) => Promise<unknown>)(job);
      } catch (e) {
        // Ditolak karena isinya salah tidak akan pernah berhasil. Selain itu dicoba lagi nanti
        if (offline(e) || !(e instanceof ApiError) || [401, 403, 408, 429].includes(e.status) || e.status >= 500) return;
      }
      outbox.set((list) => list.slice(1));
    }
  } finally {
    busy = false;
  }
}
export function queue(job: Job) {
  outbox.set((list) => [...list, job]);
  void flush();
}
