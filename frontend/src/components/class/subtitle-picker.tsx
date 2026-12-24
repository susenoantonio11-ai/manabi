"use client";

/** Pilihan bahasa subtitle di bawah papan video, sama untuk video Sensei dan papan bersuara (docs/102). */
import { Captions, Loader2 } from "lucide-react";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import type { Subtitles } from "@/lib/use-subtitles";

const k = (key: string) => key as I18nKey;
/** Bahasa subtitle yang tersimpan. null = sesuai ucapan Sensei. */
export const subtitleLang = (saved: string | null | undefined) => (TRANSLATE_LANGS.some((x) => x.code === saved) ? (saved as string) : null);

export function SubtitlePicker({ on, lang, subtitles, onPick }: { on: boolean; lang: string | null; subtitles: Subtitles; onPick: (p: { cc: boolean; sub?: string | null }) => void }) {
  const { t } = useI18n();
  const name = TRANSLATE_LANGS.find((x) => x.code === lang)?.label ?? "";
  const { state, error } = subtitles;
  return (
    <div className="exp-sub">
      <label>
        <Captions className="size-5" aria-hidden />
        <span>{t(k("explainer.sub.label"))}</span>
        <select
          value={on ? (lang ?? "spoken") : "off"}
          onChange={(e) => {
            const v = e.target.value;
            onPick(v === "off" ? { cc: false } : { cc: true, sub: v === "spoken" ? null : v });
          }}
          data-testid="subtitle-lang"
        >
          <option value="off">{t(k("explainer.sub.off"))}</option>
          <option value="spoken">{t(k("explainer.sub.spoken"))}</option>
          {TRANSLATE_LANGS.map((x) => (
            <option key={x.code} value={x.code} lang={x.code}>
              {x.label}
            </option>
          ))}
        </select>
      </label>
      {on && state !== "idle" && (
        <p role="status" data-testid="subtitle-status" data-state={state}>
          {state === "working" ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden /> {t(k("explainer.sub.working"), { lang: name })}
            </>
          ) : state === "ready" ? (
            t(k("explainer.sub.ai"))
          ) : (
            <>
              {error?.code === "ai_not_configured" ? t(k("explainer.sub.aiOff")) : error?.message || t(k("explainer.sub.failed"))}{" "}
              <button type="button" onClick={subtitles.retry}>
                {t(k("explainer.sub.retry"))}
              </button>
            </>
          )}
        </p>
      )}
    </div>
  );
}
