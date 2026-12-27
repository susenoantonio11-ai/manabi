/**
 * Pintu lima kelas (docs/160). Dari alamat pendeknya, mis. /grammar, siswa dan akun official langsung ke ruang kelas dan
 * pengunjung lain ke halaman Smart Classroom. Kelas yang sudah punya penjelasan program menampilkannya dulu di alamat itu (docs/164). Semua keputusan masuk ada di doorTarget, jangan ditulis lagi di tempat lain.
 */
import { SMART_CLASSROOM_HREF } from "@/lib/practice-links";

export const CLASS_DOORS: Record<string, string> = {
  "/vocabulary": "/vocabulary/learn",
  "/kanji": "/kanji/learn",
  "/grammar": "/grammar/learn",
  "/practice/reading": "/practice/reading/class",
  "/practice/choukai": "/practice/choukai/learning/class",
};
/** Hanya alamat persisnya. /grammar/learn dan seterusnya bukan pintu. */
export const isClassDoor = (path: string) => Object.hasOwn(CLASS_DOORS, path);
/** Halaman yang menjelaskan program Introduce to Japanese, terbuka untuk semua orang (docs/163). Kelasnya sendiri tetap dijaga. */
export const INTRO_PAGE = "/course/introduce-to-japanese";
export const INTRO_ROOM = `${INTRO_PAGE}/class`;
/** Halaman terbuka yang alamat di bawahnya tidak ikut terbuka. */
export const isOpenPage = (path: string) => isClassDoor(path) || path === INTRO_PAGE;
/** Ruang kelas tanpa halaman depan: dibuka langsung di pelajaran yang dipilih useRoomStart. */
const ROOMS = new Set([...Object.values(CLASS_DOORS), INTRO_ROOM]);
export const isDirectRoom = (path: string) => ROOMS.has(path);

/** student = siswa dengan program aktif atau akun official. */
export type Visitor = "student" | "other";
/** Tujuan tombol masuk kelas. Satu-satunya tempat yang menentukan tujuan tamu: rencananya dua materi pertama nanti terbuka untuk umum. */
export const enterHref = (room: string, visitor: Visitor | null) => (visitor === "other" ? SMART_CLASSROOM_HREF : room);
/** Kelas yang punya halaman penjelasan program sendiri di alamat pintunya. Isinya dipasang sebagai anak ClassDoor. */
const EXPLAINED = new Set(["/grammar"]);
/**
 * query = isi alamat pintunya (mis. "level=4"), ikut terbawa ke ruang kelas. null = tetap di sini, halaman penjelasannya ditampilkan:
 * untuk semua orang (user 2026-12-27 21:52 WIB), kecuali siswa dan akun official yang tautannya menunjuk level atau isi tertentu.
 */
export function doorTarget(door: string, visitor: Visitor, query = ""): string | null {
  if (EXPLAINED.has(door) && (visitor === "other" || !query)) return null;
  return enterHref(`${CLASS_DOORS[door]}${query && `?${query}`}`, visitor);
}
