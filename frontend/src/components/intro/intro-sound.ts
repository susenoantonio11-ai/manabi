"use client";

/**
 * Pemutar suara Introduce to Japanese (docs/117): satu berkas berisi semua huruf, kata, dan salam bawaan,
 * dan satu berkas per hari dari buku kurikulum (docs/142). Tiap tombol memutar potongannya. Satu suara pada satu waktu, hanya saat ditekan. Gagal = pesan yang terlihat, bukan diam.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { bookSound } from "@/components/about/curriculum-api";
import SOUND from "./intro-sound.json";

const FILE = "/intro/suara.m4a";
type Clip = [start: number, seconds: number];
const CLIPS = SOUND as unknown as Record<string, Clip>;
/** Buku yang sedang dibuka (class-pack.ts). Suaranya satu berkas per hari, "book:j:16:v3" = kata ke-4 hari 16. */
let book: { version: string; sound: Record<string, { j: Record<string, Clip>; i: Record<string, Clip> }> } | null = null;
export const setBook = (b: NonNullable<typeof book>) => {
  book = b;
};
function clipOf(id: string): { file: string; load: () => Promise<string>; at: Clip } | null {
  const m = /^book:(j|i):(\d+):(.+)$/.exec(id);
  if (!m) return id in CLIPS ? { file: FILE, load: async () => FILE, at: CLIPS[id] } : null;
  const at = book?.sound[m[2]]?.[m[1] as "j" | "i"][m[3]];
  const [version, file] = [book?.version ?? "", m[1] + m[2]];
  return at ? { file: `${version}/${file}`, load: () => bookSound(version, file), at } : null;
}
export const hasClip = (id: string) => !!clipOf(id);
export const wordClip = (w: string | { word: string; clip?: string }) => (typeof w === "string" ? `w:${w}` : (w.clip ?? `w:${w.word}`));
/** Suara satu huruf. Suara bawaan dulu, yang belum ada di sana dari buku. */
export const kanaClip = (x: { romaji: string; clip?: string }) => (x.romaji in CLIPS ? x.romaji : (x.clip ?? x.romaji));
/** Memuat suara satu hari sebelum tombolnya ditekan. */
export const warmBook = (day: number) => void clipOf(`book:j:${day}:v0`)?.load().catch(() => undefined);
// WAV kosong: iPhone hanya mengizinkan suara yang dimulai langsung dari ketukan, jadi pemutarnya dibuka dulu selagi berkasnya dimuat
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

export type IntroSound = {
  /** Rangkaian yang sedang berbunyi. */
  now: string | null;
  failed: boolean;
  /** Menekan tombol yang sama menghentikan suaranya. */
  toggle: (series: string, clips?: string[]) => void;
  stop: () => void;
  slow: boolean;
  setSlow: (v: boolean) => void;
};

export function useIntroSound(): IntroSound {
  const audio = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  const timer = useRef(0);
  const [now, setNow] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const rate = useRef(1);
  const [slow, setSlowState] = useState(false);

  const stop = useCallback(() => {
    turn.current += 1;
    window.clearTimeout(timer.current);
    audio.current?.pause();
    setNow(null);
  }, []);

  const setSlow = useCallback((v: boolean) => {
    rate.current = v ? 0.7 : 1;
    if (audio.current) audio.current.playbackRate = rate.current;
    setSlowState(v);
  }, []);

  const start = useCallback((series: string, clips: string[]) => {
    const id = ++turn.current;
    window.clearTimeout(timer.current);
    const list = clips.flatMap((x) => clipOf(x) ?? []);
    const el = (audio.current ??= new Audio());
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
    const play = (i: number) => {
      const [from, seconds] = list[i].at;
      el.muted = false;
      el.currentTime = from;
      el.playbackRate = rate.current;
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
    const run = (i: number) => {
      const { file, load } = list[i];
      if (el.dataset.file === file && el.readyState >= 1) return play(i);
      if (el.dataset.file !== file) {
        el.onerror = null;
        el.onloadedmetadata = null;
        delete el.dataset.file;
        el.src = SILENCE;
        el.play().catch(() => undefined);
      }
      load()
        .then((url) => {
          if (id !== turn.current) return;
          el.onerror = () => {
            audio.current = null; // coba lagi dari awal pada tekanan berikutnya
            fail();
          };
          el.onloadedmetadata = () => id === turn.current && play(i);
          el.muted = true;
          el.dataset.file = file;
          el.src = url;
          el.play().catch(fail);
        })
        .catch(fail);
    };
    run(0);
  }, []);

  const toggle = useCallback((series: string, clips: string[] = [series]) => (now === series ? stop() : start(series, clips)), [now, start, stop]);
  useEffect(() => stop, [stop]);
  return { now, failed, toggle, stop, slow, setSlow };
}
