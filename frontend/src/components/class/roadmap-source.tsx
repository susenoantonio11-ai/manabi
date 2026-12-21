"use client";

/**
 * Roadmap Kelas per SUMBER MATERI (aturan tetap user 2026-12-21, CLAUDE.md rule 23, docs/51).
 *
 * Roadmap tidak menampilkan daftar soal satu per satu. Setiap sumber materi (mis. file "N1.000001" di Learning
 * Materials atau koleksi Question Bank) tampil sebagai SATU entri yang bisa dibuka untuk melihat isinya (bacaan,
 * pelajaran, soal). Default hanya sumber yang sedang dipelajari yang terbuka, jadi daftar tidak memanjang ke bawah.
 * Dipakai di dalam `.mcl-roadmap-body` milik ClassShell (scroll internal + Hide/Unhide tetap dari ClassShell).
 */
import type { ReactNode } from "react";
import { ChevronRight, CircleCheck, FileText } from "lucide-react";

export type SourceGroup<T> = { key: string; title: string | null; items: T[] };

/** Kelompokkan item berurutan per sumber; urutan sumber = urutan kemunculan pertama (urutan sesi tetap). */
export function groupBySource<T>(
  items: T[],
  source: (item: T) => {
    id: string | null | undefined;
    title: string | null | undefined;
  },
): SourceGroup<T>[] {
  const out: SourceGroup<T>[] = [];
  const byKey = new Map<string, SourceGroup<T>>();
  for (const it of items) {
    const s = source(it);
    const key = s.id || "__none__";
    let g = byKey.get(key);
    if (!g) {
      g = { key, title: s.id ? (s.title ?? null) : null, items: [] };
      byKey.set(key, g);
      out.push(g);
    }
    g.items.push(it);
  }
  return out;
}

export function RoadmapSource({
  title,
  meta,
  done,
  current,
  open,
  onToggle,
  testId,
  children,
}: {
  title: string;
  meta?: ReactNode;
  done?: boolean;
  current?: boolean;
  open: boolean;
  onToggle: () => void;
  testId?: string;
  children: ReactNode;
}) {
  return (
    <div className="mcl-source" data-testid={testId}>
      <button
        type="button"
        className={`mcl-module mcl-group-toggle mcl-source-toggle${current ? " is-current" : ""}`}
        aria-expanded={open}
        onClick={onToggle}
        data-testid={testId ? `${testId}-toggle` : undefined}
      >
        <span className={`mcl-status${done ? " is-done" : ""}`}>
          {done ? (
            <CircleCheck className="size-3" />
          ) : (
            <FileText className="size-3" />
          )}
        </span>
        <div className="min-w-0">
          <b className="mcl-source-title">{title}</b>
          {meta && <small>{meta}</small>}
        </div>
        <ChevronRight className="mcl-chev size-4" aria-hidden />
      </button>
      {open && <div className="mcl-source-body">{children}</div>}
    </div>
  );
}
