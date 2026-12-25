"use client";

/** Pilihan bahasa suara penjelasan di bawah papan video Sensei (docs/103). */
import { Languages, Loader2 } from "lucide-react";
import { VoiceSources } from "@/components/sources/voice-sources";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import { DUB_LANGS, type Dub } from "@/lib/use-dub";

const k = (key: string) => key as I18nKey;
/** Bahasa suara yang tersimpan. null = suara asli Sensei. */
export const dubLang = (saved: string | null | undefined, spoken: string) => (saved && saved !== spoken && DUB_LANGS.includes(saved) ? saved : null);

export function DubPicker({ lang, spoken, dub, onPick }: { lang: string | null; /** Bahasa asli videonya. */ spoken: string; dub: Dub; onPick: (lang: string | null) => void }) {
  const { t } = useI18n();
  const name = TRANSLATE_LANGS.find((x) => x.code === lang)?.label ?? "";
  const { state, error } = dub;
  return (
    <div className="exp-sub">
      <label>
        <Languages className="size-5" aria-hidden />
        <span>{t(k("explainer.dub.label"))}</span>
        <select value={lang ?? "original"} onChange={(e) => onPick(e.target.value === "original" ? null : e.target.value)} data-testid="dub-lang">
          <option value="original">{t(k("explainer.dub.original"))}</option>
          {TRANSLATE_LANGS.filter((x) => x.code !== spoken && DUB_LANGS.includes(x.code)).map((x) => (
            <option key={x.code} value={x.code} lang={x.code}>
              {x.label}
            </option>
          ))}
          <optgroup label={t(k("explainer.dub.soon"))}>
            {TRANSLATE_LANGS.filter((x) => !DUB_LANGS.includes(x.code)).map((x) => (
              <option key={x.code} value={x.code} lang={x.code} disabled>
                {x.label}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      {state !== "idle" && (
        <p role="status" data-testid="dub-status" data-state={state}>
          {state === "translating" || state === "making" ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden /> {t(k(`explainer.dub.${state}`), { lang: name, percent: String(dub.percent) })}
            </>
          ) : state === "ready" ? (
            <>
              {t(k("explainer.dub.ready"))} <VoiceSources newTab />
            </>
          ) : (
            <>
              {error?.code === "ai_not_configured" ? t(k("explainer.dub.aiOff")) : t(k("explainer.dub.failed"), { reason: error?.message ? `${error.message}.`.replace(/\.\.$/, ".") : "" })}{" "}
              <button type="button" onClick={dub.retry}>
                {t(k("explainer.sub.retry"))}
              </button>
            </>
          )}
        </p>
      )}
    </div>
  );
}
