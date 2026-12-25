"use client";

/** Mikrofon Chat di Smart Classroom: pengenal suara browser (Web Speech API), hanya setelah siswa menyetujuinya. */
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/auth-i18n";

// Web Speech API (pengenalan suara) belum ada di lib.dom TypeScript.
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
function recognitionCtor(): (new () => Recognition) | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
const CONSENT_KEY = "manabi.vc.micConsent";
const consented = () => {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === "1";
  } catch {
    return false;
  }
};

export function useMic(lang: string, onHeard: (text: string) => void) {
  const { t } = useI18n();
  const [on, setOn] = useState(false);
  const [asking, setAsking] = useState(false);
  const [heard, setHeard] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  useEffect(() => () => rec.current?.abort(), []);

  const listen = () => {
    const Ctor = recognitionCtor();
    if (!Ctor) return setError(t("virtualClass.micUnsupported"));
    setError(null);
    setHeard("");
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    let final = "";
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      setHeard(final + interim);
    };
    r.onerror = (e) => {
      if (e.error !== "aborted") setError(t(/not-allowed/.test(e.error) ? "virtualClass.micDenied" : e.error === "no-speech" ? "virtualClass.micNoSpeech" : "virtualClass.micFailed"));
    };
    r.onend = () => {
      rec.current = null;
      setOn(false);
      setHeard("");
      if (final.trim()) onHeard(final);
    };
    rec.current = r;
    setOn(true);
    try {
      r.start();
    } catch {
      rec.current = null;
      setOn(false);
      setError(t("virtualClass.micFailed"));
    }
  };
  return {
    on,
    asking,
    heard,
    error,
    toggle: () => {
      if (on) rec.current?.stop();
      else if (consented()) listen();
      else setAsking(true);
    },
    answer: (yes: boolean) => {
      setAsking(false);
      if (!yes) return;
      try {
        window.localStorage.setItem(CONSENT_KEY, "1");
      } catch {
        /* localStorage diblokir: ditanya lagi lain kali */
      }
      listen();
    },
  };
}
