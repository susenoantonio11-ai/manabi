"use client";

/** Isi /grammar, /kanji, /vocabulary, /practice/reading, dan /practice/choukai: hanya mengarahkan, tanpa tampilan sendiri (docs/160). */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useStudent } from "@/components/portal/student-session";
import { Spinner } from "@/components/ui/spinner";
import { doorTarget, isClassDoor } from "@/lib/class-doors";
import { useI18n } from "@/lib/i18n/auth-i18n";

function Door() {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const { status: auth } = useAuth();
  const { status, loading, access } = useStudent();
  const ready = auth === "anonymous" || (auth === "authenticated" && !loading);
  // Siswa yang belum masuk dengan ID Siswa tetap diarahkan ke ruangnya, di sana ada tombol masuknya. Begitu juga bila datanya gagal dimuat.
  const student = auth === "authenticated" && (access || !status || (status.enrolled && !(status.signed_in && !status.has_active_enrollment)));
  useEffect(() => {
    if (ready && isClassDoor(pathname)) router.replace(doorTarget(pathname, student ? "student" : "other", query));
  }, [ready, student, pathname, query, router]);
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
