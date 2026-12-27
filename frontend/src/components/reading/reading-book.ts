"use client";

/**
 * Buku 読解 di kelas Reading (docs/161). Satu pertemuan buku = satu pelajaran di roadmap level itu. Isinya TIDAK ada di repo:
 * dibaca dari kelas.json di paket yang diunggah akun official di /about/kurikulum. Belum ada paket = kelasnya seperti semula.
 */
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { bookClass, useCurriculumInfo } from "@/components/about/curriculum-api";
import { readingBookOf } from "@/components/about/curriculum-data";
import { plain as noRuby } from "@/lib/ruby-text";
import type { ReadingLesson, Tri } from "./reading-lessons";

const schema = z.object({
  format: z.literal("manabi-reading/1"),
  lessons: z.array(
    z.object({
      n: z.number(),
      week: z.number(),
      name: z.string(),
      goal: z.string(),
      title: z.string(),
      lines: z.array(z.tuple([z.string(), z.string()])),
      words: z.array(z.tuple([z.string(), z.string(), z.string()])),
      quiz: z.array(z.object({ passage: z.string(), ask: z.string(), options: z.array(z.string()).length(4), answer: z.number().min(1).max(4), why: z.string() })),
    }),
  ),
});

const NONE: Tri = ["", "", ""];

/** Pelajaran dari buku level ini. Judul dan artinya bahasa Indonesia seperti bukunya. lessons kosong = belum ada paket atau belum boleh dibuka. */
export function useReadingBook(level: number) {
  const edition = readingBookOf(level);
  const { info } = useCurriculumInfo(edition?.slug, !!edition);
  const version = edition && info?.version && info.lessons && !info.blocked ? info.version : null;
  const [got, setGot] = useState<{ version: string; lessons: ReadingLesson[] } | null>(null);
  useEffect(() => {
    if (!version || !edition) return;
    let alive = true;
    bookClass(version)
      .then((raw) => {
        const lessons = schema.parse(raw).lessons.map(
          (x): ReadingLesson => ({
            id: `${edition.prefix}-${x.n}`,
            level,
            number: x.n,
            title: x.title || x.name,
            name: [x.name, x.name, x.name],
            lines: x.lines.map(([ja, id]) => [noRuby(ja), id, id]),
            words: x.words.map(([word, reading, id]) => [word, reading, id, id]),
            point: { ask: NONE, hint: NONE, why: NONE },
            events: [],
            titles: [],
            gist: NONE,
            quiz: [],
            book: { n: x.n, week: x.week, goal: x.goal, ruby: x.lines.map(([ja]) => ja), items: x.quiz.map((q) => ({ ...q, answer: q.answer - 1 })) },
          }),
        );
        if (alive) setGot({ version, lessons });
      })
      .catch(() => alive && setGot({ version, lessons: [] }));
    return () => {
      alive = false;
    };
  }, [version, edition, level]);
  const lessons = got && got.version === version ? got.lessons : null;
  return useMemo(
    () => ({
      edition: lessons?.length ? edition! : null,
      version: lessons?.length ? version : null,
      lessons: lessons ?? [],
      /** Buku level ini ada, tetapi isinya belum selesai dimuat. */
      waiting: !!edition && (info === undefined || (!!version && lessons === null)),
    }),
    [edition, version, lessons, info],
  );
}
