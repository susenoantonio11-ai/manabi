"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { isFinished } from "@/lib/exam-room";
import { sessionBriefSchema, sessionSchema, type PracticeSession, type SessionBrief } from "@/lib/practice-schemas";

/** Simulasi selesai terakhir milik siswa yang cocok. undefined = masih dimuat, null = belum ada atau gagal dimuat. match harus fungsi tetap di luar komponen. */
export function useLastSession(match: (s: SessionBrief) => boolean, on = true) {
  const [last, setLast] = useState<PracticeSession | null | undefined>(undefined);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    api("/practice/sessions?limit=100", sessionBriefSchema.array())
      .then((all) => {
        const at = (s: SessionBrief) => s.submitted_at ?? s.started_at;
        const mock = all.filter((s) => isFinished(s) && match(s)).sort((a, b) => at(b).localeCompare(at(a)))[0];
        return mock ? api(`/practice/sessions/${mock.id}`, sessionSchema) : null;
      })
      .catch(() => null)
      .then((s) => alive && setLast(s));
    return () => {
      alive = false;
    };
  }, [match, on]);
  return on ? last : null;
}

/** Jumlah soal dan jawaban benar untuk beberapa kategori. null = kategori itu tidak diuji. */
export function scoreOf(s: PracticeSession | null | undefined, cats: string[]) {
  const rows = s?.breakdown?.filter((b) => cats.includes(b.category)) ?? [];
  const n = rows.reduce((a, b) => a + b.total, 0);
  const c = rows.reduce((a, b) => a + b.correct, 0);
  return n ? { n, c, pct: Math.round((c / n) * 100) } : null;
}
