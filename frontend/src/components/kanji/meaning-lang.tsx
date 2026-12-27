"use client";

/** Arti dalam bahasa pilihan siswa dan pemilih bahasanya (docs/169), dipakai di kelas Kanji, kelas Vocabulary, dan Kanji Flashcard. */
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { meaningState, pickMeaningLang, useMeanings, type Meaning, type Meanings } from "@/lib/meanings";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import { AiBadge } from "./kanji-bits";
import "./meaning-lang.css";

export const MEANING_LANG_TEXT: Record<AuthLocale, { label: string; wait: string; partial: string }> = {
  id: { label: "Bahasa arti", wait: "Menyiapkan arti…", partial: "Arti yang belum tersedia di bahasa ini masih bahasa Inggris." },
  en: { label: "Meanings in", wait: "Preparing meanings…", partial: "Meanings not available in this language yet are shown in English." },
  ja: { label: "意味の言語", wait: "意味を準備中…", partial: "この言語にまだない意味は英語で表示しています。" },
};

/** Artinya, dengan tanda AI bila diterjemahkan AI. Bahasa pilihan siswa tidak diterjemahkan lagi oleh browser. */
export function Mean({ m }: { m: Meaning }) {
  return (
    <>
      <span lang={m.lang} translate={m.lang === "en" ? undefined : "no"}>
        {m.text}
      </span>
      {m.ai && (
        <>
          {" "}
          <AiBadge />
        </>
      )}
    </>
  );
}

/** Untuk isi latihan yang disimpan saat latihannya dimulai: artinya tetap mengikuti bahasa pilihan yang terbaru. */
export function LiveMean({ of }: { of: (M: Meanings) => Meaning }) {
  return <Mean m={of(useMeanings())} />;
}

export function MeaningLang({ className = "" }: { className?: string }) {
  const T = MEANING_LANG_TEXT[useI18n().locale];
  const { lang } = useMeanings();
  const state = meaningState(lang);
  return (
    <div className={`mean-lang ${className}`}>
      <label>
        <span>{T.label}</span>
        <select translate="no" value={lang} onChange={(e) => pickMeaningLang(e.target.value)} data-testid="meaning-lang">
          {TRANSLATE_LANGS.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
      </label>
      {state && (
        <small role="status" data-testid={`meaning-lang-${state}`}>
          {T[state]}
        </small>
      )}
    </div>
  );
}
