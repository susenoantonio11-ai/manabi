"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth/auth-provider";
import { useStudent } from "@/components/portal/student-session";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { api } from "@/lib/api";
import { DEFAULT_SETTINGS, readExamSettings, saveExamSettings, sessionType, type ExamSettings, type ExamType } from "@/lib/exam-room";
import { tNow } from "@/lib/i18n/auth-i18n";
import { plannerSchema, type Planner } from "@/lib/planner-schemas";
import { sessionBriefSchema, sessionSchema, type PracticeSession, type SessionBrief } from "@/lib/practice-schemas";
import { studentLoginHref } from "@/lib/student-login";

/** Hasil satu permintaan. undefined = memuat, null = gagal. */
export type Loaded<T> = T | null | undefined;

/** Ambil data sekali per `key`. key null = jangan ambil (tamu atau belum diperlukan). Hasil key lama tidak dipakai. */
export function useLoad<T>(key: string | null, load: () => Promise<T>): Loaded<T> {
  const [state, setState] = useState<{ key: string; data: T | null } | null>(null);
  useEffect(() => {
    if (key === null) return;
    let alive = true;
    load()
      .then((data) => alive && setState({ key, data }))
      .catch(() => alive && setState({ key, data: null }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- isi permintaan sepenuhnya ditentukan oleh key
  }, [key]);
  return state && state.key === key ? state.data : undefined;
}

// ------------------------------------------------------------------ akses

/** Tamu dan akun tanpa program aktif boleh melihat halaman; memulai ujian membawa mereka ke langkah yang kurang. */
export function useExamAccess() {
  const { status } = useAuth();
  const student = useStudent();
  const signedIn = status === "authenticated";
  const access = signedIn && student.access;
  const s = student.status;
  const gateHref = !signedIn
    ? "/login?next=%2Fexam"
    : s && (!s.enrolled || (s.signed_in && !s.has_active_enrollment))
      ? PROGRAMS_HREF
      : studentLoginHref("/exam");
  return { access, signedIn, loading: signedIn && student.loading, gateHref };
}

// ------------------------------------------------------------------ data

export type RoomData = { sessions: Loaded<SessionBrief[]>; planner: Loaded<Planner>; reload: () => void };

export function useRoomData(access: boolean): RoomData {
  const [tick, setTick] = useState(0);
  const key = access ? String(tick) : null;
  const all = useLoad(key, () => api("/practice/sessions?limit=100", sessionBriefSchema.array()));
  const sessions = useMemo(() => all && all.filter((s) => sessionType(s) && s.status !== "abandoned"), [all]);
  const planner = useLoad(key, () => api("/planner?days=62", plannerSchema));
  return { sessions, planner, reload: useCallback(() => setTick((n) => n + 1), []) };
}

/** Satu sesi lengkap dengan jawaban dan kuncinya, untuk lembar jawaban. */
export function useExamSession(id: string | null): Loaded<PracticeSession> {
  return useLoad(id, () => api(`/practice/sessions/${id}`, sessionSchema));
}

export type QuestionFilters = { categories: string[]; level: number | null; difficulty?: number[]; include_unverified_keys: boolean };

// ------------------------------------------------------------------ pengaturan

let cached: ExamSettings | null = null;
const listeners = new Set<() => void>();
const snapshot = () => (cached ??= readExamSettings());

export function useExamSettings() {
  const settings = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    snapshot,
    () => DEFAULT_SETTINGS,
  );
  const update = useCallback((patch: Partial<ExamSettings>) => {
    cached = { ...snapshot(), ...patch };
    saveExamSettings(cached);
    listeners.forEach((l) => l());
  }, []);
  return [settings, update] as const;
}

// ------------------------------------------------------------------ mulai ujian

export type StartRequest =
  /** Mengerjakan lagi soal yang salah, jawabannya langsung terlihat (docs/120). */
  | { type: "retry"; ids: string[] }
  | { type: Exclude<ExamType, "jlpt" | "jft">; filters: QuestionFilters; count: number; minutes: number; recommend?: boolean };

async function createSession(r: StartRequest): Promise<string> {
  if (r.type === "retry") {
    const s = await api("/practice/sessions", sessionSchema, {
      method: "POST",
      body: { mode: "learning", count: r.ids.length, filters: { question_ids: r.ids, include_unverified_keys: true } },
    });
    return `/practice/session/${s.id}`;
  }
  const s = await api("/practice/sessions", sessionSchema, {
    method: "POST",
    body: {
      mode: r.type === "quiz" ? "random" : "exam",
      count: r.count,
      recommend: r.recommend ?? false,
      time_limit_minutes: r.minutes || null,
      filters: r.filters,
    },
  });
  return `/practice/session/${s.id}`;
}

export function useStartExam() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  /** true = sesi dibuat dan halamannya sedang dibuka. */
  const start = async (r: StartRequest): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    try {
      router.push(await createSession(r));
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tNow("mock.startError"));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, start };
}
