"use client";

/**
 * My Learning (docs/136, diminta user 2026-12-26): rapor paling atas, lalu absensi, rencana hari ini, buku catatan (docs/184), program dengan sertifikatnya, dan
 * analisis belajar. Satu halaman untuk semua program, semua angkanya dari catatan belajar siswa.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ClassBackButton } from "@/components/layout/page-back";
import { SourceLink } from "@/components/sources/source-link";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { myLearningSchema, reportSchema, type MyLearningData, type Report } from "@/lib/my-learning";
import { AttendancePanel, useAttendance } from "./attendance-panel";
import { Notebook } from "./notebook";
import { ProgramList } from "./program-list";
import { ReportPanel } from "./report-panel";
import { ExamRoad, Misses, Review, Shelf, Skills, StampCard, Today } from "./sections";
import { MY_LEARNING_TEXT } from "./text";
import "@/components/course/course-hub.css";
import "@/components/class/classroom.css";
import "./my-learning.css";

export function MyLearningPage() {
  const { locale } = useI18n();
  const T = MY_LEARNING_TEXT[locale];
  const [data, setData] = useState<MyLearningData | null>();
  const [turn, setTurn] = useState(0);
  const [other, setOther] = useState<Report | null>(null); // rapor bulan lain
  const [busy, setBusy] = useState(false);
  const student = useSearchParams().has("siswa"); // dari ruang kendali, docs/172
  // Rapor dan absensi berupa panel yang baru terbuka setelah diklik, atau lewat tautan #rapor dan #absensi
  const [asked] = useState(() => (typeof window === "undefined" ? "" : window.location.hash));
  const [paper, setPaper] = useState(asked === "#rapor");
  const [book, setBook] = useState(asked === "#absensi" || student);
  const attendance = useAttendance(null, turn);

  useEffect(() => {
    let alive = true;
    api("/my-learning", myLearningSchema)
      .catch(() => null)
      .then((x) => alive && setData(x));
    return () => {
      alive = false;
    };
  }, [turn]);

  // Halaman baru tersusun setelah datanya ada, jadi tautan #absensi digulir sesudahnya
  const ready = !!data;
  useEffect(() => {
    if (ready && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [ready]);

  // Menu My Learning di header juga menuju halaman ini, jadi klik tautannya didengar di seluruh halaman
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const href = e.target instanceof Element ? e.target.closest("a")?.getAttribute("href") : null;
      if (href?.endsWith("#rapor")) setPaper(true);
      if (href?.endsWith("#absensi")) setBook(true);
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, []);

  const retry = () => {
    setData(undefined);
    setTurn((n) => n + 1);
  };
  const month = async (m: string) => {
    if (!data) return;
    if (m === data.report.month) return setOther(null);
    setBusy(true);
    try {
      setOther(await api(`/my-learning/report?month=${m}`, reportSchema));
    } catch {
      setOther(null);
    } finally {
      setBusy(false);
    }
  };
  const nav = [
    ["rapor", T.nav.report],
    ["absensi", T.nav.attendance],
    ["hari-ini", T.nav.today],
    ["catatan", T.nav.notes],
    ["program", T.nav.programs],
    ["kemampuan", T.nav.skills],
    ["kelemahan", T.nav.misses],
    ["mulai-lupa", T.nav.review],
    ["ujian", T.nav.exam],
    ["rak", T.nav.shelf],
  ];
  const report = other ?? data?.report;
  // Hari ini menurut server, sama dengan akhir rapor bulan berjalan
  const today = data?.report.ends_on ?? "";
  const base = { T, locale };
  return (
    <div className="jh mcl-scope ml" data-testid="my-learning">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/">MANABI</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">My Learning</strong>
        </nav>
      </div>
      <header className="ml-head">
        <h1 className="jh-serif">My Learning</h1>
        <p lang="ja">マイラーニング</p>
      </header>
      {data && report ? (
        <>
          <nav className="ml-nav" aria-label="My Learning">
            {nav.map(([id, label]) => (
              <a key={id} href={`#${id}`}>
                {label}
              </a>
            ))}
          </nav>
          <ReportPanel {...base} open={paper} onOpen={setPaper} report={report} months={data.months} busy={busy} share={data.share} onMonth={(m) => void month(m)} onShare={(share) => setData({ ...data, share })} />
          <AttendancePanel {...base} mine={attendance} month={data.report.attendance.month} open={book} onOpen={setBook} onRetry={() => setTurn((n) => n + 1)} />
          <Today {...base} data={data} today={today} />
          <Notebook {...base} />
          <ProgramList
            {...base}
            programs={data.programs}
            student={data.report.student}
            today={today}
            onIssued={(id, certificate) => setData({ ...data, programs: data.programs.map((p) => (p.enrollment_id === id ? { ...p, certificate } : p)) })}
          />
          <Skills {...base} data={data} />
          <Misses {...base} data={data} />
          <StampCard key={report.month} {...base} report={report} attendance={attendance} today={today} />
          <Review {...base} data={data} />
          <ExamRoad {...base} data={data} today={today} />
          <Shelf {...base} data={data} />
          <p className="ml-note is-end">
            {T.sources} <SourceLink />
          </p>
        </>
      ) : data === null ? (
        <div className="ml-empty" role="alert">
          <p>{T.failed}</p>
          <button type="button" className="ml-btn" onClick={retry}>
            {T.retry}
          </button>
        </div>
      ) : (
        <p className="ml-wait" role="status">
          <Spinner /> {T.loading}
        </p>
      )}
    </div>
  );
}
