"use client";

/**
 * Data ruang Simulasi JLPT: timer per bagian (server pemegang waktu), penyimpanan jawaban yang antre dan dicoba lagi saat
 * koneksi putus, tanda soal, pindah bagian, dan pengumpulan (docs/76).
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { tNow } from "@/lib/i18n/auth-i18n";
import { sessionSchema, timerSchema, type PracticeSession, type SessionItem } from "@/lib/practice-schemas";

const TICK_MS = 15_000;
export type SaveState = "idle" | "saving" | "saved" | "error";
type Pending = Map<string, { option_id: string; time_spent_ms: number }>;

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
/** Server menolak isi permintaan, jadi mencoba lagi tidak akan berhasil. */
const isRejected = (e: unknown) => e instanceof ApiError && e.status >= 400 && e.status < 500 && ![401, 408, 429].includes(e.status);

/** Jawaban yang belum sampai ke server tetap tampil sebagai pilihan siswa. */
function withPending(s: PracticeSession, pending: Pending): PracticeSession {
  if (!pending.size) return s;
  return {
    ...s,
    items: s.items.map((x) => {
      const p = pending.get(x.question_id);
      return p ? { ...x, answer: { selected_option_id: p.option_id, is_correct: null, correct_option_id: null } } : x;
    }),
  };
}

/** Bagian yang berjalan hanya bisa maju (menyimak di simulasi JFT): soal yang sudah dilewati tertutup, juga di server. */
function isOneWay(s: PracticeSession) {
  const key = s.timer?.sections[s.timer.current]?.key;
  return s.status === "in_progress" && Array.isArray(s.config.linear) && s.config.linear.includes(key);
}
const reachedKey = (id: string) => `manabi.exam.reached.${id}`;
function readReached(id: string) {
  try {
    return window.localStorage.getItem(reachedKey(id));
  } catch {
    return null;
  }
}

export function useSimulation(id: string) {
  const router = useRouter();
  const [s, setS] = useState<PracticeSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [qid, setQid] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const [busy, setBusy] = useState(false);
  const pending = useRef<Pending>(new Map());
  const flushing = useRef<Promise<boolean> | null>(null);
  const ticking = useRef(false);
  const shownAt = useRef(0);

  const apply = useCallback((next: PracticeSession) => {
    if (next.status !== "in_progress") pending.current.clear();
    setS(withPending(next, pending.current));
    setRemaining(next.timer?.remaining_seconds ?? null);
  }, []);
  const reload = useCallback(async () => apply(await api(`/practice/sessions/${id}`, sessionSchema)), [id, apply]);

  // Buka atau lanjutkan: resume = waktu selama pergi tidak dihitung
  useEffect(() => {
    let alive = true;
    (async () => {
      let r = await api(`/practice/sessions/${id}`, sessionSchema);
      if (!r.timer) return router.replace(`/practice/session/${id}`); // simulasi lama tanpa timer per bagian
      if (r.status === "in_progress") {
        await api(`/practice/sessions/${id}/tick`, timerSchema, { method: "POST", body: { resume: true } });
        r = await api(`/practice/sessions/${id}`, sessionSchema);
      }
      if (!alive) return;
      apply(r);
      const key = r.timer?.sections[r.timer.current]?.key;
      const mine = r.items.filter((x) => x.section === key);
      const first = isOneWay(r)
        ? mine[Math.max(0, mine.findLastIndex((x) => x.answer?.selected_option_id), mine.findIndex((x) => x.question_id === readReached(id)))]
        : mine.find((x) => !x.answer?.selected_option_id);
      setQid(r.status === "in_progress" ? (first?.question_id ?? null) : null);
    })().catch((e) => alive && setError(message(e, tNow("ses.gagal_memuat_ujian"))));
    return () => {
      alive = false;
    };
  }, [id, apply, router]);

  const inProgress = s?.status === "in_progress";
  const sectionIdx = s?.timer?.current ?? 0;
  const sectionKey = s?.timer?.sections[sectionIdx]?.key;
  /** Soal bagian yang berjalan, atau semua soal setelah selesai. */
  const items = useMemo(() => s?.items.filter((x) => !inProgress || x.section === sectionKey) ?? [], [s, inProgress, sectionKey]);
  const index = Math.max(0, items.findIndex((x) => x.question_id === qid));
  const item: SessionItem | undefined = items[index];

  /** Kirim jawaban satu per satu sesuai urutan. false = masih ada yang belum tersimpan. */
  const flush = useCallback((): Promise<boolean> => {
    if (flushing.current) return flushing.current;
    if (!pending.current.size) return Promise.resolve(true);
    setSave("saving");
    flushing.current = (async () => {
      try {
        for (let next = pending.current.entries().next(); !next.done; next = pending.current.entries().next()) {
          const [question_id, a] = next.value;
          const r = await api(`/practice/sessions/${id}/answers`, sessionSchema, { method: "POST", body: { question_id, ...a } });
          if (pending.current.get(question_id) === a) pending.current.delete(question_id);
          apply(r);
        }
        setSave("saved");
        return true;
      } catch (e) {
        if (!isRejected(e)) {
          setSave("error");
          return false;
        }
        pending.current.clear();
        setSave("idle");
        toast.error(message(e, tNow("ses.jawaban_gagal_disimpan")));
        await reload().catch(() => undefined);
        return true;
      } finally {
        flushing.current = null;
      }
    })();
    return flushing.current;
  }, [id, apply, reload]);

  const tick = useCallback(
    async (keepalive = false) => {
      if (ticking.current) return;
      ticking.current = true;
      try {
        const t = await api(`/practice/sessions/${id}/tick`, timerSchema, { method: "POST", body: {}, keepalive });
        setRemaining(t.remaining_seconds);
        if (t.status === "in_progress" && t.current === sectionIdx) return;
        // Bagian berganti atau simulasi selesai karena waktu habis
        if (t.status === "in_progress") toast.info(tNow("ses.waktu_bagian_ini_habis_lanjut"));
        else toast.warning(tNow("ses.waktu_habis_ujian_dikumpulkan_otomatis"));
        await reload();
      } catch {
        /* jaringan putus: timer server berhenti sendiri setelah 30 detik */
      } finally {
        ticking.current = false;
      }
    },
    [id, sectionIdx, reload],
  );

  // Detak berkala, kirim ulang jawaban yang tertahan, dan simpan waktu saat tab disembunyikan
  useEffect(() => {
    if (!inProgress) return;
    const iv = setInterval(() => {
      void tick();
      void flush();
    }, TICK_MS);
    const onHide = () => {
      if (document.visibilityState === "hidden") void tick(true);
    };
    const onOnline = () => void flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("online", onOnline);
    return () => {
      clearInterval(iv);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("online", onOnline);
    };
  }, [inProgress, tick, flush]);

  // Browser bertanya dulu sebelum halaman ditutup selama ada jawaban yang belum tersimpan
  useEffect(() => {
    if (save !== "saving" && save !== "error") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save]);

  // Hitung mundur tampilan. Saat habis, server diminta memindahkan bagian, diulang tiap 2 detik sampai tercatat.
  useEffect(() => {
    if (!inProgress || remaining === null) return;
    if (remaining > 0) {
      const t = setTimeout(() => setRemaining((r) => (r === null ? r : r - 1)), 1000);
      return () => clearTimeout(t);
    }
    const first = setTimeout(() => void tick(), 0);
    const iv = setInterval(() => void tick(), 2000);
    return () => {
      clearTimeout(first);
      clearInterval(iv);
    };
  }, [remaining, inProgress, tick]);

  const current = item?.question_id;
  const oneWay = !!s && isOneWay(s);
  useEffect(() => {
    shownAt.current = performance.now();
    if (!oneWay || !current) return;
    try {
      window.localStorage.setItem(reachedKey(id), current); // muat ulang halaman tidak membuka soal sebelumnya
    } catch {
      // penyimpanan diblokir: server tetap menutup soal sebelum jawaban terakhir
    }
  }, [current, oneWay, id]);

  function choose(optionId: string) {
    if (!inProgress || !item || !s) return;
    const now = performance.now();
    const waiting = pending.current.get(item.question_id)?.time_spent_ms ?? 0;
    pending.current.set(item.question_id, { option_id: optionId, time_spent_ms: Math.round(now - shownAt.current) + waiting });
    shownAt.current = now;
    setS(withPending(s, pending.current));
    void flush();
  }

  async function mark(marked: boolean) {
    if (!item) return;
    try {
      apply(await api(`/practice/sessions/${id}/mark`, sessionSchema, { method: "POST", body: { question_id: item.question_id, marked } }));
    } catch (e) {
      toast.error(message(e, tNow("ses.gagal_menandai_soal")));
    }
  }

  /** Pindah bagian atau kumpulkan. Jawaban yang tertahan harus tersimpan dulu. */
  async function advance(step: "section" | "finish"): Promise<boolean> {
    setBusy(true);
    try {
      if (!(await flush())) {
        toast.error(tNow("jlptSim.unsaved"));
        return false;
      }
      apply(await api(`/practice/sessions/${id}/${step === "section" ? "next-section" : "submit"}`, sessionSchema, { method: "POST" }));
      setQid(null);
      window.scrollTo({ top: 0 });
      return true;
    } catch (e) {
      toast.error(message(e, tNow(step === "section" ? "ses.gagal_pindah_bagian" : "ses.gagal_menyelesaikan_ujian")));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { s, error, inProgress, oneWay, sectionIdx, items, index, item, remaining, save, busy, apply, choose, mark, advance, retrySave: flush, open: setQid };
}
