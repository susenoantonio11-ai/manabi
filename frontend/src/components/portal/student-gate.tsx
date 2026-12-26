"use client";

import Link from "next/link";
import { IdCard, Layers, Lock } from "lucide-react";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { usePathname } from "next/navigation";
import { studentLoginHref } from "@/lib/student-login";
import { useStudent } from "./student-session";

/**
 * Pengganti halaman fitur belajar bila akses siswa belum ada. Dua kasus (backend: 403 student_login_required
 * atau enrollment_required): belum login Student ID -> ke /login?student=1 (Student Portal lama dihapus, user 2026-12-21); sudah login Student ID tetapi tidak
 * punya enrollment aktif, atau akun belum punya Student ID sama sekali -> ke daftar program di beranda.
 */
export function StudentGateNotice() {
  const { t } = useI18n();
  const { status } = useStudent();
  const path = usePathname();
  const needsProgram = !!status && (!status.enrolled || (status.signed_in && !status.has_active_enrollment));
  return (
    <section className="sp-gate" role="status" data-testid="student-gate">
      <span className="sp-gate-icon" aria-hidden>
        <Lock className="size-7" />
      </span>
      <h1 className="sp-gate-title">{t(needsProgram ? "portal.gate.programTitle" : "portal.gate.title")}</h1>
      <p className="sp-gate-body">{t(needsProgram ? "portal.gate.programBody" : "portal.gate.body")}</p>
      {needsProgram ? (
        <Link href={PROGRAMS_HREF} className="sp-gate-cta" data-testid="student-gate-cta">
          <Layers className="size-5" aria-hidden /> {t("portal.gate.programCta")}
        </Link>
      ) : (
        <Link href={studentLoginHref(path)} className="sp-gate-cta" data-testid="student-gate-cta">
          <IdCard className="size-5" aria-hidden /> {t("portal.gate.cta")}
        </Link>
      )}
    </section>
  );
}
