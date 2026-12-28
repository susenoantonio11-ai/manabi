"use client";

/**
 * Suara Smart Classroom (docs/59, docs/121), dipasang sekali di ClassShell dan dipakai papan, Kamus, Chat, dan Pembahasan.
 * Suara server dulu (Jepang VOICEVOX, Indonesia dan Inggris Supertonic 3), suara perangkat hanya cadangan.
 * Jawaban chat Sensei hanya memakai suara server (docs/151): suara perangkat berbeda-beda di setiap laptop.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { PlayerVoice } from "@/components/class/explainer-player";
import { answerLang, SenseiVoice, serverSpeaks, serverVoiceStatus, splitForVoice, suitsServerVoice, type ServerVoice, type ServerVoiceStatus } from "@/lib/sensei-voice";
import { speechSupported } from "@/lib/speech";

/** Hasil membacakan jawaban: berbunyi, mesin suara sedang mati, atau bahasanya belum punya suara di server. */
export type AnswerSound = "spoken" | "off" | "noLang";
const VOICE_KEY = "manabi.vc.voice";

/** deviceOnly = tamu: kalimat lepas dibacakan suara perangkat, narasi papan tetap dari server (docs/166). */
export function useClassVoice(deviceOnly = false) {
  const voiceRef = useRef<SenseiVoice | null>(null);
  /** Diisi pemutar video Pembahasan: dihentikan saat suara lain mulai (docs/65). */
  const interruptRef = useRef<(() => void) | null>(null);
  const [server, setServer] = useState<ServerVoiceStatus | null>(null);
  const [device, setDevice] = useState(false);
  const [voice, setVoice] = useState<ServerVoice>("male");
  /** Teks yang sedang dibacakan, untuk tombol suara di Kamus. */
  const [playing, setPlaying] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dukungan suara dan pilihan suara hanya bisa dibaca di browser
    setDevice(speechSupported());
    try {
      if (window.localStorage.getItem(VOICE_KEY) === "female") setVoice("female");
    } catch {
      /* localStorage diblokir: suara bawaan */
    }
    const player = new SenseiVoice(() => undefined);
    voiceRef.current = player;
    let alive = true;
    void serverVoiceStatus().then((st) => alive && setServer(st));
    return () => {
      alive = false;
      player.dispose();
      voiceRef.current = null;
    };
  }, []);

  /** Naik setiap kali suara dimulai atau dihentikan, supaya jawaban yang masih menunggu server tidak menyusul berbunyi. */
  const turn = useRef(0);
  const stop = useCallback(() => {
    turn.current++;
    interruptRef.current?.();
    voiceRef.current?.stop();
    setPlaying(null);
  }, []);

  const speak = useCallback(
    async (text: string, lang = "ja-JP", speed = 1) => {
      const player = voiceRef.current;
      if (!player || !text.trim()) return;
      turn.current++;
      interruptRef.current?.();
      player.unlock();
      setPlaying(text);
      let result: "done" | "stopped" | "failed" = "failed";
      const code = lang.slice(0, 2).toLowerCase();
      if (!deviceOnly && serverSpeaks(server, lang) && (code !== "ja" || suitsServerVoice(text, lang))) {
        result = await player.speakServer(splitForVoice(text, code === "ja" ? undefined : 220), { voice, lang: code, speed });
      }
      if (result === "failed" && speechSupported()) result = await player.speakDevice(text, lang, speed);
      if (result !== "stopped") setPlaying((p) => (p === text ? null : p));
    },
    [server, voice, deviceOnly],
  );

  /** Bacakan kalimat Jepang berurutan dengan suara server saja, onAt dipanggil setiap kali kalimat berikutnya mulai. */
  const read = useCallback(
    async (sentences: string[], onAt: (i: number) => void): Promise<"done" | "stopped" | "failed"> => {
      const player = voiceRef.current;
      if (!player) return "failed";
      const mine = ++turn.current;
      interruptRef.current?.();
      player.stop();
      player.unlock();
      setPlaying(null);
      let st = await serverVoiceStatus();
      if (!serverSpeaks(st, "ja")) st = await serverVoiceStatus(true);
      if (mine !== turn.current) return "stopped";
      setServer(st);
      if (!serverSpeaks(st, "ja")) return "failed";
      const chunks = sentences.flatMap((s, i) => splitForVoice(s).map((text) => ({ text, i })));
      return player.speakServer(chunks.map((c) => c.text), { voice, onChunk: (n) => mine === turn.current && onAt(chunks[n].i) });
    },
    [voice],
  );

  /** Bacakan jawaban Sensei dalam bahasa jawabannya. Selain "spoken", jawabannya hanya tertulis. */
  const answer = useCallback(
    async (text: string, answered: string): Promise<AnswerSound> => {
      const player = voiceRef.current;
      if (!player || !text.trim()) return "spoken";
      const mine = ++turn.current;
      interruptRef.current?.();
      player.stop();
      setPlaying(null);
      const lang = answerLang(text, answered);
      let st = await serverVoiceStatus();
      if (!serverSpeaks(st, lang)) st = await serverVoiceStatus(true);
      if (mine !== turn.current) return "spoken";
      setServer(st);
      if (!serverSpeaks(st, lang)) return st.available && serverSpeaks(st, "en") ? "noLang" : "off";
      return (await player.speakServer(splitForVoice(text, lang === "ja" ? undefined : 220), { voice, lang, keep: false })) === "failed" ? "off" : "spoken";
    },
    [voice],
  );
  /** Panggil di dalam klik mikrofon: Safari menolak suara yang baru disiapkan setelah jawabannya datang. */
  const ready = useCallback(() => voiceRef.current?.unlock(), []);

  const pickVoice = (v: ServerVoice) => {
    setVoice(v);
    try {
      window.localStorage.setItem(VOICE_KEY, v);
    } catch {
      /* localStorage diblokir */
    }
  };

  const onSpeaking = useCallback((on: boolean) => on && setPlaying(null), []);
  const player: PlayerVoice = {
    voiceRef,
    serverReady: !!server?.available,
    languages: server?.languages ?? ["ja"],
    narrator: server?.narrator,
    voice,
    onSpeaking,
    interruptRef,
  };
  return {
    player,
    playing,
    speak,
    read,
    answer,
    ready,
    /** Tekan sekali = dengar, tekan lagi = berhenti. */
    toggle: (text: string, lang?: string) => (playing === text ? stop() : void speak(text, lang)),
    stop,
    voice,
    voices: server?.available ? (server.voices ?? []) : [],
    pickVoice,
    canSpeak: (!deviceOnly && !!server?.available) || device,
  };
}
export type ClassVoice = ReturnType<typeof useClassVoice>;

/** Bel sekolah ウェストミンスターの鐘 dari osilator browser, tanpa berkas suara. */
export function ringBell() {
  const Ctx = window.AudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  let at = ctx.currentTime + 0.05;
  [659.26, 523.25, 587.33, 392, 392, 587.33, 659.26, 523.25].forEach((hz, i) => {
    [0.16, 0.05, 0.02].forEach((level, h) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = hz * (h + 1);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 1.35);
    });
    at += i === 3 ? 0.97 : 0.52;
  });
  window.setTimeout(() => void ctx.close(), (at - ctx.currentTime + 1.6) * 1000);
}
