import { z } from "zod";
import { isOpenPage } from "@/lib/class-doors";

export const studentSchema = z.object({
  student_id: z.string(),
  full_name: z.string(),
  target_level: z.string(),
  created_at: z.string(),
  last_login_at: z.string().nullable(),
});
export type Student = z.infer<typeof studentSchema>;

export const studentEmailSchema = z.object({ sent_to: z.string() });

/** GET /student-portal/me. access = boleh membuka fitur belajar (login Student Portal + enrollment aktif, atau admin). */
export const studentStatusSchema = z.object({
  enrolled: z.boolean(),
  signed_in: z.boolean(),
  has_active_enrollment: z.boolean().default(false),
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
  "/kanji",
  "/vocabulary",
  "/questions",
  "/mock-exam",
  "/my-learning",
  "/media",
  "/tutor",
];
/** Pintu kelas mengarahkan sendiri menurut akunnya (docs/160), dan halaman penjelasan program serta ruang kelasnya terbuka untuk umum (docs/163, docs/166). */
export const isStudentGatedPath = (path: string) =>
  !isOpenPage(path) && STUDENT_GATED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
