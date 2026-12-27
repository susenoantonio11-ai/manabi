/**
 * Pintu lima kelas (docs/160). Alamat pendeknya, mis. /grammar, tidak punya halaman sendiri: siswa dan akun official langsung ke ruang
 * kelas, pengunjung lain ke halaman Smart Classroom. Semua keputusan masuk ada di doorTarget, jangan ditulis lagi di tempat lain.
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
/** query = isi alamat pintunya (mis. "level=4"), ikut terbawa ke ruang kelas. */
export const doorTarget = (door: string, visitor: Visitor, query = "") => (visitor === "student" ? `${CLASS_DOORS[door]}${query && `?${query}`}` : SMART_CLASSROOM_HREF);
