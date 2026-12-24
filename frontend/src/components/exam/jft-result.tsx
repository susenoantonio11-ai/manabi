"use client";

/** Catatan dan hasil simulasi JFT (docs/104). Hanya persentase benar: skor resmi 10 sampai 250 memakai penyetaraan. */
import { ChartColumn, Info } from "lucide-react";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import type { PracticeSession } from "@/lib/practice-schemas";
import { CardTitle } from "./exam-dashboard";

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export function JftNotes({ s }: { s: PracticeSession }) {
  const { t } = useI18n();
  const credits = strings(s.config.credits);
  return (
    <section className="mcl-card exr-card" aria-label={t("jftSim.rules")} data-testid="jft-notes">
      <p className="mcl-note">{t("jftSim.notOfficial")}</p>
      {credits.length > 0 && (
        <p className="mcl-note">
          <b>{t("jftSim.credits")}:</b> {credits.join(" · ")}
        </p>
      )}
    </section>
  );
}

export function JftResult({ s }: { s: PracticeSession }) {
  const { t } = useI18n();
  const est = s.estimated_result;
  if (s.status === "abandoned")
    return (
      <p className="exr-notice" role="status">
        <Info aria-hidden />
        <span>
          <b>{t("ses.ujian_ditinggalkan")}.</b> {t("ses.tidak_ada_hasil_penilaian_untuk")}
        </span>
      </p>
    );
  if (est?.exam_type !== "jft") return null;
  return (
    <div className="exr-stack" id="analisis" data-testid="jft-result">
      <p className="exr-notice" role="note">
        <Info aria-hidden />
        <span>
          <b>{t("jftSim.result")}</b> {t("jftSim.resultNote")}
        </span>
      </p>
      <section className="mcl-card exr-card sim-score" aria-labelledby="sim-score">
        <div className="sim-verdict">
          <strong data-testid="jft-percent">{est.percent}%</strong>
          <span>{t("jftSim.correctOf", { a: est.correct ?? 0, b: est.total ?? 0 })}</span>
        </div>
        <div>
          <CardTitle id="sim-score" icon={ChartColumn}>
            {t("jftSim.percent")}
          </CardTitle>
          <ul className="sim-bars">
            {est.sections.map((x) => (
              <li key={x.key ?? x.section}>
                <p>
                  <b>
                    {t(`examBooks.section.${x.key}` as I18nKey)} <span lang="ja">({x.section})</span>
                  </b>
                  <span>{x.tested ? `${x.percent}% · ${t("jftSim.correctOf", { a: x.correct, b: x.total })}` : t("jftSim.missing")}</span>
                </p>
                <div className="sim-bar__track" aria-hidden>
                  <i style={{ width: `${x.percent ?? 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
