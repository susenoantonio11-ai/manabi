"use client";

/** Pemilih level N5 sampai N1 di dashboard kelas dan halaman program. */
import { BookOpenText, SlidersHorizontal } from "lucide-react";
import { DOKKAI_LEVELS, type DokkaiLevel } from "@/components/reading/dokkai-data";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;

export function LevelBar({
  level,
  onPick,
  allowAll = true,
  hint,
}: {
  level: DokkaiLevel;
  onPick: (l: DokkaiLevel) => void;
  allowAll?: boolean;
  hint?: string;
}) {
  const { t } = useI18n();
  const opts: DokkaiLevel[] = allowAll
    ? [0, ...DOKKAI_LEVELS]
    : [...DOKKAI_LEVELS];
  return (
    <div className="dk-card dk-levelbar" data-testid="dokkai-levels">
      <div className="dk-levelbar__label">
        <SlidersHorizontal className="size-5" aria-hidden />
        <b>{t(k("dokkai.pickLevel"))}</b>
      </div>
      <div
        className="dk-levels"
        role="radiogroup"
        aria-label={t(k("dokkai.pickLevel"))}
      >
        {opts.map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={level === l}
            className={`dk-level${level === l ? " is-on" : ""}`}
            onClick={() => onPick(l)}
            data-testid={`dokkai-level-${l}`}
          >
            {l === 0 ? t(k("dokkai.all")) : `N${l}`}
          </button>
        ))}
      </div>
      {hint && (
        <p className="dk-levelbar__hint">
          <BookOpenText className="size-5" aria-hidden />
          <span>{hint}</span>
        </p>
      )}
    </div>
  );
}
