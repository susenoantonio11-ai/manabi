"use client";

/** Laporan soal dari siswa di ruang ujian dan Ruang Belajar (docs/76, docs/179). Tidak tampil bila tidak ada laporan terbuka. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { INTL_LOCALE, useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { questionReportSchema, type QuestionReport } from "@/lib/practice-schemas";
import { adminQuestionPath } from "@/lib/question-links";
import { Head, Notice, message, type NoticeData } from "./parts";

export function ReportSection() {
  const { t, locale } = useI18n();
  const [reports, setReports] = useState<QuestionReport[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<NoticeData | null>(null);
  useEffect(() => {
    let alive = true;
    api("/question-bank/reports", questionReportSchema.array())
      .then((r) => alive && setReports(r))
      .catch(() => alive && setNote({ tone: "warn", text: t("jlptSim.reportsError") }));
    return () => {
      alive = false;
    };
  }, [t]);
  if (!reports.length && !note) return null;
  const date = new Intl.DateTimeFormat(INTL_LOCALE[locale], { dateStyle: "medium", timeStyle: "short" });

  async function resolve(id: string) {
    setBusy(id);
    setNote(null);
    try {
      await api(`/question-bank/reports/${id}/resolve`, null, { method: "POST" });
      setReports((all) => all.filter((r) => r.id !== id));
    } catch (e) {
      setNote({ tone: "warn", text: message(e, t("jlptSim.reportError")) });
    }
    setBusy(null);
  }
  return (
    <section id="laporan" className="t-sc" data-testid="question-reports">
      <Head title={t("jlptSim.reports", { n: reports.length })} />
      {note && <Notice {...note} />}
      <ul className="t-rows mnb-scroll">
        {reports.map((r) => (
          <li key={r.id}>
            <Link href={adminQuestionPath(r.question_id)}>
              <b lang="ja">{r.stem_ja}</b>
              <span>{[r.code, t(`jlptSim.reason_${r.reason}` as I18nKey), date.format(new Date(r.created_at))].filter(Boolean).join(", ")}</span>
              {r.note && <span>{r.note}</span>}
            </Link>
            <button type="button" className="t-kc" disabled={busy === r.id} onClick={() => void resolve(r.id)} data-testid="report-resolve">
              {t("jlptSim.reportResolve")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
