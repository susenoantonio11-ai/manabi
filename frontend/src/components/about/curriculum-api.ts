/** Isi buku kurikulum dari server (docs/139). Isinya dijaga hak akses, jadi setiap berkas diambil lewat sini, tidak lewat alamat langsung. */
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { useAuth } from "@/components/auth/auth-provider";
import { api, ApiError, tryRefresh } from "@/lib/api";
import { importConfigSchema } from "@/lib/import-schemas";
import { uploadToS3 } from "@/lib/s3-upload";
import type { BookPart } from "./book-player";

const infoSchema = z.object({
  version: z.string().nullable(),
  access: z.enum(["students", "public"]),
  blocked: z.enum(["login_required", "student_login_required", "enrollment_required"]).nullable(),
  anchors: z.record(z.string(), z.string()),
  /** Paketnya memuat isi untuk Smart Classroom (docs/141). */
  lessons: z.boolean().default(false),
});
export type CurriculumInfo = z.infer<typeof infoSchema>;
export type BookAccess = CurriculumInfo["access"];

/** undefined = masih dimuat, null = server tidak menjawab. */
export function useCurriculumInfo() {
  const { status, user } = useAuth();
  const [info, setInfo] = useState<CurriculumInfo | null>();
  const [round, setRound] = useState(0);
  useEffect(() => {
    // Tunggu status login, supaya token yang kedaluwarsa sudah diperbarui dan siswa tidak dianggap tamu
    if (status === "loading") return;
    let alive = true;
    api("/site/curriculum", infoSchema)
      .then((r) => alive && setInfo(r))
      .catch(() => alive && setInfo(null));
    return () => {
      alive = false;
    };
  }, [status, user?.id, round]);
  return { info, reload: useCallback(() => setRound((n) => n + 1), []) };
}

async function open(path: string, retry = true): Promise<Response> {
  const res = await fetch(`/api/v1/site/curriculum/${path}`, { credentials: "same-origin" }).catch(() => null);
  if (res?.ok) return res;
  if (res?.status === 401 && retry && (await tryRefresh())) return open(path, false);
  const body = await res?.json().catch(() => null);
  throw new ApiError(res?.status ?? 0, body?.error?.code ?? "network_error", body?.error?.message ?? "Tidak dapat terhubung ke server");
}

/** Satu permintaan per berkas selama halaman terbuka. Yang gagal boleh dicoba lagi. */
const kept = new Map<string, Promise<unknown>>();
function once<T>(path: string, read: (r: Response) => Promise<T>): Promise<T> {
  let p = kept.get(path) as Promise<T> | undefined;
  if (!p) {
    p = open(path).then(read);
    kept.set(path, p);
    p.catch(() => kept.delete(path));
  }
  return p;
}
export const bookStyle = (version: string) => once(`${version}/style`, (r) => r.text());
export const bookClass = (version: string) => once(`${version}/class`, (r) => r.json() as Promise<unknown>);
export const bookPart = (version: string, id: string) => once(`${version}/sections/${id}`, (r) => r.json() as Promise<BookPart>);
export const bookSound = (version: string, file: string) => once(`${version}/audio/${file}`, async (r) => URL.createObjectURL(await r.blob()));

// ---------- akun official ----------
const editionSchema = z.object({ id: z.string(), title: z.string(), edition: z.string(), filename: z.string(), size_bytes: z.number(), sections: z.number(), audio: z.number(), active: z.boolean(), created_at: z.string() });
export type Edition = z.infer<typeof editionSchema>;
export const editions = () => api("/admin/curriculum", z.array(editionSchema));
export const setAccess = (access: BookAccess) => api("/admin/curriculum/access", null, { method: "PUT", body: { access } });
export const activateEdition = (id: string) => api(`/admin/curriculum/${id}/use`, editionSchema, { method: "POST" });

export async function publishBook(file: File, onPct: (n: number) => void): Promise<Edition> {
  if ((await api("/imports/config", importConfigSchema)).upload_mode === "s3") {
    const key = await uploadToS3(file, "book", onPct);
    return api("/admin/curriculum", editionSchema, { method: "POST", body: { key, filename: file.name } });
  }
  // Development: storage lokal lewat backend
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/v1/admin/curriculum/upload", { method: "POST", body: form, credentials: "same-origin" });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "error", json?.error?.message ?? res.statusText);
  return editionSchema.parse(json);
}
