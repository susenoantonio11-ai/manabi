"use client";

/**
 * Percakapan suara dengan マナビ先生 (docs/200): dengar, kirim, bacakan jawabannya, lalu dengar lagi sampai diakhiri.
 * Mikrofon tidak pernah menyala saat Sensei berbicara, dan mati sendiri bila tidak ada suara dua kali atau tabnya ditinggalkan.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { listen, micConsented, saveMicConsent, type HearError, type Hearing } from "@/lib/listen";

export type TalkStep = "consent" | "listen" | "think" | "speak" | "rest";
/** Hasil membacakan jawaban: berbunyi, mesin suara sedang mati, atau bahasanya belum punya suara di server. */
export type TalkSound = "spoken" | "off" | "noLang";
type TalkWork = {
  /** Kode bahasa mikrofon, mis. id-ID. */
  mic: string;
  /** Kirim ucapan ke Sensei. null = gagal, alasannya ditulis chat. */
  ask: (text: string) => Promise<string | null>;
  /** Bacakan jawabannya sampai selesai. */
  say: (reply: string) => Promise<TalkSound>;
  /** Hentikan suara yang sedang berjalan dan siapkan pemutarnya. Dipanggil di dalam klik. */
  quiet: () => void;
};
/** Jeda sebelum mikrofon menyala lagi, supaya ujung suara Sensei tidak ikut terdengar. */
const GAP = 300;

export function useTalk(work: TalkWork) {
  const now = useRef(work);
  useEffect(() => {
    now.current = work;
  });
  const [step, setStep] = useState<TalkStep | null>(null);
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [note, setNote] = useState<HearError | "off" | "noLang" | null>(null);
  /** Naik setiap kali putaran dimulai atau dihentikan, supaya putaran lama tidak menyusul. */
  const round = useRef(0);
  const ear = useRef<Hearing | null>(null);
  /** Percakapan sedang terbuka. */
  const on = useRef(false);

  const halt = useCallback(() => {
    round.current++;
    ear.current?.abort();
    ear.current = null;
    now.current.quiet();
  }, []);
  const rest = useCallback(() => {
    halt();
    setHeard("");
    setStep("rest");
  }, [halt]);

  const end = useCallback(() => {
    if (!on.current) return;
    on.current = false;
    halt();
    setStep(null);
  }, [halt]);

  const run = async () => {
    halt();
    const mine = round.current;
    const old = () => mine !== round.current;
    setNote(null);
    for (let silent = 0; ; ) {
      setHeard("");
      setStep("listen");
      ear.current = listen(now.current.mic, (x) => !old() && setHeard(x));
      const got = await ear.current.done;
      if (old()) return;
      if (!got.text) {
        if ((!got.error || got.error === "silent") && ++silent < 2) continue;
        setNote(got.error ?? "silent");
        return setStep("rest");
      }
      silent = 0;
      setHeard(got.text);
      setReply("");
      setStep("think");
      const answer = await now.current.ask(got.text);
      if (old()) return;
      if (answer === null) return setStep("rest");
      setReply(answer);
      setStep("speak");
      const sound = await now.current.say(answer);
      if (old()) return;
      if (sound !== "spoken") {
        // Jawabannya hanya tertulis: siswa perlu waktu membaca, jadi giliran berikutnya dimulai sendiri olehnya
        setNote(sound);
        return setStep("rest");
      }
      await new Promise((done) => window.setTimeout(done, GAP));
      if (old()) return;
    }
  };

  const active = step !== null;
  useEffect(() => {
    if (!active) return;
    const away = () => document.hidden && step !== "consent" && rest();
    document.addEventListener("visibilitychange", away);
    return () => document.removeEventListener("visibilitychange", away);
  }, [active, step, rest]);
  useEffect(
    () => () => {
      round.current++;
      ear.current?.abort();
    },
    [],
  );

  return {
    step,
    heard,
    reply,
    note,
    /** Panggil langsung di dalam klik. */
    open: () => {
      on.current = true;
      setReply("");
      setHeard("");
      setNote(null);
      if (micConsented()) void run();
      else setStep("consent");
    },
    agree: () => {
      saveMicConsent();
      void run();
    },
    /** Tombol utama: selesai bicara, potong ucapan Sensei, atau bicara lagi. */
    main: () => (step === "listen" ? ear.current?.stop() : void run()),
    pause: rest,
    end,
  };
}
export type Talk = ReturnType<typeof useTalk>;
