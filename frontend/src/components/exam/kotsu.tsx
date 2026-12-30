"use client";

/** コツ satu soal (docs/208): trik mengerjakan yang ditulis bersama soalnya. Tidak pernah memuat jawabannya. */
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import "./kotsu.css";

const AI: Record<AuthLocale, string> = {
  id: "Pembahasan ini diterjemahkan AI dari bahasa Indonesia. Kalau ragu, pakai bahasa Indonesianya.",
  en: "This explanation was translated by AI from Indonesian. If in doubt, read the Indonesian one.",
  ja: "この解説はAIがインドネシア語から翻訳しました。迷ったらインドネシア語の解説を見てください。",
};

/** Pembahasan yang tampil adalah terjemahan AI (docs/208). */
export function AiNote({ lang }: { lang: string | undefined }) {
  const { locale } = useI18n();
  return lang ? (
    <p className="kotsu-ai" data-testid="notes-ai">
      {AI[locale]}
    </p>
  ) : null;
}

export function Kotsu({ points }: { points: string[] | undefined }) {
  if (!points?.length) return null;
  return (
    <div className="kotsu" data-testid="kotsu">
      <b lang="ja">コツ</b>
      {points.map((x) => (
        <p key={x}>{x}</p>
      ))}
    </div>
  );
}
