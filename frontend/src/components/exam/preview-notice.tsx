"use client";

import Link from "next/link";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { isPreviewId } from "@/lib/exam-preview";

const TEXT: Record<AuthLocale, [string, string, string]> = {
  id: ["Ruang contoh.", "Semua soal di sini contoh buatan MANABI. Jawaban dan nilainya tidak masuk riwayat.", "Kembali ke Smart Exam Room"],
  en: ["Sample room.", "Every question here is a sample made by MANABI. Answers and scores are not added to your history.", "Back to the Smart Exam Room"],
  ja: ["見本の部屋です。", "ここの問題はすべてMANABIが作った見本です。解答と点数は履歴に残りません。", "Smart Exam Roomに戻る"],
};

/** Penanda di setiap ruang yang memakai soal contoh (docs/123). */
export function PreviewNotice({ id }: { id: string }) {
  const { locale } = useI18n();
  if (!isPreviewId(id)) return null;
  const [name, body, back] = TEXT[locale];
  return (
    <p role="note" className="my-3 rounded-lg border-2 border-black bg-[#fff6d6] px-4 py-2.5 text-sm leading-relaxed text-black" data-testid="preview-notice">
      <b>{name}</b> {body}{" "}
      <Link href="/exam" className="font-bold underline">
        {back}
      </Link>
    </p>
  );
}
