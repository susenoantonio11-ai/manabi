/**
 * Video halaman yang diganti akun official (docs/106). Halaman memakai usePageVideo(), tempat yang belum diganti memakai
 * video bawaan. Tempat baru: tambahkan di SLOTS, di Slot (backend/app/schemas/page_video.py), dan namanya di locales (pageVideos.slot).
 */
import { useEffect, useState } from "react";
import { z } from "zod";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { api, ApiError } from "@/lib/api";
import { importConfigSchema } from "@/lib/import-schemas";
import { uploadToS3 } from "@/lib/s3-upload";
import { VIDEO_MAX_MB } from "@/lib/upload-types";

// home-film dan home-exam (docs/159), home-classroom (docs/242, isinya video papan hijau lama), jft-demo (docs/197), classroom-promo (docs/225), exam-promo (docs/226), guide-kanji-practice, guide-grammar-practice, dan guide-choukai-practice (docs/112, docs/113, docs/116): tempatnya sudah dihapus, tetapi videonya mungkin masih tersimpan, jadi namanya tetap dikenal.
export const SLOTS = [
  "home-promo", "home-film", "home-classroom", "home-exam", "jlpt-demo", "jft-demo", "class-guide", "classroom-promo", "exam-promo", "guide-intro", "guide-jft", "guide-lesson", "guide-kanji-learn", "guide-kanji-practice",
  "guide-grammar-learn", "guide-grammar-practice", "guide-vocabulary-learn", "guide-reading", "guide-choukai-learn", "guide-choukai-practice",
] as const;
export type VideoSlot = (typeof SLOTS)[number];

/** Halaman kelas yang boleh punya video panduan sendiri. path = awal alamat kelasnya, href = halaman yang dibuka dari Kelola Video. */
export const CLASS_GUIDES: { slot: VideoSlot; path: string; href: string }[] = [
  { slot: "guide-intro", path: "/course/introduce-to-japanese/class", href: "/course/introduce-to-japanese/class" },
  { slot: "guide-jft", path: "/course/jft/", href: "/course/jft" },
  { slot: "guide-lesson", path: "/course/lesson", href: PROGRAMS_HREF },
  { slot: "guide-kanji-learn", path: "/kanji/learn", href: "/kanji/learn" },
  { slot: "guide-grammar-learn", path: "/grammar/learn", href: "/grammar/learn" },
  { slot: "guide-vocabulary-learn", path: "/vocabulary/learn", href: "/vocabulary/learn" },
  { slot: "guide-reading", path: "/practice/reading/class", href: "/practice/reading/class" },
  { slot: "guide-choukai-learn", path: "/practice/choukai/learning/class", href: "/practice/choukai/learning/class" },
];
/** Video panduan untuk halaman kelas ini: khusus kelasnya, lalu video semua kelas. */
export const guideSlots = (pathname: string): VideoSlot[] => [...CLASS_GUIDES.filter((c) => pathname.startsWith(c.path)).map((c) => c.slot), "class-guide"];

const pageVideoSchema = z.object({ id: z.string(), slot: z.enum(SLOTS), url: z.string(), poster: z.string(), width: z.number(), height: z.number(), duration: z.number() });
export const pageVideoAdminSchema = pageVideoSchema.extend({ active: z.boolean(), filename: z.string(), size_bytes: z.number(), created_at: z.string() });
export const senseiVideosSchema = z.array(z.object({ id: z.string(), key: z.string(), title: z.string(), level: z.string().nullable(), lang: z.string(), status: z.enum(["approved", "review"]) }));
export type PageVideo = z.infer<typeof pageVideoSchema>;
export type PageVideoAdmin = z.infer<typeof pageVideoAdminSchema>;
export type SenseiVideoItem = z.infer<typeof senseiVideosSchema>[number];

/** Daftar terakhir, supaya pindah halaman tidak menampilkan video bawaan sesaat. */
let known: PageVideo[] | null = null;

/** Video di tempat pertama yang sudah diganti. undefined = masih dimuat, null = pakai video bawaan. */
export function usePageVideo(slots: VideoSlot[]): PageVideo | null | undefined {
  const [items, setItems] = useState(known);
  useEffect(() => {
    let alive = true;
    api("/site/videos", z.array(pageVideoSchema))
      .then((r) => (known = r))
      .catch(() => known ?? [])
      .then((r) => alive && setItems(r));
    return () => {
      alive = false;
    };
  }, []);
  if (!items) return undefined;
  return slots.map((s) => items.find((x) => x.slot === s)).find(Boolean) ?? null;
}

/** Alasan berkas tidak bisa dipakai, sama dengan kunci locales pageVideos.bad.*. */
export type BadVideo = "type" | "size" | "codec" | "unreadable";

/** Kode format gambar dan suara (fourcc) di berkas MP4 atau MOV. Kosong = susunannya tidak dikenal. */
async function codecs(file: Blob): Promise<string[]> {
  for (let at = 0; at + 16 <= file.size; ) {
    const head = new DataView(await file.slice(at, at + 16).arrayBuffer());
    let size = head.getUint32(0);
    if (size === 1) size = Number(head.getBigUint64(8));
    if (size === 0) size = file.size - at;
    if (size < 8) return [];
    if (head.getUint32(4) === 0x6d6f6f76 /* moov */) {
      const text = new TextDecoder("latin1").decode(await file.slice(at, at + size).arrayBuffer());
      return [...text.matchAll(/stsd[^]{12}([^]{4})/g)].map((m) => m[1]);
    }
    at += size;
  }
  return [];
}

/** Hanya format yang bisa diputar di semua browser. Video HEVC atau ProRes tampak baik di Mac, tetapi kosong di perangkat siswa. */
export async function checkVideo(file: File): Promise<BadVideo | null> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!["mp4", "mov", "webm"].includes(ext)) return "type";
  if (file.size > VIDEO_MAX_MB * 1024 * 1024) return "size";
  if (ext === "webm") return null;
  return (await codecs(file)).some((c) => c === "avc1" || c === "avc3") ? null : "codec";
}

/** Gambar sampul dari bingkai yang sedang tampil. */
export function posterOf(video: HTMLVideoElement): Promise<Blob | null> {
  const scale = Math.min(1, 1280 / video.videoWidth);
  const c = document.createElement("canvas");
  c.width = Math.round(video.videoWidth * scale);
  c.height = Math.round(video.videoHeight * scale);
  c.getContext("2d")?.drawImage(video, 0, 0, c.width, c.height);
  return new Promise((done) => c.toBlob(done, "image/jpeg", 0.88));
}

export async function publishPageVideo(slot: VideoSlot, file: File, poster: Blob, size: { width: number; height: number; duration: number }, onPct: (n: number) => void): Promise<PageVideoAdmin> {
  const facts = { slot, filename: file.name, ...size };
  const cover = new File([poster], "sampul.jpg", { type: "image/jpeg" });
  if ((await api("/imports/config", importConfigSchema)).upload_mode === "s3") {
    const posterKey = await uploadToS3(cover, "media");
    const video = await uploadToS3(file, "media", onPct);
    return api("/admin/site/videos", pageVideoAdminSchema, { method: "POST", body: { ...facts, video, poster: posterKey } });
  }
  // Development: storage lokal lewat backend
  const form = new FormData();
  form.append("facts", JSON.stringify(facts));
  form.append("video", file);
  form.append("poster", cover);
  const res = await fetch("/api/v1/admin/site/videos/upload", { method: "POST", body: form, credentials: "same-origin" });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? "error", json?.error?.message ?? res.statusText);
  return pageVideoAdminSchema.parse(json);
}

export const clock = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
