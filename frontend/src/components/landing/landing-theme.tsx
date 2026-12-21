"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { z } from "zod";
import { api } from "@/lib/api";

/**
 * Warna dasar landing page (user 2026-12-21): "warm" (krem, bawaan) atau "white". Berlaku untuk SEMUA pengunjung,
 * disimpan di backend (GET /site/landing-theme publik, PUT /admin/site/landing-theme khusus akun official/admin).
 * Nilai terakhir disalin ke localStorage hanya untuk mengurangi kedipan saat halaman dibuka lagi.
 */
export type LandingBg = "warm" | "white";
const themeSchema = z.object({ background: z.enum(["warm", "white"]) });
const CACHE_KEY = "manabi.landing.bg";

type Ctx = { bg: LandingBg; setBg: (bg: LandingBg) => Promise<void> };
const LandingThemeContext = createContext<Ctx>({ bg: "warm", setBg: async () => undefined });

export function LandingThemeProvider({ children }: { children: ReactNode }) {
  const [bg, setLocal] = useState<LandingBg>("warm");

  useEffect(() => {
    let alive = true;
    try {
      const cached = window.localStorage.getItem(CACHE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- nilai cache dibaca setelah mount (SSR tidak punya localStorage)
      if (cached === "white" || cached === "warm") setLocal(cached);
    } catch {
      // localStorage bisa diblokir: tetap pakai nilai dari server
    }
    api("/site/landing-theme", themeSchema)
      .then((r) => {
        if (!alive) return;
        setLocal(r.background);
        try {
          window.localStorage.setItem(CACHE_KEY, r.background);
        } catch {
          // abaikan
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const setBg = useCallback(async (next: LandingBg) => {
    // Hanya berhasil untuk akun official (backend menolak selain admin). Tampilan berubah setelah backend konfirmasi.
    const r = await api("/admin/site/landing-theme", themeSchema, { method: "PUT", body: { background: next } });
    setLocal(r.background);
    try {
      window.localStorage.setItem(CACHE_KEY, r.background);
    } catch {
      // abaikan
    }
  }, []);

  const value = useMemo(() => ({ bg, setBg }), [bg, setBg]);
  return <LandingThemeContext.Provider value={value}>{children}</LandingThemeContext.Provider>;
}

export const useLandingTheme = () => useContext(LandingThemeContext);
