"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth/auth-provider";
import { useStudent } from "@/components/portal/student-session";
import { isJftMaterial } from "@/components/reading/dokkai-data";
import { api } from "@/lib/api";
import { DEFAULT_SETTINGS, readExamSettings, saveExamSettings, sessionType, type ExamSettings, type ExamType, type Scale } from "@/lib/exam-room";
import { tNow } from "@/lib/i18n/auth-i18n";
import { plannerSchema, type Planner } from "@/lib/planner-schemas";
import { mockAvailabilitySchema, mockBlueprintsSchema, practiceCountSchema, sessionBriefSchema, sessionSchema, type MockAvailability, type MockBlueprint, type PracticeSession, type SessionBrief } from "@/lib/practice-schemas";
import { catalogSessionSchema, learningCatalogSchema } from "@/lib/question-bank-schemas";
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
      ? "/program"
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

export type MockScope = {
  level: number;
  source?: "bank" | "auto" | "document";
  folder_ids?: string[];
  source_document_id?: string | null;
  audio_folder_id?: string | null;
  include_unverified_keys?: boolean;
  include_unleveled?: boolean;
};
export function useMockAvailability(scope: MockScope | null): Loaded<MockAvailability> {
  return useLoad(scope && JSON.stringify(scope), () => api("/practice/mock/availability", mockAvailabilitySchema, { method: "POST", body: scope }));
}
/** Struktur dan waktu semua level, N1 sampai N5. */
export function useMockBlueprints(enabled: boolean): Loaded<MockBlueprint[]> {
  return useLoad(enabled ? "bp" : null, () => api("/practice/mock/blueprints", mockBlueprintsSchema).then((r) => r.levels));
}

export type JftPool = { level: number; ids: string[]; counts: Record<string, number>; total: number };
/** Soal simulasi JFT = materi terbit yang judul atau foldernya memuat "JFT". Satu sesi memakai satu level materi: yang soalnya terbanyak. */
export function useJftPool(enabled: boolean): Loaded<JftPool> {
  return useLoad(enabled ? "jft" : null, async () => {
    const levels = await Promise.all([1, 2, 3, 4, 5].map((level) => api(`/learning-materials/catalog?level=${level}`, learningCatalogSchema).then((c) => ({ level, c }))));
    const pools = levels.map(({ level, c }) => {
      const materials = c.materials.filter(isJftMaterial).slice(0, 50);
      const counts: Record<string, number> = {};
      for (const m of materials) for (const [cat, n] of Object.entries(m.category_counts)) counts[cat] = (counts[cat] ?? 0) + n;
      return { level, ids: materials.map((m) => m.id), counts, total: Object.values(counts).reduce((a, b) => a + b, 0) };
    });
    return pools.reduce((a, b) => (b.total > a.total ? b : a));
  });
}

export type QuestionFilters = { categories: string[]; level: number | null; difficulty?: number[]; include_unverified_keys: boolean };
/** Jumlah soal yang cocok untuk Class Exam dan Quiz, dihitung server dengan aturan yang sama seperti saat sesi dibuat. */
export function useQuestionPool(filters: QuestionFilters | null): Loaded<number> {
  return useLoad(filters && JSON.stringify(filters), () =>
    api("/practice/count", practiceCountSchema, { method: "POST", body: { mode: "exam", count: 1, filters } }).then((r) => r.matching),
  );
}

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
  | { type: "jlpt"; body: MockScope & { categories: string[]; scale: Scale; custom_minutes?: number | null; ai_analysis: boolean; audio_replay?: "once" | "free" } }
  | { type: "jft"; pool: JftPool; categories: string[]; count: number; minutes: number; unverified: boolean }
  /** Mengerjakan lagi soal yang salah, jawabannya langsung terlihat (docs/120). */
  | { type: "retry"; ids: string[] }
  | { type: Exclude<ExamType, "jlpt" | "jft">; filters: QuestionFilters; count: number; minutes: number; recommend?: boolean };

async function createSession(r: StartRequest): Promise<string> {
  if (r.type === "jlpt") {
    const s = await api("/practice/mock", sessionSchema, {
      method: "POST",
      body: { ...r.body, time_mode: r.body.custom_minutes ? "custom" : "official" },
    });
    return `/mock-exam/session/${s.id}`;
  }
  if (r.type === "jft") {
    const s = await api("/learning-materials/session", catalogSessionSchema, {
      method: "POST",
      body: {
        level: r.pool.level,
        material_ids: r.pool.ids,
        categories: r.categories,
        mode: "exam",
        exam_type: "jft",
        count: r.count,
        time_limit_minutes: r.minutes || null,
        include_unverified_keys: r.unverified,
      },
    });
    return `/practice/session/${s.session_id}`;
  }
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
