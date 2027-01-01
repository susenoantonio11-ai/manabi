"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { isOpenPage } from "@/lib/class-doors";
import { userSchema, type User } from "@/lib/schemas";

/**
 * Halaman yang boleh dibuka tanpa sesi (juga didaftarkan di src/proxy.ts). Di sini sesi yang tidak valid
 * tidak dialihkan ke /login: status menjadi "anonymous" dan halaman menampilkan kartu Login.
 */
export const OPEN_APP_PATHS = ["/exam", "/smart-classroom", "/sources", "/about", "/sertifikat"];
export const isOpenAppPath = (path: string) => isOpenPage(path) || OPEN_APP_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
/** Isinya sama untuk semua orang, jadi langsung tampil tanpa menunggu status akunnya (docs/239). */
export const isPlainPage = (path: string) => path === "/smart-classroom" || path === "/sources";

type AuthState = {
  user: User | null;
  status: "loading" | "authenticated" | "anonymous" | "error";
  error: string | null;
  reload: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthState["status"]>("loading");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setUser(await api("/users/me", userSchema));
      setStatus("authenticated");
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        if (isOpenAppPath(window.location.pathname)) {
          setUser(null);
          setStatus("anonymous");
          setError(null);
          return;
        }
        // Sesi tidak valid: bersihkan cookie penanda di server lalu ke halaman login
        await api("/auth/logout", null, { method: "POST" }).catch(() => undefined);
        // Dibaca saat runtime (bukan usePathname) agar shell aplikasi tetap bisa di-prerender
        router.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
        return;
      }
      setStatus("error");
      setError(e instanceof Error ? e.message : "Gagal memuat sesi");
    }
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkronisasi sesi dari server saat mount
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const logout = useCallback(async () => {
    await api("/auth/logout", null, { method: "POST" }).catch(() => undefined);
    setUser(null);
    router.replace("/login");
    router.refresh();
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, status, error, reload: load, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}
