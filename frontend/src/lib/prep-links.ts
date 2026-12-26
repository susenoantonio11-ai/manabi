/** Semua tujuan halaman dan kartu Persiapan (docs/129) hanya ditulis di sini, supaya komponennya tidak menyimpan alamat sendiri. */
import { studyRoomHref } from "@/lib/exam-room";
import type { Rules } from "@/lib/exam-setup";
import { classFrontHref } from "@/lib/practice-links";
import type { Category } from "@/lib/schemas";

export type PrepExam = "jlpt" | "jft";
/** null = semua kelas, hanya ada di JLPT. */
export type PrepAt = { exam: PrepExam; level: number; cat: Category | null };
/** Soal yang diambil. weak = bentuk soal dengan jawaban benar paling sedikit. */
export const PREP_SCOPES = ["all", "weak", "again", "fresh"] as const;
export type PrepScope = (typeof PREP_SCOPES)[number];
const SCOPE_OF: Record<Rules["focus"][number], PrepScope> = { weak: "weak", wrong: "again", new: "fresh", marked: "all" };
/** "Soal yang diambil" di panel pengaturan sebagai pilihan cepat di halaman Persiapan. */
export const scopeOf = (r: Rules): PrepScope => (r.focus.length === 1 ? SCOPE_OF[r.focus[0]] : "all");
/** Banyaknya soal. exam = seperti ujian, own = diisi sendiri. */
export const PREP_AMOUNTS = ["10", "20", "exam", "own"] as const;
export type PrepAmount = (typeof PREP_AMOUNTS)[number];

/** JFT tidak punya kelas kanji sendiri, jadi kanji dibuka di bagian 文字と語彙. */
const classOf = ({ exam, cat }: PrepAt) => (exam === "jft" ? (!cat || cat === "kanji" ? "vocabulary" : cat) : (cat ?? "all"));

export function prepPageHref(at: PrepAt, pick: { scope?: PrepScope; amount?: PrepAmount } = {}) {
  const q = new URLSearchParams({ exam: at.exam });
  if (at.exam === "jlpt") q.set("level", String(at.level));
  q.set("class", classOf(at));
  if (pick.scope && pick.scope !== "all") q.set("take", pick.scope);
  if (pick.amount && pick.amount !== "20") q.set("count", pick.amount);
  return `/exam/prep?${q}`;
}

/** Sesi yang baru disusun, dibuka di Ruang Belajar dari soal pertamanya. */
export function prepRoomHref(at: PrepAt, session: string, question: string, alone: boolean) {
  const q = new URLSearchParams({ exam: at.exam });
  if (at.exam === "jlpt") q.set("level", String(at.level));
  q.set("class", classOf(at));
  q.set("s", session);
  q.set("q", question);
  q.set("alone", alone ? "1" : "0");
  return `/exam/study?${q}`;
}
/** Ruang Belajar tanpa sesi: akun official bisa membukanya dengan soal contoh. */
export const prepSampleHref = (at: PrepAt) => studyRoomHref({ exam: at.exam, level: at.level, category: at.cat ?? "grammar" });

const CLASS_PATH: Record<Category, string> = { kanji: "/kanji/learn", vocabulary: "/vocabulary/learn", grammar: "/grammar/learn", reading: "/practice/reading/class", listening: "/practice/choukai/learning/class" };
/** Halaman depan Smart Classroom, pilihan bila siswa mau mengulang dari dasar. */
export const prepClassHref = (at: PrepAt, cat: Category) => (at.exam === "jft" ? classFrontHref(`/course/jft/${cat === "listening" ? "choukai" : cat}`) : classFrontHref(CLASS_PATH[cat], { level: at.level }));
