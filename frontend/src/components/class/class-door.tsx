"use client";

/** Isi /grammar, /kanji, /vocabulary, /practice/reading, dan /practice/choukai: hanya mengarahkan, tanpa tampilan sendiri (docs/160). */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useVisitor } from "@/components/portal/student-session";
import { Spinner } from "@/components/ui/spinner";
import { doorTarget, isClassDoor } from "@/lib/class-doors";
import { useI18n } from "@/lib/i18n/auth-i18n";

function Door() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const visitor = useVisitor();
  useEffect(() => {
    if (visitor && isClassDoor(pathname)) router.replace(doorTarget(pathname, visitor, query));
  }, [visitor, pathname, query, router]);
  return (
    <div className="flex h-64 items-center justify-center gap-2 text-sm" role="status" data-testid="class-door">
      <Spinner /> {t("nav.loadingSession")}
    </div>
  );
}

export function ClassDoor() {
  return (
    <Suspense fallback={null}>
      <Door />
    </Suspense>
  );
}
