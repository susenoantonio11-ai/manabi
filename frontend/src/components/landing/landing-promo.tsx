"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { isFocusPage } from "@/lib/focus-pages";
import { PROGRAM_HREF, PROGRAM_TEXT, type ProgramSlug } from "@/lib/programs";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { useLandingAccount, type Notice } from "./landing-account";
import { useLandingText } from "./use-landing-text";

const KEY = "manabi.promo.closed";
const noSubscribe = () => () => undefined;

function readClosed(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * Baris kabar di atas header (docs/138): satu pesan, berbeda untuk pengunjung, akun tanpa program, dan siswa aktif. Isinya hanya hal
 * yang benar di situs ini: tanpa harga, potongan, atau hitung mundur. Ditutup = pesan yang sama tidak tampil lagi, kecuali kartu
 * ulangan yang boleh tampil lagi besok.
 */
export function LandingPromo({ ready, items }: { ready: boolean; items: Notice[] }) {
  const { T, locale } = useLandingText();
  const acc = useLandingAccount();
  const pathname = usePathname();
  const saved = useSyncExternalStore(noSubscribe, readClosed, () => "");
  const [closed, setClosed] = useState("");
  if (!ready || isFocusPage(pathname) || /^\/(login|register)$/.test(pathname)) return null;

  const P = T.promo;
  const active = acc.state === "user" ? acc.data?.enrollments.find((e) => e.status === "active") : undefined;
  const due = items.find((n) => n.id === "due");
  const slug = active?.program as ProgramSlug | undefined;
  const msg =
    acc.state !== "user"
      ? { id: "guest", text: P.guest, go: P.guestGo, href: "/#jam1" }
      : due
        ? { ...due, id: `due-${new Date().toDateString()}` }
        : slug
          ? { id: `resume-${slug}`, text: P.resume.replace("{name}", PROGRAM_TEXT[locale][slug]?.name ?? slug), go: P.resumeGo, href: PROGRAM_HREF[slug] ?? PROGRAMS_HREF }
          : acc.data
            ? { id: "choose", text: P.choose, go: P.chooseGo, href: PROGRAMS_HREF }
            : null; // data program gagal dimuat: jangan menebak
  if (!msg || msg.id === saved || msg.id === closed) return null;

  const close = () => {
    setClosed(msg.id);
    try {
      window.localStorage.setItem(KEY, msg.id);
    } catch {
      // penyimpanan diblokir: tetap tertutup sampai halaman dimuat ulang
    }
  };
  return (
    <div className="lp-promo" role="region" aria-label={P.label} data-testid="lp-promo">
      <div className="lp-wrap lp-promo-row">
        <i lang="ja" aria-hidden>
          お知らせ
        </i>
        <span>{msg.text}</span>
        <Link href={msg.href}>{msg.go}</Link>
        <button type="button" onClick={close} aria-label={P.close} title={P.close} data-testid="lp-promo-close">
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
