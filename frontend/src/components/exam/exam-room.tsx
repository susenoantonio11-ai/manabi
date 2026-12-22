"use client";

/**
 * Smart Exam Room (/exam), halaman Exam Simulation (mockup dan kit user 2026-12-22, docs/71). Menggantikan Exam Class dan
 * Mock Exam Center lama. Terbuka untuk tamu seperti landing page; memulai ujian tetap butuh login dan program aktif.
 * Tab: Dashboard, Exam List, Mock Exam (persiapan 4 jenis ujian), Question Bank (admin), Exam Results, Analytics, Exam Settings.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChartColumn, ChartPie, ClipboardCheck, Database, LayoutGrid, List, Settings, Target, type LucideIcon } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { StudentGateNotice } from "@/components/portal/student-gate";
import { Skeleton } from "@/components/ui/skeleton";
import { parseExamRoom, SMART_EXAM_ROOM, SMART_EXAM_ROOM_JA, type ExamTab } from "@/lib/exam-room";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { QUESTION_BANK_HOME } from "@/lib/question-links";
import { ExamDashboard } from "./exam-dashboard";
import { ExamList } from "./exam-list";
import { ExamResults } from "./exam-results";
import { ExamSettingsPanel } from "./exam-settings";
import { ExamSetup } from "./exam-setup";
import { useExamAccess, useRoomData } from "./use-exam";
import "./exam-room.css";

type NavItem = { key: string; icon: LucideIcon; tab?: ExamTab; href?: string; admin?: boolean };
const NAV: NavItem[] = [
  { key: "dashboard", icon: LayoutGrid, tab: "dashboard" },
  { key: "list", icon: List, tab: "list" },
  { key: "mock", icon: Target, tab: "mock" },
  { key: "bank", icon: Database, href: QUESTION_BANK_HOME, admin: true },
  { key: "results", icon: ChartColumn, tab: "results" },
  { key: "analytics", icon: ChartPie, href: "/analytics" },
  { key: "settings", icon: Settings, tab: "settings" },
];

export function ExamRoom() {
  const { t } = useI18n();
  const { user } = useAuth();
  const params = useSearchParams();
  const { tab, type, level, category } = parseExamRoom(new URLSearchParams(params.toString()));
  const access = useExamAccess();
  const data = useRoomData(access.access);

  return (
    <div className="mcl-scope exr" data-testid="exam-room">
      <header className="exr-heading">
        <ClipboardCheck className="exr-heading__icon" aria-hidden />
        <div>
          <h1>{SMART_EXAM_ROOM}</h1>
          <p lang="ja">{SMART_EXAM_ROOM_JA}</p>
        </div>
        <p className="exr-heading__desc">{t("examRoom.desc")}</p>
      </header>

      <nav className="exr-nav" aria-label={t("examRoom.navAria")}>
        {NAV.filter((n) => !n.admin || user?.role === "admin").map((n) => {
          const on = n.tab === tab;
          return (
            <Link
              key={n.key}
              href={n.href ?? (n.tab === "dashboard" ? "/exam" : `/exam?tab=${n.tab}`)}
              scroll={false}
              className={on ? "is-on" : undefined}
              aria-current={on ? "page" : undefined}
              data-testid={`exam-tab-${n.key}`}
            >
              <n.icon aria-hidden /> {t(`examRoom.nav.${n.key}` as I18nKey)}
            </Link>
          );
        })}
      </nav>

      {tab === "dashboard" ? (
        <ExamDashboard access={access} data={data} />
      ) : access.loading ? (
        <Skeleton className="h-96 w-full" />
      ) : !access.access ? (
        <StudentGateNotice />
      ) : tab === "list" ? (
        <ExamList />
      ) : tab === "mock" ? (
        <ExamSetup key={`${type}|${level}|${category}`} type={type} level={level} category={category} data={data} />
      ) : tab === "results" ? (
        <ExamResults data={data} />
      ) : (
        <ExamSettingsPanel />
      )}
    </div>
  );
}
