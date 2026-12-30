"use client";

/**
 * Pembahasan soal dalam bahasa siswa (docs/208). Akun official menyiapkannya sekali per bahasa. Di sini hanya dibaca: halaman
 * mengirim pembahasan berbahasa Indonesia yang sudah dipegangnya, server mengembalikan terjemahan yang tersimpan. AI tidak dipanggil.
 */
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import { api } from "./api";
import type { SessionItem } from "./practice-schemas";

const notesSchema = z.object({ why: z.string(), meaning: z.string(), points: z.array(z.string()), options: z.array(z.string()) });
type Notes = z.infer<typeof notesSchema>;
const outSchema = z.object({ items: z.array(notesSchema.nullable()) });
const BATCH = 60; // batas server

/** undefined = belum ditanyakan, "wait" = sedang ditanyakan, null = belum disiapkan dalam bahasa ini. */
const found = new Map<string, Notes | "wait" | null>();
const listeners = new Set<() => void>();
let version = 0;
let queue: { id: string; lang: string; notes: Notes }[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
const changed = () => {
  version++;
  listeners.forEach((f) => f());
};

async function flush() {
  timer = null;
  const all = queue;
  queue = [];
  for (const lang of new Set(all.map((x) => x.lang))) {
    const asks = all.filter((x) => x.lang === lang);
    for (let i = 0; i < asks.length; i += BATCH) {
      const part = asks.slice(i, i + BATCH);
      try {
        const got = await api("/study/notes", outSchema, { method: "POST", body: { lang, items: part.map((x) => x.notes) } });
        part.forEach((x, n) => found.set(x.id, got.items[n] ?? null));
      } catch {
        part.forEach((x) => found.delete(x.id)); // pembahasan Indonesianya tetap tampil, dicoba lagi saat soalnya dibuka lagi
      }
      changed();
    }
  }
}

/** Pembahasan Indonesia satu soal, dalam bentuk yang sama dengan yang dipakai server untuk mengenalinya. */
function sourceOf(item: SessionItem): Notes | null {
  const by = item.why_options ?? {};
  const options = Object.keys(by).length ? [...item.options].sort((a, b) => a.position - b.position).map((o) => by[o.id] ?? "") : [];
  const notes = { why: item.explanation ?? "", meaning: item.translation_id ?? "", points: (item.why_points ?? []).slice(0, 8), options: options.slice(0, 6) };
  const empty = !notes.why.trim() && !notes.meaning.trim() && !notes.points.length && !options.some(Boolean);
  return empty || notes.why.length > 8000 || notes.meaning.length > 8000 ? null : notes;
}

/** Soal yang sama dengan pembahasannya dalam bahasa siswa bila sudah disiapkan. notes_lang = bahasa pembahasan yang tampil. */
export function useItemNotes<T extends SessionItem>(item: T, lang: string): T & { notes_lang?: string } {
  // Soal yang sudah diganti bahasanya oleh bagian di atasnya tidak ditanyakan lagi
  const source = useMemo(() => (lang === "id" || "notes_lang" in item ? null : sourceOf(item)), [item, lang]);
  const id = source ? `${lang}|${JSON.stringify(source)}` : null;
  useSyncExternalStore(subscribe, () => version, () => 0);
  useEffect(() => {
    if (!id || !source || found.has(id)) return;
    found.set(id, "wait");
    queue.push({ id, lang, notes: source });
    timer ??= setTimeout(() => void flush(), 30);
  }, [id, source, lang]);
  const got = id ? found.get(id) : null;
  return useMemo(() => {
    if (!got || got === "wait") return item;
    const order = [...item.options].sort((a, b) => a.position - b.position);
    const by = Object.fromEntries(order.flatMap((o, i) => (got.options[i] ? [[o.id, got.options[i]]] : [])));
    const key = item.answer?.correct_option_id;
    const mine = item.answer?.selected_option_id;
    return {
      ...item,
      explanation: got.why || item.explanation,
      translation_id: got.meaning || item.translation_id,
      why_points: got.points.length ? got.points : item.why_points,
      why_options: got.options.length ? by : item.why_options,
      why_key: (key && by[key]) || item.why_key,
      why_mine: (mine && mine !== key && by[mine]) || item.why_mine,
      notes_lang: lang,
    };
  }, [item, got, lang]);
}
