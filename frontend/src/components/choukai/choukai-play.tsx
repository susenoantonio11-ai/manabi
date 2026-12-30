"use client";

/**
 * Pemutar suara Daily Conversation Class (docs/116): satu <audio> per halaman, jadi suara baru selalu menghentikan yang lama dan
 * rangkaian kalimat tetap boleh berjalan di iPhone. Hanya berbunyi saat ditekan. Gagal = pesan yang terlihat, bukan diam.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import { useSounding } from "@/lib/sounding";
import { clipSrc, cutId, endOf, secondsOf, waveOf, type Cut } from "./choukai-master-data";

const SLOW = 0.75;

type Now = { series: string; cut: string; index: number; progress: number };
export type VoicePlayer = {
  now: Now | null;
  slow: boolean;
  /** Kunci rangkaian yang suaranya gagal diputar. */
  failed: string | null;
  toggle: (series: string, cuts: Cut[]) => void;
  stop: () => void;
  toggleSlow: () => void;
};

export function useVoicePlayer(onDone?: (series: string) => void): VoicePlayer {
  const audio = useRef<HTMLAudioElement | null>(null);
  const queue = useRef<{ series: string; cuts: Cut[]; index: number } | null>(null);
  const frame = useRef(0);
  const [now, setNow] = useState<Now | null>(null);
  useSounding(now !== null);
  const [slow, setSlow] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const slowRef = useRef(false);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });

  const stop = useCallback(() => {
    queue.current = null;
    cancelAnimationFrame(frame.current);
    audio.current?.pause();
    setNow(null);
  }, []);

  const start = useCallback(() => {
    function run() {
      const q = queue.current;
      const el = (audio.current ??= new Audio());
      if (!q) return;
      const cut = q.cuts[q.index];
      const from = cut.from ?? 0;
      const fail = (e?: unknown) => {
        // Diganti suara lain sebelum sempat berbunyi: bukan kegagalan
        if (queue.current !== q || (e instanceof DOMException && e.name === "AbortError")) return;
        stop();
        setFailed(q.series);
      };
      let over = false;
      const next = () => {
        if (over || queue.current !== q) return;
        over = true;
        if (q.index + 1 < q.cuts.length) {
          q.index += 1;
          run();
        } else {
          stop();
          doneRef.current?.(q.series);
        }
      };
      const tick = () => {
        if (over || queue.current !== q) return;
        if (cut.to && el.currentTime >= cut.to) return next();
        setNow({ series: q.series, cut: cutId(cut), index: q.index, progress: Math.min(1, Math.max(0, (el.currentTime - from) / (endOf(cut) - from))) });
      };
      const loop = () => {
        if (over || queue.current !== q) return;
        tick();
        frame.current = requestAnimationFrame(loop);
      };
      el.onended = next;
      el.onerror = () => fail();
      el.ontimeupdate = tick; // tab di latar belakang tidak mendapat frame
      const src = clipSrc(cut.clip);
      if (!el.src.endsWith(src)) el.src = src;
      el.currentTime = from;
      el.defaultPlaybackRate = el.playbackRate = slowRef.current ? SLOW : 1;
      setNow({ series: q.series, cut: cutId(cut), index: q.index, progress: 0 });
      el.play().then(() => {
        cancelAnimationFrame(frame.current);
        loop();
      }, fail);
    }
    run();
  }, [stop]);

  const toggle = useCallback(
    (series: string, cuts: Cut[]) => {
      const same = queue.current?.series === series;
      stop();
      setFailed(null);
      if (same) return;
      queue.current = { series, cuts, index: 0 };
      start();
    },
    [start, stop],
  );
  const toggleSlow = () => {
    slowRef.current = !slow;
    setSlow(!slow);
    if (audio.current) audio.current.playbackRate = slow ? 1 : SLOW;
  };
  useEffect(() => stop, [stop]);
  return { now, slow, failed, toggle, stop, toggleSlow };
}

/** Tombol putar. Angka 1 di progres = suara habis. */
export function PlayButton({ player, series, cuts, label, labels, small, testId }: { player: VoicePlayer; series: string; cuts: Cut[]; label: string; labels: { play: string; stop: string }; small?: boolean; testId?: string }) {
  const on = player.now?.series === series;
  const Icon = on ? Square : Play;
  return (
    <button type="button" className={`cm-play${small ? " is-small" : ""}`} aria-label={`${on ? labels.stop : labels.play} ${label}`} data-playing={on} onClick={() => player.toggle(series, cuts)} data-testid={testId}>
      <Icon aria-hidden fill="currentColor" />
    </button>
  );
}

/** Gelombang suara asli. Yang sudah terdengar berwarna merah. */
export function Wave({ player, cut, bars }: { player: VoicePlayer; cut: Cut; bars?: number }) {
  const all = waveOf(cut);
  const at = (x: number) => all[Math.min(all.length - 1, x)];
  const wave = bars
    ? Array.from({ length: bars }, (_, i) => {
        const x = (i * (all.length - 1)) / (bars - 1);
        const k = Math.floor(x);
        return at(k) + (at(k + 1) - at(k)) * (x - k);
      })
    : all;
  // Rangkaian atau berkas utuh yang memuat potongan ini
  const progress = player.now?.cut === cutId(cut) ? player.now.progress : -1;
  return (
    <span className="cm-wave" aria-hidden>
      {wave.map((h, i) => (
        <i key={i} className={i / wave.length <= progress ? "is-heard" : undefined} style={{ height: `${h}%` }} />
      ))}
    </span>
  );
}

export const secondsText = (cut: Cut, locale: string) => secondsOf(cut).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
