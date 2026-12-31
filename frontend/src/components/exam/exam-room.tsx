"use client";

/**
 * Smart Exam Room (/exam), menu Exam Simulation. Halaman utamanya virtual/virtual-room.tsx (docs/225) dan contoh soalnya
 * (?tab=samples) terbuka untuk tamu. Riwayat dan pengaturan ujian (?tab=results, ?tab=settings) hanya untuk siswa.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ClassBackButton } from "@/components/layout/page-back";
import { StudentGateNotice } from "@/components/portal/student-gate";
import { Skeleton } from "@/components/ui/skeleton";
import { parseExamRoom, SMART_EXAM_ROOM } from "@/lib/exam-room";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { VirtualRoom } from "./virtual/virtual-room";
import { EXAM_CENTER_TEXT } from "./exam-center-text";
import { ExamResults } from "./exam-results";
import { ExamSettingsPanel } from "./exam-settings";
import { ExamSamples } from "./exam-studio";
import { useExamAccess, useRoomData } from "./use-exam";
import "@/components/course/course-hub.css";
import "./exam-center.css";
import "./exam-room.css";

export function ExamRoom() {
  const { locale } = useI18n();
  const params = useSearchParams();
  const { tab, ...asked } = parseExamRoom(new URLSearchParams(params.toString()));
  const access = useExamAccess();
  const data = useRoomData(access.access);
  if (tab === "center") return <VirtualRoom key={JSON.stringify(asked)} asked={asked} access={access} data={data} />;

  const T = EXAM_CENTER_TEXT[locale];
  const name = { results: T.history, settings: T.settings, samples: T.samplesTab }[tab];
  return (
    <div className="mcl-scope exr" data-testid="exam-room">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/exam" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/exam">{SMART_EXAM_ROOM}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{name}</strong>
        </nav>
      </div>
      <h1>{name}</h1>
      {tab === "samples" ? <ExamSamples T={T} /> : access.loading ? <Skeleton className="h-96 w-full" /> : !access.access ? <StudentGateNotice /> : tab === "results" ? <ExamResults data={data} /> : <ExamSettingsPanel />}
    </div>
  );
}
