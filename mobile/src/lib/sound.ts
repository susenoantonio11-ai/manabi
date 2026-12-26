/** Satu suara pada satu waktu, hanya saat ditekan. Menekan tombol yang sama menghentikannya, gagal = pesan yang terlihat. */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { useEffect, useSyncExternalStore } from "react";
import { source, type Clip } from "./clips";
import { voiceAtom } from "./voice";

type State = { now: string | null; failed: string | null; /** Yang terakhir terdengar sampai selesai. */ done?: string | null };
let state: State = { now: null, failed: null };
const listeners = new Set<() => void>();
const set = (s: State) => {
  state = s;
  listeners.forEach((f) => f());
};
let player: AudioPlayer | null = null;
let loaded: number | string | null = null;
let turn = 0;
let range = { from: 0, to: 0 };
/** Sudah sampai mana suara yang sedang diputar, 0 sampai 1. */
export const progress = () => (state.now && player && range.to > range.from ? Math.min(1, Math.max(0, (player.currentTime - range.from) / (range.to - range.from))) : 0);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Pembaca artikel ikut berhenti saat suara lain ditekan, supaya tidak pernah dua suara sekaligus. */
export const others = new Set<() => void>();

export function stop() {
  turn += 1;
  player?.pause();
  if (state.now) set({ now: null, failed: null });
}

async function run(id: string, clips: Clip[]) {
  const mine = ++turn;
  const live = () => mine === turn;
  others.forEach((f) => f());
  set({ now: id, failed: null });
  try {
    if (!clips.length) throw new Error("tanpa suara");
    if (!player) {
      player = createAudioPlayer(null, { updateInterval: 100 });
    }
    await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "duckOthers", shouldPlayInBackground: false });
    for (const c of clips) {
      const src = await source(c);
      if (!live()) return;
      const p = player;
      p.pause();
      if (src !== loaded) {
        p.replace(typeof src === "number" ? src : { uri: src });
        loaded = src;
        for (let i = 0; !p.isLoaded || !p.duration; i++) {
          if (i > 200) throw new Error("berkas suara tidak terbuka");
          await sleep(40);
          if (!live()) return;
        }
      }
      const from = c.from ?? 0;
      const to = Math.min(c.to ?? Infinity, p.duration);
      range = { from, to };
      await p.seekTo(from, 0, 0);
      if (!live()) return;
      const rate = "tts" in c ? voiceAtom.get().rate : 1;
      p.setPlaybackRate(rate);
      p.play();
      // Penjaga: suara yang macet tidak boleh menggantung tombolnya
      const limit = Date.now() + ((to - from) * 1000) / rate + 4000;
      while (live() && p.currentTime < to - 0.02 && Date.now() < limit) await sleep(20);
      if (!live()) return;
      p.pause();
      await sleep(120);
    }
    if (live()) set({ now: null, failed: null, done: id });
  } catch {
    loaded = null;
    if (live()) set({ now: null, failed: id });
  }
}

export function useSound() {
  const s = useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => state,
    () => state,
  );
  useEffect(() => stop, []);
  return { ...s, toggle: (id: string, clips: Clip[]) => (state.now === id ? stop() : void run(id, clips)) };
}
