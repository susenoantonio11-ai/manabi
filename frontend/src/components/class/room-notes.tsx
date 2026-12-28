"use client";

/**
 * Tab Catatan di ruang kelas (docs/160, docs/182, docs/184): buku yang terbuka di kiri. Di kolom sempit di kanan tombol Simpan, progres
 * dan tanggal selesai modul, daftar catatan, lalu riwayat. Memilih catatan lain membukanya di buku yang sama, hanya untuk dibaca.
 */
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { ClassDashboardData } from "@/components/class/class-dashboard";
import { History, NoteLinks, Progress, TIMES, useGoal } from "@/components/class/class-front";
import { NotePage, saveNote, useCourseNotes, useWritten, worth, type LessonNote, type Note } from "@/components/class/class-notes";
import { CLASSROOM_TEXT, type ClassroomText } from "@/components/class/classroom-text";
import { DrawingView, FreeBoard } from "@/components/class/free-board";
import { fill } from "@/components/course/jlpt-text";
import { INTL_LOCALE, useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";

type Saved = { savedAt: string | null; changed: boolean };
const isSaved = (x: Saved) => !!x.savedAt && !x.changed;

export function RoomNotes({
  data,
  hub,
  current,
  note: mine,
  onSave,
  children,
}: {
  /** null = kelas tanpa data modul (mis. papan berita): hanya bukunya dan tombol Simpan. */
  data: ClassDashboardData | null;
  hub: string;
  current: { key: string | null; title: string };
  note: LessonNote;
  onSave: () => Promise<boolean>;
  children: ReactNode;
}) {
  const { locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const notes = useCourseNotes(data?.course ?? "", !!data, 50);
  const [key, setKey] = useState<string | null>(null);
  /** Catatan lain yang baru disimpan dari daftar ini. */
  const [fresh, setFresh] = useState<Record<string, Note>>({});
  const others = (notes?.items ?? []).filter((x) => x.lesson_key !== current.key).map((x) => fresh[x.lesson_key] ?? x);
  const note = others.find((x) => x.lesson_key === key) ?? null;
  const day = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short" });
  const state = (x: Saved) => (isSaved(x) ? fill(T.rowSaved, { d: day.format(new Date(x.savedAt!)) }) : T.rowUnsaved);
  const saveOther = async (x: Note) => {
    try {
      const n = await saveNote(x);
      setFresh((f) => ({ ...f, [n.lesson_key]: n }));
      return true;
    } catch {
      return false;
    }
  };
  return (
    <div className="ctb-cols" data-testid="room-record">
      <div className="ctb-main">
        {note ? (
          <NotePage title={note.title} page={note.page} date={note.finished_at ?? note.updated_at} finished={!!note.finished_at} foldable={note.page.drawing.length > 0} facing={<DrawingView strokes={note.page.drawing} />}>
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
        {note ? (
          <SaveBox key={note.lesson_key} T={T} locale={locale} savedAt={note.saved_at} changed={note.changed} ready empty={false} onSave={() => saveOther(note)} />
        ) : (
          <SaveBox T={T} locale={locale} savedAt={mine.savedAt} changed={mine.changed} ready={mine.state !== "loading"} empty={!worth(mine.page) && !mine.savedAt} failed={mine.state === "failed"} onSave={onSave} />
        )}
        {!!data?.moduleCount?.total && <ModulePanel T={T} locale={locale} data={data} name={data.module ?? hub} />}
        {data && (
          <section className="ctb-notes" aria-labelledby="scr-notes" data-testid="dash-notes">
            <h3 id="scr-notes">{T.notesList}</h3>
            {notes?.error && <p role="alert">{T.notesFailed}</p>}
            <div className="ctb-list mnb-scroll" role="group" aria-label={T.notesList} aria-busy={!notes || undefined}>
              {current.key && (
                <button type="button" aria-pressed={!note} onClick={() => setKey(null)}>
                  <span lang="ja">{current.title}</span>
                  <small>{state(mine)}</small>
                  <b>{mine.finishedAt ? T.done : T.going}</b>
                </button>
              )}
              {others.map((x) => (
                <button key={x.lesson_key} type="button" aria-pressed={x === note} onClick={() => setKey(x.lesson_key)} data-testid="note-row">
                  <span lang="ja">{x.title}</span>
                  <small>{state({ savedAt: x.saved_at, changed: x.changed })}</small>
                  <b>{x.finished_at ? T.done : T.going}</b>
                </button>
              ))}
            </div>
            <History T={T} data={data} folded />
          </section>
        )}
      </aside>
    </div>
  );
}

type SaveProps = Saved & { T: ClassroomText; ready: boolean; empty: boolean; failed?: boolean; onSave: () => Promise<boolean> };

function useSave({ savedAt, changed, failed = false, onSave }: SaveProps) {
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(false);
  const saved = isSaved({ savedAt, changed });
  const press = async () => {
    setBusy(true);
    setBad(!(await onSave()));
    setBusy(false);
  };
  return { busy, saved, lost: failed || (bad && !saved), press };
}

function SaveButton({ T, ready, empty, save: { busy, saved, press } }: Pick<SaveProps, "T" | "ready" | "empty"> & { save: ReturnType<typeof useSave> }) {
  return (
    <button type="button" className={saved ? "is-saved" : undefined} title={ready && empty ? T.noteEmpty : undefined} onClick={() => void press()} disabled={!ready || busy || empty || saved} data-testid="note-save">
      {saved && <Check aria-hidden />}
      {busy ? T.saving : saved ? T.notesSaved : T.noteSave}
    </button>
  );
}

/**
 * Panel catatan di samping papan (docs/186): menulis sambil membaca Smartboard atau menonton Pembahasan. Catatannya sama dengan tab
 * Catatan, begitu juga tombol Simpannya.
 */
export function NotePanel({ title, note, ready, onSave, onClose }: { title: string; note: LessonNote; ready: boolean; onSave: () => Promise<boolean>; onClose: () => void }) {
  const { locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const typed = useWritten();
  const props = { T, savedAt: note.savedAt, changed: note.changed, ready, empty: !worth(note.page) && !note.savedAt, failed: note.state === "failed", onSave };
  const save = useSave(props);
  return (
    <aside className="scr-panel ctb is-note" aria-label={T.tabs.notes} data-testid="note-panel">
      <div className="ctb-panelhead">
        <h2>{T.tabs.notes}</h2>
        <p lang="ja" title={title}>
          {title}
        </p>
        <SaveButton T={T} ready={ready} empty={props.empty} save={save} />
        <button type="button" onClick={onClose} data-testid="note-panel-close">
          {T.close}
        </button>
      </div>
      {save.lost && <p role="alert">{T.saveFailed}</p>}
      {typed.shown && (
        <div className="ctb-typed">
          <label className="scr-freelabel" htmlFor="note-typed">
            {T.freeNote}
          </label>
          <button type="button" className="ctb-link" onClick={() => typed.show(false)} data-testid="note-hide">
            {T.hide}
          </button>
          <textarea id="note-typed" rows={2} maxLength={5000} value={note.page.free} onChange={(e) => note.patch({ free: e.target.value })} disabled={!ready} data-testid="virtual-notes" />
        </div>
      )}
      <FreeBoard
        strokes={note.page.drawing}
        onChange={(drawing) => note.patch({ drawing })}
        disabled={!ready}
        lead={
          typed.shown ? (
            <span className="scr-freelabel">{T.free}</span>
          ) : (
            <button type="button" className="ctb-link" onClick={() => typed.show(true)} data-testid="note-show">
              {T.showWritten}
            </button>
          )
        }
      />
    </aside>
  );
}

/** Tombol Simpan, lalu "Tersimpan" sampai ada tulisan baru. Di ponsel tombolnya tetap di bawah layar. */
function SaveBox({ locale, ...props }: SaveProps & { locale: AuthLocale }) {
  const { T, savedAt, ready, empty } = props;
  const save = useSave(props);
  const { saved, lost } = save;
  const at = savedAt && new Date(savedAt);
  const today = at && at.toDateString() === new Date().toDateString();
  const time = at && new Intl.DateTimeFormat(INTL_LOCALE[locale], { ...(today ? {} : { day: "numeric", month: "long" }), hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
  return (
    <section className="ctb-save" data-testid="note-save-box">
      <div className="ctb-dock">
        {lost && <p role="alert">{T.saveFailed}</p>}
        <SaveButton T={T} ready={ready} empty={empty} save={save} />
      </div>
      {ready && !lost && <p role="status">{saved ? fill(today ? T.noteSavedToday : T.noteSavedAt, { t: time ?? "" }) : empty ? T.noteEmpty : T.noteUnsaved}</p>}
      {savedAt && (
        <Link href="/my-learning#catatan" data-testid="note-my-learning">
          {T.toMyLearning}
          <ArrowRight aria-hidden />
        </Link>
      )}
    </section>
  );
}

function ModulePanel({ T, locale, data, name }: { T: ClassroomText; locale: AuthLocale; data: ClassDashboardData; name: string }) {
  const count = data.moduleCount!;
  const left = count.unit === "meeting" ? Math.max(0, count.total - count.done) : 0;
  const { times, setTimes, end } = useGoal(left);
  return (
    <section className="ctb-when" aria-label={name} data-testid="dash-goal">
      <h3>{name}</h3>
      <p className="ctb-meter" aria-hidden>
        <i style={{ width: `${(count.done / count.total) * 100}%` }} />
      </p>
      <p className="ctb-pair">
        <span data-testid="dash-progress">
          <Progress T={T} data={data} />
        </span>
        {left > 0 && <span>{fill(T.meetingsLeft, { n: left })}</span>}
      </p>
      {left > 0 && (
        <>
          <p>{T.perWeek}</p>
          <div className="ctb-times" role="group" aria-label={T.goalAsk}>
            {TIMES.map((n) => (
              <button key={n} type="button" aria-pressed={n === times} onClick={() => setTimes(n)} data-testid={`goal-${n}`}>
                {fill(T.times, { n })}
              </button>
            ))}
          </div>
          <p className="ctb-pair" aria-live="polite">
            <span>{T.moduleEnd}</span>
            <b data-testid="goal-date">{new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" }).format(end)}</b>
          </p>
        </>
      )}
    </section>
  );
}
