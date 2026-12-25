"use client";

/**
 * Pembuka sesi latihan (/practice/start?mode=review|random|bookmark|learning&category=&level=&count=).
 * Menggantikan Learning Center lama (dihapus, user 2026-12-22) sebagai tujuan tautan "Mulai review" dari Jadwal Belajar,
 * Analitik, notifikasi, dan Smart Exam Room: sesi dibuat lewat POST /practice/sessions yang sama, lalu langsung dibuka.
 * Tidak ada soal yang cocok = pesan jujur, bukan sesi kosong.
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ListChecks, Loader2, RotateCcw } from "lucide-react";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { api, ApiError } from "@/lib/api";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { parsePracticeStart } from "@/lib/practice-links";
import { sessionSchema } from "@/lib/practice-schemas";

const k = (key: string) => key as I18nKey;

export function PracticeStart() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const query = params.toString();
  const { mode, categories, level, count } = parsePracticeStart(new URLSearchParams(query));
  const [failed, setFailed] = useState<"empty" | "error" | null>(null);

  const [attempt, setAttempt] = useState(0);

  // Satu sesi per alamat dan percobaan, juga saat React menjalankan effect dua kali (Strict Mode)
  const started = useRef<string | null>(null);
  useEffect(() => {
    const key = `${attempt}:${query}`;
    if (started.current === key) return;
    started.current = key;
    const p = parsePracticeStart(new URLSearchParams(query));
    api("/practice/sessions", sessionSchema, {
      method: "POST",
      body: { mode: p.mode, count: p.count, filters: { categories: p.categories, level: p.level } },
    })
      // replace: tombol kembali tidak membuat sesi baru lagi
      .then((s) => router.replace(`/practice/session/${s.id}`))
      .catch((e) => setFailed(e instanceof ApiError && e.code === "no_questions" ? "empty" : "error"));
  }, [query, attempt, router]);
  const retry = () => {
    setFailed(null);
    setAttempt((n) => n + 1);
  };

  const scope = [
    t(k(`practice.mode_${mode}`)),
    ...categories.map((c) => t(k(`practice.cat_${c}`))),
    level ? `N${level}` : null,
    t("practice.startCount", { n: count }),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mcl-scope dk-scope" data-testid="practice-start">
      <section className="dk-card grid justify-items-start gap-3" aria-live="polite" aria-busy={!failed}>
        <h1 className="flex items-center gap-2 text-xl font-bold">
          {failed ? <ListChecks className="size-5" aria-hidden /> : <Loader2 className="size-5 animate-spin" aria-hidden />}
          {t(k(failed === "empty" ? "practice.startEmptyTitle" : failed ? "practice.startError" : "practice.startPreparing"))}
        </h1>
        <p className="dk-muted">{scope}</p>
        {failed === "empty" && (
          <p data-testid="practice-start-empty">
            {t(k(mode === "review" || mode === "bookmark" ? `practice.startEmpty_${mode}` : "practice.startEmpty_other"))}
          </p>
        )}
        {failed && (
          <div className="mcl-actions">
            {failed === "error" && (
              <button type="button" className="mcl-outline-btn" onClick={retry}>
                <RotateCcw className="size-4" aria-hidden /> {t("practice.retry")}
              </button>
            )}
            <Link href={PROGRAMS_HREF} className="mcl-outline-btn">
              {t("practice.toCourse")} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
