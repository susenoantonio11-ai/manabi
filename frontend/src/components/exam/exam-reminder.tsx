"use client";

/**
 * Tanggal ujian siswa dan sisa harinya, dipakai pengingat di My Learning (docs/158, docs/187). Sisa harinya dihitung dari jam perangkat dan
 * berganti sendiri tepat tengah malam. Tanggalnya disimpan di akun (pengaturan target_exam_date). Belum ada = ditanya, tidak pernah ditebak.
 */
import { useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { api } from "@/lib/api";
import { userSettingsSchema } from "@/lib/schemas";

export const dayIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Selisih hari kalender, tidak terpengaruh jam atau perubahan waktu musim panas. */
export const daysTo = (iso: string, now: Date) => Math.round((Date.parse(iso) - Date.parse(dayIso(now))) / 864e5);

/** Jam perangkat, berdetak setiap detik. null = masih di server. */
export function useClock() {
  const at = useSyncExternalStore(
    (tick) => {
      const id = setInterval(tick, 1000);
      return () => clearInterval(id);
    },
    () => Math.floor(Date.now() / 1000),
    () => null,
  );
  return at === null ? null : new Date(at * 1000);
}

const DEVICE_KEY = "manabi.exam.date";
const readDevice = () => {
  try {
    return localStorage.getItem(DEVICE_KEY);
  } catch {
    return null;
  }
};
const noChange = () => () => undefined;

/** Tanggal ujian: di akun untuk siswa, di perangkat untuk pengunjung. */
export function useExamDate(planner: { plan?: { ends_on: string | null } | null } | null | undefined) {
  const { status, user, reload } = useAuth();
  const [local, setLocal] = useState<string | null>(null);
  const device = useSyncExternalStore(noChange, readDevice, () => null);
  const value = local ?? (user ? null : device) ?? user?.settings?.target_exam_date ?? planner?.plan?.ends_on ?? null;
  const save = async (next: string) => {
    if (user) {
      await api("/users/me/settings", userSettingsSchema, { method: "PATCH", body: { target_exam_date: next } });
      void reload();
    } else {
      try {
        localStorage.setItem(DEVICE_KEY, next);
      } catch {
        // Penyimpanan perangkat dimatikan: tanggalnya tetap dipakai selama halaman terbuka
      }
    }
    setLocal(next);
  };
  return { value, save, guest: !user, loading: status === "loading", suggested: device };
}
export type ExamDate = ReturnType<typeof useExamDate>;
