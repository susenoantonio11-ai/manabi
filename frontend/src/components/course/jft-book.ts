"use client";

/**
 * Buku Persiapan JFT-Basic A2 di Smart Classroom (docs/192). Judul 60 pertemuannya ada di kerangka buku (curriculum-data.ts),
 * isinya TIDAK ada di repo: tujuan dan soalnya dibaca dari kelas.json di paket yang diunggah akun official di /about/kurikulum.
 */
import { useEffect, useState } from "react";
import { z } from "zod";
import type { BookPart } from "@/components/about/book-player";
import { bookClass, bookPart, useCurriculumInfo } from "@/components/about/curriculum-api";
import { JFT_BOOK } from "@/components/about/curriculum-data";

const schema = z.object({
  format: z.literal("manabi-exam/1"),
  lessons: z.array(
    z.object({
      n: z.number(),
      goal: z.string(),
      quiz: z.array(z.object({ clip: z.string(), passage: z.string(), ask: z.string(), options: z.array(z.string()).min(3).max(4), answer: z.number().min(1).max(4), why: z.string(), script: z.string().default("") })),
    }),
  ),
});
export type JftBookLesson = z.infer<typeof schema>["lessons"][number];
/** none = paket belum diunggah, blocked = belum boleh dibuka (tamu atau tanpa program), failed = gagal dimuat. */
export type JftBookState = "loading" | "ready" | "none" | "blocked" | "failed";

export function useJftBook() {
  const { info } = useCurriculumInfo(JFT_BOOK.slug);
  const version = info?.version && info.lessons && !info.blocked ? info.version : null;
  const [got, setGot] = useState<{ version: string; lessons: JftBookLesson[] | null } | null>(null);
  useEffect(() => {
    if (!version) return;
    let alive = true;
    bookClass(version)
      .then((raw) => alive && setGot({ version, lessons: schema.parse(raw).lessons }))
      .catch(() => alive && setGot({ version, lessons: null }));
    return () => {
      alive = false;
    };
  }, [version]);
  const mine = got?.version === version ? got : null;
  const state: JftBookState = info === undefined ? "loading" : info === null ? "failed" : info.blocked ? "blocked" : !version ? "none" : !mine ? "loading" : mine.lessons ? "ready" : "failed";
  return { state, version, lessons: mine?.lessons ?? [] };
}

/** Detik mulai dan lama setiap potongan suara satu pertemuan, dari bagian bukunya. null = masih dimuat atau pertemuan tanpa suara. */
export function useLessonClips(version: string | null, n: number | null, wanted: boolean) {
  const key = version && n && wanted ? `${version}/${n}` : null;
  const [got, setGot] = useState<{ key: string; at: Record<string, [number, number]> } | null>(null);
  useEffect(() => {
    if (!key || !version || !n) return;
    let alive = true;
    bookPart(version, `${JFT_BOOK.prefix}-${n}`)
      .then((part: BookPart) => alive && setGot({ key, at: (part.sound[n]?.j ?? {}) as Record<string, [number, number]> }))
      .catch(() => alive && setGot({ key, at: {} }));
    return () => {
      alive = false;
    };
  }, [key, version, n]);
  return got?.key === key ? got.at : null;
}
