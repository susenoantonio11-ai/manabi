"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { api } from "@/lib/api";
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

export function useStudent() {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error("useStudent harus dipakai di dalam StudentSessionProvider");
  return ctx;
}
