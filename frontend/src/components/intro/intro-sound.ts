"use client";

/**
 * Pemutar suara Introduce to Japanese (docs/117): satu berkas berisi semua huruf, kata, dan salam, tiap tombol memutar
 * potongannya. Satu suara pada satu waktu, hanya saat ditekan. Gagal = pesan yang terlihat, bukan diam.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import SOUND from "./intro-sound.json";

const FILE = "/intro/suara.m4a";
const CLIPS = SOUND as unknown as Record<string, [start: number, seconds: number]>;
export const hasClip = (id: string) => id in CLIPS;
export const wordClip = (word: string) => `w:${word}`;

export type IntroSound = {
  /** Rangkaian yang sedang berbunyi. */
  now: string | null;
  failed: boolean;
  /** Menekan tombol yang sama menghentikan suaranya. */
  toggle: (series: string, clips?: string[]) => void;
  stop: () => void;
};

export function useIntroSound(): IntroSound {
  const audio = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  const timer = useRef(0);
  const [now, setNow] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const stop = useCallback(() => {
    turn.current += 1;
    window.clearTimeout(timer.current);
    audio.current?.pause();
    setNow(null);
  }, []);

  const start = useCallback((series: string, clips: string[]) => {
    const id = ++turn.current;
    window.clearTimeout(timer.current);
    const list = clips.filter(hasClip);
    const el = (audio.current ??= new Audio(FILE));
    const fail = (e?: unknown) => {
      // Diganti suara lain sebelum sempat berbunyi: bukan kegagalan
      if (id !== turn.current || (e instanceof DOMException && e.name === "AbortError")) return;
      turn.current += 1;
      el.pause();
      setNow(null);
      setFailed(true);
    };
    if (!list.length) return fail();
    setFailed(false);
    setNow(series);
    const run = (i: number) => {
      const [from, seconds] = CLIPS[list[i]];
      el.muted = false;
      el.currentTime = from;
      el.play().catch(fail);
      const watch = () => {
        if (id !== turn.current) return;
        if (!el.ended && el.currentTime < from + seconds) {
          timer.current = window.setTimeout(watch, 20);
          return;
        }
        if (i + 1 < list.length) return run(i + 1);
        el.pause();
        setNow(null);
      };
      watch();
    };
    el.onerror = () => {
      audio.current = null; // coba lagi dari awal pada tekanan berikutnya
      fail();
    };
    if (el.readyState >= 1) return run(0);
    // iPhone hanya mengizinkan suara langsung dari ketukan: mulai tanpa bunyi, lalu pindah ke potongannya setelah datanya siap
    el.muted = true;
    el.onloadedmetadata = () => id === turn.current && run(0);
    el.play().catch(fail);
  }, []);

  const toggle = useCallback((series: string, clips: string[] = [series]) => (now === series ? stop() : start(series, clips)), [now, start, stop]);
  useEffect(() => stop, [stop]);
  return { now, failed, toggle, stop };
}
