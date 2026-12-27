"use client";

/** Pilihan bahasa suara penjelasan di bawah papan video Sensei (docs/103). */
import { Languages, Loader2 } from "lucide-react";
import { VoiceSources } from "@/components/sources/voice-sources";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import type { MenuRow } from "@/components/class/player-screen";
import { DUB_LANGS, type Dub } from "@/lib/use-dub";

const k = (key: string) => key as I18nKey;
/** Bahasa suara yang tersimpan. null = suara asli Sensei. */
export const dubLang = (saved: string | null | undefined, spoken: string) => (saved && saved !== spoken && DUB_LANGS.includes(saved) ? saved : null);

export function DubPicker({ lang, spoken, dub, onPick }: { lang: string | null; /** Bahasa asli videonya. */ spoken: string; dub: Dub; onPick: (lang: string | null) => void }) {
  const { t } = useI18n();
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
      <DubStatus lang={lang} dub={dub} />
    </div>
  );
}

/** Pilihan yang sama untuk menu roda gigi di dalam layar (docs/149). Bahasa yang belum punya mesin suara tidak bisa dipilih. */
export function dubRow(t: (key: I18nKey) => string, lang: string | null, spoken: string, onPick: (lang: string | null) => void): MenuRow {
  return {
    id: "voice",
    label: t(k("explainer.dub.label")),
    icon: <Languages aria-hidden />,
    options: [
      { id: "original", label: t(k("explainer.dub.original")), on: !lang, testId: "dub-lang-original", pick: () => onPick(null) },
      ...TRANSLATE_LANGS.filter((x) => x.code !== spoken && DUB_LANGS.includes(x.code)).map((x) => ({ id: x.code, label: x.label, lang: x.code, on: lang === x.code, testId: `dub-lang-${x.code}`, pick: () => onPick(x.code) })),
      ...TRANSLATE_LANGS.filter((x) => !DUB_LANGS.includes(x.code)).map((x) => ({ id: x.code, label: `${x.label} (${t(k("explainer.dub.soon"))})`, on: false, off: true, testId: `dub-lang-${x.code}`, pick: () => undefined })),
    ],
  };
}

/** Keterangan suara mesin dari terjemahan AI. Wajib tampil selama sulih suara dipakai. */
export function DubStatus({ lang, dub }: { lang: string | null; dub: Dub }) {
  const { t } = useI18n();
  const name = TRANSLATE_LANGS.find((x) => x.code === lang)?.label ?? "";
  const { state, error } = dub;
  if (state === "idle") return null;
  return (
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
  );
}
