"use client";

/** Keadaan halaman flashcard, sama untuk kanji (docs/167) dan kosakata (docs/171): paket yang terpilih, mengambil kartu, jadwal ulang, dan jawaban yang gagal terkirim. */
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { z } from "zod";
import { askedLevel, MATERIAL } from "@/lib/flashcard-links";
import { ALL, AMOUNTS, countOf, isDone, itemsOf, SECONDS, type Pack } from "./flashcard-box";
import type { Answer } from "./flashcard-deck";
import type { CardSource } from "./flashcard-text";

type Query = { level: number; source: CardSource; limit: number; seen: string[]; shuffle: boolean; pack: string | null };
/** Yang berbeda antara kanji dan kosakata. Dibuat sekali di luar komponen. */
export type FlashKind<C> = {
  keyOf: (k: C) => string;
  /** Perlu diulang sekarang, juga bila jadwalnya belum tiba. */
  isDue: (k: C) => boolean;
  srs: (k: C) => { due_at: string | null; next_days?: number } | null | undefined;
  load: (q: Query) => Promise<C[]>;
  post: (k: C, grade: "good" | "again") => Promise<unknown>;
  /** Hitungan di halaman dimuat ulang. */
  notify: () => void;
};
type Phase<C> = { at: "start" } | { at: "round"; cards: C[]; id: number } | { at: "result"; cards: C[]; answers: Answer[] };

const NO_PACKS: Pack[] = [];
/** Paket dari server: kartu semua level yang jadwal ulangnya sudah tiba (docs/189). */
const DUE = "due";

/** Jawaban dikirim satu per satu di belakang layar. Yang gagal disimpan di sini sampai berhasil dikirim lagi. */
function useGrades<C>({ keyOf, post, notify }: FlashKind<C>) {
  type Post = { k: C; grade: "good" | "again" };
  const line = useRef<Promise<void>>(Promise.resolve());
  const lost = useRef<Post[]>([]);
  const [unsaved, setUnsaved] = useState(0);
  const [busy, setBusy] = useState(false);
  const send = useCallback(
    (x: Post) => {
      line.current = line.current.then(async () => {
        // Jawaban kedua untuk kartu yang jawaban pertamanya gagal ikut menunggu, supaya urutannya benar
        const ok = !lost.current.some((l) => keyOf(l.k) === keyOf(x.k)) && (await post(x.k, x.grade).then(() => true, () => false));
        if (!ok) lost.current.push(x);
      });
    },
    [keyOf, post],
  );
  /** Tunggu semuanya terkirim, lalu hitungan di halaman dimuat ulang. */
  const settle = useCallback(async () => {
    setBusy(true);
    await line.current;
    setUnsaved(lost.current.length);
    notify();
    setBusy(false);
  }, [notify]);
  const resend = useCallback(() => {
    line.current = line.current.then(() => {
      lost.current.splice(0).forEach(send);
    });
    // Antrean barunya dipasang di dalam langkah di atas
    line.current.then(settle);
  }, [send, settle]);
  return { send, settle, resend, unsaved, busy };
}

const savedSchema = z.object({
  amount: z.number().refine((n) => AMOUNTS.includes(n)),
  seconds: z.number().refine((n) => SECONDS.includes(n)),
  way: z.enum(["ja", "meaning", "listen"]).catch("ja"),
  sound: z.boolean().catch(true),
});
/** Pilihan putaran, diingat di perangkat. way = arah kartu, hanya dipakai kosakata. sound = bacaan diucapkan sendiri, hanya dipakai kanji. */
export function usePicks(key: string) {
  const [picks, setPicks] = useState<z.infer<typeof savedSchema>>(() => {
    try {
      return savedSchema.parse(JSON.parse(window.localStorage.getItem(key) ?? ""));
    } catch {
      return { amount: 10, seconds: 5, way: "ja", sound: true };
    }
  });
  const save = (x: Partial<typeof picks>) => {
    const next = { ...picks, ...x };
    setPicks(next);
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* localStorage diblokir */
    }
  };
  return { ...picks, save };
}

export function useFlashRun<C>(kind: FlashKind<C>, { level, packs = NO_PACKS, amount, due }: { level: number; packs?: Pack[]; amount: number; /** Kartu semua level yang waktunya diulang. */ due: number }) {
  /** null = belum dipilih, jadi paket resmi pertama yang belum selesai. */
  const [chosen, setChosen] = useState<string | null>(() => (askedLevel() === null ? null : MATERIAL));
  /** Putaran ini dari semua level yang waktunya diulang, bukan dari satu paket. */
  const [allDue, setAllDue] = useState(false);
  const [picked, setPicked] = useState<CardSource | null>(null);
  const [phase, setPhase] = useState<Phase<C>>({ at: "start" });
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const { send, settle, resend, unsaved, busy } = useGrades(kind);
  /** Kartu yang sudah keluar sejak Mulai ditekan, supaya "kartu berikutnya" tidak mengulang yang sama. */
  const seen = useRef<string[]>([]);
  const [seenCount, setSeenCount] = useState(0);
  /** Hari sampai muncul lagi, untuk kartu yang jawabannya baru berubah di halaman ini. null = jadwalnya tetap. */
  const [plan, setPlan] = useState<Record<string, number | null>>({});

  const current = chosen === MATERIAL ? packs.findLast((p) => p.material) : packs.find((p) => p.name === chosen);
  // Level 0 hanya berisi Paket Materi. Paket Materi yang selesai dilanjutkan ke Paket Materi berikutnya.
  const unfinished = packs.find((p) => p.material === (current?.material ?? !level) && !isDone(p.items))?.name;
  // Paket Materi yang baru saja dikosongkan di tab lain kembali ke pilihan awal
  const pack = (chosen === ALL ? ALL : current?.name) ?? unfinished ?? (level ? ALL : (packs[0]?.name ?? ALL));
  const inPack = itemsOf(packs, pack);
  const source: CardSource = picked ?? (countOf(inPack, "due") ? "due" : countOf(inPack, "new") ? "new" : "all");
  const available = countOf(inPack, source);
  const playing = phase.at === "round";

  // Selama putaran berjalan bagian bawah situs disembunyikan, supaya layar hanya berisi kartu
  useLayoutEffect(() => {
    if (!playing) return;
    const html = document.documentElement;
    html.dataset.flashcard = "";
    return () => {
      delete html.dataset.flashcard;
    };
  }, [playing]);

  const begin = (cards: C[]) => setPhase({ at: "round", cards, id: Date.now() });
  const openPack = (name: string | null) => {
    setChosen(name);
    setPicked(null);
  };
  const take = async (more: boolean, everyDue = more && allDue) => {
    if (!more) seen.current = [];
    setAllDue(everyDue);
    // Paket dan pilihannya ditahan, supaya tidak pindah sendiri setelah jawabannya mengubah hitungannya
    if (!everyDue) {
      setChosen(pack);
      setPicked(source);
    }
    setLoading(true);
    setFailed(false);
    try {
      const from = everyDue ? { source: "all" as const, shuffle: false, pack: DUE } : { source, shuffle: source === "all" || source === "bookmark", pack: pack === ALL ? null : pack };
      const items = await kind.load({ level, limit: amount, seen: seen.current.slice(-600), ...from });
      // Kosong = isinya berubah di tab lain. Hitungannya dimuat ulang supaya tombolnya ikut benar.
      if (!items.length) return kind.notify();
      seen.current.push(...items.map(kind.keyOf));
      setSeenCount(seen.current.length);
      setPlan({});
      begin(items);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  const nextOf = useCallback(
    (k: C) => {
      const key = kind.keyOf(k);
      if (key in plan) return plan[key];
      const srs = kind.srs(k);
      const waiting = !kind.isDue(k) && srs?.due_at && new Date(srs.due_at).getTime() > Date.now();
      return waiting ? null : (srs?.next_days ?? 1);
    },
    [kind, plan],
  );
  const onGrade = useCallback(
    (k: C, ok: boolean) => {
      // Kartu yang belum waktunya diulang: ingat lebih awal tidak memundurkan jadwalnya
      if (ok && nextOf(k) === null) return;
      send({ k, grade: ok ? "good" : "again" });
      setPlan((p) => ({ ...p, [kind.keyOf(k)]: ok ? null : 1 }));
    },
    [kind, nextOf, send],
  );
  const cards = phase.at === "round" ? phase.cards : null;
  const onDone = useCallback(
    (answers: Answer[]) => {
      if (cards) setPhase({ at: "result", cards, answers });
      void settle();
    },
    [cards, settle],
  );
  const stop = useCallback(() => {
    setPhase({ at: "start" });
    void settle();
  }, [settle]);
  // Hitungan "Semua" dan "Favorit" tidak berkurang setelah dijawab, jadi yang sudah keluar dikurangkan
  const left = allDue ? Math.min(amount, due) : Math.min(amount, source === "due" || source === "new" ? available : available - seenCount);
  return {
    phase, pack, inPack, allDue, due, source, available, loading, busy, failed, unsaved, resend, begin, take, openPack, stop, nextOf, onGrade, onDone,
    pickSource: setPicked,
    left: busy || loading ? 0 : left,
    nextPack: !busy && !allDue && pack !== ALL && isDone(inPack) && unfinished ? { name: unfinished, open: () => { openPack(unfinished); setPhase({ at: "start" }); } } : null,
  };
}
export type FlashRun<C> = ReturnType<typeof useFlashRun<C>>;
