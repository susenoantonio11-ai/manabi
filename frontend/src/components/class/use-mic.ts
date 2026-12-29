"use client";

/** Mikrofon Chat di Smart Classroom: satu pertanyaan lewat pengenal suara browser (lib/listen.ts), hanya setelah siswa menyetujuinya. */
import { useEffect, useRef, useState } from "react";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { listen, micConsented, saveMicConsent, type HearError, type Hearing } from "@/lib/listen";

export const MIC_ERROR: Record<HearError, I18nKey> = {
  unsupported: "virtualClass.micUnsupported",
  denied: "virtualClass.micDenied",
  silent: "virtualClass.micNoSpeech",
  failed: "virtualClass.micFailed",
};

export function useMic(lang: string, onHeard: (text: string) => void) {
  const { t } = useI18n();
  const [on, setOn] = useState(false);
  const [asking, setAsking] = useState(false);
  const [heard, setHeard] = useState("");
  const [error, setError] = useState<string | null>(null);
  const ear = useRef<Hearing | null>(null);
  useEffect(() => () => ear.current?.abort(), []);

  const start = () => {
    setError(null);
    setHeard("");
    setOn(true);
    ear.current = listen(lang, setHeard);
    void ear.current.done.then((r) => {
      ear.current = null;
      setOn(false);
      setHeard("");
      if (r.error) setError(t(MIC_ERROR[r.error]));
      if (r.text) onHeard(r.text);
    });
  };
  return {
    on,
    asking,
    heard,
    error,
    toggle: () => {
      if (on) ear.current?.stop();
      else if (micConsented()) start();
      else setAsking(true);
    },
    answer: (yes: boolean) => {
      setAsking(false);
      if (!yes) return;
      saveMicConsent();
      start();
    },
  };
}
