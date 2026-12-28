"use client";

/** Samping soal di Ruang Belajar (docs/127): panel ke Smart Classroom, meja belajar, catatan 20 soal, dan kata yang ditandai. */
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useState } from "react";
import { ClassDictionary } from "@/components/class/class-dictionary";
import { useLessonNote } from "@/components/class/class-notes";
import type { ClassVoice } from "@/components/class/class-voice";
import { SenseiChat } from "@/components/class/sensei-chat";
import { fill } from "@/components/course/jlpt-text";
import { lessonHref } from "@/components/exam/result-parts";
import { api } from "@/lib/api";
import type { CardKind } from "@/lib/card-schemas";
import { COLLECT_SAVED_EVENT, recentSchema } from "@/lib/collect-schemas";
import { isPreviewId } from "@/lib/exam-preview";
import { withReturn } from "@/lib/exam-return";
import { materialPackHref } from "@/lib/flashcard-links";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";
import { prepOf, stateOf, type Room } from "./study-data";
import { Covered, SpeakerIcon } from "./study-lines";
import type { StudyText } from "./study-text";

/** Alamat soal ini, supaya tombol Kembali di pelajaran pulang ke soal yang sama. */
export function spotHref(room: Room, sid: string, question: string) {
  const q = new URLSearchParams({ exam: room.exam });
  if (room.exam === "jlpt") q.set("level", String(room.level));
  q.set("class", room.all ? "all" : room.cat);
  q.set("s", sid);
  q.set("q", question);
  return `/exam/study?${q}`;
}

export function StudyBoard({ T, room, sid, item, name, ja }: { T: StudyText; room: Room; sid: string; item: SessionItem; name: string; ja: string }) {
  const lesson = lessonHref(item, room.exam, room.exam === "jlpt" ? room.level : null);
  const to = (tab?: string) => withReturn(tab ? `${lesson}&tab=${tab}` : lesson, spotHref(room, sid, item.question_id));
  const pattern = item.grammar_ja;
  return (
    <section className="avr-chalk rb-board" data-testid="study-board">
      <h2>{T.board}</h2>
      <p className="rb-board-name" lang="ja">
        {pattern ?? ja}
      </p>
      <p>{pattern ? T.boardLesson : name}</p>
      <Link href={to()} className="rb-btn is-chalk" data-testid="study-lesson">
        {T.openLesson} <ArrowRight aria-hidden />
      </Link>
      <div>
        <Link href={to("explain")} className="rb-btn is-ghost">
          {T.video}
        </Link>
        <Link href={to("board")} className="rb-btn is-ghost">
          {T.live}
        </Link>
      </div>
      <p>{T.boardBack}</p>
    </section>
  );
}

// ------------------------------------------------------------------ meja belajar

export type DeskTab = "dict" | "ask" | "notes";
type DeskProps = {
  T: StudyText;
  tab: DeskTab;
  onTab: (t: DeskTab) => void;
  /** Ponsel dan layar penuh: panelnya hanya tampil saat dibuka. */
  open: boolean;
  onClose: () => void;
  item: SessionItem;
  sample: boolean;
  word: string;
  boardText: string;
  label: string;
  href: string;
  voice: ClassVoice;
  onHelp: () => void;
};

export function StudyDesk({ T, tab, onTab, open, onClose, item, sample, word, boardText, label, href, voice, onHelp }: DeskProps) {
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && !document.querySelector("[role=dialog], [role=menu]") && (e.preventDefault(), onClose());
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [open, onClose]);
  const id = sample ? undefined : item.question_id;
  const names: [DeskTab, string][] = [["dict", T.dictionary], ["ask", T.sensei], ["notes", T.notes]];
  return (
    <section className={open ? "rb-desk is-open" : "rb-desk"} aria-label={T.desk} data-testid="study-desk">
      <div className="rb-desk-tabs" role="group" aria-label={T.desk}>
        {names.map(([x, name]) => (
          <button key={x} type="button" aria-pressed={tab === x} onClick={() => onTab(x)} data-testid={`desk-${x}`}>
            {name}
          </button>
        ))}
      </div>
      {tab === "dict" && (
        <div onPointerDownCapture={onHelp} onKeyDownCapture={(e) => e.key !== "Tab" && e.key !== "Escape" && onHelp()}>
          <ClassDictionary key={word} start={word} boardText={boardText} voice={voice} source={{ questionId: id, label }} />
        </div>
      )}
      {tab === "ask" && (
        <div className="rb-ask" onSubmitCapture={onHelp} onClickCapture={(e) => (e.target as Element).closest(".mss-suggest button") && onHelp()}>
          <SenseiChat compact questionId={id} context={item.revealed ? label : `${label}. ${T.askRule}`} suggestions={item.revealed ? [T.ask1, T.ask2, T.ask3] : [T.askBefore, T.ask1]} />
        </div>
      )}
      {tab === "notes" && (sample ? <p>{T.noteSample}</p> : <Notes T={T} id={item.question_id} label={label} href={href} />)}
      <button type="button" className="rb-btn is-close" onClick={onClose} data-testid="desk-close">
        {T.close}
      </button>
    </section>
  );
}

function Notes({ T, id, label, href }: { T: StudyText; id: string; label: string; href: string }) {
  const note = useLessonNote({ course: T.room, lessonKey: `study:${id}`, title: label, href, oldKey: `manabi.study.note.${id}` });
  return (
    <div className="rb-notes">
      <label htmlFor="rb-note">{T.noteLabel}</label>
      <textarea id="rb-note" value={note.page.free} maxLength={5000} disabled={note.state === "loading"} onChange={(e) => note.patch({ free: e.target.value })} data-testid="study-note" />
      <p role="status">{note.state === "failed" ? T.noteFailed : T.noteSaved}</p>
    </div>
  );
}

// ------------------------------------------------------------------ catatan 20 soal

export function StudyNumbers({ T, s, current, onOpen, onRepeat, onResult }: { T: StudyText; s: PracticeSession; current: string; onOpen: (i: number) => void; onRepeat: () => void; onResult: () => void }) {
  const states = s.items.map((i) => stateOf(s, i));
  const again = states.filter((x) => x === "again").length;
  // Sesi dari halaman Persiapan dikelompokkan per 問題, urutan soalnya tidak berubah
  const mondai = prepOf(s)?.mondai;
  const groups: { ja: string | null; from: number; items: typeof s.items }[] = [];
  s.items.forEach((i, n) => {
    const ja = mondai?.[i.question_id] ?? null;
    const last = groups.at(-1);
    if (last && last.ja === ja) last.items.push(i);
    else groups.push({ ja, from: n, items: [i] });
  });
  return (
    <section className="rb-numbers" data-testid="study-numbers">
      <h2 className="jh-serif">{fill(T.score, { n: s.items.length })}</h2>
      {groups.map((g) => (
        <Fragment key={g.from}>
          {g.ja && <h3 lang="ja">{g.ja}</h3>}
          <ol>
            {g.items.map((i, k) => {
              const n = g.from + k;
              const state = states[n];
              return (
                <li key={i.question_id}>
                  <button type="button" className={[state && `is-${state}`, i.marked && "is-flagged"].filter(Boolean).join(" ") || undefined} aria-current={i.question_id === current ? "true" : undefined} aria-label={[n + 1, state && T[state], i.marked && T.flagged].filter(Boolean).join(", ")} onClick={() => onOpen(n)} data-testid={`study-no-${n + 1}`}>
                    {n + 1}
                  </button>
                </li>
              );
            })}
          </ol>
        </Fragment>
      ))}
      <ul className="rb-legend">
        {(["alone", "helped", "again"] as const).map((x) => (
          <li key={x}>
            <i className={`is-${x}`} aria-hidden /> {T[x]}
          </li>
        ))}
      </ul>
      {again > 0 && (
        <button type="button" className="rb-btn" onClick={onRepeat} data-testid="study-repeat">
          {fill(T.repeat, { n: again })}
        </button>
      )}
      {states.some(Boolean) && (
        <button type="button" className="rb-btn" onClick={onResult} data-testid="study-result">
          {T.seeResult}
        </button>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ kata yang ditandai

export type Marked = { id: string; kind: CardKind; jlpt_level: number | null; term: string; reading: string; meaning: string; contextId: string; contexts: number };
/** Kata dari sesi ini yang diblok lalu disimpan ke My Favorite. Soal contoh dikenali dari nama ruangnya. */
export function useMarked(s: PracticeSession | null, label: string) {
  const [items, setItems] = useState<Marked[]>([]);
  const key = s?.id ?? null;
  const ids = s?.items.map((i) => i.question_id).join(",") ?? "";
  const load = useCallback(() => {
    if (!key) return Promise.resolve();
    return api("/collect/recent?limit=50", recentSchema)
      .then((r) =>
        setItems(
          r.items.flatMap(({ card, last_context: c }) =>
            c && (c.question_id ? ids.includes(c.question_id) : isPreviewId(key) && c.source_label === label) ? [{ id: card.id, kind: card.kind, jlpt_level: card.jlpt_level, term: card.term, reading: card.reading, meaning: card.meaning_id, contextId: c.id, contexts: card.context_count }] : [],
          ),
        ),
      )
      .catch(() => undefined); // daftarnya pelengkap, latihan tetap jalan
  }, [key, ids, label]);
  useEffect(() => {
    void load();
    const saved = () => void load();
    window.addEventListener(COLLECT_SAVED_EVENT, saved);
    return () => window.removeEventListener(COLLECT_SAVED_EVENT, saved);
  }, [load]);
  /** Kata yang juga ditandai di tempat lain hanya dilepas dari soal ini. */
  const remove = async (m: Marked) => {
    await api(m.contexts > 1 ? `/collect/contexts/${m.contextId}` : `/cards/${m.id}`, null, { method: "DELETE" });
    setItems((l) => l.filter((x) => x.id !== m.id));
  };
  return { items: key ? items : [], remove };
}

export function StudyMarked({ T, marked, redSheet, voice }: { T: StudyText; marked: ReturnType<typeof useMarked>; redSheet: boolean; voice: ClassVoice }) {
  const [failed, setFailed] = useState(false);
  return (
    <section className="rb-marked" data-testid="study-marked">
      <div>
        <h2 className="jh-serif">{T.marked}</h2>
        <p>{T.markedHow}</p>
      </div>
      {marked.items.length > 0 && (
        <>
          <Link href={materialPackHref(marked.items[0])} className="rb-btn">
            {T.flashcard}
          </Link>
          <ul>
            {marked.items.map((m) => (
              <li key={m.id} data-testid="marked-word">
                <button type="button" className="rb-say" aria-label={fill(T.hearWord, { x: m.term })} onClick={() => voice.toggle(m.reading || m.term)}>
                  <SpeakerIcon />
                </button>
                <b className="rb-jp" lang="ja">
                  {m.term}
                </b>
                <span lang="ja">{m.reading !== m.term && m.reading}</span>
                <span>
                  <Covered on={redSheet} T={T}>
                    {m.meaning || T.noMeaning}
                  </Covered>
                </span>
                <button
                  type="button"
                  className="rb-link"
                  aria-label={fill(T.removeX, { x: m.term })}
                  onClick={() => {
                    setFailed(false);
                    marked.remove(m).catch(() => setFailed(true));
                  }}
                >
                  {T.remove}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {failed && <p role="alert">{T.removeFailed}</p>}
    </section>
  );
}
