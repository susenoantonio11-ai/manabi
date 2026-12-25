"use client";

import { Loader2, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { isPreviewId, sessionApi } from "@/lib/exam-preview";
import { previewAnalysis } from "@/lib/exam-preview-analysis";
import { tNow, useI18n } from "@/lib/i18n/auth-i18n";
import { sessionSchema, type PracticeSession, type SessionItem } from "@/lib/practice-schemas";
import type { RoomText } from "./room-text";

/** Analisis Hasil Ujian: dibuat sekali setelah simulasi selesai, dalam bahasa situs siswa. Di ruang contoh dihitung dari jawabannya dan ditandai contoh. */
export function ResultAnalysis({ T, s, tagOf, onUpdate }: { T: RoomText; s: PracticeSession; /** Nomor soal di lembar jawaban. */ tagOf: (x: SessionItem) => string; onUpdate: (s: PracticeSession) => void }) {
  const { t, locale } = useI18n();
  const sample = isPreviewId(s.id);
  const ai = sample ? previewAnalysis(s.items, locale, tagOf) : (s.analysis ?? s.estimated_result?.ai);
  const wanted = s.config.ai_analysis !== false;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const asked = useRef(false);
  const run = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      onUpdate(await sessionApi(`/practice/sessions/${s.id}/analysis`, sessionSchema, { method: "POST", body: { lang: locale } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : tNow("ses.analisis_ai_gagal"));
    } finally {
      setBusy(false);
    }
  }, [s.id, locale, onUpdate]);
  useEffect(() => {
    if (ai || !wanted || asked.current) return;
    asked.current = true;
    void run();
  }, [ai, wanted, run]);
  return (
    <section className="rx-ai is-result" aria-labelledby="sim-ai" aria-live="polite" data-testid="ai-analysis">
      <h2 id="sim-ai" className="jh-serif">
        {t("ses.analisis_hasil_ujian")}
      </h2>
      {ai ? (
        <>
          {sample && <p data-testid="analysis-sample">{T.sampleAnalysis}</p>}
          <p>{ai.summary}</p>
          <div>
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
          </div>
        </>
      ) : busy ? (
        <p>
          <Loader2 className="inline size-4 animate-spin" aria-hidden /> {t("ses.ai_sedang_menganalisis_hasil")}
        </p>
      ) : (
        <>
          <p role={error ? "alert" : undefined}>{error ?? t(wanted ? "ses.analisis_belum_tersedia" : "ses.analisis_ai_dimatikan_saat_ujian")}</p>
          <button type="button" className="rx-btn" onClick={() => void run()}>
            <RefreshCw aria-hidden /> {t(error ? "ses.coba_lagi" : "ses.buat_analisis_ai")}
          </button>
        </>
      )}
    </section>
  );
}
