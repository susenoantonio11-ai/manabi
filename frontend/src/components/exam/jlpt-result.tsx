"use client";

/** Hasil Simulasi JLPT: estimasi skor per bagian, per kategori, rekomendasi, dan analisis AI. Selalu disebut hasil latihan MANABI. */
import Link from "next/link";
import { ArrowRight, ChartColumn, CircleCheck, CircleHelp, CircleX, Info, Lightbulb, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { sessionApi } from "@/lib/exam-preview";
import { tNow, useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { CATEGORY_LABEL } from "@/lib/labels";
import { sessionSchema, type AiAnalysis, type PracticeSession } from "@/lib/practice-schemas";
import type { Category } from "@/lib/schemas";
import { CardTitle } from "./exam-controls";

const k = (s: string) => s as I18nKey;
const VERDICT = {
  pass: { ja: "合格", icon: CircleCheck },
  fail: { ja: "不合格", icon: CircleX },
  undetermined: { ja: "判定不可", icon: CircleHelp },
} as const;

export function JlptResult({ s, onUpdate }: { s: PracticeSession; onUpdate: (s: PracticeSession) => void }) {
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
  if (est?.version !== 2) return null;
  const verdict = est.verdict ?? "undetermined";
  const Icon = VERDICT[verdict].icon;
  const cats = (s.breakdown ?? []).filter((b) => b.total > 0);
  return (
    <div className="exr-stack" id="analisis" data-testid="mock-result">
      <p className="exr-notice" role="note">
        <Info aria-hidden />
        <span>
          <b>{t("jlptSim.resultLabel")}</b> {t("jlptSim.resultNote")}
        </span>
      </p>
      <section className="mcl-card exr-card sim-score" aria-labelledby="sim-score">
        <div className={`sim-verdict is-${verdict}`}>
          <Icon aria-hidden />
          <b lang="ja" data-testid="verdict">
            {VERDICT[verdict].ja}
          </b>
          <span>{t(k(`ses.verdict.${verdict}`))}</span>
          <strong>
            {est.total_estimate} <small>/ {est.total_max}</small>
          </strong>
          <span>
            {t("ses.minimal_lulus")} {est.pass_total}/180
          </span>
        </div>
        <div>
          <CardTitle id="sim-score" icon={ChartColumn}>
            {t("ses.skor_per_bagian_estimasi")}
          </CardTitle>
          <ul className="sim-bars">
            {est.sections.map((x) => {
              const max = x.max ?? est.max_per_section;
              return (
                <li key={x.key ?? x.section}>
                  <p>
                    <b lang="ja">{x.section}</b>
                    <span>
                      {x.tested
                        ? `${x.scaled_estimate}/${max} · ${t("ses.minN", { n: x.min ?? "-" })} · ${t(x.meets_min ? "ses.meets" : "ses.belowMinimum")} (${t("ses.correctOf", { c: x.correct, t: x.total })})`
                        : t("ses.notTested")}
                    </span>
                  </p>
                  <div className="sim-bar__track" aria-hidden>
                    <i className={x.meets_min ? "is-ok" : undefined} style={{ width: `${((x.scaled_estimate ?? 0) / max) * 100}%` }} />
                    {x.tested && <em style={{ left: `${((x.min ?? 0) / max) * 100}%` }} />}
                  </div>
                </li>
              );
            })}
          </ul>
          {!est.all_sections_tested && (
            <p className="exr-warn">
              <TriangleAlert aria-hidden /> {t("ses.tidak_semua_bagian_skor_diujikan")}
            </p>
          )}
        </div>
      </section>

      <div className="sim-pair">
        <section className="mcl-card exr-card" aria-labelledby="sim-cats">
          <CardTitle id="sim-cats" icon={ChartColumn}>
            {t("ses.per_kategori")}
          </CardTitle>
          <ul className="sim-bars">
            {cats.map((b) => {
              const pct = Math.round((b.correct / b.total) * 100);
              return (
                <li key={b.category}>
                  <p>
                    <b>
                      {t(k(`practice.cat_${b.category}`))} <span lang="ja">({CATEGORY_LABEL[b.category as Category].ja})</span>
                      {b.category === est.weakest_category && ` · ${t("ses.terlemah")}`}
                    </b>
                    <span>
                      {b.correct}/{b.total} ({pct}%)
                    </span>
                  </p>
                  <div className="sim-bar__track" aria-hidden>
                    <i style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          {!!est.recommendations?.length && (
            <>
              <h3 className="sim-sub">{t("ses.rekomendasi_latihan")}</h3>
              <ul className="sim-recs">
                {est.recommendations.map((r) => (
                  <li key={r.category}>
                    <Link href={r.href}>
                      <span>
                        <b>{r.title}</b>
                        <small>
                          {r.detail} ({t("ses.accuracy", { pct: r.accuracy_pct })})
                        </small>
                      </span>
                      <ArrowRight aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <Analysis s={s} ai={est.ai} onUpdate={onUpdate} />
      </div>
      <p className="mcl-note">{t("ses.pembahasan_per_soal_ada_di")}</p>
    </div>
  );
}

function Analysis({ s, ai, onUpdate }: { s: PracticeSession; ai?: AiAnalysis; onUpdate: (s: PracticeSession) => void }) {
  const { t } = useI18n();
  const wanted = s.config.ai_analysis !== false;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const asked = useRef(false);
  const run = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      onUpdate(await sessionApi(`/practice/sessions/${s.id}/analysis`, sessionSchema, { method: "POST" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : tNow("ses.analisis_ai_gagal"));
    } finally {
      setBusy(false);
    }
  }, [s.id, onUpdate]);
  useEffect(() => {
    if (ai || !wanted || asked.current) return;
    asked.current = true;
    void run();
  }, [ai, wanted, run]);
  return (
    <section className="mcl-card exr-card" aria-labelledby="sim-ai" aria-live="polite" data-testid="ai-analysis">
      <CardTitle id="sim-ai" icon={Lightbulb}>
        {t("ses.analisis_ai_agent")}
      </CardTitle>
      {ai ? (
        <div className="sim-ai">
          <p>{ai.summary}</p>
          {(["strengths", "weaknesses"] as const).map(
            (x) =>
              !!ai[x].length && (
                <div key={x}>
                  <h3>{t(x === "strengths" ? "ses.kekuatan" : "ses.kelemahan")}</h3>
                  <ul>
                    {ai[x].map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              ),
          )}
          {!!ai.recommendations.length && (
            <div>
              <h3>{t("ses.rekomendasi_ai")}</h3>
              <ul>
                {ai.recommendations.map((r) => (
                  <li key={r.title}>
                    <b>{r.title}</b>: {r.detail}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mcl-note">{t("ses.aiWritten", { model: ai.model ?? "AI" })}</p>
        </div>
      ) : busy ? (
        <p className="exr-empty">
          <Loader2 className="inline size-4 animate-spin" aria-hidden /> {t("ses.ai_sedang_menganalisis_hasil")}
        </p>
      ) : (
        <div className="exr-empty">
          <p role={error ? "alert" : undefined}>{error ?? t(wanted ? "ses.analisis_belum_tersedia" : "ses.analisis_ai_dimatikan_saat_ujian")}</p>
          <button type="button" className="sim-tool mt-3" onClick={() => void run()}>
            <RefreshCw aria-hidden /> {t(error ? "ses.coba_lagi" : "ses.buat_analisis_ai")}
          </button>
        </div>
      )}
    </section>
  );
}
