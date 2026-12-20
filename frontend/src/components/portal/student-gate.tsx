"use client";

import Link from "next/link";
import { IdCard, Lock } from "lucide-react";
import { useI18n } from "@/lib/i18n/auth-i18n";

/** Pengganti halaman fitur belajar bila akun belum login Student Portal. */
export function StudentGateNotice() {
  const { t } = useI18n();
  return (
    <section className="sp-gate" role="status" data-testid="student-gate">
      <span className="sp-gate-icon" aria-hidden>
        <Lock className="size-7" />
      </span>
      <h1 className="sp-gate-title">{t("portal.gate.title")}</h1>
      <p className="sp-gate-body">{t("portal.gate.body")}</p>
      <Link href="/student-portal" className="sp-gate-cta" data-testid="student-gate-cta">
        <IdCard className="size-5" aria-hidden /> {t("portal.gate.cta")}
      </Link>
    </section>
  );
}
