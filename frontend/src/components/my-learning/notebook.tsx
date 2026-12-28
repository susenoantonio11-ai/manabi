"use client";

/** Buku catatan di My Learning (docs/184): semua catatan yang disimpan siswa dari Smart Classroom, hanya dibaca. Mengubahnya di kelasnya. */
import { ArrowRight, Pencil, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { ROOM_CLASSES } from "@/components/class/class-list";
import { NotePage, savedNoteSchema, type SavedNote } from "@/components/class/class-notes";
import { CLASSROOM_TEXT } from "@/components/class/classroom-text";
import { DrawingView } from "@/components/class/free-board";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { COURSE_LABEL_JFT } from "@/lib/course-labels";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import type { MyLearningText } from "./text";
import "@/components/class/class-tabs.css";

/** "grammar", "jft-kanji", dan "sensei-jlpt-grammar" menjadi satu kelompok kelas, JFT, dan Materi dari Sensei. */
const groupOf = (course: string) => /^(jft|sensei)-/.exec(course)?.[1] ?? course;
const plain = (s: string) => s.normalize("NFKC").toLowerCase();
const contents = ({ title, page: p }: SavedNote) => plain([title, p.meaning, p.form, p.example, p.example_tr, p.sentence, p.free, ...p.wrong.flatMap((w) => [w.q, w.a]), ...p.sensei].join("\n"));
const paramsOf = (href: string) => new URLSearchParams(href.split("?")[1] ?? "");
const levelOf = (href: string) => (/^[1-5]$/.test(paramsOf(href).get("level") ?? "") ? ` N${paramsOf(href).get("level")}` : "");
/** Tab Catatan di pelajaran yang sama. */
const editHref = (href: string) => {
  const q = paramsOf(href);
  q.set("view", "class");
  q.set("tab", "notes");
  return `${href.split("?")[0]}?${q}`;
};

const nameOf = (g: string, sensei: string) => (g === "jft" ? COURSE_LABEL_JFT : g === "sensei" ? sensei : (ROOM_CLASSES.find((c) => c.id === g)?.name ?? g));
/** Nama kelas dan level satu pelajaran, mis. "Grammar N4". */
export const useNoteNames = (T: MyLearningText) => (n: { course: string; href: string }) => nameOf(groupOf(n.course), T.book.sensei) + levelOf(n.href);

/** Semua catatan yang disimpan, yang terbaru lebih dulu. */
export function useNotebook() {
  const [turn, setTurn] = useState(0);
  /** undefined = memuat, null = gagal. */
  const [notes, setNotes] = useState<SavedNote[] | null>();
  useEffect(() => {
    let alive = true;
    api("/study/notebook", z.array(savedNoteSchema))
      .catch(() => null)
      .then((x) => alive && setNotes(x));
    return () => {
      alive = false;
    };
  }, [turn]);
  return { notes, retry: () => setTurn((n) => n + 1) };
}

export function Notebook({ T, locale, notes, first }: { T: MyLearningText; locale: AuthLocale; notes: SavedNote[]; first: string | null }) {
  const B = T.book;
  const [group, setGroup] = useState<string | null>(null);
  const [find, setFind] = useState("");
  const [key, setKey] = useState(first);

  const texts = useMemo(() => new Map(notes.map((n) => [n.lesson_key, contents(n)])), [notes]);
  const tileOf = (course: string) => ROOM_CLASSES.find((c) => c.id === course.split("-").at(-1))?.tile ?? "教";
  const count = (g: string) => notes.filter((n) => groupOf(n.course) === g).length;
  const groups = [...new Set([...ROOM_CLASSES.map((c) => c.id as string), "jft", "sensei", ...notes.map((n) => groupOf(n.course))])].filter(count);
  const word = plain(find.trim());
  const shown = notes.filter((n) => (!group || groupOf(n.course) === group) && (!word || texts.get(n.lesson_key)?.includes(word)));
  const note = shown.find((n) => n.lesson_key === key) ?? shown[0];
  const day = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short" });

  return (
    <div className="ctb ml-book" data-testid="notebook">
      <div className="ml-book-bar" role="group" aria-label={B.title}>
        {[null, ...groups].map((g) => (
          <button key={g ?? ""} type="button" aria-pressed={g === group} onClick={() => setGroup(g)} data-testid={`notebook-tab-${g ?? "all"}`}>
            {g ? nameOf(g, B.sensei) : B.all}
            <b>{g ? count(g) : notes.length}</b>
          </button>
        ))}
      </div>
      <div className="ml-book-cols">
        <div>
          <label className="ml-book-find">
            <Search aria-hidden />
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={B.find} aria-label={B.find} data-testid="notebook-find" />
          </label>
          <div className="ml-book-list mnb-scroll" role="group" aria-label={B.title}>
            {shown.map((n) => (
              <button key={n.lesson_key} type="button" aria-pressed={n === note} onClick={() => setKey(n.lesson_key)} data-testid="notebook-row">
                <i lang="ja" aria-hidden>
                  {tileOf(n.course)}
                </i>
                <b lang="ja">{n.title}</b>
                <small>
                  {nameOf(groupOf(n.course), B.sensei)}
                  {levelOf(n.href)} · {day.format(new Date(n.saved_at))}
                </small>
              </button>
            ))}
            {!shown.length && <p role="status">{B.none}</p>}
          </div>
        </div>
        {note && <Page key={note.lesson_key} T={T} locale={locale} note={note} />}
      </div>
    </div>
  );
}

function Page({ T, locale, note }: { T: MyLearningText; locale: AuthLocale; note: SavedNote }) {
  const B = T.book;
  /** Coretannya dibaca saat halamannya dibuka. null = gagal. */
  const [full, setFull] = useState<SavedNote | null>();
  useEffect(() => {
    let alive = true;
    api(`/study/notebook/one?key=${encodeURIComponent(note.lesson_key)}`, savedNoteSchema)
      .catch(() => null)
      .then((x) => alive && setFull(x));
    return () => {
      alive = false;
    };
  }, [note.lesson_key]);
  const at = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(note.saved_at));
  return (
    <div data-testid="notebook-page">
      <div className="ml-book-act">
        <p>{fill(B.saved, { d: at })}</p>
        <Link href={editHref(note.href)} data-testid="notebook-edit">
          <Pencil aria-hidden /> {B.edit}
        </Link>
        <Link href={note.href} className="is-red" data-testid="notebook-open">
          {B.open} <ArrowRight aria-hidden />
        </Link>
      </div>
      <NotePage title={note.title} page={note.page} date={null} finished={false} facing={full === undefined ? <p role="status">…</p> : full ? <DrawingView strokes={full.page.drawing} /> : <p role="alert">{B.failed}</p>}>
        {note.page.free && (
          <div className="ctb-free">
            <span className="scr-freelabel">{CLASSROOM_TEXT[locale].freeNote}</span>
            <p className="scr-hand">{note.page.free}</p>
          </div>
        )}
      </NotePage>
    </div>
  );
}
