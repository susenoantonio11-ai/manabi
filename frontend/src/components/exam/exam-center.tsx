"use client";

/**
 * Halaman utama Smart Exam Room (/exam). Tamu melihat halaman promosi (docs/156). Siswa, dan tamu yang datang dari tautan ke satu
 * ujian, melihat kartu ujian, lembar jawaban, dan tujuannya dulu (docs/120), lalu bagian promosinya.
 */
import Link from "next/link";
import { useState } from "react";
import { ClassBackButton } from "@/components/layout/page-back";
import { fill } from "@/components/course/jlpt-text";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import { Skeleton } from "@/components/ui/skeleton";
import { PROGRAM_CRUMB, PROGRAMS_HREF } from "@/lib/course-labels";
import { examSamplesHref, sessionHref, SMART_EXAM_ROOM, type ExamType } from "@/lib/exam-room";
import { useAuth } from "@/components/auth/auth-provider";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import type { Category } from "@/lib/schemas";
import { EXAM_CENTER_TEXT, type ExamCenterText } from "./exam-center-text";
import { PAPERS } from "./exam-format";
import { ExamGoal } from "./exam-goal";
import { ExamSheet } from "./exam-sheet";
import { ExamPicker, TICKET_TYPE, type Opened, type Ticket } from "./exam-ticket";
import { ExamPromo } from "./promo/exam-promo";
import { savedRulesOf, storeRules } from "./setup/use-setup";
import { ringBell } from "./school-bell";
import { useExamSettings, type RoomData, type useExamAccess } from "./use-exam";
import "@/components/course/course-hub.css";
import "./exam-center.css";

type Props = { asked: { type: ExamType | "prep" | null; level: number | null; category: Category | null; exam: "jft" | null; open: Opened }; access: ReturnType<typeof useExamAccess>; data: RoomData };

export function ExamCenter({ asked, access, data }: Props) {
  const { locale } = useI18n();
  const { status } = useAuth();
  useWidePage();
  const T = EXAM_CENTER_TEXT[locale];
  const [settings] = useExamSettings();
  const [patch, setPatch] = useState<Partial<Ticket>>({});
  // Pilihan awal dari alamat, lalu dari pengaturan ujian di perangkat ini
  const ticket: Ticket = {
    act: "sim", exam: "jlpt", level: asked.level ?? settings.level, target: 2, length: settings.scale, cat: asked.category ?? (asked.type ? null : "grammar"), size: 1, own: 20, amount: "20",
    ...TICKET_TYPE[asked.type ?? settings.type],
    ...(asked.exam && { exam: asked.exam }),
    ...patch,
  };
  const set = (p: Partial<Ticket>) => setPatch((x) => ({ ...x, ...p }));
  /** Satu kertas saja: kertas lain dimatikan di pengaturan yang tersimpan, jadi terlihat di kartu dan di panelnya. */
  const storePart = (level: number, section: string) =>
    storeRules("jlpt", `N${level}`, { ...savedRulesOf("jlpt")?.rules, source: "auto", packages: [], resume: null, off: PAPERS[level].map((x) => x.section).filter((x) => x !== section) });
  const trainPart = (level: number, section: string | null) => {
    if (section) storePart(level, section);
    set({ act: "sim", length: "full", ...(section ? { exam: "jlpt", level } : { exam: "jft" }) });
  };
  // Tautan ke satu ujian (dari beranda, JLPT, JFT, atau empat kartunya) tetap membuka kartunya, juga untuk tamu
  const linked = Object.values(asked).some(Boolean);
  const guest = !linked && status !== "loading" && !access.signedIn;

  return (
    <div data-testid="exam-room">
      <div className="mcl-crumbs">
        <ClassBackButton fallback={PROGRAMS_HREF} />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{SMART_EXAM_ROOM}</strong>
        </nav>
      </div>
      {!linked && status === "loading" ? (
        <Skeleton className="h-screen w-full" />
      ) : (
        <>
          {!guest && (
            <div className="jh ec lp-wrap exm-in">
              <h1 className="sr-only">{SMART_EXAM_ROOM}</h1>
              <Unfinished T={T} access={access} data={data} />
              <ExamPicker T={T} ticket={ticket} set={set} ring={ringBell} sessions={data.sessions} opened={asked.open} />
              <ExamSheet T={T} data={data} signedIn={access.access} />
              <ExamGoal T={T} ticket={ticket} planner={data.planner} />
            </div>
          )}
          <ExamPromo T={T} locale={locale} guest={guest} trainPart={trainPart} storePart={storePart} />
        </>
      )}
    </div>
  );
}

function Unfinished({ T, access, data }: { T: ExamCenterText } & Pick<Props, "access" | "data">) {
  const open = data.sessions?.find((s) => s.status === "in_progress");
  return (
    <div className="ec-strip">
      {open ? (
        <p data-testid="exam-open">
          <b>{T.unfinished}</b> {fill(T.unfinishedBody, { title: localizeTitle(open.title), a: open.answered, b: open.total_questions })} <Link href={sessionHref(open)}>{T.resume}</Link>
        </p>
      ) : access.access ? (
        <p>{data.sessions && T.noneOpen}</p>
      ) : (
        <p>
          {!access.loading && (
            <>
              {T.guest} <Link href={access.gateHref}>{T.signIn}</Link>
            </>
          )}
        </p>
      )}
      <nav aria-label={T.tools}>
        <Link href="/exam?tab=results" data-testid="exam-tab-results">
          {T.history}
        </Link>
        <Link href={examSamplesHref()} data-testid="exam-tab-samples">
          {T.samplesTab}
        </Link>
        <Link href="/analytics" data-testid="exam-tab-analytics">
          {T.analytics}
        </Link>
        <Link href="/exam?tab=settings" data-testid="exam-tab-settings">
          {T.settings}
        </Link>
      </nav>
    </div>
  );
}
