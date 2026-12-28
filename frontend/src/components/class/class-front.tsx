"use client";

/**
 * Halaman depan JFT dan Materi dari Sensei untuk siswa (docs/154, docs/160): baris "Lanjutkan pelajaran" di paling atas, lalu halaman Smart Classroom yang
 * sama dengan /smart-classroom, dengan sisa pertemuan, buku catatan, dan tanggal selesai milik siswa di tengahnya. Semua angka dari
 * data siswa, yang belum ada ditulis apa adanya.
 */
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { SMART_CLASSROOM_GUIDE } from "@/lib/brand-assets";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { guideSlots, usePageVideo } from "@/lib/page-videos";
import { fill } from "@/components/course/jlpt-text";
import { PLAN_LENGTHS, planLength, type PlanLength } from "@/components/class/class-plan";
import { ROOM_CLASSES } from "@/components/class/class-list";
import type { ClassDashboardData, EnterClass } from "@/components/class/class-dashboard";
import { NotePage, useCourseNotes, type Note } from "@/components/class/class-notes";
import { CLASSROOM_TEXT, type ClassroomText } from "@/components/class/classroom-text";
import { DrawingView } from "@/components/class/free-board";
import { SMART_ROOM_TEXT } from "@/components/class/smart-room/smart-room-text";
import { SmartRoomHero, SmartRoomStory, useWidePage } from "@/components/class/smart-room/smart-room";
import "@/components/course/course-hub.css";

const TIMES = [2, 3, 5, 6] as const;

export function ClassFront({
  data,
  hub,
  addMaterial,
  tools,
  onEnter,
}: {
  data: ClassDashboardData;
  /** Nama program kelas ini, mis. "Grammar Master Class". */
  hub: string;
  addMaterial: ReactNode;
  tools: ReactNode;
  onEnter: EnterClass;
}) {
  const { locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const S = SMART_ROOM_TEXT[locale];
  useWidePage();
  const [guide, setGuide] = useState(false);
  // Waktu yang dipilih di kartu Persiapan Smart Exam Room terbawa lewat ?minutes= (docs/126)
  const asked = useSearchParams().get("minutes");
  const [length, setLength] = useState<PlanLength>(() => planLength(asked));
  const { next, moduleCount: count } = data;
  const left = count ? Math.max(0, count.total - count.done) : 0;
  const meetings = count?.unit === "meeting";
  const jft = data.course.startsWith("jft-");
  const own = ROOM_CLASSES.find((c) => c.id === (jft ? data.course.slice(4) : data.course));
  const again = !!count?.done || !!data.history?.length;
  const start = () => onEnter("board", { ...data.enterParams, minutes: String(length) });

  return (
    <div className="scr-front" data-testid="class-dashboard">
      <section className="scr-go" aria-label={next?.n ? fill(T.nextLesson, { n: next.n }) : T.nextLessonPlain} data-testid="dash-strip">
        <div className="lp-wrap">
          <span className="scr-go-tile" lang="ja" aria-hidden>
            {own?.tile ?? "教"}
          </span>
          <div className="scr-go-what">
            <p>
              <b>{[own?.name ?? hub, /^[NA]\d$/.test(data.level ?? "") && data.level].filter(Boolean).join(" ")}</b>
              {data.module && <span data-testid="dash-module">, {data.module}</span>}
              {next?.n && <span data-testid="dash-meeting">, {fill(T.meeting, { n: next.n })}</span>}
            </p>
            {next ? (
              <>
                <p className="scr-go-ja" lang="ja">
                  {next.ja}
                </p>
                <p>{next.goal}</p>
              </>
            ) : (
              <p>{next === undefined ? T.loading : T.noLesson}</p>
            )}
          </div>
          <div className="scr-go-min" role="group" aria-label={T.timePick}>
            {PLAN_LENGTHS.map((n) => (
              <button key={n} type="button" aria-pressed={n === length} onClick={() => setLength(n)} data-testid={`time-${n}`}>
                {fill(T.minutes, { n })}
              </button>
            ))}
          </div>
          <button type="button" className="smr-cta" onClick={start} data-testid="virtual-class-enter">
            {again ? S.resume : S.begin}
          </button>
        </div>
      </section>
      <div className="scr-own is-top">
        <div className="lp-wrap">
          <div className="scr-line">
            <span data-testid="dash-progress">
              <b>{hub}.</b> <Progress T={T} data={data} />
            </span>
            <span>
              <button type="button" onClick={() => onEnter("roadmap", data.enterParams)} data-testid="dash-open-class">
                {T.roadmap}
              </button>
              <button type="button" onClick={() => setGuide(true)} data-testid="dash-guide">
                {T.guide}
              </button>
              {addMaterial}
            </span>
          </div>
          {tools}
        </div>
      </div>

      <SmartRoomHero />

      <div className="jh scr-own">
        <div className="lp-wrap">
          {count && data.lessons.length > 0 && (
            <section className="scr-sec" aria-labelledby="scr-left" data-testid="dash-lessons">
              <div className="scr-two">
                <h2 id="scr-left" className="jh-serif jh-h2">
                  {left ? fill(T.left[count.unit], { n: T.numbers[left] ?? left }) : T.allDone}
                </h2>
                <p>{fill(meetings ? T.leftLead : T.leftLeadQ, { m: data.module ?? hub, n: count.total, a: count.done })}</p>
              </div>
              <ol className="scr-lessons mnb-scroll">
                {data.lessons.map((x) => (
                  <li key={x.id}>
                    <Link href={x.href} className={x.done ? "is-done" : x.now ? "is-now" : undefined} data-testid="dash-lesson">
                      <span>
                        <b>{x.n}</b>
                        <span>{x.done ? T.done : x.now ? T.now : ""}</span>
                      </span>
                      <span className="scr-jp" lang="ja">
                        {x.ja}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {data.extra && <div className="mcl-scope scr-extra">{data.extra(onEnter)}</div>}
          <Notebook T={T} data={data} />
          {meetings && left > 0 && <GoalCard T={T} left={left} module={data.module ?? hub} />}
        </div>
      </div>

      <SmartRoomStory
        again={again}
        action={
          <button type="button" className="smr-cta" onClick={start}>
            {again ? S.resume : S.begin}
          </button>
        }
      />
      {guide && <GuideDialog onClose={() => setGuide(false)} />}
    </div>
  );
}

/** "3 dari 10 selesai, rata-rata nilaimu 80." */
function Progress({ T, data: { moduleCount: count, history, average } }: { T: ClassroomText; data: ClassDashboardData }) {
  if (!count?.total) return null;
  const scores = (history ?? []).flatMap((x) => (x.score == null ? [] : [x.score]));
  const s = average ?? (scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null);
  return <>{s == null ? fill(T.doneOf, { a: count.done, n: count.total }) : fill(T.doneOfWithAverage, { a: count.done, n: count.total, s })}</>;
}

/**
 * Tab Catatan di ruang kelas (docs/160, docs/182): buku yang terbuka di kiri, lalu daftar catatan, riwayat, progres, dan tujuan
 * di kolom sempit di kanan. Memilih catatan lain membukanya di buku yang sama, hanya untuk dibaca.
 */
export function RoomNotes({ data, hub, current, children }: { data: ClassDashboardData; hub: string; current: { key: string | null; title: string; finished: boolean }; children: ReactNode }) {
  const { locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const notes = useCourseNotes(data.course, true);
  const [key, setKey] = useState<string | null>(null);
  const others = (notes?.items ?? []).filter((x) => x.lesson_key !== current.key);
  const note = others.find((x) => x.lesson_key === key) ?? null;
  const day = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long" });
  const count = data.moduleCount;
  const left = count ? Math.max(0, count.total - count.done) : 0;
  const name = data.module ?? hub;
  return (
    <div className="ctb-cols" data-testid="room-record">
      <div className="ctb-main">
        {note ? (
          <NotePage title={note.title} page={note.page} date={note.finished_at ?? note.updated_at} finished={!!note.finished_at} facing={<DrawingView strokes={note.page.drawing} />}>
            {note.page.free && (
              <div className="ctb-free">
                <span className="scr-freelabel">{T.freeNote}</span>
                <p className="scr-hand">{note.page.free}</p>
              </div>
            )}
            <NoteLinks T={T} note={note} />
          </NotePage>
        ) : (
          children
        )}
      </div>
      <aside className="ctb-side">
        <section aria-labelledby="scr-notes" data-testid="dash-notes">
          <h3 id="scr-notes">{T.notesList}</h3>
          {notes?.error && <p role="alert">{T.notesFailed}</p>}
          <div className="ctb-list mnb-scroll" role="group" aria-label={T.notesList} aria-busy={!notes || undefined}>
            {current.key && (
              <button type="button" aria-pressed={!note} onClick={() => setKey(null)}>
                <span lang="ja">{current.title}</span>
                <b>{current.finished ? T.done : T.going}</b>
              </button>
            )}
            {others.map((x) => (
              <button key={x.lesson_key} type="button" aria-pressed={x === note} onClick={() => setKey(x.lesson_key)} data-testid="note-row">
                <span lang="ja">{x.title}</span>
                <small>{day.format(new Date(x.finished_at ?? x.updated_at))}</small>
                <b>{x.finished_at ? T.done : T.going}</b>
              </button>
            ))}
          </div>
          <History T={T} data={data} folded />
        </section>
        {count && count.total > 0 && (
          <section data-testid="dash-progress">
            <h3>{name}</h3>
            <p className="ctb-meter" aria-hidden>
              <i style={{ width: `${(count.done / count.total) * 100}%` }} />
            </p>
            <p>
              <Progress T={T} data={data} />
            </p>
          </section>
        )}
        {count?.unit === "meeting" && left > 0 && <GoalCard T={T} left={left} module={name} />}
      </aside>
    </div>
  );
}

function NoteLinks({ T, note }: { T: ClassroomText; note: Note }) {
  return (
    <div className="scr-actions">
      <Link href={note.href} className="scr-btn" data-testid="note-open">
        {T.reopen}
      </Link>
      {note.page.wrong.length > 0 && (
        <Link href={`${note.href}${note.href.includes("?") ? "&" : "?"}step=try`} className="scr-btn is-line" data-testid="note-redo">
          {fill(T.redo, { n: note.page.wrong.length })}
        </Link>
      )}
    </div>
  );
}

function Notebook({ T, data }: { T: ClassroomText; data: ClassDashboardData }) {
  const { locale } = useI18n();
  const notes = useCourseNotes(data.course, true);
  const [key, setKey] = useState<string | null>(null);
  const items = notes?.items ?? [];
  const note: Note | null = items.find((x) => x.lesson_key === key) ?? items[0] ?? null;
  const day = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long" });
  return (
    <section className="scr-sec" aria-labelledby="scr-notes" data-testid="dash-notes">
      <div className="scr-panelbox is-blue">
        <div className="scr-two">
          <h2 id="scr-notes" className="jh-serif jh-h2">
            {T.notesTitle}
          </h2>
          <p>{T.notesLead}</p>
        </div>
        {!notes ? (
          <p aria-busy className="scr-history">
            …
          </p>
        ) : note ? (
          <div className="scr-notes">
            <div className="scr-notelist" role="group" aria-label={T.notesList}>
              {items.map((x) => (
                <button key={x.lesson_key} type="button" aria-pressed={x === note} onClick={() => setKey(x.lesson_key)} data-testid="note-row">
                  <span className="scr-jp" lang="ja">
                    {x.title}
                  </span>
                  <small>{day.format(new Date(x.finished_at ?? x.updated_at))}</small>
                  <b>{x.finished_at ? T.done : T.going}</b>
                </button>
              ))}
            </div>
            <NotePage title={note.title} page={note.page} date={note.finished_at ?? note.updated_at} finished={!!note.finished_at}>
              {note.page.drawing.length > 0 && (
                <section className="scr-free" aria-label={T.free}>
                  <span className="scr-freelabel">{T.free}</span>
                  <DrawingView strokes={note.page.drawing} />
                </section>
              )}
              <NoteLinks T={T} note={note} />
            </NotePage>
          </div>
        ) : (
          <div className="scr-notes" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
            <article className="scr-book" data-testid="notes-empty">
              <h3>{notes.error ? T.notesFailed : T.notesEmpty}</h3>
              {!notes.error && <p className="scr-book-mean">{T.notesEmptyBody}</p>}
            </article>
          </div>
        )}
        <History T={T} data={data} />
      </div>
    </section>
  );
}

function History({ T, data, folded = false }: { T: ClassroomText; data: ClassDashboardData; folded?: boolean }) {
  const { locale } = useI18n();
  const items = data.history;
  const day = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" });
  const list = (
    <>
      {!items ? (
        <p aria-busy>…</p>
      ) : !items.length ? (
        <p data-testid="dash-history-empty">{data.historyError ? T.historyFailed : T.historyEmpty}</p>
      ) : (
          <ul className="mnb-scroll">
            {items.map((x) => (
              <li key={x.id} data-testid="dash-history-item">
                <b>{x.title}</b>
                <span>{x.at ? day.format(new Date(x.at)) : ""}</span>
                <span>{x.score != null ? fill(T.score, { n: x.score }) : x.done ? T.done : T.going}</span>
                <Link href={x.href}>{T.view}</Link>
              </li>
            ))}
          </ul>
      )}
    </>
  );
  return folded ? (
    <details className="scr-history" data-testid="dash-history">
      <summary>{T.history}</summary>
      {list}
    </details>
  ) : (
    <div className="scr-history" data-testid="dash-history">
      <h3>{T.history}</h3>
      {list}
    </div>
  );
}

function GoalCard({ T, left, module }: { T: ClassroomText; left: number; module: string }) {
  const { locale } = useI18n();
  const [times, setTimes] = useState<(typeof TIMES)[number]>(3);
  const [today] = useState(() => new Date());
  const end = new Date(today);
  end.setDate(end.getDate() + Math.ceil((left * 7) / times));
  return (
    <section className="scr-sec" aria-labelledby="scr-when" data-testid="dash-goal">
      <div className="scr-panelbox is-gold">
        <div>
          <h2 id="scr-when" className="jh-serif jh-h2">
            {T.goalTitle}
          </h2>
          <p>{T.goalAsk}</p>
          <div className="scr-times" role="group" aria-label={T.goalAsk}>
            {TIMES.map((n) => (
              <button key={n} type="button" aria-pressed={n === times} onClick={() => setTimes(n)} data-testid={`goal-${n}`}>
                {fill(T.times, { n })}
              </button>
            ))}
          </div>
        </div>
        <div className="scr-ticket" aria-live="polite">
          <p>{fill(T.goalLast, { m: module })}</p>
          <p className="jh-serif" data-testid="goal-date">
            {new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" }).format(end)}
          </p>
          <p>{fill(T.goalNote, { n: left, k: times })}</p>
        </div>
      </div>
    </section>
  );
}

export function GuideDialog({ onClose }: { onClose: () => void }) {
  const { t, locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const custom = usePageVideo(guideSlots(usePathname()));
  const [failed, setFailed] = useState(false);
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      className="scr-guide"
      aria-label={T.guide}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      data-testid="dash-guide-dialog"
    >
      {custom !== undefined && (
        // Rekaman bawaan tidak bersuara
        <video src={custom?.url ?? SMART_CLASSROOM_GUIDE.src} poster={custom?.poster ?? SMART_CLASSROOM_GUIDE.poster} controls autoPlay muted={!custom} playsInline onError={() => setFailed(true)} />
      )}
      {failed && <p role="alert">{t("classDash.guideFailed")}</p>}
      <form method="dialog">
        <button className="scr-small">{T.close}</button>
      </form>
    </dialog>
  );
}
