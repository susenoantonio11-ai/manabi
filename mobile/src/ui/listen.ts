/** Bertanya dengan suara lewat pengenal suara ponsel. */
import { ExpoSpeechRecognitionModule as Mic, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { useState } from "react";
import type { Lang } from "@/lib/i18n";

const TAG: Record<Lang, string> = { id: "id-ID", en: "en-US", ja: "ja-JP" };
export function useMic(lang: Lang, heard: (text: string) => void) {
  const [on, setOn] = useState(false);
  const [failed, setFailed] = useState(false);
  useSpeechRecognitionEvent("result", (e) => e.results[0] && heard(e.results[0].transcript));
  useSpeechRecognitionEvent("end", () => setOn(false));
  useSpeechRecognitionEvent("error", (e) => {
    setOn(false);
    if (e.error !== "aborted" && e.error !== "no-speech") setFailed(true);
  });
  const toggle = async () => {
    if (on) return Mic.stop();
    setFailed(false);
    try {
      if (!Mic.isRecognitionAvailable() || !(await Mic.requestPermissionsAsync()).granted) return setFailed(true);
      setOn(true);
      Mic.start({ lang: TAG[lang], interimResults: true });
    } catch {
      setOn(false);
      setFailed(true);
    }
  };
  return { on, failed, toggle };
}
