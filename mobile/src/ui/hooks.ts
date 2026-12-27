import { useEffect, useState } from "react";
import { AccessibilityInfo, AppState, useWindowDimensions } from "react-native";
import KANA from "@/content/strokes.json";
import { api, load, SITE } from "@/lib/api";

/** Ponsel meminta gerakan dikurangi. */
export function useStill() {
  const [still, setStill] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
    return () => sub.remove();
  }, []);
  return still;
}
/** Rancangan dibuat di 412 titik. Ponsel sempit diperkecil, tablet tidak diperbesar terus. */
export function useScale() {
  const { width, height } = useWindowDimensions();
  return { width, height, k: Math.min(1.25, width / 412), short: height < 740 };
}

const strokeFile = (c: string) => `${SITE}/kanjivg/${c.codePointAt(0)!.toString(16).padStart(5, "0")}.json`;
/** Goresan setiap huruf. undefined = memuat, null = datanya tidak ada (ditulis jujur, tidak pernah dibuat-buat). */
export function useStrokes(text: string | undefined) {
  const [st, setSt] = useState<{ text?: string; chars?: string[][] | null }>({});
  useEffect(() => {
    if (!text) return;
    let alive = true;
    strokesOf(text)
      .then((chars) => alive && setSt({ text, chars }))
      .catch(() => alive && setSt({ text, chars: null }));
    return () => {
      alive = false;
    };
  }, [text]);
  return st.text === text ? st.chars : undefined;
}
export const strokesOf = (text: string) => Promise.all([...text].map(async (c) => (KANA as Record<string, string[]>)[c] ?? (await load<{ d: string[] }>(strokeFile(c))).d));

/** Hadir di MANABI, sama dengan web: satu tanda setiap menit selama layar belajar terbuka dan dipakai. */
let touched = Date.now();
export const touch = () => {
  touched = Date.now();
};
export function usePresence(activity: "class" | "practice" | "listening" | "cards" | "exam" | null) {
  useEffect(() => {
    if (!activity) return;
    touch();
    const send = () => {
      if (AppState.currentState !== "active" || Date.now() - touched > 5 * 60_000) return;
      api("/my-learning/presence", { method: "POST", body: { activity } }).catch(() => undefined); // menit berikutnya dicoba lagi
    };
    send();
    const timer = setInterval(send, 60_000);
    return () => clearInterval(timer);
  }, [activity]);
}
