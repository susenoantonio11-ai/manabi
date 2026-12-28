"use client";

/**
 * My Learning (docs/136, dibuat ulang docs/187, disetujui user 2026-12-28 19:45 WIB): jalan pintas siswa ke pelajaran, latihan, ujian, dan
 * simpanannya. Pengingat ujian di paling atas, lalu lanjutkan, kelas, catatan, kemampuan, absensi, dan panel sertifikat. Angkanya hanya data siswa.
 */
import { ArrowRight, ChevronRight, ChevronUp } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/layout/page-back";
import { SourceLink } from "@/components/sources/source-link";
import { Spinner } from "@/components/ui/spinner";
import { api } from "@/lib/api";
import { examSetupHref } from "@/lib/exam-room";
import { FLASHCARD_HREF } from "@/lib/flashcard-links";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { EXAM_NAME, MIN_MARK, myLearningSchema, weakest, type MyLearningData } from "@/lib/my-learning";
import { practiceStartHref } from "@/lib/practice-links";
import { prepPageHref } from "@/lib/prep-links";
import { AttendancePanel, useAttendance } from "./attendance-panel";
import { ClassProgress } from "./class-progress";
import { ExamLine } from "./exam-line";
import { Notebook, useNotebook, useNoteNames } from "./notebook";
import { counted, MY_LEARNING_TEXT } from "./text";
import "@/components/course/course-hub.css";
import "@/components/class/classroom.css";
import "./my-learning.css";

export function MyLearningPage() {
  const { locale } = useI18n();
  const T = MY_LEARNING_TEXT[locale];
  const [data, setData] = useState<MyLearningData | null>();
  const [turn, setTurn] = useState(0);
  const student = useSearchParams().has("siswa"); // dari ruang kendali, docs/172
  // Absensi dan buku catatan baru terbuka setelah diklik, atau lewat tautan #absensi dan #catatan
  const [records, setRecords] = useState(student);
  const [book, setBook] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const attendance = useAttendance(null, turn);
  const notebook = useNotebook();

  useEffect(() => {
    let alive = true;
    api("/my-learning", myLearningSchema)
      .catch(() => null)
      .then((x) => {
        if (!alive) return;
        // Dibaca di sini, bukan saat komponen dibuat: pada perpindahan halaman di dalam situs, alamatnya baru berganti sesudah itu
        if (window.location.hash === "#absensi") setRecords(true);
        if (window.location.hash === "#catatan") setBook(true);
        setData(x);
      });
    return () => {
      alive = false;
    };
  }, [turn]);

  // Halaman baru tersusun setelah datanya ada, jadi tautan #absensi digulir sesudahnya
  const ready = !!data && notebook.notes !== undefined;
  useEffect(() => {
    if (ready && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [ready]);

  // Menu My Learning di header juga menuju halaman ini, jadi klik tautannya didengar di seluruh halaman
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const href = e.target instanceof Element ? e.target.closest("a")?.getAttribute("href") : null;
      if (href?.endsWith("#catatan")) setBook(true);
      if (href?.endsWith("#absensi")) setRecords(true);
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, []);

  const retry = () => {
    setData(undefined);
    setTurn((n) => n + 1);
  };
  const base = { T, locale };
  return (
    <div className="jh mcl-scope ml" data-testid="my-learning">
      {data && <ExamLine {...base} exam={data.goal.exam === "jft" ? EXAM_NAME.jft : `${EXAM_NAME.jlpt} N${data.goal.level}`} planEnd={data.plan_ends_on} />}
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/">MANABI</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{T.crumb}</strong>
        </nav>
      </div>
      <h1 className="jh-serif ml-title">{T.crumb}</h1>
      {data ? (
        <>
          <Continue {...base} data={data} />
          <div className="ml-two">
            <section id="program" aria-labelledby="ml-classes">
              <h2 id="ml-classes">{T.classes}</h2>
              <ClassProgress T={T} classes={data.classes} />
            </section>
            <Practice T={T} data={data} />
          </div>
          <div id="catatan" className="ml-notes-wrap">
            <div className="ml-two">
              <LatestNotes
                {...base}
                notebook={notebook}
                open={book}
                onOpen={(on, key) => {
                  setBook(on);
                  setNote(key);
                }}
              />
              <Saved T={T} data={data} />
            </div>
            {book && !!notebook.notes?.length && <Notebook key={note} {...base} notes={notebook.notes} first={note} />}
          </div>
          <Ability T={T} data={data} />
          <div className="ml-panels">
            <AttendancePanel {...base} mine={attendance} month={data.days} open={records} onOpen={setRecords} onRetry={() => setTurn((n) => n + 1)} />
            <section className="ml-panel is-off" aria-labelledby="ml-cert" data-testid="ml-cert">
              <h2 id="ml-cert">{T.cert.title}</h2>
              <span>{T.cert.none}</span>
              <mark>{T.cert.soon}</mark>
            </section>
          </div>
          <p className="ml-note">
            {T.sources} {T.device} <SourceLink />
          </p>
        </>
      ) : data === null ? (
        <div className="ml-empty" role="alert">
          <p>{T.failed}</p>
          <button type="button" className="ml-btn" onClick={retry}>
            {T.retry}
          </button>
        </div>
      ) : (
        <p className="ml-wait" role="status">
          <Spinner /> {T.loading}
        </p>
      )}
    </div>
  );
}

type Props = { T: (typeof MY_LEARNING_TEXT)["id"]; data: MyLearningData };
const goalAt = (data: MyLearningData) => ({ exam: data.goal.exam, level: data.goal.level });

/** Pelajaran terakhir di kiri, paling banyak dua hal berikutnya di kanan. */
function Continue({ T, locale, data }: Props & { locale: "id" | "en" | "ja" }) {
  const nameOf = useNoteNames(T);
  const last = data.last_lesson;
  const weak = weakest(data.subjects);
  const ask = weak
    ? { title: fill(T.weak[0], { x: T.topic[weak.category] }), why: fill(T.weak[1], { n: weak.now }), href: prepPageHref({ ...goalAt(data), cat: weak.category }, { amount: "10" }) }
    : { title: T.first[0], why: T.first[1], href: prepPageHref({ ...goalAt(data), cat: "vocabulary" }, { amount: "10" }) };
  // Halaman flashcard mengulang satu jenis kartu, jadi yang ditawarkan jenis yang paling banyak menunggu (docs/189)
  const kind = data.due_kanji > data.due_vocabulary ? "kanji" : "vocabulary";
  const due = data[`due_${kind}`];
  const next = [
    ...(due ? [{ title: counted(T.due[0], due), why: T.due[1], href: FLASHCARD_HREF[kind] }] : []),
    ask,
    ...(data.wrong ? [{ title: counted(T.wrong[0], Math.min(10, data.wrong)), why: T.wrong[1], href: practiceStartHref("review", { count: 10 }) }] : []),
  ].slice(0, 2);
  const at = last && new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(last.at));
  return (
    <section className="ml-go" aria-label={T.jump} data-testid="ml-continue">
      <div>
        <small>{T.jump}</small>
        <h2 lang={last ? "ja" : undefined}>{last ? last.title : T.start}</h2>
        <p>{last ? fill(T.opened, { x: nameOf(last), d: at! }) : T.startNote}</p>
        <Link href={last ? last.href : "#program"} className="ml-red" data-testid="ml-go">
          {last ? T.go : T.pick} <ArrowRight aria-hidden />
        </Link>
      </div>
      <div className="ml-next">
        <small>{T.next}</small>
        {next.map((x) => (
          <Link key={x.href} href={x.href} data-testid="ml-next">
            <span>
              <b>{x.title}</b>
              {x.why}
            </span>
            <ArrowRight aria-hidden />
          </Link>
        ))}
      </div>
    </section>
  );
}

function Links({ rows }: { rows: { label: string; href: string; count?: number; id: string }[] }) {
  return (
    <div className="ml-links">
      {rows.map((r) => (
        <Link key={r.id} href={r.href} data-testid={`ml-link-${r.id}`}>
          <b>{r.label}</b>
          {r.count !== undefined && <em>{r.count}</em>}
          <ChevronRight aria-hidden />
        </Link>
      ))}
    </div>
  );
}

function Practice({ T, data }: Props) {
  const to = [
    ["kanji-cards", "/kanji/flashcard"],
    ["word-cards", "/vocabulary/flashcard"],
    ["prep", prepPageHref({ ...goalAt(data), cat: null })],
    ["exam", examSetupHref(data.goal.exam, { level: data.goal.level })],
    ["wrong", practiceStartHref("review", { count: 10 })],
    ["articles", "/practice/reading/library"],
  ];
  return (
    <section aria-labelledby="ml-practice">
      <h2 id="ml-practice">{T.practice}</h2>
      <Links rows={to.map(([id, href], i) => ({ id, href, label: T.links[i], ...(id === "wrong" && data.wrong ? { count: data.wrong } : {}) }))} />
    </section>
  );
}

function Saved({ T, data }: Props) {
  const { words, kanji, bookmarks, results } = data.saved;
  const to: [string, string, number][] = [
    ["words", "/vocabulary/learn?tab=material", words],
    ["kanji", "/kanji/learn?tab=material", kanji],
    ["marked", practiceStartHref("bookmark"), bookmarks],
    ["results", "/exam?tab=results", results],
  ];
  return (
    <section aria-labelledby="ml-saved">
      <h2 id="ml-saved">{T.saved}</h2>
      <Links rows={to.map(([id, href, count], i) => ({ id, href, count, label: T.items[i] }))} />
    </section>
  );
}

function LatestNotes({ T, notebook, open, onOpen }: { T: Props["T"]; notebook: ReturnType<typeof useNotebook>; open: boolean; onOpen: (open: boolean, key: string | null) => void }) {
  const nameOf = useNoteNames(T);
  const { notes, retry } = notebook;
  return (
    <section aria-labelledby="ml-notes">
      <h2 id="ml-notes">
        {T.notes}
        {!!notes?.length && (
          <button type="button" aria-expanded={open} onClick={() => onOpen(!open, null)} data-testid="notebook-open-all">
            {open ? T.shutBook : T.openBook} {open ? <ChevronUp aria-hidden /> : <ArrowRight aria-hidden />}
          </button>
        )}
      </h2>
      {notes === undefined ? (
        <p role="status" className="ml-say">
          {T.loading}
        </p>
      ) : notes === null ? (
        <p role="alert" className="ml-say">
          {T.book.failed}{" "}
          <button type="button" className="ml-link" onClick={retry}>
            {T.retry}
          </button>
        </p>
      ) : !notes.length ? (
        <p className="ml-say" data-testid="notebook-empty">
          {T.book.empty}
        </p>
      ) : (
        <div className="ml-latest">
          {notes.slice(0, 4).map((n) => (
            <button key={n.lesson_key} type="button" onClick={() => onOpen(true, n.lesson_key)} data-testid="ml-note">
              <b lang="ja">{n.title}</b>
              {nameOf(n)}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function Ability({ T, data }: Props) {
  const low = weakest(data.subjects)?.category;
  const rows = data.subjects.map((s) => ({ ...s, now: s.answered < MIN_MARK ? null : s.now }));
  return (
    <section id="kemampuan" aria-labelledby="ml-ability">
      <h2 id="ml-ability">{T.ability}</h2>
      <div className="ml-ability">
        {rows.map((s) => (
          <Link key={s.category} href={prepPageHref({ ...goalAt(data), cat: s.category })} className={s.category === low ? "is-low" : undefined} data-testid={`ml-ability-${s.category}`}>
            <b>{T.subject[s.category]}</b>
            <strong>{s.now === null ? "–" : `${s.now}%`}</strong>
            <u aria-hidden>
              <s style={{ width: `${s.now ?? 0}%` }} />
            </u>
            <span>{s.category === low ? T.low : ""}</span>
            <em>
              {T.train} <ChevronRight aria-hidden />
            </em>
          </Link>
        ))}
      </div>
      {rows.some((s) => s.now === null) && <p className="ml-say">{T.few}</p>}
    </section>
  );
}
