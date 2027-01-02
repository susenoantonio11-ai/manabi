"use client";

/**
 * Awal kelas bicara 話す yang benar-benar berjalan di halaman programnya (docs/252): rekaman, cabang jawaban, dan pencocokan ucapannya
 * sama dengan di kelas (speak-data.ts). Berhenti sebelum menelepon アンディさん, lanjutannya di kelas.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { FIRST, matchTurn, SAID, speakSrc, TURNS, type Who } from "@/components/choukai/speak-data";
import { listen, type HearError, type Hearing } from "@/lib/listen";
import { useSounding } from "@/lib/sounding";

const STOP = "t4";
/** key = kunci kalimat, atau "t1-0" untuk jawaban siswa. said = tulisan ucapan siswa dari mikrofon. */
export type Line = { who: Who; key: string; ja: string; said?: string };
export type Trouble = { kind: HearError | "sound" } | { kind: "miss"; heard: string };

const OPENING: Line = { who: SAID[FIRST].who, key: FIRST, ja: SAID[FIRST].ja };

export function useSpeakDemo(quietOthers: () => void) {
  const [at, setAt] = useState("idle");
  const [line, setLine] = useState<Line>(OPENING);
  const [sound, setSound] = useState(false);
  const [held, setHeld] = useState(false);
  const [rec, setRec] = useState(false);
  const [heard, setHeard] = useState("");
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  useSounding(sound);
  const audio = useRef<HTMLAudioElement | null>(null);
  const timer = useRef(0);
  const ear = useRef<Hearing | null>(null);

  const quiet = useCallback(() => {
    window.clearTimeout(timer.current);
    if (audio.current) audio.current.onended = audio.current.onerror = null;
    audio.current?.pause();
    ear.current?.abort();
    ear.current = null;
    setSound(false);
    setRec(false);
    setHeard("");
  }, []);
  useEffect(() => quiet, [quiet]);

  const play = (key: string, after?: () => void) => {
    quiet();
    quietOthers();
    setTrouble(null);
    const el = (audio.current ??= new Audio());
    const end = (ok: boolean) => {
      window.clearTimeout(timer.current);
      el.onended = el.onerror = null;
      setSound(false);
      if (!ok) {
        setHeld(true);
        return setTrouble({ kind: "sound" });
      }
      if (after) timer.current = window.setTimeout(after, 500);
    };
    setSound(true);
    el.onended = () => end(true);
    el.onerror = () => end(false);
    el.src = speakSrc(key);
    el.play().catch((e: unknown) => {
      if (!(e instanceof DOMException && e.name === "AbortError")) end(false);
    });
    // Penjaga bila onended tidak datang
    timer.current = window.setTimeout(() => end(true), (SAID[key].seconds + 2.5) * 1000);
  };

  const go = (id: string) => {
    setHeld(false);
    if (id === STOP) return setAt("end");
    setAt(id);
    if (id in TURNS) return;
    const s = SAID[id];
    setLine({ who: s.who, key: id, ja: s.ja });
    play(id, () => next.current(s.next));
  };
  const next = useRef(go);
  useEffect(() => {
    next.current = go;
  });

  const turn = TURNS[at];
  const answer = (i: number, said?: string) => {
    if (!turn) return;
    quiet();
    setTrouble(null);
    setLine({ who: "r", key: `${at}-${i}`, ja: turn.options[i].ja, said });
    setAt(`${at}>`);
    timer.current = window.setTimeout(() => next.current(turn.options[i].next), 1700);
  };
  const talk = () => {
    if (!turn) return;
    if (rec) return ear.current?.stop();
    quiet();
    quietOthers();
    setTrouble(null);
    setRec(true);
    const h = (ear.current = listen("ja-JP", setHeard));
    void h.done.then((r) => {
      if (ear.current !== h) return;
      ear.current = null;
      setRec(false);
      setHeard("");
      if (r.error) return setTrouble({ kind: r.error });
      if (!r.text) return;
      const i = matchTurn(r.text, turn);
      if (i === null) setTrouble({ kind: "miss", heard: r.text });
      else answer(i, r.text);
    });
  };
  /** Kalimat yang sedang berjalan dihentikan, termasuk jeda sesudahnya. */
  const pause = useCallback(() => {
    quiet();
    setHeld(true);
  }, [quiet]);
  const resume = () => (at.endsWith(">") ? next.current(TURNS[at.slice(0, -1)].options[Number(line.key.split("-")[1])].next) : go(at));
  /** Sedang giliran siswa: dengarkan lagi pertanyaannya. */
  const again = () => line.who !== "r" && play(line.key);

  return {
    at,
    line,
    turn,
    sound,
    rec,
    heard,
    trouble,
    /** Berjalan sendiri: rekaman berbunyi atau sebentar sebelum kalimat berikutnya. */
    running: !held && !turn && at !== "idle" && at !== "end",
    held,
    start: () => go(FIRST),
    pause,
    resume,
    talk,
    answer,
    again,
    quiet,
  };
}
