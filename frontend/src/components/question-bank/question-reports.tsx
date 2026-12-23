"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, CircleAlert } from "lucide-react";
import { api } from "@/lib/api";
import { INTL_LOCALE, useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { questionReportSchema, type QuestionReport } from "@/lib/practice-schemas";
import { adminQuestionPath } from "@/lib/question-links";

/** Laporan soal dari siswa di ruang simulasi (docs/76). Tidak tampil bila tidak ada laporan terbuka. */
export function QuestionReports() {
  const { t, locale } = useI18n();
  const [reports, setReports] = useState<QuestionReport[]>([]);
  useEffect(() => {
    let alive = true;
    api("/question-bank/reports", questionReportSchema.array())
      .then((r) => alive && setReports(r))
      .catch(() => alive && toast.error(t("jlptSim.reportsError")));
    return () => {
      alive = false;
    };
  }, [t]);
  if (!reports.length) return null;
  const date = new Intl.DateTimeFormat(INTL_LOCALE[locale], { dateStyle: "medium", timeStyle: "short" });

  async function resolve(id: string) {
    try {
      await api(`/question-bank/reports/${id}/resolve`, null, { method: "POST" });
      setReports((all) => all.filter((r) => r.id !== id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("jlptSim.reportError"));
    }
  }
  return (
    <section className="cs-card mb-4 p-4" aria-labelledby="qb-reports" data-testid="question-reports">
      <h2 id="qb-reports" className="mb-2 flex items-center gap-2 font-bold">
        <CircleAlert className="size-5" aria-hidden /> {t("jlptSim.reports", { n: reports.length })}
      </h2>
      <ul className="max-h-80 divide-y overflow-y-auto text-sm">
        {reports.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
            <div className="min-w-0 flex-1">
              <Link href={adminQuestionPath(r.question_id)} className="font-semibold underline underline-offset-2">
                {r.code}
              </Link>{" "}
              · {t(`jlptSim.reason_${r.reason}` as I18nKey)} · {date.format(new Date(r.created_at))}
              <p lang="ja" className="truncate">
                {r.stem_ja}
              </p>
              {r.note && <p className="whitespace-pre-wrap">{r.note}</p>}
            </div>
            <button type="button" className="cs-ghost" onClick={() => void resolve(r.id)} data-testid="report-resolve">
              <Check className="size-4" aria-hidden /> {t("jlptSim.reportResolve")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
