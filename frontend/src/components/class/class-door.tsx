"use client";

/** Isi /grammar, /kanji, /vocabulary, /practice/reading, dan /practice/choukai: mengarahkan pengunjungnya (docs/160). children = halaman penjelasan programnya (docs/164). */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { useVisitor } from "@/components/portal/student-session";
import { Spinner } from "@/components/ui/spinner";
import { doorTarget, isClassDoor } from "@/lib/class-doors";
import { useI18n } from "@/lib/i18n/auth-i18n";

function Door({ children }: { children?: ReactNode }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const visitor = useVisitor();
  // Selama akunnya dimuat dihitung sebagai siswa: halaman penjelasan yang tampil untuk semua orang tidak perlu menunggu
  const target = isClassDoor(pathname) ? doorTarget(pathname, visitor ?? "student", query) : undefined;
  useEffect(() => {
    if (visitor && target) router.replace(target);
  }, [visitor, target, router]);
  if (target === null) return children;
  return (
    <div className="flex h-64 items-center justify-center gap-2 text-sm" role="status" data-testid="class-door">
      <Spinner /> {t("nav.loadingSession")}
    </div>
  );
}

export function ClassDoor({ children }: { children?: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Door>{children}</Door>
    </Suspense>
  );
}
