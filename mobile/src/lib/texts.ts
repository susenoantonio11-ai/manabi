/** Bacaan yang bisa dibuka di pembaca: berita Jepang asli dan bacaan kelas Reading. */
import { useEffect, useMemo, useState } from "react";
import { AppState } from "react-native";
import NEWS from "@/content/news.json";
import READING from "@/content/reading.json";
import { once } from "./api";
import { atom } from "./atom";
import type { Token } from "./ruby";

export { NEWS };
export type Lesson = (typeof READING)[number];
export const lessonOf = (id: string) => READING.find((r) => r.id === id);
export const flat = (title: string) => title.replace(/\u3000/g, "");

/** ja = tulisan yang dibaca, own = terjemahan yang sudah ditulis MANABI (id, en). */
export type Sentence = { ja: string; para: number; own?: readonly string[] };
export type Text = { id: string; title: string; news: boolean; minutes: number; date?: string; level?: number; /** Nomor revisi berita asalnya, untuk tautan sumber. */ revision: string | number | null; body: string; lines: Sentence[] };

/** Sama dengan pemisah kalimat di server, jadi furigananya selalu jatuh di kalimat yang benar. */
const cut = (line: string) => (line.match(/[^。！？!?]*[。！？!?」』）)]*/g) ?? []).filter((x) => x.trim());
export function textOf(id: string): Text | null {
  const n = NEWS.find((x) => x.id === id);
  if (n) return { id, title: n.title, news: true, minutes: n.minutes, date: n.date, revision: n.id, body: n.paragraphs.join("\n"), lines: n.paragraphs.flatMap((p, para) => cut(p).map((ja) => ({ ja, para }))) };
  const r = lessonOf(id);
  if (!r) return null;
  const chars = letters(r.lines.map((x) => x[0]).join(""));
  return { id, title: flat(r.title), news: false, minutes: Math.max(1, Math.round(chars / 200)), level: r.level, revision: r.revision, body: r.lines.map((x) => x[0]).join("\n"), lines: r.lines.map(([ja, ...own], para) => ({ ja, para, own })) };
}
/** Jumlah huruf tanpa tanda baca dan spasi. */
export const letters = (text: string) => text.replace(/[\s、。「」『』（）・？！]/g, "").length;

type Read = { sentences: { ja: string; para: number; tokens: { s: string; r: string | null }[]; translation: string | null }[] };
/** Bacaan kelas dihitung per baris, berita per kalimat. */
const group = (x: Text, got: Read) => (x.news ? got.sentences.map((s) => [s]) : x.lines.map((_, i) => got.sentences.filter((s) => s.para === i)));
const fits = (x: Text, got: Read) => !x.news || got.sentences.length === x.lines.length;
type Got<V> = { key: string; data?: V; error?: unknown };
export function useGot<V>(key: string | null, ask: () => Promise<V>) {
  const [st, setSt] = useState<Got<V>>({ key: "" });
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    ask()
      .then((data) => alive && setSt({ key, data }))
      .catch((error: unknown) => alive && setSt({ key, error }));
    return () => {
      alive = false;
    };
  }, [key, round]); // eslint-disable-line react-hooks/exhaustive-deps -- ask ditentukan oleh key
  const now = st.key === key ? st : { data: undefined, error: undefined };
  return { data: now.data, error: now.error, wait: !!key && st.key !== key, retry: () => setRound((n) => n + 1) };
}
/** Furigana per kalimat, dibuat server tanpa AI. Diminta sekali, lalu terbaca tanpa internet. */
export const useRuby = (x: Text | null) =>
  useGot<Token[][]>(x && `kana:${x.id}`, async () => {
    const got = await once<Read>(`read:${x!.id}`, "/study/reader", { text: x!.body, translate: false, lang: "id" });
    if (!fits(x!, got)) throw new Error("jumlah kalimat berbeda");
    return group(x!, got).map((l) => l.flatMap((s) => s.tokens.map((k) => ({ s: k.s, r: k.r ?? undefined }))));
  });
/** Arti per kalimat. Bacaan kelas sudah punya arti Indonesia dan Inggris, selain itu diterjemahkan AI. */
export function useMeaning(x: Text | null, lang: string, on: boolean) {
  const own = lang === "id" ? 0 : lang === "en" ? 1 : -1;
  const ready = x && !x.news && own >= 0 ? x.lines.map((l) => l.own![own]) : undefined;
  const got = useGot<string[]>(on && x && !ready ? `arti:${x.id}:${lang}` : null, async () => {
    const r = await once<Read>(`arti:${x!.id}:${lang}`, "/study/reader", { text: x!.body, translate: true, lang }, (r) => r.sentences.every((s) => s.translation));
    if (!fits(x!, r)) throw new Error("jumlah kalimat berbeda");
    return group(x!, r).map((l) => l.map((s) => s.translation ?? "").join(" "));
  });
  return { data: on ? (ready ?? got.data) : undefined, ai: !ready, error: got.error, wait: got.wait, retry: got.retry };
}

export type Explained = { summary: string; question_type?: string | null; grammar: { pattern: string; meaning: string; in_text: string; explanation: string }[]; vocabulary: { word: string; reading: string; meaning: string }[]; tips: string[]; strategy?: string | null };
export const useExplained = (id: string, body: string, lang: string, on: boolean) => useGot<Explained>(on ? `jelas:${id}:${lang}` : null, () => once<Explained>(`jelas:${id}:${lang}`, "/study/explain", { text: body, lang }));

// ---------- Kemajuan membaca, disimpan di ponsel ----------
export type Entry = { seconds: number; end: boolean; done: boolean; at: number };
/** Sama dengan web: selesai bila waktunya cukup, atau sampai akhir setelah membaca paling sedikit separuh waktunya. */
export const readAtom = atom<Record<string, Entry>>("read", {}, true);
export const markedAtom = atom<string[]>("read-marked", [], true);
const TICK = 5;
function track(id: string, minutes: number, more: Partial<Entry> & { tick?: number }) {
  readAtom.set((all) => {
    const { tick = 0, ...rest } = more;
    const e = { ...(all[id] ?? { seconds: 0, end: false, done: false, at: 0 }), ...rest };
    e.seconds = Math.min(e.seconds + tick, minutes * 60);
    e.done = e.done || e.seconds >= minutes * 60 || (e.end && e.seconds >= minutes * 30);
    return { ...all, [id]: { ...e, at: Date.now() } };
  });
}
export const reachedEnd = (x: Text) => !readAtom.get()[x.id]?.end && track(x.id, x.minutes, { end: true });
/** Waktu dihitung selama bacaannya terbuka, juga saat didengarkan dengan layar mati. */
export function useReading(x: Text | null, listening: boolean) {
  const id = x?.id;
  const minutes = x?.minutes ?? 1;
  useEffect(() => {
    if (!id) return;
    const timer = setInterval(() => (listening || AppState.currentState === "active") && track(id, minutes, { tick: TICK }), TICK * 1000);
    return () => clearInterval(timer);
  }, [id, minutes, listening]);
}
export const speedAtom = atom<{ last: number; best: number } | null>("read-speed", null, true);
/** Lima papan bacaan yang sudah selesai, per bacaan. */
export const BOARDS = ["read", "words", "point", "order", "gist"] as const;
export type Board = (typeof BOARDS)[number];
export const boardsAtom = atom<Record<string, Board[]>>("read-boards", {}, true);
export const clearBoard = (id: string, b: Board) => boardsAtom.set((all) => (all[id]?.includes(b) ? all : { ...all, [id]: [...(all[id] ?? []), b] }));

/** Urutan tampil yang tetap dan sama dengan web, supaya jawabannya tidak selalu di tempat yang sama. */
export function order(n: number, seed: string): number[] {
  const list = ({ 3: [[1, 2, 0], [2, 0, 1], [1, 0, 2]], 4: [[2, 0, 3, 1], [3, 1, 0, 2], [1, 3, 2, 0]] } as Record<number, number[][]>)[n] ?? [Array.from({ length: n }, (_, i) => i)];
  return list[[...seed].reduce((s, c) => s + c.charCodeAt(0), 0) % list.length];
}
export type Segment = { text: string; kind: "text" | "asked" | "pick"; right?: boolean };
export const segments = (marked: string): Segment[] =>
  marked
    .split(/(\[[^\]]+\]|\{[^}]+\})/)
    .filter(Boolean)
    .map((s) => (s[0] === "[" ? { text: s.slice(1, -1).replace("*", ""), kind: "pick", right: s[1] === "*" } : s[0] === "{" ? { text: s.slice(1, -1), kind: "asked" } : { text: s, kind: "text" }));

/** Cocokkan nama berita, juga bila sebagian hurufnya ditulis lebar penuh. */
export const useNews = (q: string) => {
  const key = q.trim().normalize("NFKC").toLowerCase();
  return useMemo(() => (key ? NEWS.filter((n) => n.title.normalize("NFKC").toLowerCase().includes(key)) : NEWS), [key]);
};
