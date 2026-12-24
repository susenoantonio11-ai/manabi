"use client";

import { RefreshCw } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/auth-i18n";

const EVERY_MS = 2 * 60 * 1000;

/**
 * Tab yang dibiarkan terbuka tetap memakai versi lama walau situsnya sudah diperbarui (docs/93). Halaman tidak dimuat ulang
 * sendiri, supaya tulisan yang belum disimpan tidak hilang.
 */
export function UpdateNotice() {
  const { t } = useI18n();
  const path = usePathname();
  const [old, setOld] = useState(false);
  useEffect(() => {
    if (old || process.env.NODE_ENV !== "production") return;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/build.json", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { build?: string } | null) => d?.build && d.build !== process.env.BUILD_STAMP && setOld(true))
        .catch(() => undefined);
    };
    check();
    const id = window.setInterval(check, EVERY_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [old, path]);
  if (!old) return null;
  return (
    <div className="mnb-update" role="status" data-testid="update-notice">
      <p>{t("nav.updateReady")}</p>
      <button type="button" onClick={() => window.location.reload()}>
        <RefreshCw className="size-4" aria-hidden /> {t("nav.updateReload")}
      </button>
    </div>
  );
}
