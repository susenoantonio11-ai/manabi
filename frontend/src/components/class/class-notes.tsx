"use client";

/**
 * Buku catatan Smart Classroom (docs/121): satu pelajaran satu halaman, tersimpan di server (/study/notes). Isi papan
 * disalin sendiri, siswa hanya menulis kalimatnya. Halaman kosong tidak pernah disimpan. Ketikan tersimpan sendiri sebagai draf,
 * dan tombol Simpan memasukkannya ke Buku catatan di My Learning (docs/184).
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { z } from "zod";
import { CLASSROOM_TEXT } from "@/components/class/classroom-text";
import { STEPS, type Step, type VirtualBoard } from "@/components/class/class-lesson";
import type { Stroke } from "@/components/class/free-board";
import { api } from "@/lib/api";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";

const pageSchema = z.object({
  meaning: z.string().default(""),
  form: z.string().default(""),
  example: z.string().default(""),
  example_tr: z.string().default(""),
  sentence: z.string().default(""),
  wrong: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
  sensei: z.array(z.string()).default([]),
  free: z.string().default(""),
  drawing: z.array(z.object({ t: z.enum(["ink", "red", "eraser"]), p: z.array(z.number()) }) satisfies z.ZodType<Stroke>).default([]),
  steps: z.array(z.enum(STEPS)).default([]),
});
export type NotePageData = z.infer<typeof pageSchema>;
export const noteSchema = z.object({
  course: z.string(),
  lesson_key: z.string(),
  title: z.string(),
  href: z.string(),
  page: pageSchema,
  finished_at: z.string().nullable(),
  updated_at: z.string(),
  /** Terakhir disimpan siswa ke My Learning. changed = ada tulisan sesudahnya yang belum disimpan. */
  saved_at: z.string().nullable(),
  changed: z.boolean(),
});
export type Note = z.infer<typeof noteSchema>;

/** Satu halaman Buku catatan di My Learning: isi saat siswa terakhir menekan Simpan. */
export const savedNoteSchema = noteSchema.pick({ course: true, lesson_key: true, title: true, href: true, page: true }).extend({ saved_at: z.string() });
export type SavedNote = z.infer<typeof savedNoteSchema>;

const EMPTY = pageSchema.parse({});
const cut = (s: string, n = 300) => s.slice(0, n);
/** Ada yang ditulis siswa di halaman ini. */
export const worth = (p: NotePageData) => !!(p.sentence.trim() || p.free.trim() || p.wrong.length || p.sensei.length || p.drawing.length);

/** Isi papan yang disalin ke halaman catatan. */
export function boardNote(board: VirtualBoard | null | undefined): Partial<NotePageData> {
  const ex = board?.examples[0];
  return { meaning: cut(board?.meaning ?? ""), form: cut(board?.formation ?? board?.reading ?? ""), example: cut(ex?.ja ?? ""), example_tr: cut(ex?.tr ?? "") };
}

/** Simpan catatan pelajaran lain dari daftarnya, tanpa membuka pelajarannya. */
export const saveNote = ({ course, lesson_key, title, href, page }: Note) => api("/study/notes", noteSchema, { method: "PUT", body: { course, lesson_key, title, href, page, save: true } });

export type LessonNote = {
  page: NotePageData;
  finishedAt: string | null;
  savedAt: string | null;
  changed: boolean;
  state: "loading" | "ready" | "saving" | "failed";
  /** Catatan tamu hanya ada selama halamannya terbuka (docs/166). */
  local: boolean;
  /** Ubah halaman lalu simpan sesaat kemudian. */
  patch: (p: Partial<NotePageData> | ((cur: NotePageData) => Partial<NotePageData>)) => void;
  addStep: (s: Step) => void;
  /** Simpan sekarang dan tandai pelajaran selesai. */
  finish: () => Promise<boolean>;
  /** Simpan ke My Learning. */
  save: () => Promise<boolean>;
};

type NoteState = { key: string | null; page: NotePageData; finishedAt: string | null; savedAt: string | null; changed: boolean; state: LessonNote["state"] };

/** Catatan pelajaran yang sedang dibuka. lessonKey null = pelajaran belum siap. */
export function useLessonNote(meta: { course: string; lessonKey: string | null; title: string; href: string; oldKey: string; local?: boolean }): LessonNote {
  const { course, lessonKey, title, href, oldKey, local = false } = meta;
  const [st, setSt] = useState<NoteState>({ key: null, page: EMPTY, finishedAt: null, savedAt: null, changed: false, state: "loading" });
  const cur = useRef({ key: null as string | null, page: EMPTY, body: { course, title, href } });
  const timer = useRef(0);
  const sent = useRef(0);

  const send = useCallback(async (more: { finished?: boolean; save?: boolean } = {}) => {
    window.clearTimeout(timer.current);
    timer.current = 0;
    const { key, page, body } = cur.current;
    if (!key) return false;
    if (local) return true;
    setSt((s) => ({ ...s, state: "saving" }));
    const turn = ++sent.current;
    try {
      const saved = await api("/study/notes", noteSchema, { method: "PUT", body: { ...body, lesson_key: key, page, ...more } });
      // Jawaban yang terlambat atau untuk isi lama tidak menutupi keadaan yang lebih baru
      setSt((s) => (s.key !== key || turn !== sent.current ? s : { ...s, state: "ready", finishedAt: saved.finished_at, savedAt: saved.saved_at, changed: s.page === page ? saved.changed : s.changed }));
      return true;
    } catch {
      setSt((s) => (s.key === key && turn === sent.current ? { ...s, state: "failed" } : s));
      return false;
    }
  }, [local]);

  useEffect(() => {
    if (!lessonKey) return;
    let alive = true;
    const open = (page: NotePageData, n?: Note) => {
      if (!alive) return;
      cur.current = { key: lessonKey, page, body: { course, title: cut(title, 200), href: cut(href, 500) } };
      setSt({ key: lessonKey, page, finishedAt: n?.finished_at ?? null, savedAt: n?.saved_at ?? null, changed: n?.changed ?? true, state: "ready" });
    };
    if (local) {
      open(EMPTY);
      return;
    }
    // Catatan lama yang hanya tersimpan di perangkat dipindahkan ke catatan bebas
    let old = "";
    try {
      old = window.localStorage.getItem(oldKey) ?? "";
    } catch {
      /* localStorage diblokir */
    }
    api(`/study/notes/one?key=${encodeURIComponent(lessonKey)}`, noteSchema.optional())
      .then((n) => open(n?.page ?? { ...EMPTY, free: old.slice(0, 5000) }, n))
      .catch(() => open({ ...EMPTY, free: old.slice(0, 5000) }));
    return () => {
      alive = false;
      // Ketikan terakhir tetap tersimpan saat pelajaran diganti
      if (timer.current) void send();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- judul dan alamat mengikuti kunci pelajaran
  }, [lessonKey]);

  const patch: LessonNote["patch"] = (p) => {
    if (!cur.current.key) return;
    const change = typeof p === "function" ? p(cur.current.page) : p;
    // Catatan yang baru dikosongkan juga disimpan, supaya isi lamanya tidak muncul lagi
    const before = worth(cur.current.page);
    const page = { ...cur.current.page, ...change };
    cur.current.page = page;
    cur.current.body = { course, title: cut(title, 200), href: cut(href, 500) };
    // Langkah papan yang dibuka bukan tulisan baru
    const wrote = Object.keys(change).some((x) => x !== "steps");
    setSt((s) => ({ ...s, page, changed: s.changed || wrote }));
    window.clearTimeout(timer.current);
    timer.current = worth(page) || before || st.finishedAt ? window.setTimeout(() => void send(), 900) : 0;
  };
  const ready = st.key === lessonKey && !!lessonKey;
  return {
    page: ready ? st.page : EMPTY,
    finishedAt: ready ? st.finishedAt : null,
    savedAt: ready ? st.savedAt : null,
    changed: ready && st.changed,
    state: ready ? st.state : "loading",
    local,
    patch,
    addStep: (s) => !cur.current.page.steps.includes(s) && patch((x) => ({ steps: [...x.steps, s] })),
    finish: () => send({ finished: true }),
    save: () => send({ save: true }),
  };
}

/** Catatan satu kelas untuk halaman depan. null = memuat. */
export function useCourseNotes(course: string, enabled: boolean, limit = 8) {
  const [st, setSt] = useState<{ course: string; items: Note[]; error: boolean } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    api(`/study/notes?course=${encodeURIComponent(course)}&limit=${limit}`, z.array(noteSchema))
      .then((items) => alive && setSt({ course, items, error: false }))
      .catch(() => alive && setSt({ course, items: [], error: true }));
    return () => {
      alive = false;
    };
  }, [course, enabled, limit]);
  return st?.course === course ? st : null;
}

export const Stamp = ({ fresh = false }: { fresh?: boolean }) => (
  <span className={`scr-stamp${fresh ? " is-new" : ""}`} lang="ja">
    よく
    <br />
    でき
    <br />
    ました
  </span>
);

/** Satu halaman buku. Dengan facing = buku terbuka: catatannya di halaman kiri, facing di halaman kanan (docs/182). */
const LEFT = "manabi.notes.written";
const watchers = new Set<() => void>();
let written: boolean | null = null;
/** Halaman tulisan di kiri buku: awalnya disembunyikan supaya yang tampil hanya kertas coret, pilihannya diingat di perangkat. */
export function useWritten() {
  const shown = useSyncExternalStore(
    (cb) => {
      watchers.add(cb);
      return () => watchers.delete(cb);
    },
    () => {
      if (written === null)
        try {
          written = window.localStorage.getItem(LEFT) === "1";
        } catch {
          written = false;
        }
      return written;
    },
    () => false,
  );
  const show = (v: boolean) => {
    written = v;
    try {
      window.localStorage.setItem(LEFT, v ? "1" : "0");
    } catch {
      /* hanya diingat selama halaman terbuka */
    }
    watchers.forEach((cb) => cb());
  };
  return { shown, show };
}

/** foldable: halaman tulisannya bisa disembunyikan, jadi kertas coretnya selebar buku. */
export function NotePage({ title, page, date, finished, facing, foldable = false, children }: { title: string; page: NotePageData; date: string | null; finished: boolean; facing?: ReactNode; foldable?: boolean; children?: ReactNode }) {
  const { locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const day = date && new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" }).format(new Date(date));
  const left = useWritten();
  const text = (
    <>
      <div className="scr-book-head">
        <div>
          {day && <p className="scr-book-day">{day}</p>}
          <h3 className="scr-jp" lang="ja">
            {title}
          </h3>
          {page.meaning && <p className="scr-book-mean">{page.meaning}</p>}
        </div>
        {finished && <Stamp />}
      </div>
      <div className="scr-book-grid">
        {page.form && (
          <div>
            <h4>{T.form}</h4>
            <p className="scr-hand" lang="ja">
              {page.form}
            </p>
          </div>
        )}
        {page.example && (
          <div>
            <h4>{T.onBoard}</h4>
            <p className="scr-hand" lang="ja">
              {page.example}
            </p>
            {page.example_tr && <p>{page.example_tr}</p>}
          </div>
        )}
        <div>
          <h4>{T.mine}</h4>
          <p className={page.sentence ? "scr-hand" : undefined} lang={page.sentence ? "ja" : undefined}>
            {page.sentence || T.noSentence}
          </p>
        </div>
        <div>
          <h4>{T.wrong}</h4>
          {page.wrong.length ? (
            page.wrong.map((w) => (
              <p key={w.q}>
                <span className="scr-hand" lang="ja">
                  {w.q}
                </span>
                <br />
                {w.a}
              </p>
            ))
          ) : (
            <p>{T.noWrong}</p>
          )}
        </div>
        {page.sensei.length > 0 && (
          <div className="is-wide">
            <h4>{T.fromSensei}</h4>
            {page.sensei.map((x) => (
              <p key={x}>{x}</p>
            ))}
          </div>
        )}
      </div>
      {children}
    </>
  );
  return facing === undefined ? (
    <article className="scr-book" data-testid="class-note-page">
      {text}
    </article>
  ) : (
    <article className={`scr-book is-open${foldable && !left.shown ? " is-paper" : ""}`} data-testid="class-note-page">
      {(!foldable || left.shown) && (
        <div className="ctb-page" data-testid="note-written">
          {foldable && (
            <button type="button" className={`ctb-link ctb-fold${finished ? "" : " is-beside"}`} onClick={() => left.show(false)} data-testid="note-hide">
              {T.hide}
            </button>
          )}
          {text}
        </div>
      )}
      <section className="ctb-page" aria-label={T.free}>
        <div className="ctb-facing">
          <span className="scr-freelabel">{T.free}</span>
          {foldable && !left.shown && (
            <button type="button" className="ctb-link" onClick={() => left.show(true)} data-testid="note-show">
              {T.showWritten}
            </button>
          )}
        </div>
        {facing}
      </section>
    </article>
  );
}
