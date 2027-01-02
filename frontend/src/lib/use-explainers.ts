"use client";

/**
 * Isi pembahasan materi yang sedang dibuka: naskah bersuara dan video avatar yang sudah disetujui. Dimuat SEKALI di
 * ruang kelas dan dipakai bersama oleh tab Pembahasan dan Smartboard, supaya isinya selalu sama (docs/66).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { api } from "@/lib/api";
import { explainerListSchema, patternTipSchema, type ExplainLang, type Explainer, type ExplainTarget, type PatternTip } from "@/lib/explainers";
import { captionSchema, coolVideo, explainerVideoListSchema, warmVideo, type ExplainerVideo } from "@/lib/explainer-videos";

const PREF_KEY = "manabi.explainer.pref";
/** Jarak pengecekan narasi baru. Hanya penanda versi yang dibaca, naskah diunduh bila versinya berubah. */
const CHECK_MS = 8000;
const tipListSchema = z.array(patternTipSchema.extend({ key: z.string() }));
const versionSchema = z.object({ version: z.string() });
/** Papan pelajaran yang disusun akun official di Smart Classroom (docs/149). */
export const lessonBoardSchema = z.object({ key: z.string(), captions: z.array(captionSchema) });
export type LessonBoard = z.infer<typeof lessonBoardSchema>;

/** video = video avatar yang diunggah guru (docs/65), voice = papan dengan suara server. */
export type ExplainView = "video" | "voice";
export type ExplainPref = { lang: ExplainLang; speed: number; cc: boolean; view: ExplainView; /** Bahasa subtitle, null = sesuai ucapan (docs/102). */ sub: string | null; /** Bahasa suara video, null = suara asli (docs/103). */ dub: string | null };

export function readPref(): Partial<ExplainPref> {
  try {
    return JSON.parse(window.localStorage.getItem(PREF_KEY) ?? "{}") as Partial<ExplainPref>;
  } catch {
    return {};
  }
}

export function savePref(p: Partial<ExplainPref>) {
  try {
    window.localStorage.setItem(PREF_KEY, JSON.stringify({ ...readPref(), ...p }));
  } catch {
    /* abaikan */
  }
}

export type Explained =
  | { state: "locked" | "none" | "loading" | "failed" }
  | { state: "ready"; key: string; scripts: Explainer[]; videos: ExplainerVideo[] };

/** Tampilan yang dipakai siswa: video bila ada, kecuali siswa memilih papan bersuara. */
export function pickView({ scripts, videos }: { scripts: Explainer[]; videos: ExplainerVideo[] }, pref: Partial<ExplainPref>) {
  const video: ExplainerVideo | undefined = videos.find((v) => v.lang === pref.lang) ?? videos[0];
  const view: ExplainView = !video ? "voice" : !scripts.length ? "video" : (pref.view ?? "video");
  return { video, view };
}

/** reload = muat ulang sekarang juga, dipakai setelah akun official menyimpan papan. */
export function useExplainers(target: ExplainTarget | null): { explained: Explained; boards: LessonBoard[]; /** コツ pola yang sedang dibuka. */ tip: PatternTip | null; reload: () => Promise<void> } {
  const query = (target?.keys ?? []).map((x) => `key=${encodeURIComponent(x)}`).join("&");
  const [data, setData] = useState<{ query: string; list: Explainer[] | null; videos: ExplainerVideo[]; boards: LessonBoard[]; tips: z.infer<typeof tipListSchema> } | null>(null);
  const again = useRef<() => Promise<void>>(async () => undefined);
  const locked = !!target?.locked;
  useEffect(() => {
    if (!query || locked) return;
    let alive = true;
    let seen: string | null = null;
    let busy = false;
    const version = () => api(`/study/explainers/version?${query}`, versionSchema).then((v) => v.version);
    const load = () =>
      Promise.all([
        api(`/study/explainers?${query}`, explainerListSchema),
        api(`/study/explainers/videos?${query}`, explainerVideoListSchema).then((videos) => {
          // Tidak menunggu papan dan tips: videonya langsung diambil di belakang layar (docs/246)
          const pref = readPref();
          const mine = videos.filter((v) => v.key === videos[0].key);
          if (alive && mine.length && pref.view !== "voice") warmVideo(mine.find((v) => v.lang === pref.lang) ?? mine[0]);
          return videos;
        }),
        api(`/study/explainers/boards?${query}`, z.array(lessonBoardSchema)),
        api(`/study/explainers/tips?${query}`, tipListSchema),
      ]).then(([list, videos, boards, tips]) => {
        if (alive) setData({ query, list, videos, boards, tips });
      });
    again.current = load;
    // Versi diminta lebih dulu tetapi tidak ditunggu, supaya pembahasannya lebih cepat tampil (docs/239)
    void version()
      .then((v) => (seen = v))
      .catch(() => undefined);
    void load()
      .catch(() => alive && setData({ query, list: null, videos: [], boards: [], tips: [] }));
    // Narasi yang disimpan atau disetujui admin langsung muncul tanpa memuat ulang halaman
    const check = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const v = await version();
        if (alive && v !== seen) {
          await load();
          seen = v;
        }
      } catch {
        /* jaringan putus: naskah yang ada tetap diputar */
      } finally {
        busy = false;
      }
    };
    const id = window.setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      coolVideo(true);
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [query, locked]);

  const reload = useCallback(() => again.current(), []);
  const mine = !locked && data?.query === query ? data : null;
  const tip = target?.keys.flatMap((x) => mine?.tips.find((y) => y.key === x) ?? [])[0] ?? null;
  const level = target?.level;
  // Satu video dipakai dua kelas: papan memakai label level kelas yang sedang dibuka, isinya tidak berubah
  const explained = useMemo(() => relabel(pick(data, target, query, locked), level), [data, query, locked, level]); // eslint-disable-line react-hooks/exhaustive-deps -- target diwakili query
  return { explained, boards: mine?.boards ?? [], tip, reload };
}

function relabel(x: Explained, level: string | undefined): Explained {
  if (x.state !== "ready" || !level) return x;
  return { ...x, scripts: x.scripts.map((s) => ({ ...s, source: { ...s.source, level } })), videos: x.videos.map((v) => ({ ...v, source: { ...v.source, level } })) };
}

function pick(data: { query: string; list: Explainer[] | null; videos: ExplainerVideo[] } | null, target: ExplainTarget | null, query: string, locked: boolean): Explained {
  if (locked) return { state: "locked" };
  if (!query) return { state: "none" };
  if (data?.query !== query) return { state: "loading" };
  if (!data.list) return { state: "failed" };
  const { list, videos } = data;
  // Kunci materi pertama yang punya naskah atau video
  const key = target!.keys.find((x) => list.some((s) => s.key === x) || videos.some((v) => v.key === x));
  if (!key) return { state: "none" };
  return { state: "ready", key, scripts: list.filter((x) => x.key === key), videos: videos.filter((x) => x.key === key) };
}
