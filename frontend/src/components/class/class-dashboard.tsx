"use client";

/**
 * Data dan alamat Smart Classroom (docs/121). Setiap halaman kelas mengirim data nyatanya lewat ClassDashboardData.
 * JFT dan Materi dari Sensei dibuka lewat halaman depan (class-front.tsx). Kelima kelas di lib/class-doors.ts dan Introduce to
 * Japanese (docs/163) langsung ke ruangnya: pelajarannya dipilih useRoomStart (docs/160).
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { z } from "zod";
import { useGuest } from "@/components/class/guest-lessons";
import { api } from "@/lib/api";
import { isDirectRoom } from "@/lib/class-doors";
import { classHistorySchema } from "@/lib/practice-schemas";

export type DashHistoryItem = {
  id: string;
  title: ReactNode;
  done: boolean;
  /** ISO atau epoch ms. null = tanggal tidak tercatat. */
  at: string | number | null;
  minutes: number | null;
  /** 0-100, null = belum ada nilai. */
  score: number | null;
  href: string;
};
/** Satu kotak pertemuan di modul yang sedang dipelajari. */
export type DashLesson = { id: string; /** Nomor pertemuan, atau namanya seperti "Hari 16". */ n: number | string; ja: string; href: string; done: boolean; /** Pertemuan yang tampil di papan pembuka. */ now: boolean };
export type ClassDashboardData = {
  /** Kelas ini di pemilih kelas dan di catatan siswa, mis. "grammar" atau "jft-kanji". */
  course: string;
  /** Contoh "N1". null = masih dimuat atau tidak ada. */
  level: string | null;
  /** true = level JLPT, selalu disebut perkiraan. */
  jlpt?: boolean;
  /** Contoh "Modul 03". */
  module: string | null;
  /** Pelajaran di papan pembuka. undefined = masih dimuat, null = belum ada. */
  next: { n: number | null; ja: string; goal: string } | null | undefined;
  /** Durasi materi bila tercatat (mis. audio Choukai). Tanpa ini dipakai lama sesi di Study Planner. */
  minutes?: number | null;
  /** Langkah papan interaktif kelas ini, mis. "見る 書く 字源". */
  steps?: string;
  moduleCount: { done: number; total: number; unit: "meeting" | "question" } | null;
  lessons: DashLesson[];
  /** null = masih dimuat. */
  history: DashHistoryItem[] | null;
  historyError?: boolean;
  /** Rata-rata nilai 0-100. Tanpa ini dihitung dari riwayat. */
  average?: number | null;
  /** Parameter URL yang dibawa saat masuk kelas (mis. pertemuan yang tampil di papan pembuka). */
  enterParams?: Record<string, string>;
  /** Bagian khusus kelas di bawah halaman depan (mis. modul Kanji). */
  extra?: (enter: EnterClass) => ReactNode;
};
/** "roadmap" = daftar pelajaran terbuka di samping papan. */
export type EnterClass = (to: "board" | "practice" | "roadmap", params?: Record<string, string>) => void;

/** Parameter URL yang menunjuk langsung ke isi kelas: tautan seperti ini melewati halaman depan. */
const DEEP = ["tab", "drill", "room", "lesson", "point", "char", "kanji", "set", "word", "q"];

/** Halaman kelas sedang menampilkan halaman depan atau ruang belajar (?view=dashboard|class). "start" = ruang tanpa halaman depan yang
 *  dibuka tanpa pelajaran, jadi pelajarannya sedang dipilih. */
export function useClassView() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const v = params.get("view");
  const view: "dashboard" | "class" | "start" = v === "class" || (v !== "dashboard" && DEEP.some((x) => params.has(x))) ? "class" : isDirectRoom(pathname) ? "start" : "dashboard";
  const openClass = useCallback(
    (extra?: Record<string, string>) => {
      const q = new URLSearchParams(params.toString());
      for (const [a, b] of Object.entries(extra ?? {})) q.set(a, b);
      q.set("view", "class");
      router.push(`${pathname}?${q}`);
    },
    [params, pathname, router],
  );
  const openDashboard = useCallback((finished = false) => {
    const q = new URLSearchParams(params.toString());
    // Pelajaran yang baru selesai dilepas dari alamat, jadi papan depan menawarkan pelajaran sesudahnya
    if (finished) for (const x of ["lesson", "point", "char", "word", "talk"]) q.delete(x);
    q.delete("tab");
    q.delete("drill");
    q.delete("room");
    q.delete("minutes");
    q.delete("step");
    q.set("view", "dashboard");
    router.replace(`${pathname}?${q}`);
  }, [params, pathname, router]);
  return { view, openClass, openDashboard };
}

const watchableSchema = z.object({ videos: z.array(z.string()), boards: z.array(z.string()) });
type Watchable = z.infer<typeof watchableSchema>;

/** Materi satu jenis yang pembahasannya sudah tayang, dimuat hanya saat ruang dibuka tanpa pelajaran. null = memuat. */
export function useWatchable(kind: "grammar" | "kanji" | "vocab" | "lesson"): Watchable | null {
  const { view } = useClassView();
  const [data, setData] = useState<Watchable | null>(null);
  const enabled = view === "start";
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    api(`/study/explainers/watchable?kind=${kind}`, watchableSchema)
      .then((x) => alive && setData(x))
      // Daftarnya gagal dimuat: kelas tetap terbuka di papannya
      .catch(() => alive && setData({ videos: [], boards: [] }));
    return () => {
      alive = false;
    };
  }, [enabled, kind]);
  return data;
}

export type StartLesson = { /** Kunci pembahasannya, sama dengan prop `explain`. */ key: string; params: Record<string, string>; /** Belum selesai dipelajari. */ open: boolean };

/**
 * Pelajaran pertama yang tampil saat ruang dibuka dari menu (docs/160). Pelajaran dari tautan selalu dipakai. Tanpa itu: pelajaran
 * berikutnya milik siswa bila punya video Sensei, lalu yang belum selesai sesudahnya yang punya video, lalu pelajaran berikutnya
 * di Smartboard. Ruangnya selalu dibuka di tab Materi (user 2027-01-02, docs/246), videonya diambil di belakang layar supaya tab
 * Pembahasan langsung bisa diputar. Tamu selalu mendapat materi contoh (docs/166).
 */
export function useRoomStart({
  lessons,
  at,
  fixed,
  watchable,
  to,
}: {
  /** Pelajaran di level atau modul yang terbuka, berurutan. null = masih dimuat. */
  lessons: StartLesson[] | null;
  /** Pelajaran berikutnya, atau pelajaran dari tautan. -1 = belum ada pelajaran. */
  at: number;
  /** Pelajaran ini ditunjuk tautan. */
  fixed: boolean;
  watchable: Watchable | null;
  /** Tautannya menuju isi lain di ruang ini (mis. pencarian kata): dibuka apa adanya di tab ini. "" = tab bawaan. */
  to?: string | null;
}) {
  const { view } = useClassView();
  const params = useSearchParams();
  const pathname = usePathname();
  const { guest, open } = useGuest();
  let target: string | null = null;
  if (view === "start" && (to != null || (lessons && watchable))) {
    const q = new URLSearchParams(params.toString());
    q.set("view", "class");
    if (to != null) {
      if (to) q.set("tab", to);
    } else {
      const canWatch = (x: StartLesson | undefined) => !!x && watchable!.videos.includes(x.key);
      const next = lessons![at];
      const samples = guest && !fixed ? lessons!.filter((x) => open(x.key)) : [];
      const lesson = samples.length ? (samples.find(canWatch) ?? samples.find((x) => watchable!.boards.includes(x.key)) ?? samples[0]) : fixed || canWatch(next) ? next : (lessons!.slice(Math.max(at, 0)).find((x) => x.open && canWatch(x)) ?? next);
      for (const [a, b] of Object.entries(lesson?.params ?? {})) q.set(a, b);
      q.set("tab", "board");
    }
    target = `${pathname}?${q}`;
  }
  useEffect(() => {
    // Hanya query-nya yang berganti. Lewat router.replace halamannya diminta lagi ke server sebelum pelajarannya tampil (docs/239)
    if (target) window.history.replaceState(null, "", target);
  }, [target]);
}

/** Riwayat latihan satu kategori dan level milik akun ini (GET /practice/class-history). null = memuat. */
export function useClassHistory(category: string | null, level: number | null) {
  const { view } = useClassView();
  const key = `${category}|${level ?? ""}`;
  const [state, setState] = useState<{ key: string; items: DashHistoryItem[]; average: number | null; error: boolean } | null>(null);
  // Dimuat ulang setiap kembali ke halaman depan atau tab Catatan supaya latihan yang baru selesai langsung tercatat.
  const notes = useSearchParams().get("tab") === "notes";
  const { guest } = useGuest();
  const enabled = !guest && (view === "dashboard" || (view === "class" && notes)) && !!category;
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    api(`/practice/class-history?category=${category}${level ? `&level=${level}` : ""}`, classHistorySchema)
      .then(
        (r) =>
          alive &&
          setState({
            key,
            average: r.average_pct,
            error: false,
            items: r.items.map((x) => ({
              id: x.id,
              title: `${x.title} (${x.answered}/${x.total})`,
              done: x.status !== "in_progress",
              at: x.last_at,
              minutes: x.minutes,
              score: x.score_pct,
              href: `/practice/session/${x.id}`,
            })),
          }),
      )
      .catch(() => alive && setState({ key, items: [], average: null, error: true }));
    return () => {
      alive = false;
    };
  }, [enabled, category, level, key]);
  const cur = state?.key === key ? state : null;
  return { history: cur?.items ?? null, average: cur?.average ?? null, historyError: cur?.error ?? false };
}
