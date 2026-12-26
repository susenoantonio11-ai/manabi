"use client";

/**
 * Panel "Atur lebih rinci" (docs/132, disetujui user 2026-12-26 07:19 WIB): terbuka di dalam kartu Smart Exam Room, tanpa pindah halaman.
 * Tombolnya hanya Simpan, lalu Tersimpan. Panel ini tidak pernah memulai ujian, pintunya hanya di kartu ujian.
 */
import { Check, ChevronDown, Lock } from "lucide-react";
import { useState, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { AIDS, FOCUSES, isRelaxed, isSim, REVEALS, setupBody, type Quick, type Rules, type SetupKind, type SetupPlan } from "@/lib/exam-setup";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import { PAPERS } from "../exam-format";
import { Pick, PickMany, Rule, Stepper } from "./setup-parts";
import { SourceRule, sourceValue } from "./setup-source";
import { meaningOf, type SetupText } from "./setup-text";
import { useHistory, usePackages, usePlan, type SetupRun } from "./use-setup";
import "./rules-panel.css";

export type RowUnit = "paper" | "part" | "klass" | "type";
export const unitOf = (kind: SetupKind, q: Quick): RowUnit => (kind === "jlpt" ? "paper" : kind === "jft" ? "part" : q.cat ? "type" : kind === "prep" && q.exam === "jft" ? "part" : "klass");
/** Nama Jepang satu baris susunan. Kertas JLPT memakai nama pendeknya. */
export const rowJa = (kind: SetupKind, level: number, r: { key: string; ja: string }) => (kind === "jlpt" ? (PAPERS[level].find((p) => p.section === r.key)?.short ?? r.ja) : r.ja);

type Props = {
  T: SetupText;
  title: string;
  locale: AuthLocale;
  kind: SetupKind;
  quick: Quick;
  /** Yang sedang diubah. */
  draft: Rules;
  changes: number;
  custom: boolean;
  /** Susunan dari pengaturan yang tersimpan, dipakai lagi selama belum ada perubahan. */
  run: SetupRun;
  open: boolean;
  onOpen: (open: boolean) => void;
  onDraft: (p: Partial<Rules>) => void;
  onSave: (r: Rules) => void;
  onUndo: () => void;
  onReset: () => void;
  /** Isi panel untuk tamu. */
  gate: ReactNode;
};

export function RulesPanel(p: Props) {
  const { T, kind, changes, custom, open } = p;
  const state = changes ? T.stateDirty : custom ? T.stateMine : isSim(kind) ? T.stateExam : T.stateBase;
  return (
    <div className="at" data-testid="rules-panel">
      <button type="button" className="lb-h" aria-expanded={open} onClick={() => p.onOpen(!open)} data-testid="exam-options">
        <span>
          <b>{p.title}</b>
          <span data-testid="rules-state">{state}</span>
        </span>
        <ChevronDown aria-hidden />
      </button>
      {open && (p.gate ? <div className="lb-g">{p.gate}</div> : <Body {...p} />)}
    </div>
  );
}

function Body({ T, locale, kind, quick, draft, changes, custom, run, onDraft: set, onSave, onUndo, onReset }: Props) {
  const [row, setRow] = useState<string | null>("source");
  const asked = draft.resume !== null;
  const history = useHistory(draft.source === "auto" && asked);
  const mine = history?.filter((s) => s.setup.kind === kind) ?? [];
  // Riwayat baru dibuka: yang terbaru langsung terpilih
  const rules: Rules = draft.resume === "" && mine[0] ? { ...draft, resume: mine[0].id } : draft;
  const body = setupBody(kind, { ...quick, ...rules }, 1);
  const own = usePlan(changes && !asked ? body : null);
  const packages = usePackages(rules.source === "auto" ? null : body);
  const plan: SetupPlan | null = changes && !asked ? (own.plan ?? run.plan) : run.plan;
  const chosen = mine.find((s) => s.id === rules.resume) ?? null;

  const sim = isSim(kind);
  const relaxed = isRelaxed(kind);
  const unit = unitOf(kind, quick);
  const usual = plan?.pace_minutes ?? 0;
  const listening = !!plan?.rows.some((r) => !rules.off.includes(r.key) && r.listening);
  const joined = plan?.rows.filter((r) => !rules.off.includes(r.key)) ?? [];
  const noPick = rules.source === "pick" && !rules.packages.length;
  const noSet = rules.resume === "";
  const reveal = (x: Rules["reveal"]) => (x === "part" && kind === "jlpt" ? T.revealPaper : T.reveals[x]);
  const audio = rules.audio === "once" ? T.audioOnce : T.audioFree;
  const time = rules.time === "free" ? T.timeFree : fill(T.minutes, { n: rules.time === "own" ? rules.minutes : usual });
  const low = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);

  const rows: { id: string; name: string; value: string; body: () => ReactNode }[] = [
    {
      id: "join",
      name: T.joinTitle[unit],
      value: !plan ? "…" : joined.length === plan.rows.length ? fill(T.joinAll[unit], { n: joined.length }) : fill(T.joinSome[unit], { a: joined.length, b: plan.rows.length }),
      body: () => (
        <>
          {plan?.rows.map((r) => {
            const on = !rules.off.includes(r.key);
            const ja = rowJa(kind, quick.level, r);
            const name = meaningOf(ja, locale);
            return (
              <div key={r.key} className="a-rw" data-testid={`setup-row-${r.key}`} data-got={r.got}>
                <div>
                  <h4 lang="ja">{ja}</h4>
                  <p>{[name, on ? (kind === "jlpt" && r.minutes ? `${fill(T.questions, { n: r.got })}, ${fill(T.minutes, { n: r.minutes })}` : fill(T.questions, { n: r.got })) : low(T.off)].filter(Boolean).join(", ")}</p>
                  {on && r.on && r.got < r.want && !noPick && <p>{fill(T.short, { a: r.got, b: r.want })}</p>}
                </div>
                <button type="button" className="a-sw" aria-pressed={on} aria-label={`${name || ja}, ${on ? T.joined : T.skipped}`} disabled={on && joined.length === 1} onClick={() => set({ off: on ? [...rules.off, r.key] : rules.off.filter((x) => x !== r.key) })} data-testid={`setup-switch-${r.key}`}>
                  <b>{on ? T.joined : T.skipped}</b>
                  <i aria-hidden />
                </button>
              </div>
            );
          })}
          {(kind === "jft" || quick.exam === "jft") && !(kind === "class" || kind === "quiz") && <p className="a-kt">{T.jftSplit}</p>}
        </>
      ),
    },
    {
      id: "source",
      name: T.source,
      value: sourceValue(T, locale, rules, plan, packages, chosen),
      body: () => (
        <>
          <SourceRule {...{ T, locale, kind, rules, set, plan, packages, history }} />
          {!asked && (
            <>
              <Rule title={T.focus} note={plan?.matched != null && fill(T.matched, { n: plan.matched })}>
                <PickMany label={T.focus} none={T.focusAll} options={FOCUSES} value={rules.focus} text={(x) => T.focuses[x]} onPick={(focus) => set({ focus })} testId="setup-focus" />
              </Rule>
              <Rule title={T.keys} note={rules.unverified && T.keysNote}>
                <Pick label={T.keys} options={["checked", "all"] as const} value={rules.unverified ? "all" : "checked"} text={(x) => (x === "all" ? T.keysAll : T.keysChecked)} onPick={(x) => set({ unverified: x === "all", packages: [] })} testId="setup-keys" />
              </Rule>
            </>
          )}
        </>
      ),
    },
    {
      id: "time",
      name: T.timeSound,
      value: [time, listening && low(audio)].filter(Boolean).join(", "),
      body: () => (
        <>
          <Rule title={T.time}>
            <Pick
              label={T.time}
              className={kind === "class" ? "k3" : "k2"}
              options={(relaxed ? ["free", "own"] : sim ? ["usual", "own"] : ["usual", "own", "free"]) as Rules["time"][]}
              value={rules.time}
              text={(x) => (x === "own" ? T.timeOwn : x === "free" ? T.timeFree : rules.time === "usual" && usual ? fill(kind === "class" ? T.timeEach : T.timeExam, { n: usual }) : kind === "class" ? T.timeEachPlain : T.timeExamPlain)}
              onPick={(x) => set({ time: x, minutes: x === "own" ? Math.min(300, Math.max(5, Math.round(usual / 5) * 5)) : 0 })}
              testId="setup-time"
            />
            {rules.time === "own" && <Stepper T={T} value={rules.minutes} text={fill(T.minutes, { n: rules.minutes })} min={5} max={300} onChange={(minutes) => set({ minutes })} testId="setup-minutes-own" />}
          </Rule>
          <Rule title={T.audio}>
            {plan && !listening ? (
              <p className="tt2">
                <Lock aria-hidden /> {T.audioNone}
              </p>
            ) : (
              <Pick label={T.audio} options={["once", "free"] as const} value={rules.audio} text={(x) => (x === "once" ? T.audioOnce : T.audioFree)} onPick={(x) => set({ audio: x })} testId="setup-audio" />
            )}
          </Rule>
        </>
      ),
    },
    {
      id: "help",
      name: T.helpReveal,
      value: `${!rules.aids.length ? T.aidsNone : rules.aids.map((x) => T.aid[x]).join(", ")}, ${low(reveal(rules.reveal))}`,
      body: () => (
        <>
          <Rule title={T.aids} note={kind !== "prep" && rules.aids.length > 0 && T.aidsNote}>
            <PickMany label={T.aids} none={T.aidsNone} options={AIDS} value={rules.aids} text={(x) => T.aid[x]} onPick={(aids) => set({ aids })} testId="setup-aids" />
          </Rule>
          <Rule title={T.reveal}>
            <Pick label={T.reveal} className="k3" options={REVEALS} value={rules.reveal} text={reveal} onPick={(x) => set({ reveal: x })} testId="setup-reveal" />
          </Rule>
          {sim && (
            <Rule title={T.analysis}>
              <Pick label={T.analysis} options={["on", "off"] as const} value={rules.ai ? "on" : "off"} text={(x) => (x === "on" ? T.analysisOn : T.analysisOff)} onPick={(x) => set({ ai: x === "on" })} testId="setup-analysis" />
            </Rule>
          )}
        </>
      ),
    },
  ];
  const kept = !changes && custom;
  return (
    <>
      {/* Soal yang dilanjutkan memakai aturan saat dibuat, jadi baris lain tidak bisa diubah */}
      {rows.filter((r) => !asked || r.id === "source").map((r) => (
        <div key={r.id} className="lb-r">
          <button type="button" className="lb-b" aria-expanded={row === r.id} onClick={() => setRow(row === r.id ? null : r.id)} data-testid={`rules-${r.id}`}>
            <b>{r.name}</b>
            <span>{r.value}</span>
            <ChevronDown aria-hidden />
          </button>
          {row === r.id && <div className="lb-i">{r.body()}</div>}
        </div>
      ))}
      <div className="lb-s">
        <p aria-live="polite" data-testid="rules-note">
          {noPick ? T.pickFirst : noSet ? (history && !mine.length ? T.historyNone : T.pickSet) : changes ? fill(T.changes, { n: changes }) : custom ? (kind === "prep" ? T.inUsePrep : T.inUse) : T.unchanged}
        </p>
        <div>
          {changes > 0 && (
            <button type="button" className="a-ln" onClick={onUndo} data-testid="rules-undo">
              {T.undo}
            </button>
          )}
          {kept && (
            <button
              type="button"
              className="a-ln"
              onClick={() => {
                setRow(null);
                onReset();
              }}
              data-testid="setup-reset"
            >
              {T.reset}
            </button>
          )}
          <button
            type="button"
            className={kept ? "sp is-ok" : "sp"}
            disabled={!changes || noPick || noSet}
            onClick={() => {
              setRow(null);
              onSave(rules);
            }}
            data-testid="rules-save"
          >
            {kept && <Check aria-hidden />}
            {kept ? T.saved : T.save}
          </button>
        </div>
      </div>
    </>
  );
}
