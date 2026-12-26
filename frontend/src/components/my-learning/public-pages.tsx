"use client";

/** Halaman pemeriksaan keaslian, dibuka dari kode QR di rapor dan sertifikat. Bisa dibuka tanpa masuk (docs/136). */
import { BadgeCheck, Printer } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { certificateSchema, formatDay, publicReportSchema } from "@/lib/my-learning";
import type { z } from "zod";
import { CertificateSheets } from "./certificate-sheets";
import { usePrint } from "./print";
import { ReportBack, ReportFront } from "./report-sheets";
import { MY_LEARNING_TEXT, type MyLearningText } from "./text";
import "@/components/course/course-hub.css";
import "./my-learning.css";

function usePublic<T>(path: string, schema: z.ZodType<T>) {
  const [got, setGot] = useState<{ path: string; data: T | null }>();
  useEffect(() => {
    let alive = true;
    api(path, schema)
      .catch(() => null)
      .then((data) => alive && setGot({ path, data }));
    return () => {
      alive = false;
    };
  }, [path, schema]);
  return got?.path === path ? got.data : undefined;
}

function Frame({ T, state, texts, children }: { T: MyLearningText; state: "loading" | "none" | "ok"; texts: string[]; children?: ReactNode }) {
  return (
    <div className="jh ml ml-public" data-testid="public-paper" data-state={state}>
      {state === "loading" ? (
        <p className="ml-wait" role="status">
          <Spinner />
        </p>
      ) : (
        <header>
          <h1 className="jh-serif jh-h2">
            {state === "ok" && <BadgeCheck aria-hidden />}
            {texts[0]}
          </h1>
          <p>{texts[1]}</p>
        </header>
      )}
      {children}
      {state !== "loading" && (
        <Link href="/" className="ml-btn">
          {T.public.home}
        </Link>
      )}
    </div>
  );
}

export function PublicReport({ code, month }: { code: string; month: string | null }) {
  const { locale } = useI18n();
  const T = MY_LEARNING_TEXT[locale];
  const [picked, setPicked] = useState(month);
  const data = usePublic(`/verify/reports/${encodeURIComponent(code)}${picked ? `?month=${encodeURIComponent(picked)}` : ""}`, publicReportSchema);
  const props = data && { report: data.report, lang: locale, share: { code, qr: data.qr } };
  const sheets = () =>
    props && (
      <>
        <ReportFront {...props} />
        <ReportBack {...props} />
      </>
    );
  const { print, printing, sheet } = usePrint(sheets, `${T.nav.report} ${data?.report.student.name ?? ""}`);
  return (
    <Frame T={T} state={data === undefined ? "loading" : data ? "ok" : "none"} texts={data ? T.public.report : T.public.reportNone}>
      {data && (
        <>
          <div className="ml-public-bar">
            <label>
              {T.report.month}
              <select value={data.report.month} onChange={(e) => setPicked(e.target.value)}>
                {data.months.map((m) => (
                  <option key={m} value={m}>
                    {formatDay(m, INTL_LOCALE[locale], { month: "long", year: "numeric" })}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="ml-btn is-red" onClick={print} disabled={printing}>
              <Printer aria-hidden /> {T.report.pdf}
            </button>
          </div>
          <div className="ml-public-sheets is-two">{sheets()}</div>
          {sheet}
        </>
      )}
    </Frame>
  );
}

export function PublicCertificate({ code }: { code: string }) {
  const { locale } = useI18n();
  const T = MY_LEARNING_TEXT[locale];
  const data = usePublic(`/verify/certificates/${encodeURIComponent(code)}`, certificateSchema);
  const sheets = () => data && <CertificateSheets certificate={data} locale={locale} />;
  const { print, printing, sheet } = usePrint(sheets, `${T.prog.cert} ${data?.content.name ?? ""}`);
  const [title, body] = T.public.cert;
  return (
    <Frame T={T} state={data === undefined ? "loading" : data ? "ok" : "none"} texts={data ? [title, fill(body, { n: data.number, d: formatDay(data.issued_on, INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" }) })] : T.public.certNone}>
      {data && (
        <>
          <div className="ml-public-bar">
            <button type="button" className="ml-btn is-red" onClick={print} disabled={printing}>
              <Printer aria-hidden /> {T.prog.pdf}
            </button>
          </div>
          <div className="ml-public-sheets">{sheets()}</div>
          {sheet}
        </>
      )}
    </Frame>
  );
}
