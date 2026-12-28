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
import { COURSE_LABEL_JFT, PROGRAMS_HREF } from "@/lib/course-labels";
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

export function Notebook({ T, locale }: { T: MyLearningText; locale: AuthLocale }) {
  const B = T.book;
  const [turn, setTurn] = useState(0);
  /** undefined = memuat, null = gagal. */
  const [notes, setNotes] = useState<SavedNote[] | null>();
  const [group, setGroup] = useState<string | null>(null);
  const [find, setFind] = useState("");
  const [key, setKey] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api("/study/notebook", z.array(savedNoteSchema))
      .catch(() => null)
      .then((x) => alive && setNotes(x));
    return () => {
      alive = false;
    };
  }, [turn]);

  const texts = useMemo(() => new Map(notes?.map((n) => [n.lesson_key, contents(n)])), [notes]);
  const nameOf = (g: string) => (g === "jft" ? COURSE_LABEL_JFT : g === "sensei" ? B.sensei : ROOM_CLASSES.find((c) => c.id === g)?.name ?? g);
  const tileOf = (course: string) => ROOM_CLASSES.find((c) => c.id === course.split("-").at(-1))?.tile ?? "教";
  const count = (g: string) => notes?.filter((n) => groupOf(n.course) === g).length ?? 0;
  const groups = [...new Set([...ROOM_CLASSES.map((c) => c.id as string), "jft", "sensei", ...(notes ?? []).map((n) => groupOf(n.course))])].filter(count);
  const word = plain(find.trim());
  const shown = (notes ?? []).filter((n) => (!group || groupOf(n.course) === group) && (!word || texts.get(n.lesson_key)?.includes(word)));
  const note = shown.find((n) => n.lesson_key === key) ?? shown[0];
  const day = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short" });

  return (
    <section className="jh-sec" id="catatan" aria-labelledby="ml-book-title" data-testid="notebook">
      <div className="jh-head">
        <h2 id="ml-book-title" className="jh-serif jh-h2 is-small">
          {B.title}
        </h2>
        <p>{B.body}</p>
      </div>
      {notes === undefined ? (
        <p role="status">{T.loading}</p>
      ) : notes === null ? (
        <div className="ml-empty" role="alert">
          <p>{B.failed}</p>
          <button type="button" className="ml-btn" onClick={() => setTurn((n) => n + 1)}>
            {T.retry}
          </button>
        </div>
      ) : !notes.length ? (
        <div className="ml-empty" data-testid="notebook-empty">
          <p>{B.empty}</p>
          <Link href={PROGRAMS_HREF} className="ml-btn">
            {B.go} <ArrowRight aria-hidden />
          </Link>
        </div>
      ) : (
        <div className="ctb ml-book">
          <div className="ml-book-bar" role="group" aria-label={B.title}>
            {[null, ...groups].map((g) => (
              <button key={g ?? ""} type="button" aria-pressed={g === group} onClick={() => setGroup(g)} data-testid={`notebook-tab-${g ?? "all"}`}>
                {g ? nameOf(g) : B.all}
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
                      {nameOf(groupOf(n.course))}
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
      )}
    </section>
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
