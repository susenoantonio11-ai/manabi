/** Kartu ujian: pengaturan yang tersimpan, susunan soal dari server, dan satu-satunya cara memulainya. */
import { router, type Href } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { api, useLoad } from "@/lib/api";
import { atom, useAtom } from "@/lib/atom";
import { baseRules, fitRules, placeOf, sameRules, setupBody, type Body, type Cat, type Exam, type Kind, type Package, type Plan, type Quick, type Rules, type SavedSet, type Stored } from "./model";

export type Act = "sim" | "prep" | "class" | "quiz";
export type Ticket = { act: Act; exam: Exam; level: number; cat: Cat | null; scale: Quick["scale"]; count: { class: number; quiz: number; prep: number } };
export const ticketAtom = atom<Ticket>("exam-ticket", { act: "sim", exam: "jlpt", level: 5, cat: "kanji", scale: "full", count: { class: 20, quiz: 10, prep: 10 } }, true);
export const kindOf = (t: Ticket): Kind => (t.act === "sim" ? t.exam : t.act);
export const quickOf = (t: Ticket): Quick => {
  const kind = kindOf(t);
  const exam = kind === "jft" || (kind === "prep" && t.exam === "jft") ? "jft" : "jlpt";
  // JFT tidak punya kelas kanji sendiri: kanji dan kosakata satu bagian
  const cat = t.act === "sim" ? null : exam === "jft" && t.cat === "kanji" ? "vocabulary" : t.cat;
  return { exam, level: exam === "jft" ? 5 : t.level, cat, scale: kind === "jft" && t.scale === "mini" ? "half" : t.scale, count: t.act === "sim" ? 20 : t.count[t.act] };
};

const rulesAtom = atom<Partial<Record<Kind, Stored>>>("exam-rules", {}, true);
export function useRules(kind: Kind, quick: Quick) {
  const all = useAtom(rulesAtom);
  const at = placeOf(kind, quick);
  const base = baseRules(kind);
  const rules = fitRules(all[kind], at, base);
  return { base, rules, custom: !sameRules(rules, base) };
}
/** null = kembali ke pengaturan awal. */
export const saveRules = (kind: Kind, quick: Quick, rules: Rules | null) => rulesAtom.set((all) => ({ ...all, [kind]: rules ? { at: placeOf(kind, quick), rules } : undefined }));

/** Susunan soal untuk pilihan ini. Susunan sebelumnya tetap terlihat selama yang baru dihitung. */
export function usePlan(body: Body | null) {
  const key = body && JSON.stringify(body);
  const scope = body && `${body.kind}:${body.exam}:${body.level}:${body.category}`;
  const [st, setSt] = useState<{ key: string; scope: string | null; plan?: Plan; error?: unknown } | null>(null);
  const [round, setRound] = useState(0);
  const first = useRef(true);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    const timer = setTimeout(() => {
      first.current = false;
      api<Plan>("/practice/setup/plan", { method: "POST", body: JSON.parse(key) as Body })
        .then((plan) => alive && setSt({ key, scope, plan }))
        .catch((error: unknown) => alive && setSt({ key, scope, error }));
    }, first.current ? 0 : 220);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [key, scope, round]);
  return { plan: st?.scope === scope ? st?.plan : undefined, fresh: !!key && st?.key === key, error: st?.key === key ? st?.error : undefined, retry: () => setRound((n) => n + 1) };
}
export function usePackages(body: Body | null) {
  const key = body && JSON.stringify({ kind: body.kind, exam: body.exam, level: body.level, category: body.category, unverified: body.unverified });
  const [st, setSt] = useState<{ key: string; data?: { packages: Package[]; next_id: string | null }; error?: unknown } | null>(null);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    api<{ packages: Package[]; next_id: string | null }>("/practice/setup/packages", { method: "POST", body: JSON.parse(key) })
      .then((data) => alive && setSt({ key, data }))
      .catch((error: unknown) => alive && setSt({ key, error }));
    return () => {
      alive = false;
    };
  }, [key]);
  return st?.key === key ? st : null;
}
export const useSets = (on: boolean) => useLoad<SavedSet[]>(on ? "/practice/setup/history" : null);

const newSeed = () => Math.floor(Math.random() * 2 ** 31);
export type Place = { exam: Exam; level: number; cat: Cat | null };
export const roomOf = (room: SavedSet["room"], id: string, at: Place): Href => (room === "study" ? { pathname: "/belajar/[id]", params: { id, exam: at.exam, level: String(at.level), cat: at.cat ?? "all" } } : { pathname: "/ujian/[id]", params: { id } });
export const FEWEST = 10;
/** on = kartunya sedang terlihat. */
export function useRun(kind: Kind, quick: Quick, rules: Rules, on: boolean) {
  const [seed, setSeed] = useState(newSeed);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const old = rules.resume !== null;
  const body = setupBody(kind, quick, rules, seed);
  const p = usePlan(on && !old ? body : null);
  const sets = useSets(on && old);
  const chosen = old ? sets.data?.find((x) => x.id === rules.resume) : undefined;
  const total = p.plan?.total ?? 0;
  const tooFew = kind === "jlpt" && total > 0 && total < FEWEST;
  const start = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ id: string; room: SavedSet["room"] }>(chosen ? `/practice/setup/history/${chosen.id}/resume` : "/practice/setup/start", { method: "POST", body: chosen ? undefined : body });
      router.push(roomOf(r.room, r.id, chosen ? { exam: chosen.setup.exam, level: chosen.setup.level, cat: chosen.setup.category } : quick));
      setSeed(newSeed());
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return { ...p, old, chosen, sets, total, tooFew, busy, start, startError: error, ready: old ? !!chosen : !!p.plan && p.fresh && total > 0 && !tooFew };
}
export type Run = ReturnType<typeof useRun>;
/** Soal yang salah disusun menjadi latihan baru, bukan bagian dari nilai lama. */
export async function retry(ids: string[]) {
  const s = await api<{ id: string }>("/practice/sessions", { method: "POST", body: { mode: "learning", count: Math.min(100, ids.length), filters: { question_ids: ids.slice(0, 100), include_unverified_keys: true } } });
  router.push({ pathname: "/ujian/[id]", params: { id: s.id } });
}
