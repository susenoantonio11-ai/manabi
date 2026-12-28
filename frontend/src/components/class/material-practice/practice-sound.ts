"use client";

/**
 * Suara latihan per materi: rekaman Choukai (potongan percakapan) dan Introduce to Japanese, suara server untuk satu kata, dan suara
 * perangkat bila tidak ada yang lain. Satu suara pada satu waktu. Kunci suaranya: "talk:…", "intro:…" (beberapa
 * potongan dipisah "|"), "word:…", "book:…" (potongan suara buku kurikulum, docs/192).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useVoicePlayer } from "@/components/choukai/choukai-play";
import { NUMBERS, QUICK, TALKS, isTalk, type Cut } from "@/components/choukai/choukai-master-data";
import { useBookClip } from "@/components/about/book-clip";
import { useIntroSound } from "@/components/intro/intro-sound";
import { speakJa, stopJa } from "@/lib/ja-voice";

export type Sounds = { now: string | null; failed: boolean; play: (key: string, sound: string) => void; stop: () => void };

/** "talk:store:0-2" = baris 1 sampai 3, "quick:3" = kalimat dan tiga balasannya, "quick:3:1" = satu balasan, "number:4". */
export function cutsOf(sound: string): Cut[] {
  const [kind, a, b] = sound.split(":");
  if (kind === "talk" && isTalk(a)) {
    const [from, to = from] = (b ?? `0-${TALKS[a].cuts.length - 1}`).split("-").map(Number);
    return TALKS[a].cuts.slice(from, to + 1);
  }
  if (kind === "quick") return b === undefined ? [{ clip: QUICK[+a].clip }, ...QUICK[+a].replies.map((r) => ({ clip: r.clip }))] : [{ clip: QUICK[+a].replies[+b].clip }];
  return kind === "number" ? [{ clip: NUMBERS[+a].clip }] : [];
}

export function useSounds(): Sounds {
  const voice = useVoicePlayer();
  const intro = useIntroSound();
  const book = useBookClip();
  const [introKey, setIntroKey] = useState<string | null>(null);
  const { stop: stopVoice, toggle: toggleVoice } = voice;
  const { stop: stopIntro, toggle: toggleIntro } = intro;
  const { stop: stopBook, toggle: toggleBook } = book;
  const stop = useCallback(() => {
    stopVoice();
    stopIntro();
    stopBook();
    stopJa();
  }, [stopVoice, stopIntro, stopBook]);
  useEffect(() => stop, [stop]);
  const now = voice.now?.series ?? book.now ?? (intro.now ? introKey : null);
  const play = useCallback(
    (key: string, sound: string) => {
      const [kind] = sound.split(":");
      const text = sound.slice(kind.length + 1);
      if (kind === "book") {
        stopVoice();
        stopIntro();
        return toggleBook(key, text);
      }
      if (kind === "intro") {
        stopVoice();
        stopBook();
        setIntroKey(key);
        return toggleIntro(key, text.split("|"));
      }
      if (kind === "word") {
        stop();
        return speakJa(text);
      }
      stopIntro();
      stopBook();
      toggleVoice(key, cutsOf(sound));
    },
    [stop, stopVoice, stopIntro, stopBook, toggleIntro, toggleBook, toggleVoice],
  );
  const failed = !!voice.failed || intro.failed || book.failed;
  return useMemo(() => ({ now, failed, play, stop }), [now, failed, play, stop]);
}
