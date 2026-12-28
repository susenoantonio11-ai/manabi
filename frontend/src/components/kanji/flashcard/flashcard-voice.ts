"use client";

/**
 * Suara di Kanji Flashcard (docs/174): hanya bacaan Jepang yang tampil di kartu, hanya dari suara server. Server mati = ditulis jujur, tidak
 * dibacakan suara perangkat.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { SenseiVoice } from "@/lib/sensei-voice";

const url = (char: string) => `/api/v1/kanji-library/kanji/${encodeURIComponent(char)}/voice?v=2`; // v naik = suara baru, browser tidak memutar simpanan lamanya

export type CardVoice = {
  /** Suara server gagal dipakai untuk kartu terakhir. */
  failed: boolean;
  /** Dipanggil di dalam klik, supaya browser mengizinkan suara yang mulai sendiri. */
  unlock: () => void;
  /** Unduh sebelum kartunya dibalik. Hanya kanji ini, unduhan kartu yang sudah lewat dibatalkan. */
  prepare: (chars: string[]) => void;
  say: (char: string) => void;
  stop: () => void;
};

export function useCardVoice(): CardVoice {
  const player = useRef<SenseiVoice | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(
    () => () => {
      player.current?.dispose();
      player.current = null;
    },
    [],
  );
  const actions = useMemo(() => {
    const get = () => (player.current ??= new SenseiVoice(() => undefined));
    return {
      unlock: () => get().unlock(),
      prepare: (chars: string[]) => player.current?.prepareClips(chars.map(url)),
      say: (char: string) => void get().playClip(url(char)).then((r) => r !== "stopped" && setFailed(r === "failed")),
      stop: () => player.current?.stop(),
    };
  }, []);
  return useMemo(() => ({ failed, ...actions }), [failed, actions]);
}
