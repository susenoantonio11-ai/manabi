"use client";

import { useState, type RefObject } from "react";

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Pemutar video dan audio di beranda. Hanya satu yang berbunyi: yang lain berhenti saat satu diputar. */
export function usePlayer<T extends HTMLMediaElement>(ref: RefObject<T | null>, onTime?: (t: number, playing: boolean) => void) {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [fresh, setFresh] = useState(true);
  const play = () => {
    const el = ref.current;
    if (!el) return;
    document.querySelectorAll<HTMLMediaElement>(".hm video, .hm audio").forEach((o) => o !== el && o.pause());
    // Ditolak browser atau berkas gagal dimuat: tombol tetap "Putar"
    void el.play().catch(() => setPlaying(false));
  };
  const seek = (t: number) => {
    if (ref.current) ref.current.currentTime = t;
    setTime(t);
    setFresh(false);
  };
  return {
    time,
    playing,
    fresh,
    seek,
    play,
    toggle: () => (ref.current?.paused === false ? ref.current.pause() : play()),
    /** Kembali ke sampul, seperti belum pernah diputar. */
    restart: () => {
      ref.current?.load();
      setTime(0);
      setPlaying(false);
      setFresh(true);
    },
    bind: {
      onTimeUpdate: () => {
        const el = ref.current;
        if (!el) return;
        setTime(el.currentTime);
        onTime?.(el.currentTime, !el.paused);
      },
      onPlay: () => {
        setPlaying(true);
        setFresh(false);
      },
      onPause: () => setPlaying(false),
      onEnded: () => setPlaying(false),
    },
  };
}

export const PLAY = "M7 4l14 8-14 8z";
export const PAUSE = "M6 4h4v16H6zM14 4h4v16h-4z";

/** Tombol bulat putar atau jeda. */
export function RoundButton({ on, label, className, onClick, testId }: { on?: boolean; label: string; className: string; onClick: () => void; testId?: string }) {
  return (
    <button type="button" className={`hm-round ${className}`} onClick={onClick} aria-label={label} data-testid={testId}>
      <svg viewBox="0 0 24 24" aria-hidden>
        <path d={on ? PAUSE : PLAY} />
      </svg>
    </button>
  );
}
