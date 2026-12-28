"use client";

import { useEffect } from "react";

const PATIENCE = 6000;
const HANDS = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

/**
 * Tautan ke satu bagian (#stok, #mail) di halaman yang isinya baru tersusun setelah datanya datang (docs/183): layar mengikuti bagian itu
 * sampai letaknya tetap, dan berhenti begitu pembaca menggulir sendiri.
 */
export function useArrive() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    let last = "";
    const look = () => {
      const el = document.getElementById(id);
      if (!el) return;
      // Tinggi halaman ikut dilihat: selama halamannya masih pendek, layar belum bisa sampai ke bagian bawah
      const top = `${Math.round(el.getBoundingClientRect().top + window.scrollY)} ${document.documentElement.scrollHeight}`;
      if (top !== last) el.scrollIntoView();
      last = top;
    };
    const timer = window.setInterval(look, 120);
    const stop = () => {
      window.clearInterval(timer);
      window.clearTimeout(end);
      HANDS.forEach((x) => window.removeEventListener(x, stop));
    };
    const end = window.setTimeout(stop, PATIENCE);
    HANDS.forEach((x) => window.addEventListener(x, stop, { passive: true }));
    look();
    return stop;
  }, []);
}
