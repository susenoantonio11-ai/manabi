import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

const CALM = "(prefers-reduced-motion: reduce)";
const watchCalm = (tell: () => void) => {
  const m = matchMedia(CALM);
  m.addEventListener("change", tell);
  return () => m.removeEventListener("change", tell);
};
export const useCalm = () => useSyncExternalStore(watchCalm, () => matchMedia(CALM).matches, () => false);

type Show = {
  /** Menggambar panel pada detik ke-t. */
  draw: (t: number) => void;
  /** Lama satu putaran (detik). */
  length: number;
  /** Detik yang ditampilkan diam bila perangkat meminta gerakan dikurangi. */
  still: number;
  /** Jam berikutnya dari suara yang sedang diputar. null = jam biasa. */
  follow?: (t: number) => number | null;
  /** Panel berhenti: dijeda atau tidak terlihat di layar. */
  rest?: () => void;
  /** Putaran selesai. */
  loop?: () => void;
};

/** Jam panel yang berjalan sendiri di beranda (docs/242): berhenti saat dijeda atau di luar layar, dan bisa dilompati. */
export function useShow(box: RefObject<HTMLElement | null>, show: Show) {
  const calm = useCalm();
  const [choice, setPaused] = useState<boolean | null>(null);
  const paused = choice ?? calm;
  const now = useRef(0);
  const latest = useRef(show);
  useEffect(() => {
    latest.current = show;
  });
  const seek = useCallback((t: number) => {
    now.current = t;
    latest.current.draw(t);
  }, []);
  useEffect(() => seek(calm ? latest.current.still : 0), [calm, seek]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const redraw = () => latest.current.draw(now.current);
    window.addEventListener("resize", redraw);
    if (paused) {
      latest.current.rest?.();
      return () => window.removeEventListener("resize", redraw);
    }
    let frame = 0;
    let last = 0;
    const step = (at: number) => {
      const s = latest.current;
      let t = s.follow?.(now.current) ?? now.current + Math.min(0.1, last ? (at - last) / 1000 : 0);
      last = at;
      if (t >= s.length) {
        t -= s.length;
        s.loop?.();
      }
      now.current = t;
      s.draw(t);
      frame = requestAnimationFrame(step);
    };
    const eye = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (e.isIntersecting) frame = requestAnimationFrame(step);
      else latest.current.rest?.();
    });
    eye.observe(el);
    return () => {
      eye.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", redraw);
    };
  }, [box, paused]);
  return { paused, setPaused, seek };
}

/** 0 sampai 1 selama waktu x dari lama d. */
export const ramp = (x: number, d: number) => Math.min(1, Math.max(0, x / d));
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
