"use client";

import Link from "next/link";
import { ArrowRight, ChartColumn } from "lucide-react";
import { useState } from "react";
import { EXAM_TYPES, isFinished, scorePct, sessionHref, sessionScore, sessionType, type ExamType } from "@/lib/exam-room";
import { INTL_LOCALE, useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import { CardTitle, Verdict } from "./exam-dashboard";
import { Choices } from "./exam-setup";
import type { RoomData } from "./use-exam";

export function ExamResults({ data }: { data: RoomData }) {
  const { t, locale } = useI18n();
  const [type, setType] = useState<ExamType | "all">("all");
  const label = (x: ExamType | "all") => t((x === "all" ? "examRoom.all" : `examRoom.types.${x}`) as I18nKey);
  const rows = data.sessions?.filter((s) => type === "all" || sessionType(s) === type) ?? [];
  const done = rows.filter(isFinished);
  const scores = done.map(scorePct).filter((x): x is number => x !== null);
  const verdicts = (v: string) => done.filter((s) => s.estimated_result?.verdict === v).length;
  const stats: [string, string | number][] = [
    [t("examRoom.completed"), done.length],
    [t("mock.statPass"), verdicts("pass")],
    [t("mock.statFail"), verdicts("fail")],
    [t("mock.statAvg"), scores.length ? `${Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)}%` : "-"],
  ];
  return (
    <section className="mcl-card exr-card" aria-labelledby="exam-results" data-testid="exam-results">
      <CardTitle id="exam-results" icon={ChartColumn} sub={t("mock.estimateNote")}>
        {t("examRoom.nav.results")}
      </CardTitle>
      <Choices label={t("examRoom.type")} options={["all", ...EXAM_TYPES] as const} value={type} onPick={setType} text={label} testId="results-type" />
      {data.sessions === undefined ? (
        <div className="exr-skel" aria-busy />
      ) : data.sessions === null ? (
        <p className="exr-empty">
          {t("mock.histError")}{" "}
          <button type="button" className="underline" onClick={data.reload}>
            {t("mock.retry")}
          </button>
        </p>
      ) : (
        <>
          <dl className="exr-stats">
            {stats.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {!rows.length ? (
            <p className="exr-empty" data-testid="results-empty">
              {t("examRoom.lastEmpty")}
            </p>
          ) : (
            <div className="exr-scroll">
              <table className="exr-table is-roomy">
                <thead>
                  <tr>
                    <th>{t("examRoom.exam")}</th>
                    <th className="is-wide">{t("examRoom.type")}</th>
                    <th>{t("mock.colDate")}</th>
                    <th className="is-num">{t("mock.colScore")}</th>
                    <th>{t("mock.colStatus")}</th>
                    <th>
                      <span className="sr-only">{t("mock.colAction")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s) => {
                    const score = sessionScore(s);
                    return (
                      <tr key={s.id} data-testid="result-row">
                        <td>
                          <Link href={sessionHref(s)}>
                            <b>{localizeTitle(s.title)}</b>
                          </Link>
                        </td>
                        <td className="is-wide">{label(sessionType(s) ?? "all")}</td>
                        <td>
                          {new Date(s.started_at).toLocaleString(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </td>
                        <td className="is-num is-nowrap">{score ? `${score.value} / ${score.max}` : t("mock.answeredOf", { a: s.answered, b: s.total_questions })}</td>
                        <td>
                          <Verdict s={s} />
                        </td>
                        <td>
                          <Link href={sessionHref(s)} className="exr-more">
                            <span className="exr-more__text">{t(s.status === "in_progress" ? "examRoom.continue" : "examRoom.viewResult")}</span> <ArrowRight aria-hidden />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
