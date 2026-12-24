"use client";

/** Subtitle video pembahasan dalam bahasa pilihan siswa (docs/102). Server menerjemahkan sekali, lalu semua siswa memakainya. */
import { useEffect, useState } from "react";
import { z } from "zod";
import { api, ApiError } from "@/lib/api";

const schema = z.object({
  state: z.enum(["ready", "making"]),
  lines: z.array(z.object({ source: z.string(), text: z.string(), tokens: z.array(z.object({ s: z.string(), r: z.string().nullable().optional() })) })),
});
export type SubtitleLine = z.infer<typeof schema>["lines"][number];
export type Subtitles = { state: "idle" | "working" | "ready" | "failed"; error: { code: string; message: string } | null; line: (source: string) => SubtitleLine | undefined; retry: () => void };

const WAIT_MS = 2500;
const TRIES = 60;
const NONE: ReadonlyMap<string, SubtitleLine> = new Map();

/** path = alamat video atau naskah di API. lang null = tidak perlu terjemahan. texts = penanda isi, berubah = diminta lagi. */
export function useSubtitles(path: string, lang: string | null, texts: string): Subtitles {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<{ key: string; lang: string; lines: ReadonlyMap<string, SubtitleLine>; state: "working" | "ready" | "failed"; error: Subtitles["error"] } | null>(null);
  const key = `${path}|${lang}|${attempt}|${texts}`;
  useEffect(() => {
    if (!lang) return;
    let alive = true;
    let timer = 0;
    let lines = NONE;
    const ask = (n: number) =>
      api(`${path}/subtitles`, schema, { method: "POST", body: { lang } })
        .then((r) => {
          if (!alive) return;
          const more = r.lines.length > lines.size;
          lines = new Map(r.lines.map((x) => [x.source, x]));
          const state = r.state === "ready" ? "ready" : n >= TRIES ? "failed" : "working";
          setData({ key, lang, lines, state, error: null });
          // Bagian berikutnya langsung diminta. Bila siswa lain sedang menunggu terjemahan yang sama, tunggu sebentar.
          if (state === "working") timer = window.setTimeout(() => void ask(n + 1), more ? 0 : WAIT_MS);
        })
        .catch((e) => alive && setData({ key, lang, lines, state: "failed", error: { code: e instanceof ApiError ? e.code : "", message: e instanceof Error ? e.message : "" } }));
    void ask(1);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [key, path, lang]);
  const now = lang && data?.key === key ? data : null;
  return {
    state: !lang ? "idle" : (now?.state ?? "working"),
    error: now?.error ?? null,
    line: (source) => now?.lines.get(source),
    retry: () => setAttempt((n) => n + 1),
  };
}
