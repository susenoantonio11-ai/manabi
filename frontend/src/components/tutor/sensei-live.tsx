"use client";

/**
 * Isi tombol chat マナビ先生 yang terlihat hidup (docs/199): fotonya bergerak pelan, tiga titik mengetik, dan titik hijau
 * bila chatnya benar-benar bisa menjawab. Dipakai tombol di semua halaman dan di ruang kelas. Yang bergerak hanya seluruh
 * fotonya, wajahnya tidak pernah diubah.
 */
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { z } from "zod";
import { api } from "@/lib/api";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import "./sensei-live.css";

/** ai = dijawab AI (akun yang masuk). Tamu mendapat jawaban siap pakai (docs/201). */
export const senseiStatusSchema = z.object({
  configured: z.boolean(),
  ai: z.boolean().default(true),
  intro: z.string().nullish(),
  questions: z.array(z.string()).default([]),
});

// Ditanyakan sekali selama tab terbuka, bukan setiap pindah halaman. Yang gagal ditanyakan lagi di halaman berikutnya.
let asked: Promise<boolean> | null = null;
export function askLive() {
  asked ??= api("/site/sensei", senseiStatusSchema).then(
    (s) => s.configured,
    () => {
      asked = null;
      return false;
    },
  );
  return asked;
}

export function SenseiLive() {
  const [live, setLive] = useState(false);
  useEffect(() => {
    let alive = true;
    void askLive().then((on) => alive && setLive(on));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <span className="snl" data-live={live || undefined} data-testid="sensei-live" aria-hidden>
      <span className="snl-photo">
        {/* eslint-disable-next-line @next/next/no-img-element -- foto resmi Sensei dari /public */}
        <img src={MANABI_SENSEI.icon} alt="" width={MANABI_SENSEI.iconSize} height={MANABI_SENSEI.iconSize} />
      </span>
      <span className="snl-dot" />
      <span className="snl-talk">
        <MessageCircle />
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}
