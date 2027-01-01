"use client";

/**
 * Pilihan soal di halaman Persiapan, sama dengan pengaturan Ujian Kelas di Smart Exam Room (diminta user 2027-01-01 07:26 WIB).
 * Lima layarnya memakai komponen yang sama (exam/virtual/settings.tsx), jangan dibuat ulang. Yang diubah berlaku setelah disimpan.
 */
import { ArrowRight, Check, ListChecks, Loader2, Ticket as TicketIcon } from "lucide-react";
import Link from "next/link";
import { useRoomData, type useExamAccess } from "@/components/exam/use-exam";
import { choiceRows, facts, SET_ICON, unsaved } from "@/components/exam/virtual/parts";
import { Settings } from "@/components/exam/virtual/settings";
import { useChecks } from "@/components/exam/virtual/use-checks";
import { useDesk } from "@/components/exam/virtual/use-desk";
import { JA, VIRTUAL_TEXT } from "@/components/exam/virtual/virtual-text";
import { fill } from "@/components/course/jlpt-text";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { PrepAmount, PrepAt } from "@/lib/prep-links";
import type { PrepPageText } from "./page-text";
import "@/components/exam/virtual/virtual-room.css";

type Props = { T: PrepPageText; locale: AuthLocale; at: PrepAt; access: ReturnType<typeof useExamAccess>; onGo: (at: PrepAt) => void; /** Banyaknya soal dari alamatnya. */ amount?: PrepAmount; sample: string | null };

export function PrepChoices({ T, locale, at, access, onGo, amount, sample }: Props) {
  const V = VIRTUAL_TEXT[locale];
  const data = useRoomData(access.access);
  const checks = useChecks();
  const room = useDesk({ asked: { type: "prep", level: at.exam === "jft" ? null : at.level, category: at.cat, exam: at.exam === "jft" ? "jft" : null, open: "rules", amount }, access, data, locale });
  const { S, set, run, locked } = room;
  const n = room.view.at === "set" ? room.view.n : 0;
  // Ujian, level, dan kelas membuka halaman persiapannya sendiri karena analisisnya ikut berganti
  const desk: typeof room = {
    ...room,
    set: {
      ...set,
      setTicket: (p) => {
        if (p.exam) onGo(p.exam === "jft" ? { exam: "jft", level: 5, cat: at.cat ?? "vocabulary" } : { exam: "jlpt", level: at.level, cat: at.cat });
        else if (p.level) onGo({ ...at, level: p.level });
        else if (p.cat !== undefined) onGo({ ...at, cat: p.cat });
        else set.setTicket(p);
      },
    },
  };
  const [time, total] = facts(V, desk, true);
  const two = locale !== "ja";
  return (
    <div className="vr px-set" data-testid="prep-choices">
      <nav className="px-tabs" aria-label={V.setTitle}>
        {V.sets.map((x, i) => {
          const Icon = SET_ICON[i];
          return (
            <button key={x} type="button" aria-pressed={n === i} onClick={() => room.setView({ at: "set", n: i })} data-testid={`rules-${["exam", "source", "time", "help", "guard"][i]}`}>
              <Icon aria-hidden />
              <span>
                <b className="is-long">{x}</b>
                <b className="is-short">{V.setsShort[i]}</b>
                {two && <small lang="ja">{JA.sets[i]}</small>}
              </span>
            </button>
          );
        })}
      </nav>
      <section className="px-screen" aria-label={V.sets[n]}>
        <Settings V={V} desk={desk} checks={checks} solo />
        <div className="px-save">
          <span data-testid="rules-state">{unsaved(V, set.changes)}</span>
          {set.changes > 0 && (
            <button type="button" className="px-link" onClick={set.undo} data-testid="rules-undo">
              {V.undo}
            </button>
          )}
          {set.canReset && (
            <button type="button" className="px-link" onClick={set.reset} data-testid="setup-reset">
              {V.reset}
            </button>
          )}
          <button type="button" className={set.changes ? "px-keep" : "px-keep is-saved"} disabled={!set.changes || !!set.block} onClick={() => { set.save(); onGo(at); }} data-testid="rules-save">
            <Check aria-hidden /> {set.changes ? V.save : V.saved}
          </button>
        </div>
      </section>
      <aside className="px-screen px-card" aria-label={V.ticket}>
        <h2>
          <TicketIcon aria-hidden />
          <span>
            {V.ticket} {two && <small lang="ja">{JA.ticket}</small>}
          </span>
        </h2>
        <p className="px-name" data-testid="set-name">{set.face.name}</p>
        <p className="px-sum">
          <b data-testid="set-total">{total.value}</b> <b>{time.value}</b>
        </p>
        <h3>
          <ListChecks aria-hidden /> {V.choices}
        </h3>
        <dl>
          {choiceRows(V, desk).map((r) => (
            <div key={r.name}>
              <r.icon aria-hidden />
              <dt>{r.name}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
        {room.warning && <p className="px-warn" data-testid="prep-note">{room.warning}</p>}
        {room.gate ? (
          <Link href={access.gateHref} className="rb-btn is-red" data-testid="prep-start">
            {T.gate} <ArrowRight aria-hidden />
          </Link>
        ) : (
          <button type="button" className="rb-btn is-red" disabled={locked || !run.ready || run.busy} onClick={() => void run.start()} data-testid="prep-start">
            {locked ? S.saveFirst : run.chosen ? (run.chosen.in_progress ? S.goResume : S.goAgain) : fill(T.start, { n: run.total })} {run.busy ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRight aria-hidden />}
          </button>
        )}
        {sample && (
          <Link href={sample} className="rb-btn" data-testid="prep-sample">
            {T.sampleRoom}
          </Link>
        )}
      </aside>
    </div>
  );
}
