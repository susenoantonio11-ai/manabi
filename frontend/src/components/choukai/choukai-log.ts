"use client";

/**
 * Catatan "dengar tiga kali" (docs/116): kalimat mana yang tertangkap tiap kali mendengar, per akun, disimpan di perangkat ini
 * saja. Halaman /practice/choukai menampilkannya, dan percakapan berikutnya dipilih dari sini.
 */
import { useCallback, useEffect, useState } from "react";
import { isTalk, TALK_IDS, TALKS, type TalkId } from "./choukai-master-data";

export const PASSES = 3;
type Entry = { passes: boolean[][]; at: number };
type Log = Partial<Record<TalkId, Entry>>;

const valid = (id: string, e: unknown): e is Entry => {
  const x = e as Entry | null;
  return isTalk(id) && !!x && typeof x.at === "number" && Array.isArray(x.passes) && x.passes.length > 0 && x.passes.every((p) => Array.isArray(p) && p.length === TALKS[id].lines.length);
};

export function useListenLog(userId: string | null) {
  const key = `manabi.choukai.listen.${userId ?? "guest"}`;
  const [log, setLog] = useState<Log | null>(null);
  useEffect(() => {
    let saved: Log = {};
    try {
      saved = Object.fromEntries(Object.entries(JSON.parse(window.localStorage.getItem(key) ?? "{}")).filter(([id, e]) => valid(id, e)));
    } catch {
      /* localStorage diblokir atau rusak: mulai dari kosong */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dibaca setelah hydration
    setLog(saved);
  }, [key]);
  const save = useCallback(
    (id: TalkId, passes: boolean[][]) =>
      setLog((cur) => {
        const next = { ...cur, [id]: { passes, at: Date.now() } };
        if (!passes.length) delete next[id];
        try {
          window.localStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* localStorage diblokir */
        }
        return next;
      }),
    [key],
  );
  return { log, save };
}

/** Percakapan pertama yang belum didengar tiga kali. Semua selesai = null. */
export const nextTalk = (log: Log | null): TalkId | null => TALK_IDS.find((id) => (log?.[id]?.passes.length ?? 0) < PASSES) ?? null;

/** Catatan terakhir. */
export const lastTalk = (log: Log | null): TalkId | null => TALK_IDS.filter((id) => log?.[id]).sort((a, b) => log![b]!.at - log![a]!.at)[0] ?? null;
