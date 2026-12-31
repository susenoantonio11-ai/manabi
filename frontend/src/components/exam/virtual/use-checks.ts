"use client";

/** Cek sebelum ujian yang sungguhan (docs/226): bel di perangkat, lama jawaban server, kemampuan browser, dan layar penuh. Tidak ada status karangan. */
import { useCallback, useEffect, useState } from "react";
import { ringBell } from "../school-bell";

const PINGS = 4;
const SLOW = 300;
const WAIT = 6000;
export type Sound = "idle" | "ok" | "none";
export type Net = { state: "wait" | "ok" | "slow" | "off"; ms: number | null };
export type Checks = { sound: Sound; net: Net; device: boolean | null; full: boolean | null; secure: boolean; ring: () => void; again: () => void };

async function ping() {
  const from = performance.now();
  const r = await fetch("/api/v1/health", { cache: "no-store", signal: AbortSignal.timeout(WAIT) });
  if (!r.ok) throw new Error(String(r.status));
  return performance.now() - from;
}

const canStore = () => {
  try {
    window.localStorage.setItem("manabi.check", "1");
    window.localStorage.removeItem("manabi.check");
    return true;
  } catch {
    return false;
  }
};

export function useChecks(): Checks {
  const [sound, setSound] = useState<Sound>("idle");
  const [net, setNet] = useState<Net>({ state: "wait", ms: null });
  const [here, setHere] = useState<Pick<Checks, "device" | "full" | "secure">>({ device: null, full: null, secure: true });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let alive = true;
    const look = async () => {
      await Promise.resolve();
      setHere({ device: typeof window.AudioContext !== "undefined" && typeof window.ResizeObserver !== "undefined" && CSS.supports("width: 1cqw") && canStore(), full: document.fullscreenEnabled, secure: window.isSecureContext });
      if (!navigator.onLine) return setNet({ state: "off", ms: null });
      setNet((n) => ({ ...n, state: "wait" }));
      const times: number[] = [];
      try {
        // Yang pertama membuka sambungan, jadi tidak ikut dihitung
        await ping();
        for (let i = 0; i < PINGS && alive; i++) times.push(await ping());
        const ms = Math.round(times.sort((a, b) => a - b)[Math.floor(times.length / 2)] ?? 0);
        if (alive) setNet({ state: ms < SLOW ? "ok" : "slow", ms });
      } catch {
        if (alive) setNet({ state: "off", ms: null });
      }
    };
    void look();
    window.addEventListener("online", look);
    window.addEventListener("offline", look);
    return () => {
      alive = false;
      window.removeEventListener("online", look);
      window.removeEventListener("offline", look);
    };
  }, [tries]);
  return { sound, net, ...here, ring: useCallback(() => setSound(ringBell() ? "ok" : "none"), []), again: useCallback(() => setTries((n) => n + 1), []) };
}
