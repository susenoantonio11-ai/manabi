"use client";

/**
 * Pencatat waktu belajar untuk absensi (docs/136): setiap menit halaman belajar memberi kabar ke server selama terlihat dan masih
 * dipakai. Tab yang ditinggal lebih dari lima menit tanpa audio atau video tidak dihitung.
 */
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { api } from "@/lib/api";
import type { Activity } from "@/lib/my-learning";

const EVERY = 60_000;
const AWAY = 5 * 60_000;
/** Kelas = Smart Classroom. Halaman yang tidak cocok (My Learning, pengaturan, alat admin) tidak dihitung sebagai belajar. */
const PAGES: [RegExp, Activity][] = [
  [/^\/(course\/introduce-to-japanese\/class|course\/lesson|course\/jft\/[^/]+|(kanji|vocabulary|grammar)\/learn|practice\/reading\/(class|library)|practice\/choukai\/learning\/class|library\/kanji\/[^/]+)$/, "class"],
  [/^\/mock-exam\/session\/|^\/practice\/choukai\/[^/]+\/exam$/, "exam"],
  [/^\/practice\/choukai\/[^/]+\/learn$/, "listening"],
  [/^\/practice\/(session|materials|questions)\/|^\/exam\/study$/, "practice"],
  [/^\/cards\/study$/, "cards"],
];
export const activityOf = (path: string) => PAGES.find(([re]) => re.test(path))?.[1] ?? null;

/** Catat hadir selama activity terisi. Halaman yang isinya berganti di alamat yang sama memakainya langsung. */
export function useStudyPresence(activity: Activity | null, course?: "grammar") {
  useEffect(() => {
    if (!activity) return;
    let used = Date.now();
    const touch = () => {
      used = Date.now();
    };
    const send = () => {
      const playing = [...document.querySelectorAll<HTMLMediaElement>("audio, video")].some((m) => !m.paused && !m.muted);
      if (document.visibilityState !== "visible" || (Date.now() - used > AWAY && !playing)) return;
      // Gagal sekali tidak apa-apa, menit berikutnya dicoba lagi
      api("/my-learning/presence", null, { method: "POST", body: { activity, course } }).catch(() => undefined);
    };
    const events = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true, capture: true }));
    send();
    const timer = setInterval(send, EVERY);
    return () => {
      clearInterval(timer);
      events.forEach((e) => window.removeEventListener(e, touch, { capture: true }));
    };
  }, [activity, course]);
}

export function StudyPresence() {
  const path = usePathname();
  // Membuka kelas Grammar tercatat, supaya tombol di halaman programnya menjadi "Lanjutkan belajar" (docs/166)
  useStudyPresence(activityOf(path), path === "/grammar/learn" ? "grammar" : undefined);
  return null;
}
