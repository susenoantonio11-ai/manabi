"use client";

/**
 * Keterangan sumber suara, sama di semua halaman (user 2026-12-25): cukup satu tautan ke Sumber & Lisensi. Nama pemilik suara,
 * lisensi, dan ketentuannya hanya ditulis di sana. machine = halaman ini memutar suara Supertonic 3, yang lisensinya
 * (Attachment A) mewajibkan keterangan "dibuat mesin" di tempat suaranya dipakai.
 */
import Link from "next/link";
import { type AuthLocale, useI18n } from "@/lib/i18n/auth-i18n";

const TEXT: Record<AuthLocale, { link: string; machine: string }> = {
  id: { link: "Sumber dan lisensi suara", machine: "Suara dibuat mesin." },
  en: { link: "Voice sources and licences", machine: "Machine-generated voice." },
  ja: { link: "音声の出典とライセンス", machine: "音声は機械で作成しました。" },
};

export function VoiceSources({ machine = false, newTab = false }: { machine?: boolean; /** Di ruang kelas, supaya pelajaran tidak tertutup. */ newTab?: boolean }) {
  const { locale } = useI18n();
  const T = TEXT[locale];
  return (
    <>
      {machine && `${T.machine} `}
      <Link href="/sources#suara" className="underline underline-offset-2" data-testid="voice-sources" {...(newTab && { target: "_blank", rel: "noopener" })}>
        {T.link}
      </Link>
    </>
  );
}
