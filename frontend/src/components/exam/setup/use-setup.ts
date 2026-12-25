"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { packagesSchema, savedSetSchema, setupPlanSchema, type SavedSet, type SetupBody, type SetupPlan } from "@/lib/exam-setup";
import { useLoad } from "../use-exam";

/** Susunan soal untuk pilihan ini. Susunan sebelumnya tetap terlihat selama yang baru dihitung. */
export function usePlan(body: SetupBody | null) {
  const key = body && JSON.stringify(body);
  const [state, setState] = useState<{ key: string; plan: SetupPlan | null; failed: boolean } | null>(null);
  const [tries, setTries] = useState(0);
  const first = useRef(true);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    // Tombol yang ditekan beruntun cukup satu permintaan
    const t = setTimeout(
      () => {
        first.current = false;
        api("/practice/setup/plan", setupPlanSchema, { method: "POST", body: JSON.parse(key) })
          .then((plan) => alive && setState({ key, plan, failed: false }))
          .catch(() => alive && setState({ key, plan: null, failed: true }));
      },
      first.current ? 0 : 220,
    );
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [key, tries]);
  return { plan: state?.plan ?? null, fresh: !!key && state?.key === key, failed: !!state?.failed && state.key === key, retry: useCallback(() => setTries((n) => n + 1), []) };
}

/** Daftar paket hanya bergantung pada jenis, level, dan kelas, bukan pada aturan mainnya. */
export function usePackages(body: SetupBody | null) {
  const base = body && { kind: body.kind, exam: body.exam, level: body.level, category: body.category, unverified: body.unverified };
  return useLoad(base && JSON.stringify(base), () => api("/practice/setup/packages", packagesSchema, { method: "POST", body: base }));
}

export function useHistory(enabled: boolean) {
  return useLoad<SavedSet[]>(enabled ? "sets" : null, () => api("/practice/setup/history", savedSetSchema.array()));
}
