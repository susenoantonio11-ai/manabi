"use client";

/** Sulih suara video pembahasan dalam bahasa pilihan siswa (docs/103). Server membuatnya sekali, lalu semua siswa memakainya. */
import { useEffect, useState } from "react";
import { z } from "zod";
import { api, ApiError } from "@/lib/api";

const schema = z.object({
  state: z.enum(["translating", "making", "ready", "failed"]),
  done: z.number(),
  total: z.number(),
  url: z.string().nullable(),
  credits: z.array(z.string()),
  message: z.string().nullable(),
});
export type Dub = {
  state: "idle" | "translating" | "making" | "ready" | "failed";
  /** 0..100 */
  percent: number;
  /** Berkas suara sepanjang video, sudah diunduh utuh supaya tidak tersendat. */
  src: string | null;
  credits: string[];
  error: { code: string; message: string } | null;
  retry: () => void;
};
type Now = Omit<Dub, "state" | "retry"> & { key: string; state: Exclude<Dub["state"], "idle"> };

/** Bahasa yang punya suara di server. Sama dengan LANGS di services/dubbing.py. */
export const DUB_LANGS = ["id", "en", "ja", "ko", "vi", "es"];
const WAIT_MS = 2500;
const TRIES = 480; // 20 menit

/** lang null = suara asli Sensei. texts = penanda isi, berubah = diminta lagi. */
export function useDub(videoId: string, lang: string | null, texts: string): Dub {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<Now | null>(null);
  const key = `${videoId}|${lang}|${attempt}|${texts}`;
  useEffect(() => {
    if (!lang) return;
    let alive = true;
    let timer = 0;
    let src: string | null = null;
    let seen = 0;
    const put = (x: Partial<Now> & Pick<Now, "state">) => alive && setData({ key, percent: 0, src: null, credits: [], error: null, ...x });
    const ask = async (n: number) => {
      try {
        const r = await api(`/study/explainers/videos/${videoId}/dub`, schema, { method: "POST", body: { lang, retry: n === 1 && attempt > 0 } });
        if (!alive) return;
        if (r.state === "ready" && r.url) {
          const file = await fetch(r.url);
          if (!file.ok) throw new Error();
          const blob = await file.blob();
          if (!alive) return;
          src = URL.createObjectURL(blob);
          return void put({ state: "ready", percent: 100, src, credits: r.credits });
        }
        if (r.state === "failed" || n >= TRIES) return void put({ state: "failed", error: { code: "", message: r.message ?? "" } });
        put({ state: r.state === "translating" ? "translating" : "making", percent: r.total ? Math.round((r.done / r.total) * 100) : 0 });
        // Bagian terjemahan berikutnya langsung diminta, pembuatan suara cukup ditanyakan berkala
        const more = r.state === "translating" && r.done > seen;
        seen = r.done;
        timer = window.setTimeout(() => void ask(n + 1), more ? 0 : WAIT_MS);
      } catch (e) {
        put({ state: "failed", error: { code: e instanceof ApiError ? e.code : "", message: e instanceof ApiError ? e.message : "" } });
      }
    };
    void ask(1);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      if (src) URL.revokeObjectURL(src);
    };
  }, [key, videoId, lang, attempt]);
  const now = lang && data?.key === key ? data : null;
  return {
    state: !lang ? "idle" : (now?.state ?? "making"),
    percent: now?.percent ?? 0,
    src: now?.src ?? null,
    credits: now?.credits ?? [],
    error: now?.error ?? null,
    retry: () => setAttempt((n) => n + 1),
  };
}
