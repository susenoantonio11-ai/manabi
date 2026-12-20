import { z } from "zod";

export const studentSchema = z.object({
  student_id: z.string(),
  full_name: z.string(),
  target_level: z.string(),
  created_at: z.string(),
  last_login_at: z.string().nullable(),
});
export type Student = z.infer<typeof studentSchema>;

/** Respons daftar: email_to = alamat email (disamarkan) tujuan Student ID, null bila email pengirim belum diatur. */
export const enrolledSchema = studentSchema.extend({ email_to: z.string().nullable().optional() });
export type Enrolled = z.infer<typeof enrolledSchema>;
export const studentEmailSchema = z.object({ sent_to: z.string() });

/** GET /student-portal/me. access = boleh membuka fitur belajar (login Student Portal, atau admin). */
export const studentStatusSchema = z.object({
  enrolled: z.boolean(),
  signed_in: z.boolean(),
  access: z.boolean(),
  student: studentSchema.nullable(),
});
export type StudentStatus = z.infer<typeof studentStatusSchema>;

export const JLPT_TARGETS = ["N5", "N4", "N3", "N2", "N1"] as const;

/**
 * Route fitur belajar yang butuh login Student Portal (tiga jalur: Manabi Studio, Academic, Tsunagu).
 * Backend menolak API-nya dengan 403 student_login_required, jadi frontend menampilkan ajakan login
 * Student Portal, bukan halaman kosong. Admin selalu lolos.
 */
export const STUDENT_GATED_PREFIXES = [
  "/course",
  "/practice",
  "/cards",
  "/library",
  "/grammar",
  "/questions",
  "/exam",
  "/mock-exam",
  "/analytics",
  "/planner",
  "/media",
  "/resources/media-library",
  "/tutor",
];
export const isStudentGatedPath = (path: string) =>
  STUDENT_GATED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
