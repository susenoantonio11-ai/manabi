"use client";

/**
 * Halaman utama Smart Exam Room (/exam), desain disetujui user 2026-12-25 (docs/120): satu pusat untuk persiapan JLPT dan JFT,
 * simulasi, ujian kelas, dan kuis. Satu kartu ujian diisi dari pilihan di atas dan dari tombol di bagian lain halaman ini.
 */
import Link from "next/link";
import { useState } from "react";
import { ClassBackButton } from "@/components/class/class-shell";
import { fill } from "@/components/course/jlpt-text";
import { useVoicePlayer } from "@/components/choukai/choukai-play";
import { PROGRAM_CRUMB, PROGRAMS_HREF } from "@/lib/course-labels";
import { sessionHref, SMART_EXAM_ROOM, SMART_EXAM_ROOM_JA, type ExamType } from "@/lib/exam-room";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import type { Category } from "@/lib/schemas";
import { EXAM_CENTER_TEXT, type ExamCenterText } from "./exam-center-text";
import { countOf, LEVELS_ASC, PAPERS } from "./exam-format";
import { ExamGoal } from "./exam-goal";
import { ExamSheet } from "./exam-sheet";
import { ExamClasses, ExamStudio, ONCE, Section } from "./exam-studio";
import { ExamPicker, TICKET_TYPE, type Opened, type Ticket } from "./exam-ticket";
import { savedRulesOf, storeRules } from "./setup/use-setup";
import { ringBell, stopBell } from "./school-bell";
import { useExamSettings, type RoomData, type useExamAccess } from "./use-exam";
import "@/components/course/course-hub.css";
import "./exam-center.css";

type Props = { asked: { type: ExamType | "prep" | null; level: number | null; category: Category | null; exam: "jft" | null; open: Opened }; access: ReturnType<typeof useExamAccess>; data: RoomData };

export function ExamCenter({ asked, access, data }: Props) {
  const { locale } = useI18n();
  const T = EXAM_CENTER_TEXT[locale];
  const [settings] = useExamSettings();
  const [patch, setPatch] = useState<Partial<Ticket>>({});
  const [heard, setHeard] = useState(false);
  const voice = useVoicePlayer((series) => series === ONCE && setHeard(true));
  // Pilihan awal dari alamat, lalu dari pengaturan ujian di perangkat ini
  const ticket: Ticket = {
    act: "sim", exam: "jlpt", level: asked.level ?? settings.level, target: 2, length: settings.scale, cat: asked.category ?? (asked.type ? null : "grammar"), size: 1, own: 20, amount: "20",
    ...TICKET_TYPE[asked.type ?? settings.type],
    ...(asked.exam && { exam: asked.exam }),
    ...patch,
  };
  const set = (p: Partial<Ticket>) => setPatch((x) => ({ ...x, ...p }));
  /** Satu kertas saja: kertas lain dimatikan di pengaturan yang tersimpan, jadi terlihat di kartu dan di panelnya. */
  const trainPaper = (level: number, section: string) => {
    storeRules("jlpt", `N${level}`, { ...savedRulesOf("jlpt")?.rules, source: "auto", packages: [], resume: null, off: PAPERS[level].map((x) => x.section).filter((x) => x !== section) });
    set({ act: "sim", exam: "jlpt", level, length: "full" });
  };
  const ring = () => {
    voice.stop();
    ringBell();
  };
  const player = {
    ...voice,
    toggle: (...x: Parameters<typeof voice.toggle>) => {
      stopBell();
      voice.toggle(...x);
    },
  };

  return (
    <div className="jh ec" data-testid="exam-room">
      <div className="mcl-crumbs">
        <ClassBackButton fallback={PROGRAMS_HREF} />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{SMART_EXAM_ROOM}</strong>
        </nav>
      </div>
      <header className="jh-hero">
        <div>
          <h1 className="jh-serif">
            <span>Smart</span> <span>Exam Room</span>
          </h1>
          <p className="ec-title-ja" lang="ja">
            {SMART_EXAM_ROOM_JA}
          </p>
        </div>
        <p>{T.lead}</p>
      </header>
      <Unfinished T={T} access={access} data={data} />
      <ExamPicker T={T} ticket={ticket} set={set} ring={ring} sessions={data.sessions} opened={asked.open} />
      <ExamClasses T={T} player={player} prepare={set} />
      <ExamTime T={T} prepare={set} trainPaper={trainPaper} ring={ring} />
      <ExamStudio T={T} player={player} prepare={set} heard={heard} setHeard={setHeard} />
      <ExamSheet T={T} data={data} signedIn={access.access} />
      <ExamGoal T={T} ticket={ticket} planner={data.planner} />
    </div>
  );
}

function Unfinished({ T, access, data }: { T: ExamCenterText } & Pick<Props, "access" | "data">) {
  const open = data.sessions?.find((s) => s.status === "in_progress");
  return (
    <div className="ec-strip">
      {open ? (
        <p data-testid="exam-open">
          <b>{T.unfinished}</b> {fill(T.unfinishedBody, { title: localizeTitle(open.title), a: open.answered, b: open.total_questions })} <Link href={sessionHref(open)}>{T.resume}</Link>
        </p>
      ) : access.access ? (
        <p>{data.sessions && T.noneOpen}</p>
      ) : (
        <p>
          {!access.loading && (
            <>
              {T.guest} <Link href={access.gateHref}>{T.signIn}</Link>
            </>
          )}
        </p>
      )}
      <nav aria-label={T.tools}>
        <Link href="/exam?tab=results" data-testid="exam-tab-results">
          {T.history}
        </Link>
        <Link href="/analytics" data-testid="exam-tab-analytics">
          {T.analytics}
        </Link>
        <Link href="/exam?tab=settings" data-testid="exam-tab-settings">
          {T.settings}
        </Link>
      </nav>
    </div>
  );
}

const LEVELS_DESC = [...LEVELS_ASC].reverse();
/** Batang terpanjang, N1 dan N3 sampai 165 menit. */
const LONGEST = Math.max(...LEVELS_ASC.map((l) => PAPERS[l].reduce((a, p) => a + p.minutes, 0)));

/** Jatah detik per soal. level 0 = JFT. */
function ExamTime({ T, prepare, trainPaper, ring }: { T: ExamCenterText; prepare: (p: Partial<Ticket>) => void; trainPaper: (level: number, section: string) => void; ring: () => void }) {
  const [at, setAt] = useState({ level: 3, part: 1 });
  const paper = at.level ? PAPERS[at.level][at.part] : null;
  const count = paper && countOf(paper);
  const seconds = paper ? Math.round((paper.minutes * 60) / count!) : 72;
  const pace = seconds < 60 || seconds % 60 === 0 ? (seconds < 60 ? fill(T.secs, { s: seconds }) : fill(T.minutes, { n: seconds / 60 })) : fill(T.minSec, { m: Math.floor(seconds / 60), s: seconds % 60 });
  const follow = paper?.key === "listening";
  const bar = (level: number, part: number, minutes: number, tone: string, label: string) => (
    <button
      key={part}
      type="button"
      className={tone}
      style={{ width: `calc((100% - 6.5em) * ${minutes / LONGEST})` }}
      aria-pressed={at.level === level && at.part === part}
      aria-label={`${level ? `N${level}` : "JFT"}, ${label}, ${fill(T.minutes, { n: minutes })}`}
      onClick={() => setAt({ level, part })}
      data-testid={`time-${level || "jft"}-${part}`}
    >
      {minutes}
    </button>
  );
  return (
    <Section id="waktu" title={T.timeTitle} body={T.timeBody}>
      <div className="jh-panel ec-time" data-testid="exam-time">
        {LEVELS_DESC.map((l) => (
          <div key={l} className="ec-bar">
            <b>N{l}</b>
            <div>
              {PAPERS[l].map((p, i) => bar(l, i, p.minutes, p.key === "words" ? "is-yellow" : p.key === "listening" ? "is-navy" : "is-green", T.part[p.key]))}
              <em>{fill(T.minutes, { n: PAPERS[l].reduce((a, p) => a + p.minutes, 0) })}</em>
            </div>
          </div>
        ))}
        <div className="ec-bar">
          <b>JFT</b>
          <div>
            {bar(0, 0, 60, "is-red", T.jftAllLong)}
            <em>{fill(T.minutes, { n: 60 })}</em>
          </div>
        </div>
        <ul className="ec-legend">
          <li className="is-yellow">{T.part.words}</li>
          <li className="is-green">{T.part.grammar_reading}</li>
          <li className="is-navy">{T.part.listening}</li>
          <li className="is-red">{T.jftAll}</li>
        </ul>
        <div className="ec-pace">
          <div aria-live="polite" data-testid="time-pace">
            <p>{paper ? `JLPT N${at.level}, ${T.part[paper.key]}` : T.jftAllLong}</p>
            <p className="jh-serif">{follow ? T.followSound : fill(T.perQuestion, { x: pace })}</p>
            <p>{!paper ? T.jftNote : fill(follow ? T.followNote : paper.cats.includes("reading") ? T.paceReading : T.paceNote, { m: paper.minutes, n: count! })}</p>
          </div>
          <div className="jh-row">
            <button type="button" className="jh-btn is-line" onClick={ring} data-testid="time-bell">
              {T.bell}
            </button>
            <a href="#pilih" className="jh-btn is-black" onClick={() => (paper ? trainPaper(at.level, paper.section) : prepare({ act: "sim", exam: "jft", length: "full" }))} data-testid="time-train">
              {T.trainPart}
            </a>
          </div>
        </div>
        <p className="jh-source">{T.timeSource}</p>
      </div>
    </Section>
  );
}
