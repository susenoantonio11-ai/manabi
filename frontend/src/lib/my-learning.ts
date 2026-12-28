/** Data My Learning (docs/136): rapor, program, sertifikat, dan absensi. Semua angka dihitung server dari catatan belajar siswa. */
import { z } from "zod";
import { categorySchema, type Category } from "@/lib/schemas";

const counterSchema = z.object({ total: z.number(), of: z.number().nullable(), month: z.number(), month_of: z.number().nullable(), rate: z.number().nullable() });
const studentSchema = z.object({ name: z.string(), student_id: z.string().nullable() });

export const MISS_KINDS = ["forgot", "blank", "repeat", "first"] as const;
export type MissKind = (typeof MISS_KINDS)[number];

export const reportSchema = z.object({
  student: studentSchema,
  month: z.string(),
  starts_on: z.string(),
  ends_on: z.string(),
  since: z.string().nullable(),
  target_exam_date: z.string().nullable(),
  target_level: z.number().nullable(),
  subjects: z.array(z.object({ category: categorySchema, lessons: z.number(), answered: z.number(), before: z.number().nullable(), now: z.number().nullable() })),
  attendance: counterSchema,
  tasks: counterSchema,
  quizzes: counterSchema,
  simulations: counterSchema,
  days: z.array(z.object({ date: z.string(), minutes: z.number(), answered: z.number() })),
  minutes: z.number(),
  answered: z.number(),
  streak: z.number(),
  misses: z.array(
    z.object({
      kind: z.enum(MISS_KINDS),
      count: z.number(),
      category: categorySchema.nullable(),
      stem: z.string().nullable(),
      mine: z.string().nullable(),
      right: z.string().nullable(),
      session_id: z.string().nullable(),
      mock: z.boolean(),
    }),
  ),
  recovered: z.array(z.object({ stem: z.string(), answer: z.string(), category: categorySchema, wrong_on: z.string(), right_on: z.string() })),
  recovered_total: z.number(),
  results: z.array(z.object({ date: z.string(), exam: z.string(), level: z.number().nullable(), pct: z.number() })),
  history: z.array(z.object({ month: z.string(), days: z.number(), tasks_done: z.number(), tasks: z.number(), quizzes: z.number(), simulations: z.number() })),
  programs: z.array(z.object({ program: z.string(), level: z.string().nullable(), started_on: z.string(), done: z.number(), total: z.number() })),
});
export type Report = z.infer<typeof reportSchema>;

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

export const REQUIREMENTS = ["material", "attendance", "grades", "tasks", "exam"] as const;
export type RequirementKey = (typeof REQUIREMENTS)[number];
const programSchema = z.object({
  enrollment_id: z.string(),
  program: z.string(),
  level: z.string().nullable(),
  status: z.string(),
  started_on: z.string(),
  expires_on: z.string().nullable(),
  materials: z.array(z.object({ key: z.string(), done: z.number(), total: z.number() })),
  done: z.number(),
  total: z.number(),
  lessons: z.number(),
  subjects: z.array(subjectResultSchema),
  requirements: z.array(
    z.object({
      key: z.enum(REQUIREMENTS),
      need: z.number(),
      value: z.number().nullable(),
      done: z.number(),
      total: z.number(),
      met: z.boolean(),
      reason: z.enum(["no_material", "no_plan", "few_answers", "no_exam"]).nullable(),
    }),
  ),
  eligible: z.boolean(),
  certificate: certificateSchema.nullable(),
});
export type ProgramProgress = z.infer<typeof programSchema>;

export const shareSchema = z.object({ code: z.string().nullable(), qr: z.string().nullable() });
export type Share = z.infer<typeof shareSchema>;

export const myLearningSchema = z.object({
  report: reportSchema,
  months: z.array(z.string()),
  programs: z.array(programSchema),
  hours: z.array(z.object({ part: z.enum(["morning", "day", "evening"]), answered: z.number(), pct: z.number().nullable() })),
  due: z.array(z.object({ date: z.string(), count: z.number() })),
  due_words: z.array(z.object({ term: z.string(), reading: z.string(), kind: z.string() })),
  due_vocabulary: z.number(),
  due_kanji: z.number(),
  last_lesson: z.object({ title: z.string(), href: z.string(), at: z.string() }).nullable(),
  shelf: z.object({ lessons: z.number(), notes: z.number(), words: z.number(), kanji: z.number(), bookmarks: z.number() }),
  share: shareSchema,
});
export type MyLearningData = z.infer<typeof myLearningSchema>;

export const publicReportSchema = z.object({ report: reportSchema, months: z.array(z.string()), qr: z.string() });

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

/** Nilai rapor diberikan mulai 10 jawaban, supaya satu atau dua soal tidak menjadi nilai. */
export const MIN_MARK = 10;
export const SUBJECT_JA: Record<Category, string> = { kanji: "漢字", vocabulary: "語彙", grammar: "文法", reading: "読解", listening: "聴解" };
export const EXAM_NAME: Record<string, string> = { jlpt: "JLPT", jft: "JFT" };

/** Tanggal tanpa jam ("2026-12-26") sebagai hari yang sama di semua zona waktu. */
export const dayOf = (iso: string) => new Date(`${iso.length === 7 ? `${iso}-01` : iso}T12:00:00Z`);
export const formatDay = (iso: string, intl: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intl, { timeZone: "UTC", ...opts }).format(dayOf(iso));
export const daysBetween = (a: string, b: string) => Math.round((dayOf(b).getTime() - dayOf(a).getTime()) / 864e5);
export const addDays = (iso: string, n: number) => new Date(dayOf(iso).getTime() + n * 864e5).toISOString().slice(0, 10);

/** Pelajaran dengan jawaban benar paling sedikit bulan ini, dari yang sudah cukup dijawab. */
export function weakest(r: Report) {
  const known = r.subjects.flatMap((s) => (s.now === null || s.answered < MIN_MARK ? [] : [{ ...s, now: s.now }]));
  return known.length ? known.reduce((a, b) => (b.now < a.now ? b : a)) : null;
}
/** Pelajaran yang paling banyak naik dibanding bulan lalu. */
export function riser(r: Report) {
  const up = r.subjects.flatMap((s) => (s.now === null || s.before === null || s.answered < MIN_MARK || s.now <= s.before ? [] : [{ ...s, gain: s.now - s.before }]));
  return up.length ? up.reduce((a, b) => (b.gain > a.gain ? b : a)) : null;
}
