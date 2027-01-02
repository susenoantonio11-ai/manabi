"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { MIN_MOCK_QUESTIONS } from "@/lib/exam-room";
import {
  baseRules, fitRules, newSeed, packagesSchema, readSavedRules, roomHref, rulesDiff, savedSetSchema, setupBody, setupPlanSchema, setupStartedSchema, writeSavedRules,
  type Quick, type Rules, type SavedRules, type SavedSet, type SetupBody, type SetupKind, type SetupPlan,
} from "@/lib/exam-setup";
import { enterFullscreen, exitFullscreen } from "../fullscreen";
import { useExamSettings, useLoad } from "../use-exam";

// ------------------------------------------------------------------ pengaturan yang sudah disimpan (perangkat ini)

let cached: SavedRules | null = null;
const NONE: SavedRules = {};
const listeners = new Set<() => void>();
const snapshot = () => (cached ??= readSavedRules());
/** null = kembali ke pengaturan awal. */
export function storeRules(kind: SetupKind, at: string, rules: Partial<Rules> | null) {
  cached = { ...snapshot(), [kind]: rules ? { at, rules, v: 2 } : undefined };
  writeSavedRules(cached);
  listeners.forEach((l) => l());
}
export const savedRulesOf = (kind: SetupKind) => snapshot()[kind];

/** Pengaturan yang berlaku untuk jenis dan tempat ini. custom = berbeda dari pengaturan awal. */
export function useRules(kind: SetupKind, at: string) {
  const [settings] = useExamSettings();
  const all = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    snapshot,
    () => NONE,
  );
  const base = baseRules(kind, at, settings);
  const rules = fitRules(kind, all[kind], at, base);
  return { base, rules, custom: rulesDiff(rules, base) > 0 };
}

// ------------------------------------------------------------------ data

/** Susunan soal untuk pilihan ini. Susunan sebelumnya tetap terlihat selama yang baru dihitung. */
export function usePlan(body: SetupBody | null) {
  const key = body && JSON.stringify(body);
  const scope = body ? `${body.kind}:${body.exam}:${body.level}:${body.category}` : null;
  const [state, setState] = useState<{ key: string; scope: string | null; plan: SetupPlan | null; failed: boolean } | null>(null);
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
          .then((plan) => alive && setState({ key, scope, plan, failed: false }))
          .catch(() => alive && setState({ key, scope, plan: null, failed: true }));
      },
      first.current ? 0 : 220,
    );
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [key, scope, tries]);
  // Susunan level atau jenis lain tidak boleh terlihat sebagai susunan pilihan ini
  return { plan: state && state.scope === scope ? state.plan : null, fresh: !!key && state?.key === key, failed: !!state?.failed && state.key === key, retry: useCallback(() => setTries((n) => n + 1), []) };
}

/** Daftar paket hanya bergantung pada jenis, level, dan kelas, bukan pada aturan mainnya. */
export function usePackages(body: SetupBody | null) {
  const base = body && { kind: body.kind, exam: body.exam, level: body.level, category: body.category, unverified: body.unverified };
  return useLoad(base && JSON.stringify(base), () => api("/practice/setup/packages", packagesSchema, { method: "POST", body: base }));
}

export function useHistory(enabled: boolean) {
  return useLoad<SavedSet[]>(enabled ? "sets" : null, () => api("/practice/setup/history", savedSetSchema.array()));
}

// ------------------------------------------------------------------ mulai

/** Penjaga ujian meminta layar penuh dan perangkatnya bisa. */
export const wantsFull = (r: Pick<Rules, "guard">) => r.guard.on && r.guard.full && document.fullscreenEnabled;

/** Susunan soal untuk pilihan ini dan satu-satunya cara memulainya. Dipakai kartu ujian dan halaman Persiapan. */
export function useSetupRun({ kind, quick, rules, on, failed }: { kind: SetupKind; quick: Quick; rules: Rules; on: boolean; failed: string }) {
  const router = useRouter();
  const [seed, setSeed] = useState(newSeed);
  const [busy, setBusy] = useState(false);
  const resuming = rules.resume !== null;
  const body = setupBody(kind, { ...quick, ...rules }, seed);
  const p = usePlan(on && !resuming ? body : null);
  const history = useHistory(on && resuming);
  const chosen = resuming ? (history?.find((s) => s.id === rules.resume) ?? null) : null;
  const total = p.plan?.total ?? 0;
  const tooFew = kind === "jlpt" && total > 0 && total < MIN_MOCK_QUESTIONS;
  const start = async () => {
    if (busy) return;
    const full = chosen ? chosen.room === "mock" || chosen.setup.kind === "class" : kind === "jlpt" || wantsFull(rules);
    if (full) enterFullscreen(); // harus langsung dari klik, sebelum menunggu server
    setBusy(true);
    try {
      const started = await (chosen ? api(`/practice/setup/history/${chosen.id}/resume`, setupStartedSchema, { method: "POST" }) : api("/practice/setup/start", setupStartedSchema, { method: "POST", body }));
      router.push(roomHref(started, chosen ? chosen.setup : { ...body, exam: kind === "jft" ? "jft" : body.exam }));
      setSeed(newSeed());
    } catch (e) {
      if (full) exitFullscreen();
      toast.error(e instanceof ApiError ? e.message : failed);
    }
    // Halaman ini tetap tersimpan saat siswa pindah ke ruangnya, jadi tombolnya harus hidup lagi
    setBusy(false);
  };
  return { ...p, resuming, chosen, history, total, tooFew, busy, start, ready: resuming ? !!chosen : !!p.plan && p.fresh && total > 0 && !tooFew };
}
export type SetupRun = ReturnType<typeof useSetupRun>;
