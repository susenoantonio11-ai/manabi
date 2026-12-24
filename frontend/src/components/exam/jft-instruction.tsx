"use client";

/** Perintah soal simulasi JFT (docs/104): bahasa Inggris seperti ujiannya, lalu bahasa yang dipilih siswa bila soalnya punya. */
import { useState } from "react";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";

const KEY = "manabi.exam.instruction-lang";

function saved() {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function Instruction({ texts }: { texts: Record<string, string> }) {
  const { t, locale } = useI18n();
  const [picked, setPicked] = useState(saved);
  const langs = TRANSLATE_LANGS.filter((x) => x.code !== "en" && texts[x.code]);
  const lang = picked === "en" ? null : (langs.find((x) => x.code === (picked ?? locale)) ?? null);
  const pick = (code: string) => {
    setPicked(code);
    try {
      window.localStorage.setItem(KEY, code);
    } catch {
      // penyimpanan diblokir: pilihan berlaku sampai soal berikutnya dibuka
    }
  };
  return (
    <div className="sim-instruction" data-testid="jft-instruction">
      {texts.en && <p lang="en">{texts.en}</p>}
      {lang && <p lang={lang.code}>{texts[lang.code]}</p>}
      {langs.length > 0 && (
        <label>
          {t("jftSim.yourLanguage")}
          <select className="sim-select" value={lang?.code ?? "en"} onChange={(e) => pick(e.target.value)}>
            <option value="en">English</option>
            {langs.map((x) => (
              <option key={x.code} value={x.code}>
                {x.code === "ja" ? "日本語" : x.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
