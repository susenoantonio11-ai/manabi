"use client";

/** Satu potongan suara dari paket buku kurikulum, diputar di luar halaman bukunya (soal mendengar di tab Latihan, docs/192). */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { bookSound } from "./curriculum-api";

/** "versi:berkas:detik mulai:lama", sama dengan angka di bagian bukunya. */
export const bookClip = (version: string, file: string, at: [number, number]) => `book:${version}:${file}:${at[0]}:${at[1]}`;

export function useBookClip() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  const timer = useRef(0);
  const [now, setNow] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const stop = useCallback(() => {
    turn.current += 1;
    window.clearInterval(timer.current);
    audio.current?.pause();
    setNow(null);
  }, []);
  useEffect(() => stop, [stop]);

  const toggle = useCallback(
    (key: string, clip: string) => {
      const same = key === now;
      stop();
      if (same) return;
      const [version, file, from, seconds] = clip.split(":");
      const id = turn.current;
      const el = (audio.current ??= new Audio());
      const fail = (e?: unknown) => {
        if (id !== turn.current || (e instanceof DOMException && e.name === "AbortError")) return;
        stop();
        setFailed(true);
      };
      setFailed(false);
      setNow(key);
      bookSound(version, file)
        .then(async (url) => {
          if (id !== turn.current) return;
          if (el.dataset.url !== url) {
            el.src = url;
            el.dataset.url = url;
            await new Promise<void>((r) => {
              el.onloadedmetadata = el.onerror = () => r();
            });
          }
          if (id !== turn.current) return;
          el.currentTime = Number(from);
          await el.play();
          const end = Number(from) + Number(seconds) + 0.06;
          timer.current = window.setInterval(() => {
            if (id !== turn.current) return window.clearInterval(timer.current);
            if (el.currentTime >= end || el.ended) stop();
          }, 40);
        })
        .catch(fail);
    },
    [now, stop],
  );
  return useMemo(() => ({ now, failed, toggle, stop }), [now, failed, toggle, stop]);
}
