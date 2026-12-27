"use client";

/**
 * Halaman utama Smart Exam Room (/exam), docs/158. Pengingat hari ujian ada di paling atas untuk semua orang. Tamu melihat halaman promosi beserta analitik bank soal. Setelah masuk
 * hanya ada kartu ujian, lembar jawaban, dan tujuan (docs/120), tanpa promosi. Tamu dari tautan ke satu ujian melihat keduanya.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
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
import { ExamGoal } from "./exam-goal";
import { ExamReminder, useExamDate } from "./exam-reminder";
import { ExamSheet } from "./exam-sheet";
import { ExamPicker, TICKET_TYPE, type Opened, type Ticket } from "./exam-ticket";
import { ExamPromo } from "./promo/exam-promo";
import { EXAM_PROMO_TEXT } from "./promo/exam-promo-text";
import { StockSettings } from "./promo/exam-stock";
import { ringBell } from "./school-bell";
import { useExamSettings, type RoomData, type useExamAccess } from "./use-exam";
import "@/components/course/course-hub.css";
import "./exam-center.css";

type Props = { asked: { type: ExamType | "prep" | null; level: number | null; category: Category | null; exam: "jft" | null; open: Opened }; access: ReturnType<typeof useExamAccess>; data: RoomData };

export function ExamCenter({ asked, access, data }: Props) {
  const { locale } = useI18n();
  const { status, user } = useAuth();
  useWidePage();
  const T = EXAM_CENTER_TEXT[locale];
  const [settings] = useExamSettings();
  const date = useExamDate(data.planner);
  const [patch, setPatch] = useState<Partial<Ticket>>({});
  // Pilihan awal dari alamat, lalu dari pengaturan ujian di perangkat ini
  const ticket: Ticket = {
    act: "sim", exam: "jlpt", level: asked.level ?? settings.level, target: 2, length: settings.scale, cat: asked.category ?? (asked.type ? null : "grammar"), size: 1, own: 20, amount: "20",
    ...TICKET_TYPE[asked.type ?? settings.type],
    ...(asked.exam && { exam: asked.exam }),
    ...patch,
  };
  const set = (p: Partial<Ticket>) => setPatch((x) => ({ ...x, ...p }));
  // Tautan ke satu ujian (dari beranda, JLPT, JFT, atau empat kartunya) tetap membuka kartunya, juga untuk tamu
  const linked = Object.values(asked).some(Boolean);
  const guest = !linked && status !== "loading" && !access.signedIn;

  // Kartunya baru ada setelah akun dibaca, jadi tautan #pilih diantar ke sana begitu siap
  const ready = linked || status !== "loading";
  useEffect(() => {
    if (ready && !linked && location.hash === "#pilih") document.getElementById("pilih")?.scrollIntoView();
  }, [ready, linked]);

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
      {!ready ? (
        <Skeleton className="h-screen w-full" />
      ) : (
        <>
          <ExamReminder T={T} date={date} />
          {!guest && (
            <>
              {access.signedIn && <h1 className="sr-only">{SMART_EXAM_ROOM}</h1>}
              <Unfinished T={T} access={access} data={data} />
              <ExamPicker T={T} ticket={ticket} set={set} ring={ringBell} sessions={data.sessions} opened={asked.open} />
              <ExamSheet T={T} data={data} signedIn={access.access} />
              <ExamGoal T={T} ticket={ticket} planner={data.planner} date={date} />
              {user?.role === "admin" && <StockSettings X={EXAM_PROMO_TEXT[locale]} />}
            </>
          )}
          {status !== "loading" && !access.signedIn && <ExamPromo T={T} locale={locale} rooms={guest} />}
        </>
      )}
    </div>
  );
}

function Unfinished({ T, access, data }: { T: ExamCenterText } & Pick<Props, "access" | "data">) {
  const open = data.sessions?.find((s) => s.status === "in_progress");
  return (
    <div className="ec ec-strip lp-wrap">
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
        <Link href="/exam?tab=settings" data-testid="exam-tab-settings">
          {T.settings}
        </Link>
      </nav>
    </div>
  );
}
