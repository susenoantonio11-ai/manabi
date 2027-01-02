/** Isi buku kurikulum dari server (docs/139). Isinya dijaga hak akses, jadi setiap berkas diambil lewat sini, tidak lewat alamat langsung. */
import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { useAuth } from "@/components/auth/auth-provider";
import { api, ApiError, tryRefresh } from "@/lib/api";
import { importConfigSchema } from "@/lib/import-schemas";
import { uploadToS3 } from "@/lib/s3-upload";
import type { BookPart } from "./book-player";
import type { BookSlug } from "./curriculum-data";

const FILE_KINDS = ["pdf", "voiced", "n4-pdf-1", "n4-pdf-2", "n4-pdf-3", "n4-pdf-4", "n4-voiced-1", "n4-voiced-2", "n4-voiced-3", "n4-voiced-4", "n3-pdf-1", "n3-pdf-2", "n3-pdf-3", "n3-pdf-4", "n3-voiced-1", "n3-voiced-2", "n3-voiced-3", "n3-voiced-4", "n2-pdf-1", "n2-pdf-2", "n2-pdf-3", "n2-pdf-4", "n2-voiced-1", "n2-voiced-2", "n2-voiced-3", "n2-voiced-4", "n1-pdf-1", "n1-pdf-2", "n1-pdf-3", "n1-pdf-4", "n1-voiced-1", "n1-voiced-2", "n1-voiced-3", "n1-voiced-4", "d5-pdf-1", "d5-pdf-2", "d5-voiced-1", "d5-voiced-2", "jft-pdf-1", "jft-voiced-1", "w5-pdf-1", "w5-voiced-1"] as const;
const fileSchema = z.object({ kind: z.enum(FILE_KINDS), filename: z.string(), size_bytes: z.number(), updated_at: z.string() });
export type BookFile = z.infer<typeof fileSchema>;
export type FileKind = BookFile["kind"];
const infoSchema = z.object({
  version: z.string().nullable(),
  access: z.enum(["students", "public"]),
  blocked: z.enum(["login_required", "student_login_required", "enrollment_required"]).nullable(),
  anchors: z.record(z.string(), z.string()),
  /** Paketnya memuat isi untuk Smart Classroom (docs/142). */
  lessons: z.boolean().default(false),
  /** Buku tata bahasa (docs/144): urutan polanya dan pasangannya di Grammar Library. */
  patterns: z.array(z.object({ n: z.number(), week: z.number(), grammar_id: z.string() })).default([]),
  /** Pola yang sudah punya video, tetap di kelas walau tidak ada di buku (docs/147). */
  with_video: z.array(z.string()).default([]),
  download_access: z.enum(["official", "students"]),
  /** null = akun ini tidak boleh mengunduh */
  downloads: z.array(fileSchema).nullable(),
});
export type CurriculumInfo = z.infer<typeof infoSchema>;
export type BookAccess = CurriculumInfo["access"];
export type DownloadAccess = CurriculumInfo["download_access"];

/** undefined = masih dimuat, null = server tidak menjawab. */
export function useCurriculumInfo(book: BookSlug = "introduce-to-japanese", wanted = true) {
  const { status, user } = useAuth();
  const [got, setGot] = useState<{ book: BookSlug; info: CurriculumInfo | null }>();
  const [round, setRound] = useState(0);
  useEffect(() => {
    // Tunggu status login, supaya token yang kedaluwarsa sudah diperbarui dan siswa tidak dianggap tamu
    if (status === "loading" || !wanted) return;
    let alive = true;
    api(`/site/curriculum?book=${book}`, infoSchema)
      .then((r) => alive && setGot({ book, info: r }))
      .catch(() => alive && setGot({ book, info: null }));
    return () => {
      alive = false;
    };
  }, [status, user?.id, round, book, wanted]);
  return { info: got?.book === book ? got.info : undefined, reload: useCallback(() => setRound((n) => n + 1), []) };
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

/** Alamat unduhan berlaku sebentar, jadi diminta saat tombolnya ditekan. */
export const downloadUrl = async (kind: FileKind) => (await api(`/site/curriculum/downloads/${kind}`, z.object({ url: z.string() }))).url;

// ---------- akun official ----------
const editionSchema = z.object({ id: z.string(), slug: z.string(), title: z.string(), edition: z.string(), filename: z.string(), size_bytes: z.number(), sections: z.number(), audio: z.number(), active: z.boolean(), created_at: z.string() });
export type Edition = z.infer<typeof editionSchema>;
export const editions = () => api("/admin/curriculum", z.array(editionSchema));
export const setAccess = (access: BookAccess) => api("/admin/curriculum/access", null, { method: "PUT", body: { access } });
export const activateEdition = (id: string) => api(`/admin/curriculum/${id}/use`, editionSchema, { method: "POST" });

export const setDownloadAccess = (access: DownloadAccess) => api("/admin/curriculum/download-access", null, { method: "PUT", body: { access } });
export const publishBook = (file: File, onPct: (n: number) => void) => send(file, "", "POST", editionSchema, onPct);
export const publishFile = (kind: FileKind, file: File, onPct: (n: number) => void) => send(file, `/downloads/${kind}`, "PUT", z.array(fileSchema), onPct);

async function send<T>(file: File, path: string, method: "POST" | "PUT", schema: z.ZodType<T>, onPct: (n: number) => void): Promise<T> {
  if ((await api("/imports/config", importConfigSchema)).upload_mode === "s3") {
    const key = await uploadToS3(file, "book", onPct);
    return api(`/admin/curriculum${path}`, schema, { method, body: { key, filename: file.name } });
  }
  // Development: storage lokal lewat backend
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`/api/v1/admin/curriculum${path}/upload`, { method: "POST", body: form, credentials: "same-origin" });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "error", json?.error?.message ?? res.statusText);
  return schema.parse(json);
}
