/**
 * Pintu lima kelas (docs/160). Dari alamat pendeknya, mis. /grammar, semua orang langsung ke ruang kelas: siswa dan akun official ke
 * semua materinya, pengunjung lain ke materi contohnya (docs/166). Kelas yang sudah punya penjelasan program menampilkannya dulu di
 * alamat itu (docs/165). Semua keputusan masuk ada di doorTarget, jangan ditulis lagi di tempat lain.
 */

export const CLASS_DOORS: Record<string, string> = {
  "/vocabulary": "/vocabulary/learn",
  "/kanji": "/kanji/learn",
  "/grammar": "/grammar/learn",
  "/practice/reading": "/practice/reading/class",
  "/practice/choukai": "/practice/choukai/learning/class",
};
/** Hanya alamat persisnya. /grammar/learn dan seterusnya bukan pintu. */
export const isClassDoor = (path: string) => Object.hasOwn(CLASS_DOORS, path);
/** Halaman yang menjelaskan program Introduce to Japanese, terbuka untuk semua orang (docs/163). */
export const INTRO_PAGE = "/course/introduce-to-japanese";
export const INTRO_ROOM = `${INTRO_PAGE}/class`;
/**
 * Kanji dan kosakata satu program dengan satu halaman penjelasan (user 2027-01-02 07:11 WIB, docs/244). Alamat lamanya menuju ke sana,
 * kecuali tautan yang menunjuk level atau isi tertentu: itu tetap langsung ke ruang jalurnya.
 */
export const KANJI_VOCABULARY_PAGE = "/kanji-vocabulary";
const JOINED = new Set(["/kanji", "/vocabulary"]);
/** Ruang kelas tanpa halaman depan: dibuka langsung di pelajaran yang dipilih useRoomStart. Terbuka untuk semua orang, tamu hanya
 *  mendapat materi contoh (docs/166), dijaga server. */
const ROOMS = new Set([...Object.values(CLASS_DOORS), INTRO_ROOM]);
export const isDirectRoom = (path: string) => ROOMS.has(path);
/** Halaman terbuka yang alamat di bawahnya tidak ikut terbuka. */
export const isOpenPage = (path: string) => isClassDoor(path) || path === INTRO_PAGE || isDirectRoom(path);

/** student = siswa dengan program aktif atau akun official. other = tamu dan akun tanpa program. */
export type Visitor = "student" | "other";
/** Kelas yang punya halaman penjelasan program sendiri di alamat pintunya. Isinya dipasang sebagai anak ClassDoor. */
const EXPLAINED = new Set(["/grammar"]);
/** Kelas yang halaman penjelasannya tidak memakai ClassDoor, terbuka di luar shell aplikasi (docs/252, docs/253). Tautan dengan isi tertentu langsung ke ruangnya. */
const STANDALONE = new Set(["/practice/choukai", "/practice/reading"]);
export const isStandalone = (path: string) => STANDALONE.has(path);
/**
 * query = isi alamat pintunya (mis. "level=4"), ikut terbawa ke ruang kelas. null = tetap di sini, halaman penjelasannya ditampilkan:
 * untuk semua orang (user 2026-12-27 21:52 WIB), kecuali siswa dan akun official yang tautannya menunjuk level atau isi tertentu.
 */
export function doorTarget(door: string, visitor: Visitor, query = ""): string | null {
  if (EXPLAINED.has(door) && (visitor === "other" || !query)) return null;
  if (STANDALONE.has(door) && !query) return null;
  if (JOINED.has(door) && !query) return KANJI_VOCABULARY_PAGE;
  return `${CLASS_DOORS[door]}${query && `?${query}`}`;
}
