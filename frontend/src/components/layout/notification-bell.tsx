"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bell, CalendarClock, GraduationCap, RotateCcw } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import { daysBetween, milestoneFor } from "@/lib/jlpt-schemas";
import { plannerSchema, type Planner } from "@/lib/planner-schemas";

type Note = {
  id: string;
  href: string;
  title: string;
  sub?: string;
  kind: "plan" | "srs" | "exam";
};

/** Pengingat ujian JLPT pada jendela 30, 14, 7, 3, 1 hari dari tanggal ujian di Pengaturan atau Study Planner. */
function examNote(
  examDate: string | null | undefined,
  t: ReturnType<typeof useI18n>["t"],
): Note | null {
  if (!examDate) return null;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const days = daysBetween(today, examDate);
  const m = milestoneFor(days);
  if (!m) return null;
  return {
    id: `exam-${examDate}-${m}`,
    href: "/planner",
    title: t("nav.notifExam", { n: days }),
    sub: t("nav.notifExamSub", { n: m }),
    kind: "exam",
  };
}

/**
 * Lonceng notifikasi topbar. Isinya pengingat nyata dari Study Planner (GET /planner): sesi belajar hari ini
 * yang belum selesai dan kartu yang jatuh tempo untuk diulang. Tidak ada angka contoh; bila planner gagal
 * dimuat lonceng tetap tampil tanpa badge.
 */
export function NotificationBell() {
  const { t } = useI18n();
  const pathname = usePathname();
  const { user } = useAuth();
  const examDate = user?.settings?.target_exam_date;
  const [notes, setNotes] = useState<Note[] | null>(null);

  const load = useCallback(() => {
    api("/planner", plannerSchema)
      .then((p: Planner) => {
        const out: Note[] = p.today_items
          .filter((i) => !i.done)
          .map((i) => ({
            id: i.id,
            href: i.href || "/planner",
            title: localizeTitle(i.title),
            sub: `${i.start_at.slice(11, 16)} · ${t("nav.notifMinutes", { n: i.minutes })}`,
            kind: "plan" as const,
          }));
        if (p.srs_due > 0)
          out.push({
            id: "srs",
            href: "/practice/start?mode=review",
            title: t("nav.notifSrs", { n: p.srs_due }),
            kind: "srs",
          });
        const exam = examNote(examDate, t);
        if (exam) out.unshift(exam);
        setNotes(out);
      })
      .catch(() => {
        const exam = examNote(examDate, t);
        setNotes((n) => n ?? (exam ? [exam] : []));
      });
  }, [t, examDate]);

  // Muat ulang saat pindah halaman (mis. setelah menyelesaikan sesi) supaya badge tetap benar
  useEffect(() => {
    load();
  }, [load, pathname]);

  const count = notes?.length ?? 0;
  return (
    <DropdownMenu onOpenChange={(o) => o && load()}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="manabi-topbar-icon"
          aria-label={
            count ? t("nav.notifCount", { n: count }) : t("nav.notifications")
          }
          data-testid="topbar-notifications"
        >
          <Bell className="size-[19px]" strokeWidth={1.8} aria-hidden />
          {count > 0 && (
            <span className="manabi-topbar-badge" aria-hidden>
              {count > 9 ? "9+" : count}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel>{t("nav.notifications")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {count === 0 ? (
          <p className="text-muted-foreground px-2 py-3 text-sm">
            {t("nav.notifEmpty")}
          </p>
        ) : (
          notes!.map((n) => (
            <DropdownMenuItem key={n.id} asChild>
              <Link href={n.href} className="flex items-start gap-2.5">
                {n.kind === "srs" ? (
                  <RotateCcw
                    className="mt-0.5 size-4 shrink-0 text-[#d71920]"
                    aria-hidden
                  />
                ) : n.kind === "exam" ? (
                  <GraduationCap
                    className="mt-0.5 size-4 shrink-0 text-[#d71920]"
                    aria-hidden
                  />
                ) : (
                  <CalendarClock
                    className="mt-0.5 size-4 shrink-0 text-[#d71920]"
                    aria-hidden
                  />
                )}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {n.title}
                  </span>
                  {n.sub && (
                    <span className="text-muted-foreground block text-xs">
                      {n.sub}
                    </span>
                  )}
                </span>
              </Link>
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/planner" className="text-sm font-medium text-[#d71920]">
            {t("nav.notifOpenPlanner")}
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
