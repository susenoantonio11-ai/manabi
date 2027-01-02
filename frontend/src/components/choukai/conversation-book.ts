"use client";

/**
 * Buku 会話 di Daily Conversation Class (docs/248). Isinya TIDAK ada di repo: percakapan, soal, gambar, dan suaranya dibaca dari paket
 * yang diunggah akun official di /about/kurikulum. Kerangkanya (judul pertemuan) ada di curriculum-data.ts.
 */
import { useEffect, useState } from "react";
import { z } from "zod";
import { bookClass, bookPart, useCurriculumInfo } from "@/components/about/curriculum-api";
import { CONVERSATION_BOOKS, type GrammarBook } from "@/components/about/curriculum-data";

const clip = z.tuple([z.number(), z.number()]);
const reply = z.object({ ja: z.string(), intent: z.string(), tr: z.string() });
const schema = z.object({
  format: z.literal("manabi-conversation/1"),
  lessons: z.array(
    z.object({
      n: z.number(),
      goal: z.string(),
      phrase: z.tuple([z.string(), z.string()]),
      talks: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          note: z.string(),
          sound: z.string(),
          ambience: z.string(),
          lines: z.array(z.object({ who: z.string(), name: z.string(), ja: z.string(), tr: z.string(), panel: z.string(), knot: z.string(), pause: z.number(), at: clip })).min(1),
        }),
      ),
      words: z.array(z.tuple([z.string(), z.string(), z.string()])),
      quiz: z.array(
        z.object({ kind: z.number().min(1).max(4), sound: z.string(), at: clip, options: z.array(z.string()).min(3).max(4), shown: z.boolean(), pictures: z.array(z.string()), answer: z.number().min(1).max(4), why: z.string(), script: z.string() }),
      ),
      // Kelas bicara 話す (docs/249). Tidak ada = pertemuan ini belum punya kelas bicaranya.
      speak: z
        .object({
          big: z.string(),
          title: z.string(),
          call: z.tuple([z.string(), z.string()]),
          card: z.tuple([z.string(), z.string(), z.string(), z.string()]),
          sound: z.string(),
          said: z.record(z.string(), z.object({ ja: z.string(), tr: z.string(), at: clip })),
          turns: z.record(z.string(), z.tuple([reply, reply])),
        })
        .nullish(),
    }),
  ),
});
export type BookTalkLesson = z.infer<typeof schema>["lessons"][number];
export type BookSpeak = NonNullable<BookTalkLesson["speak"]>;
export type BookTalk = BookTalkLesson["talks"][number];
/** Gambar SVG per kunci, misalnya "c1-0". */
export type BookPictures = Record<string, string>;
/** none = paket belum diunggah, blocked = belum boleh dibuka (tamu atau tanpa program), failed = gagal dimuat. */
export type BookTalkState = "loading" | "ready" | "none" | "blocked" | "failed";

/** "w5-1" = buku dan nomor pertemuannya. null = bukan pertemuan yang sudah ada. */
export function bookLessonOf(id: string | null): { book: GrammarBook; n: number } | null {
  const book = CONVERSATION_BOOKS.find((b) => id?.startsWith(`${b.prefix}-`));
  const n = Number(id?.split("-")[1]);
  return book?.lessons.some((l) => l.n === n) ? { book, n } : null;
}

export function useBookTalks(book: GrammarBook, n: number) {
  const { info } = useCurriculumInfo(book.slug);
  const version = info?.version && info.lessons && !info.blocked ? info.version : null;
  const key = version && `${version}/${n}`;
  const [got, setGot] = useState<{ key: string; lesson: BookTalkLesson | null; pictures: BookPictures } | null>(null);
  useEffect(() => {
    if (!version || !key) return;
    let alive = true;
    Promise.all([bookClass(version), bookPart(version, `${book.prefix}-${n}-gambar`)])
      .then(([raw, part]) => {
        const lesson = schema.parse(raw).lessons.find((x) => x.n === n) ?? null;
        const doc = new DOMParser().parseFromString(part.html, "text/html");
        const pictures = Object.fromEntries([...doc.querySelectorAll<HTMLElement>("[data-g]")].map((x) => [x.dataset.g!, x.innerHTML]));
        if (alive) setGot({ key, lesson, pictures });
      })
      .catch(() => alive && setGot({ key, lesson: null, pictures: {} }));
    return () => {
      alive = false;
    };
  }, [version, key, book, n]);
  const mine = got?.key === key ? got : null;
  const state: BookTalkState = info === undefined ? "loading" : info === null ? "failed" : info.blocked ? "blocked" : !version ? "none" : !mine ? "loading" : mine.lesson ? "ready" : "failed";
  return { state, version, lesson: mine?.lesson ?? null, pictures: mine?.pictures ?? {} };
}
