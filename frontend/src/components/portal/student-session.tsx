"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { api } from "@/lib/api";
import type { Visitor } from "@/lib/class-doors";
import { studentStatusSchema, type StudentStatus } from "@/lib/student-schemas";

/**
 * Sesi Student Portal, terpisah dari sesi akun MANABI. Akun yang sudah login tetap harus login
 * Student Portal (Student ID + password portal) sebelum Manabi Studio, Academic, dan Tsunagu terbuka.
 */
type StudentState = {
  /** null selama dimuat atau bila belum ada sesi akun. */
  status: StudentStatus | null;
  loading: boolean;
  access: boolean;
  reload: () => Promise<void>;
  signOut: () => Promise<void>;
};

const StudentContext = createContext<StudentState | null>(null);

export function StudentSessionProvider({ children }: { children: ReactNode }) {
  const { status: authStatus, user } = useAuth();
  const [status, setStatus] = useState<StudentStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (authStatus !== "authenticated") {
      setStatus(null);
      setLoading(authStatus === "loading");
      return;
    }
    setLoading(true);
    try {
      setStatus(await api("/student-portal/me", studentStatusSchema));
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, [authStatus]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkronisasi sesi siswa dari server
    void load();
  }, [load, user?.id]);

  const signOut = useCallback(async () => {
    await api("/student-portal/logout", null, { method: "POST" }).catch(() => undefined);
    await load();
  }, [load]);

  const access = !!status?.access || user?.role === "admin";
  return (
    <StudentContext.Provider value={{ status, loading, access, reload: load, signOut }}>{children}</StudentContext.Provider>
  );
}

/** Pengunjung kelas (docs/160): siswa dan akun official membuka semua materi, yang lain hanya materi contohnya (docs/166). null = masih dimuat. */
export function useVisitor(): Visitor | null {
  const { status: auth } = useAuth();
  const { status, loading, access } = useStudent();
  if (auth === "anonymous") return "other";
  if (auth !== "authenticated" || loading) return null;
  // Siswa yang belum masuk dengan ID Siswa tetap diarahkan ke ruangnya, di sana ada tombol masuknya. Begitu juga bila datanya gagal dimuat.
  return access || !status || (status.enrolled && !(status.signed_in && !status.has_active_enrollment)) ? "student" : "other";
}

export function useStudent() {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error("useStudent harus dipakai di dalam StudentSessionProvider");
  return ctx;
}
