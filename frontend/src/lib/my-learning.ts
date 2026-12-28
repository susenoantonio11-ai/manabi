/** Data My Learning (docs/136, docs/187): jalan pintas belajar, sertifikat, dan absensi. Semua angka dihitung server dari catatan belajar siswa. */
import { z } from "zod";
import { categorySchema } from "@/lib/schemas";

const studentSchema = z.object({ name: z.string(), student_id: z.string().nullable() });

const subjectResultSchema = z.object({ category: categorySchema, lessons: z.number(), answered: z.number(), score: z.number().nullable() });
export const certificateSchema = z.object({
  number: z.string(),
  code: z.string(),
  issued_on: z.string(),
  birth_date: z.string().nullable(),
  qr: z.string(),
  content: z.object({
    name: z.string(),
    name_kana: z.string(),
    student_id: z.string().nullable(),
    program: z.string(),
    level: z.string().nullable(),
    started_on: z.string(),
    finished_on: z.string(),
    lessons: z.number(),
    minutes: z.number(),
    days: z.number(),
    attended: z.number(),
    scheduled: z.number(),
    attendance_pct: z.number(),
    tasks_done: z.number(),
    tasks: z.number(),
    quizzes: z.number(),
    quiz_pct: z.number().nullable(),
    simulations: z.number(),
    exam_pct: z.number(),
    exam_questions: z.number(),
    exam_on: z.string(),
    lowest: z.number(),
    subjects: z.array(subjectResultSchema),
  }),
});
export type Certificate = z.infer<typeof certificateSchema>;

const subjectSchema = z.object({ category: categorySchema, lessons: z.number(), answered: z.number(), before: z.number().nullable(), now: z.number().nullable() });
export const myLearningSchema = z.object({
  goal: z.object({ exam: z.enum(["jlpt", "jft"]), level: z.number() }),
  plan_ends_on: z.string().nullable(),
  due: z.number(),
  due_vocabulary: z.number(),
  due_kanji: z.number(),
  wrong: z.number(),
  subjects: z.array(subjectSchema),
  days: z.number(),
  last_lesson: z.object({ title: z.string(), course: z.string(), href: z.string(), at: z.string() }).nullable(),
  classes: z.array(z.object({ id: z.string(), level: z.number(), done: z.number().nullable(), total: z.number().nullable() })),
  saved: z.object({ words: z.number(), kanji: z.number(), bookmarks: z.number(), results: z.number() }),
});
export type MyLearningData = z.infer<typeof myLearningSchema>;

export const ACTIVITIES = ["class", "practice", "exam", "listening", "cards"] as const;
/** GET /my-learning/classes/{course}: tombol masuk di halaman program (docs/166). */
export const classEntrySchema = z.object({ enrolled: z.boolean(), started: z.boolean() });
export type Activity = (typeof ACTIVITIES)[number];
const attendanceDaySchema = z.object({
  date: z.string(),
  status: z.enum(["present", "absent"]),
  planned: z.boolean(),
  minutes: z.number(),
  answered: z.number(),
  right: z.number(),
  lessons: z.number(),
  visits: z.array(z.object({ start: z.string(), end: z.string(), minutes: z.number(), activities: z.array(z.enum(ACTIVITIES)) })),
});
export type AttendanceDay = z.infer<typeof attendanceDaySchema>;
export const attendanceSchema = z.object({
  student: studentSchema,
  timezone: z.string(),
  today: z.string(),
  since: z.string().nullable(),
  present: z.number(),
  planned: z.number(),
  attended: z.number(),
  minutes: z.number(),
  days: z.array(attendanceDaySchema),
});
export type Attendance = z.infer<typeof attendanceSchema>;
export const studentListSchema = z.array(studentSchema);

/** Nilai diberikan mulai 10 jawaban, supaya satu atau dua soal tidak menjadi nilai. */
export const MIN_MARK = 10;
export const EXAM_NAME: Record<string, string> = { jlpt: "JLPT", jft: "JFT" };

/** Tanggal tanpa jam ("2026-12-26") sebagai hari yang sama di semua zona waktu. */
const dayOf = (iso: string) => new Date(`${iso.length === 7 ? `${iso}-01` : iso}T12:00:00Z`);
export const formatDay = (iso: string, intl: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intl, { timeZone: "UTC", ...opts }).format(dayOf(iso));

/** Pelajaran dengan jawaban benar paling sedikit bulan ini, dari yang sudah cukup dijawab. */
export function weakest(subjects: MyLearningData["subjects"]) {
  const known = subjects.flatMap((s) => (s.now === null || s.answered < MIN_MARK ? [] : [{ ...s, now: s.now }]));
  return known.length ? known.reduce((a, b) => (b.now < a.now ? b : a)) : null;
}
