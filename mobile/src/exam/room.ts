/**
 * Data ruang ujian: waktu yang dipegang server, jawaban yang antre dan dicoba lagi saat internet putus, tanda soal, pindah bagian,
 * dan pengumpulan. Sama dengan use-simulation.ts dan session-player.tsx di web.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { api, ApiError, load } from "@/lib/api";
import { ordered, picked, type Item, type Session, type Timer } from "./model";

const TICK = 15_000;
export type Save = "idle" | "saving" | "saved" | "error";
type Pending = Map<string, { option_id: string; time_spent_ms: number }>;
/** Server menolak isinya, jadi mencoba lagi tidak akan berhasil. */
const rejected = (e: unknown) => e instanceof ApiError && e.status >= 400 && e.status < 500 && ![401, 408, 429].includes(e.status);
/** Jawaban yang belum sampai ke server tetap tampil sebagai pilihan siswa. */
const withPending = (s: Session, p: Pending): Session => (p.size ? { ...s, items: s.items.map((x) => (p.has(x.question_id) ? { ...x, answer: { selected_option_id: p.get(x.question_id)!.option_id, is_correct: null, correct_option_id: null } } : x)) } : s);

export function useRoom(id: string) {
  const [s, setS] = useState<Session | null>(null);
  const [error, setError] = useState<unknown>(null);
  /** Kabar yang tidak menghentikan ujian: waktu bagian habis, tanda soal gagal, dan sebagainya. */
  const [news, setNews] = useState<"section" | "time" | "unsaved" | { e: unknown } | null>(null);
  const [qid, setQid] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [save, setSave] = useState<Save>("idle");
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);
  const pending = useRef<Pending>(new Map()).current;
  const flushing = useRef<Promise<boolean> | null>(null);
  const ticking = useRef(false);
  const shownAt = useRef(Date.now());
  /** Saat ujian berakhir, dihitung dari jam ponsel supaya tidak melambat ketika layar mati. */
  const endAt = useRef<number | null>(null);
  const path = `/practice/sessions/${id}`;

  const setLeft = useCallback((sec: number | null) => {
    endAt.current = sec === null ? null : Date.now() + sec * 1000;
    setRemaining(sec);
  }, []);
  const apply = useCallback((next: Session) => {
    if (next.status !== "in_progress") pending.clear();
    setS(withPending({ ...next, items: ordered(next) }, pending));
    setLeft(next.timer ? next.timer.remaining_seconds : next.time_limit_seconds ? next.remaining_seconds : null);
  }, [pending, setLeft]);
  const reload = useCallback(async () => apply(await api<Session>(path)), [path, apply]);

  // Buka atau lanjutkan. resume = waktu simulasi JLPT selama pergi tidak dihitung
  useEffect(() => {
    let alive = true;
    setError(null);
    void (async () => {
      let r = await api<Session>(path);
      if (r.timer && r.status === "in_progress") {
        await api(`${path}/tick`, { method: "POST", body: { resume: true } });
        r = await api<Session>(path);
      }
      if (!alive) return;
      apply(r);
      const key = r.timer?.sections[r.timer.current]?.key;
      const list = ordered(r).filter((x) => !r.timer || x.section === key);
      setQid((list.find((x) => !picked(x)) ?? list[0])?.question_id ?? null);
    })().catch((e: unknown) => alive && setError(e));
    return () => {
      alive = false;
    };
  }, [path, apply, round]);

  const running = s?.status === "in_progress";
  const timed = !!s?.timer;
  const at = s?.timer?.current ?? 0;
  const sectionKey = s?.timer?.sections[at]?.key;
  const items = useMemo(() => s?.items.filter((x) => !s.timer || x.section === sectionKey) ?? [], [s, sectionKey]);
  const index = Math.max(0, items.findIndex((x) => x.question_id === qid));
  const item: Item | undefined = items[index];

  /** Kirim jawaban satu per satu sesuai urutannya. false = masih ada yang belum tersimpan. */
  const flush = useCallback((): Promise<boolean> => {
    if (flushing.current) return flushing.current;
    if (!pending.size) return Promise.resolve(true);
    setSave("saving");
    flushing.current = (async () => {
      try {
        for (let next = pending.entries().next(); !next.done; next = pending.entries().next()) {
          const [question_id, a] = next.value;
          const r = await api<Session>(`${path}/answers`, { method: "POST", body: { question_id, ...a } });
          if (pending.get(question_id) === a) pending.delete(question_id);
          apply(r);
        }
        setSave("saved");
        return true;
      } catch (e) {
        if (!rejected(e)) {
          setSave("error");
          return false;
        }
        pending.clear();
        setSave("idle");
        setNews({ e });
        await reload().catch(() => undefined);
        return true;
      } finally {
        flushing.current = null;
      }
    })();
    return flushing.current;
  }, [path, apply, reload, pending]);

  const tick = useCallback(async (resume = false) => {
    if (ticking.current) return;
    ticking.current = true;
    try {
      const t = await api<Timer>(`${path}/tick`, { method: "POST", body: resume ? { resume: true } : {} });
      setLeft(t.remaining_seconds);
      if (t.status === "in_progress" && t.current === at) return;
      setNews(t.status === "in_progress" ? "section" : "time");
      setQid(null);
      await reload();
    } catch {
      /* internet putus: waktu di server berhenti sendiri setelah 30 detik */
    } finally {
      ticking.current = false;
    }
  }, [path, at, reload, setLeft]);
  const submit = useCallback(async (): Promise<boolean> => {
    setBusy(true);
    try {
      if (!(await flush())) {
        setNews("unsaved");
        return false;
      }
      apply(await api<Session>(`${path}/submit`, { method: "POST" }));
      return true;
    } catch (e) {
      setNews({ e });
      await reload().catch(() => undefined); // waktu habis di server lebih dulu: hasilnya langsung terbuka
      return false;
    } finally {
      setBusy(false);
    }
  }, [path, flush, apply, reload]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      if (AppState.currentState !== "active") return;
      if (timed) void tick();
      void flush();
    }, TICK);
    let away = false;
    const sub = AppState.addEventListener("change", (x) => {
      if (x === "active" && away) {
        away = false;
        if (timed) void tick(true);
        else void reload().catch(() => undefined);
        void flush();
      } else if (x === "background") {
        away = true;
        if (timed) void tick();
      }
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [running, timed, tick, flush, reload]);

  // Hitung mundur. Saat habis: simulasi JLPT meminta server memindahkan bagiannya, ujian lain dikumpulkan
  const out = running && remaining !== null && remaining <= 0;
  useEffect(() => {
    if (!running || endAt.current === null || out) return;
    const timer = setInterval(() => endAt.current !== null && setRemaining(Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [running, out, s]);
  useEffect(() => {
    if (!out) return;
    const go = () => void (timed ? tick() : submit());
    go();
    const timer = setInterval(go, timed ? 2000 : 5000);
    return () => clearInterval(timer);
  }, [out, timed, tick, submit]);

  const now = item?.question_id;
  useEffect(() => {
    shownAt.current = Date.now();
  }, [now]);
  const choose = (option: string) => {
    if (!s || !running || !item || item.revealed || (s.instant_feedback && pending.has(item.question_id))) return;
    const t = Date.now();
    pending.set(item.question_id, { option_id: option, time_spent_ms: t - shownAt.current + (pending.get(item.question_id)?.time_spent_ms ?? 0) });
    shownAt.current = t;
    setS(withPending(s, pending));
    void flush();
  };
  const send = async (step: string, body?: unknown) => {
    setBusy(true);
    try {
      if (!(await flush())) {
        setNews("unsaved");
        return false;
      }
      apply(await api<Session>(`${path}/${step}`, { method: "POST", body }));
      return true;
    } catch (e) {
      setNews({ e });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const nextSection = async () => {
    if (!(await send("next-section"))) return false;
    setQid(null);
    return true;
  };
  return { s, error, news, clearNews: () => setNews(null), running, at, items, index, item, remaining, save, busy, choose, submit, nextSection, mark: (x: Item) => send("mark", { question_id: x.question_id, marked: !x.marked }), openPart: (key: string) => send("open-part", { key }), flush, open: setQid, retry: () => setRound((n) => n + 1) };
}
export type RoomData = ReturnType<typeof useRoom>;

/** Sesi yang sudah selesai, terbaca juga tanpa internet. */
export function useResult(id: string) {
  const [s, setS] = useState<Session | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [round, setRound] = useState(0);
  useEffect(() => {
    let alive = true;
    setError(null);
    load<Session>(`/practice/sessions/${id}`).then((r) => alive && setS({ ...r, items: ordered(r) })).catch((e: unknown) => alive && setError(e));
    return () => {
      alive = false;
    };
  }, [id, round]);
  return { s, error, set: (r: Session) => setS({ ...r, items: ordered(r) }), retry: useCallback(() => setRound((n) => n + 1), []) };
}
