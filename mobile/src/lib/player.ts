/** Pembaca bacaan: kalimat demi kalimat, bisa dijeda, dilompati, diulang, dan tetap jalan saat layar mati (daftar putarnya milik sistem ponsel). */
import { createAudioPlaylist, setAudioModeAsync, type AudioPlaylist } from "expo-audio";
import { useSyncExternalStore } from "react";
import { source, ttsClip, type Clip } from "./clips";
import { others, stop as hush } from "./sound";
import { voiceAtom } from "./voice";

type State = { /** Bacaan yang dibuka pemutar ini. */ id: string | null; /** Nomor kalimat. */ at: number; on: boolean; wait: boolean; time: number; long: number; failed: boolean };
const IDLE: State = { id: null, at: 0, on: false, wait: false, time: 0, long: 0, failed: false };
/** Batas satu permintaan suara di server 300 huruf. Kalimat yang lebih panjang dipotong di 、 */
const MOST = 280;
/** Kalimat yang diunduh lebih dulu, supaya tidak ada jeda saat berpindah. */
const AHEAD = 6;

let state = IDLE;
const listeners = new Set<() => void>();
const set = (s: Partial<State>) => {
  state = { ...state, ...s };
  listeners.forEach((f) => f());
};
let title = "";
let tracks: { at: number; clip: Clip }[] = [];
let list: AudioPlaylist | null = null;
/** Potongan pertama di daftar putar sekarang, dan banyaknya yang sudah masuk. */
let first = 0;
let loaded = 0;
let turn = 0;
let filling = false;

export function pieces(ja: string): string[] {
  if (ja.length <= MOST) return [ja];
  const out = [""];
  for (const part of ja.split(/(?<=、)/)) {
    if (out[out.length - 1].length + part.length > MOST) out.push("");
    out[out.length - 1] += part;
  }
  return out;
}
const mode = () => setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "doNotMix", shouldPlayInBackground: voiceAtom.get().dark });
const shown = () => {
  const { dark } = voiceAtom.get();
  if (dark) list?.setActiveForLockScreen(true, { title, artist: "MANABI" }, { showNextTrack: true, showPreviousTrack: true });
  else list?.clearLockScreenControls();
};
const here = () => first + (list?.currentIndex ?? 0);

function drop() {
  turn += 1;
  filling = false;
  list?.clearLockScreenControls();
  list?.destroy();
  list = null;
  loaded = 0;
}
async function fill() {
  if (filling) return;
  filling = true;
  const mine = turn;
  try {
    while (mine === turn && first + loaded < tracks.length && first + loaded <= here() + AHEAD) {
      const uri = (await source(tracks[first + loaded].clip)) as string;
      if (mine !== turn) return;
      if (list) {
        list.add({ uri });
        loaded += 1;
        // Suara berikutnya baru tiba setelah yang sebelumnya habis
        if (state.wait) {
          list.skipTo(loaded - 1);
          if (state.on) list.play();
          set({ wait: false });
        }
      } else {
        list = createAudioPlaylist({ sources: [{ uri }], updateInterval: 250, loop: voiceAtom.get().loop ? "single" : "none" });
        loaded = 1;
        listen(list, mine);
        list.playbackRate = voiceAtom.get().rate;
        shown();
        if (state.on) list.play();
        set({ wait: false });
      }
    }
  } catch {
    // Kalimat yang sudah ada tetap dibacakan sampai habis, lalu pesannya terlihat
    if (mine === turn && (!list || state.wait)) set({ on: false, wait: false, failed: true });
  } finally {
    if (mine === turn) filling = false;
  }
}
function listen(l: AudioPlaylist, mine: number) {
  l.addListener("playlistStatusUpdate", (s) => {
    if (mine !== turn || state.wait) return;
    const now = first + s.currentIndex;
    const over = s.currentIndex === loaded - 1 && !s.playing && s.duration > 0 && s.currentTime >= s.duration - 0.2;
    if (state.on && over) {
      if (now + 1 < tracks.length) set({ wait: true });
      else set({ on: false, time: s.duration, long: s.duration });
    } else {
      // Dijeda dari layar kunci, telepon masuk, atau headset dicabut
      const on = s.isBuffering ? state.on : s.playing;
      set({ at: tracks[now]?.at ?? state.at, time: s.currentTime, long: s.duration || 0, on });
    }
    void fill();
  });
  l.addListener("trackChanged", () => mine === turn && void fill());
}

function start(from: number) {
  hush();
  drop();
  const i = tracks.findIndex((x) => x.at >= from);
  first = i < 0 ? 0 : i;
  set({ at: tracks[first]?.at ?? 0, on: true, wait: true, time: 0, long: 0, failed: false });
  void mode()
    .catch(() => undefined) // suaranya tetap bisa diputar tanpa pengaturan ini
    .then(fill);
}
export const player = {
  /** Membuka satu bacaan. Yang sama tidak dimulai ulang. */
  open(id: string, name: string, sentences: string[]) {
    if (state.id === id && tracks.length) return;
    drop();
    title = name;
    tracks = sentences.flatMap((ja, at) => pieces(ja.trim()).map((x) => ({ at, clip: ttsClip(x) })));
    state = { ...IDLE, id };
    set({});
  },
  toggle() {
    if (state.on) {
      list?.pause();
      return set({ on: false });
    }
    const over = here() >= tracks.length - 1 && state.long > 0 && state.time >= state.long - 0.2;
    if (!list || state.failed || over) return start(over ? 0 : state.at);
    hush();
    void mode().catch(() => undefined);
    list.play();
    set({ on: true });
  },
  to(at: number) {
    const goal = Math.max(0, Math.min(at, (tracks.at(-1)?.at ?? 0)));
    const i = tracks.findIndex((x) => x.at === goal) - first;
    if (!list || i < 0 || i >= loaded) return start(goal);
    hush();
    list.skipTo(i);
    list.play();
    set({ at: goal, on: true, wait: false, time: 0 });
    void fill();
  },
  pause() {
    if (!state.on) return;
    list?.pause();
    set({ on: false });
  },
  close() {
    drop();
    tracks = [];
    state = IDLE;
    set({});
  },
};
others.add(player.pause);
/** Pengaturan suara langsung terdengar. Suara lain = kalimat ini dibaca ulang dengan suara itu. */
let last = voiceAtom.get();
voiceAtom.subscribe(() => {
  const now = voiceAtom.get();
  const old = last;
  last = now;
  if (!list) return;
  if (now.who !== old.who) {
    if (state.on) start(state.at);
    else {
      drop();
      set({ time: 0, long: 0 });
    }
    return;
  }
  if (now.rate !== old.rate) list.playbackRate = now.rate;
  if (now.loop !== old.loop) list.loop = now.loop ? "single" : "none";
  if (now.dark !== old.dark) {
    void mode().catch(() => undefined);
    shown();
  }
});
export const usePlayer = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => state,
    () => state,
  );
