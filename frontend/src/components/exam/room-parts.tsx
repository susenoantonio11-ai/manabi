"use client";

/**
 * Bagian yang sama di ruang ujian kelas, kuis, dan simulasi JLPT (docs/125): kepala ruang, alat, buku soal, dan lembar jawaban
 * bertitik yang terisi saat siswa menjawab. Kertas titiknya tidak pernah ditimpa kertas polos.
 */
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { fill } from "@/components/course/jlpt-text";
import { TYPE_JA } from "@/components/landing/exam-room-data";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SMART_EXAM_ROOM } from "@/lib/exam-room";
import { formatClock, type PracticeSession, type SessionItem } from "@/lib/practice-schemas";
import { CLASS_JA } from "./exam-format";
import { FullButton, type FullView } from "./full-view";
import { FontMenu, NotesPanel, ParticipantsPanel, ReportDialog, type Reading } from "./jlpt-tools";
import type { RoomText } from "./room-text";
import "@/components/course/course-hub.css";
import "./exam-room.css";
import "./jlpt-simulation.css";
import "./room.css";

export function RoomHead({ T, title, ja, crumbs = [], here, seconds, children }: { T: RoomText; title: string; ja: string; crumbs?: [href: string, label: string][]; here: string; /** Sisa waktu. undefined = tanpa batas waktu. */ seconds?: number | null; children?: ReactNode }) {
  return (
    <>
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/exam" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          {[["/exam", SMART_EXAM_ROOM], ...crumbs].map(([href, label]) => (
            <span key={href} className="contents">
              <Link href={href}>{label}</Link>
              <span aria-hidden>›</span>
            </span>
          ))}
          <strong aria-current="page">{here}</strong>
        </nav>
      </div>
      {children}
      <header className="rx-top">
        <div>
          <h1 className="jh-serif">{title}</h1>
          <p lang="ja">{ja}</p>
        </div>
        {seconds !== undefined && <Clock T={T} seconds={seconds} testId="section-timer" />}
      </header>
    </>
  );
}

function Clock({ T, seconds, testId }: { T: RoomText; seconds: number | null; testId?: string }) {
  const left = Math.max(0, seconds ?? 0);
  return (
    <p className={left < 300 ? "rx-clock is-low" : "rx-clock"} role="timer" aria-label={T.left} data-testid={testId}>
      <span>{T.left}</span> <strong>{formatClock(left)}</strong>
    </p>
  );
}

export function RoomTools({ T, s, item, reading, onReading, answered, participants, children }: { T: RoomText; s: PracticeSession; item: SessionItem | undefined; reading: Reading; onReading: (p: Partial<Reading>) => void; answered: number; participants?: boolean; children?: ReactNode }) {
  const [report, setReport] = useState(false);
  return (
    <div className="rx-tools" role="group" aria-label={T.tools}>
      <button type="button" className="rx-btn" aria-pressed={reading.furigana} onClick={() => onReading({ furigana: !reading.furigana })} data-testid="tool-furigana">
        {T.furigana}
      </button>
      <FontMenu reading={reading} onReading={onReading} className="rx-btn" />
      <NotesPanel s={s} className="rx-btn" />
      {participants && <ParticipantsPanel s={s} answered={answered} className="rx-btn" />}
      {item && (
        <>
          <button type="button" className="rx-btn is-report" onClick={() => setReport(true)} data-testid="sim-report">
            {T.report}
          </button>
          <ReportDialog open={report} onOpenChange={setReport} sessionId={s.id} questionId={item.question_id} />
        </>
      )}
      {children}
    </div>
  );
}

/** Buku soal: pita biru dengan nomornya dan tombol layar penuh, isi soal, lalu tombol. */
export function PaperQuestion({ label, note, view, pace, children, T, onPrev, onNext, nextLabel, later }: { label: string; note: string; view: FullView; pace?: ReactNode; children: ReactNode; T: RoomText; onPrev?: () => void; onNext?: () => void; nextLabel?: string; later?: { on: boolean; toggle: () => void } }) {
  const box = useRef<HTMLElement>(null);
  const shown = useRef(label + note);
  // Soal baru selalu mulai dari atas, juga saat tombolnya ditekan dari bawah halaman yang panjang
  useEffect(() => {
    if (shown.current === label + note) return;
    shown.current = label + note;
    const el = box.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
    for (const x of el?.querySelectorAll(".rx-q, .fv-read, .fv-ask") ?? []) x.scrollTop = 0;
  }, [label, note]);
  return (
    <section ref={box} className="rx-book" aria-label={`${label}, ${note}`} data-testid="sim-question">
      <header>
        <h2 lang="ja">{label}</h2>
        <p data-testid="question-count">{note}</p>
        <FullButton view={view} className="rx-full" />
      </header>
      {pace}
      <div className="rx-q">{children}</div>
      <footer>
        <button type="button" className="rx-btn" disabled={!onPrev} onClick={onPrev} data-testid="sim-prev">
          <ArrowLeft aria-hidden /> {T.prev}
        </button>
        {later && (
          <button type="button" className="rx-btn is-later" aria-pressed={later.on} onClick={later.toggle} data-testid="sim-later">
            {T.later}
          </button>
        )}
        <button type="button" className="rx-btn is-red" disabled={!onNext} onClick={onNext} data-testid="sim-next">
          {nextLabel ?? T.next} <ArrowRight aria-hidden />
        </button>
      </footer>
    </section>
  );
}

/** Jatah waktu satu soal = waktu ujian dibagi jumlah soal. Pasang dengan key soal supaya mulai lagi di setiap soal. */
export function Pace({ T, seconds }: { T: RoomText; seconds: number }) {
  const [used, setUsed] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setUsed((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const late = used > seconds;
  return (
    <div className={late ? "rx-pace is-late" : "rx-pace"} data-testid="question-pace">
      <span>{fill(T.pace, { n: seconds })}</span>
      <i aria-hidden>
        <i style={{ width: `${Math.max(0, 100 - (used / seconds) * 100)}%` }} />
      </i>
      <b>{late ? T.late : T.onTime}</b>
    </div>
  );
}

// ------------------------------------------------------------------ lembar jawaban

export type PadRow = { item: SessionItem; no: number; tone?: "yellow" | "green" };
export type PadBlock = { ja: string; rows: PadRow[] };

const typeOf = (i: SessionItem) => (i.question_type && TYPE_JA[i.question_type]) || CLASS_JA[i.category];

/** Soal dengan 問題 yang sama berurutan, supaya nomor di lembar sama dengan urutan mengerjakannya. */
export function arrange(items: SessionItem[]): SessionItem[] {
  const groups = new Map<string, SessionItem[]>();
  for (const i of items) {
    const key = `${i.section}:${i.category}:${typeOf(i)}`;
    groups.set(key, [...(groups.get(key) ?? []), i]);
  }
  return [...groups.values()].flat();
}

/** Kertas simulasi: satu blok per 問題. Nomor 聴解 mulai lagi di setiap 問題 seperti lembar aslinya. */
export function mondaiBlocks(items: SessionItem[], tone: (i: SessionItem) => PadRow["tone"]): PadBlock[] {
  const blocks: PadBlock[] = [];
  items.forEach((item, at) => {
    const name = typeOf(item);
    let block = blocks.at(-1);
    if (!block || typeOf(block.rows[0].item) !== name || block.rows[0].item.category !== item.category) {
      block = { ja: `問題${String(blocks.length + 1).replace(/\d/g, (d) => "０１２３４５６７８９"[Number(d)])}　${name}`, rows: [] };
      blocks.push(block);
    }
    block.rows.push({ item, no: item.category === "listening" ? block.rows.length + 1 : at + 1, tone: tone(item) });
  });
  return blocks;
}

/** Ujian kelas dan kuis: nomor berurutan, dibagi rata per sepuluh atau per lima. */
export function numberBlocks(items: SessionItem[], tone: (i: SessionItem) => PadRow["tone"]): PadBlock[] {
  const size = items.length > 10 ? 10 : 5;
  return Array.from({ length: Math.ceil(items.length / size) }, (_, b) => {
    const rows = items.slice(b * size, (b + 1) * size).map((item, i) => ({ item, no: b * size + i + 1, tone: tone(item) }));
    return { ja: rows.length > 1 ? `${rows[0].no}〜${rows.at(-1)!.no}` : `${rows[0].no}`, rows };
  });
}

const positionOf = (i: SessionItem, id: string | null | undefined) => i.options.findIndex((o) => o.id === id) + 1;

export function AnswerPad({ T, title = "解答用紙", note, blocks, current, onOpen, legend, wide, children }: { T: RoomText; title?: string; note: string; blocks: PadBlock[]; current?: string; onOpen: (id: string) => void; legend: ("filled" | "later" | "right" | "again" | "wrong" | "recovered")[]; /** Hasil: empat kolom. */ wide?: boolean; children?: ReactNode }) {
  const body = useRef<HTMLOListElement>(null);
  // Nomor yang sedang dikerjakan selalu terlihat, tanpa menggulir halamannya
  useEffect(() => {
    const box = body.current;
    const row = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !row || box.scrollHeight <= box.clientHeight) return;
    const y = row.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (y < 0 || y > box.clientHeight - 40) box.scrollTop += y - box.clientHeight / 2;
  }, [current]);
  return (
    <div className={wide ? "rx-sheet is-wide" : "rx-sheet"} data-testid="answer-pad">
      <div className="rx-sheet-top">
        <h2 lang="ja">{title}</h2>
        <b data-testid="pad-count">{note}</b>
      </div>
      <ol className="rx-pad" ref={body} data-testid="question-nav">
        {blocks.map((b) => (
          <li key={b.ja}>
            <h3 lang="ja">{b.ja}</h3>
            <ol>
              {b.rows.map(({ item, no, tone }) => {
                const picked = positionOf(item, item.answer?.selected_option_id);
                const key = item.revealed && tone ? positionOf(item, item.answer?.correct_option_id) : 0;
                return (
                  <li key={item.question_id}>
                    <button
                      type="button"
                      className={[tone && `is-${tone}`, item.marked && "is-marked"].filter(Boolean).join(" ") || undefined}
                      aria-current={item.question_id === current ? "true" : undefined}
                      aria-label={[fill(picked ? T.row : T.rowEmpty, { n: no, a: picked }), item.marked && !item.revealed && T.later, tone === "yellow" && T.wrong, tone === "green" && T.right].filter(Boolean).join(", ")}
                      onClick={() => onOpen(item.question_id)}
                    >
                      <b>{no}</b>
                      {Array.from({ length: Math.max(3, item.options.length) }, (_, i) => (
                        <i key={i} className={[picked === i + 1 && "is-mine", key === i + 1 && "is-key"].filter(Boolean).join(" ") || undefined}>
                          {i + 1}
                        </i>
                      ))}
                    </button>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ol>
      <ul className="rx-legend">
        {legend.map((x) => (
          <li key={x}>
            <i className={`is-${x}`} aria-hidden /> {T[x]}
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}

/** Ponsel: waktu dan lembar jawaban di bar bawah, karena lembarnya terlalu panjang untuk di samping soal. */
export function PadDock({ T, seconds, count, total, children }: { T: RoomText; seconds?: number | null; count: number; total: number; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rx-dock" data-testid="pad-dock">
      {seconds !== undefined && <Clock T={T} seconds={seconds} />}
      <button type="button" className="rx-btn" onClick={() => setOpen(true)} data-testid="pad-open">
        {fill(T.sheetN, { a: count, b: total })}
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="rx rx-drawer" aria-describedby={undefined}>
          <SheetHeader className="sr-only">
            <SheetTitle>{T.sheet}</SheetTitle>
          </SheetHeader>
          {children(() => setOpen(false))}
        </SheetContent>
      </Sheet>
    </div>
  );
}
