"use client";

/**
 * Materi yang ditulis guru di Add Material dan sudah punya pembahasan tayang (docs/81). Yang belum disetujui tidak pernah
 * dikirim server, jadi siswa tidak melihat materi kosong.
 */
import { useEffect, useState } from "react";
import { z } from "zod";
import { api } from "@/lib/api";
import { explainSourceSchema } from "@/lib/explainers";
import type { MaterialKind, MaterialProgram } from "@/lib/material-types";

const lessonSchema = z.object({
  key: z.string(),
  kind: z.enum(["vocabulary", "reading", "listening", "kana", "conversation"]),
  program: z.enum(["jlpt", "jft", "foundation"]),
  level: z.string().nullable(),
  category: z.string().nullable(),
  source: explainSourceSchema,
});
export type SenseiLesson = z.infer<typeof lessonSchema>;

/** null = memuat. error = daftar gagal dimuat. */
export function useSenseiLessons(program: MaterialProgram, kinds: MaterialKind[]) {
  const query = new URLSearchParams([["program", program], ...kinds.map((x) => ["kind", x])]).toString();
  const [state, setState] = useState<{ query: string; items: SenseiLesson[]; error: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    api(`/study/explainers/lessons?${query}`, z.array(lessonSchema))
      .then((items) => alive && setState({ query, items, error: false }))
      .catch(() => alive && setState({ query, items: [], error: true }));
    return () => {
      alive = false;
    };
  }, [query]);
  return state?.query === query ? state : null;
}

export const senseiLessonHref = (l: Pick<SenseiLesson, "key" | "kind" | "program">) => `/course/lesson?${new URLSearchParams({ program: l.program, type: l.kind, lesson: l.key })}`;
