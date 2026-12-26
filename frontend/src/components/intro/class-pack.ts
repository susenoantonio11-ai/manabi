"use client";

/**
 * Isi buku kurikulum di Smart Classroom Introduce to Japanese (docs/141): kata, percakapan, pola, bacaan, mendengar, dan latihan 36
 * pertemuan huruf dan 65 hari. Berhak cipta, jadi TIDAK ada di repo: datanya (kelas.json) dan suaranya dibaca dari paket buku yang
 * diunggah akun official di halaman Kurikulum, dengan penjagaan yang sama. Belum diunggah = halaman menulisnya apa adanya.
 */
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { bookClass, useCurriculumInfo, type CurriculumInfo } from "@/components/about/curriculum-api";
import type { ClassLesson, ExampleWord } from "@/lib/intro-curriculum";
import { romajiFor } from "./intro-data";
import { setBook } from "./intro-sound";

const pair = z.tuple([z.string(), z.string()]);
const line = z.tuple([z.string(), z.string(), z.string()]);
const letterPart = z.object({
  title: z.string(),
  day: z.number(),
  /** Nomor pertama huruf, kata, dan kalimat pertemuan ini di berkas suara harinya. */
  from: z.tuple([z.number(), z.number(), z.number()]),
  letters: z.array(z.object({ k: z.string(), how: z.array(z.string()), note: z.string() })),
  words: z.array(pair),
  talk: z.array(line),
  twins: z.string(),
  tip: z.string(),
});
const daySchema = z.object({
  n: z.number(),
  title: z.string(),
  phrases: z.array(pair),
  /** Kanji, kata yang memakainya, artinya. */
  kanji: z.array(line),
  words: z.array(pair),
  /** Pola, penjelasan, contoh, arti contohnya. */
  patterns: z.array(z.tuple([z.string(), z.string(), z.string(), z.string()])),
  talk: z.array(line),
  read: z.object({ title: z.string(), lines: z.array(z.string()), ask: pair, options: z.array(pair), answer: z.number() }).optional(),
  listen: z.object({ lines: z.array(pair), ask: z.string(), options: z.array(z.string()) }).optional(),
  /** Tiga kalimat yang mirip, yang pertama yang terdengar. */
  heard: z.array(pair).optional(),
  /** Pertanyaan tentang percakapan yang didengar, dan jawabannya. */
  write: pair.optional(),
  /** Kalimat berlubang: わたし[は] ... */
  fill: z.array(pair).optional(),
  activity: z.string(),
  goal: z.string(),
  homework: z.string(),
  culture: z.string(),
  review: z.string(),
  sessions: z.array(pair),
});
const clips = z.record(z.string(), z.tuple([z.number(), z.number()]));
const packSchema = z.object({
  format: z.literal("manabi-class/1"),
  letters: z.record(z.string(), letterPart),
  days: z.array(daySchema),
  sound: z.record(z.string(), z.object({ j: clips, i: clips })),
});
export type ClassPack = z.infer<typeof packSchema>;
export type PackDay = z.infer<typeof daySchema>;
export type PackLetters = z.infer<typeof letterPart>;

/** missing = paketnya belum diunggah, blocked = akun ini belum boleh membuka isi buku. */
export type PackState = { state: "loading" | "missing" | "failed" | "blocked"; pack: null; retry: () => void } | { state: "ready"; pack: ClassPack; retry: () => void };

export function useClassPack(): PackState {
  const { info, reload } = useCurriculumInfo();
  const [got, setGot] = useState<{ version: string; pack: ClassPack | null } | null>(null);
  const version = open(info) ? info!.version : null;
  useEffect(() => {
    if (!version) return;
    let alive = true;
    bookClass(version)
      .then((raw) => {
        const pack = packSchema.parse(raw);
        setBook({ version, sound: pack.sound });
        if (alive) setGot({ version, pack });
      })
      .catch(() => alive && setGot({ version, pack: null }));
    return () => {
      alive = false;
    };
  }, [version, info]);
  return useMemo(() => {
    const pack = version && got?.version === version ? got.pack : null;
    if (pack) return { state: "ready", pack, retry: reload };
    const state = info === undefined || (version && got?.version !== version) ? "loading" : info === null || version ? "failed" : info.blocked ? "blocked" : "missing";
    return { state, pack: null, retry: reload };
  }, [info, version, got, reload]);
}
const open = (info: CurriculumInfo | null | undefined) => !!info?.version && !info.blocked && info.lessons;

/** Suara di paket buku: hari dan nomor ucapannya, misalnya bookClip(16, "v3"). lang i = penjelasan bahasa Indonesia. */
export const bookClip = (day: number, key: string, lang: "j" | "i" = "j") => `book:${lang}:${day}:${key}`;

/** Pertemuan huruf dengan kata dan suara dari buku. Tanpa paket, kata bawaannya yang dipakai. */
export function withPack(lesson: ClassLesson, pack: ClassPack | null): ClassLesson {
  const part = pack?.letters[lesson.book];
  if (!part) return lesson;
  let n = part.from[0];
  const english = new Map(lesson.examples.map((w) => [w.word, w.en]));
  return {
    ...lesson,
    rows: lesson.rows.map((r) => r.map((x) => ({ ...x, clip: bookClip(part.day, `z${n++}`) }))),
    examples: part.words.map(([word, id], i): ExampleWord => ({ word, romaji: romajiFor(word), id, en: english.get(word) ?? id, clip: bookClip(part.day, `v${part.from[1] + i}`) })),
  };
}
