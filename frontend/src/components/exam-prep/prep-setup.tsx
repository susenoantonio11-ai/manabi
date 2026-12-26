"use client";

/**
 * Panel "Susun soalmu" (docs/129). Berdiri sendiri: menerima baris soal dan pilihan, mengembalikan permintaan sesi lewat onStart.
 * Pilihan lainnya (paket, waktu, jawaban dibuka) dan riwayat soal otomatis ada di panel "Atur lebih rinci" di Smart Exam Room (docs/132), jangan dibuat ulang di sini.
 * Pengaturan yang disimpan di sana dipakai di sini oleh PrepMine.
 */
import { ArrowRight, Loader2, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { fill } from "@/components/course/jlpt-text";
import { ruleFacts, runWarning } from "@/components/exam/setup/setup-facts";
import { setWhen } from "@/components/exam/setup/setup-source";
import type { SetupText } from "@/components/exam/setup/setup-text";
import { useSetupRun } from "@/components/exam/setup/use-setup";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import { examOptionsHref, type Quick, type Rules } from "@/lib/exam-setup";
import { PREP_AMOUNTS, PREP_SCOPES, type PrepAmount, type PrepAt, type PrepScope } from "@/lib/prep-links";
import type { PrepPageText } from "./page-text";
import { examCount, minutesOf, mixOf, type Mix, type SheetRow } from "./prep-data";
import { CLASS_JA } from "@/components/exam/exam-format";

export type SetupValue = { scope: PrepScope; amount: PrepAmount; own: number; alone: boolean; /** Satu baris yang dipilih di lembar soal. */ only: string | null };
type Props = {
  T: PrepPageText;
  at: PrepAt;
  rows: SheetRow[];
  value: SetupValue;
  onChange: (v: Partial<SetupValue>) => void;
  ready: boolean;
  busy: boolean;
  onStart: (body: { scope: "all" | "again" | "fresh"; take: Mix[number]["take"] }) => void;
  /** Belum masuk: tombolnya menuju login atau pendaftaran. */
  gate: string | null;
  /** Akun official tanpa soal: Ruang Belajar dengan soal contoh. */
  sample: string | null;
};

function Choice<V extends string>({ title, options, value, text, onPick, id }: { title: string; options: readonly V[]; value: V; text: (v: V) => string; onPick: (v: V) => void; id: string }) {
  return (
    <>
      <h3>{title}</h3>
      <div className="pp-choice" role="group" aria-label={title}>
        {options.map((o) => (
          <button key={o} type="button" aria-pressed={o === value} onClick={() => onPick(o)} data-testid={`${id}-${o}`}>
            {text(o)}
          </button>
        ))}
      </div>
    </>
  );
}

export function PrepSetup({ T, at, rows, value, onChange, ready, busy, onStart, gate, sample }: Props) {
  const { scope, amount, own, alone, only } = value;
  const inExam = Math.round(examCount(only ? rows.filter((r) => r.key === only) : rows));
  const want = amount === "exam" ? inExam : amount === "own" ? own : Number(amount);
  const { mix, count, max } = mixOf(rows, scope, only, want);
  const has = rows.some((r) => r.mondai.some((m) => m.alone + m.helped + m.again + m.fresh));
  const empty = ready && has && !count ? { all: null, weak: T.noWeak, again: T.noAgain, fresh: T.noFresh }[scope] : null;
  const setOwn = (n: number) => onChange({ own: Math.max(1, Math.min(max || 1, Math.round(n) || 1)) });
  const shown = Math.min(own, max || own);
  return (
    <section className="pp-setup" aria-labelledby="pp-setup" data-testid="prep-setup">
      <h2 id="pp-setup" className="jh-serif">
        {T.setup}
      </h2>
      <Choice title={T.take} options={PREP_SCOPES} value={scope} text={(x) => (x === "all" && !at.cat ? T.scopesAll : T.scopes[x])} onPick={(x) => onChange({ scope: x, ...(x === "weak" && { only: null }) })} id="take" />
      <Choice title={T.count} options={PREP_AMOUNTS} value={amount} text={(x) => fill(T.amounts[x], { n: inExam })} onPick={(x) => onChange({ amount: x })} id="count" />
      {amount === "own" && (
        <div className="pp-step">
          <button type="button" aria-label={T.less} disabled={shown <= 1} onClick={() => setOwn(shown - 1)} data-testid="own-less">
            <Minus aria-hidden />
          </button>
          <label>
            <input type="number" inputMode="numeric" min={1} max={max || 1} value={shown} aria-label={T.countLabel} onChange={(e) => setOwn(Number(e.target.value))} data-testid="own-count" /> {T.unit}
          </label>
          <button type="button" aria-label={T.moreOne} disabled={shown >= max} onClick={() => setOwn(shown + 1)} data-testid="own-more">
            <Plus aria-hidden />
          </button>
        </div>
      )}
      <Choice title={T.way} options={["help", "alone"] as const} value={alone ? "alone" : "help"} text={(x) => (x === "help" ? T.helped : T.alone)} onPick={(x) => onChange({ alone: x === "alone" })} id="way" />
      {mix.length > 0 && (
        <dl data-testid="prep-mix">
          {mix.map((x) => (
            <div key={x.row.key}>
              <dt lang="ja">{x.row.ja || CLASS_JA[x.row.cat]}</dt>
              <dd>{fill(T.n, { n: x.count })}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="pp-setup-note" aria-live="polite" data-testid="prep-note">
        {empty ?? (count > 0 && [count < want && fill(T.onlyN, { n: max }), fill(T.about, { n: minutesOf(at, mix) }), alone ? T.aloneNote : T.helpNote].filter(Boolean).join(" "))}
      </p>
      {gate ? (
        <Link href={gate} className="rb-btn is-red" data-testid="prep-start">
          {T.gate} <ArrowRight aria-hidden />
        </Link>
      ) : (
        <button type="button" className="rb-btn is-red" disabled={!count || busy} onClick={() => onStart({ scope: scope === "weak" ? "all" : scope, take: mix.flatMap((x) => x.take) })} data-testid="prep-start">
          {count ? fill(T.start, { n: count }) : T.noFit} {busy ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRight aria-hidden />}
        </button>
      )}
      {!gate && <OptionLinks T={T} at={at} />}
      {sample && (
        <Link href={sample} className="rb-btn" data-testid="prep-sample">
          {T.sampleRoom}
        </Link>
      )}
    </section>
  );
}

function OptionLinks({ T, at, edit }: { T: PrepPageText; at: PrepAt; edit?: string }) {
  return (
    <p className="pp-links">
      {[false, true].map((mine) => (
        <Link key={String(mine)} href={examOptionsHref("prep", { exam: at.exam, level: at.level, category: at.cat, mine })} data-testid={mine ? "prep-saved" : "prep-options"}>
          {mine ? T.saved : (edit ?? T.options)}
        </Link>
      ))}
    </p>
  );
}

/** Pengaturan siswa dari panel "Atur lebih rinci" (docs/132): di sini tinggal dimulai. */
export function PrepMine({ T, S, locale, at, quick, rules, onQuick }: { T: PrepPageText; S: SetupText; locale: AuthLocale; at: PrepAt; quick: Quick; rules: Rules; onQuick: () => void }) {
  const run = useSetupRun({ kind: "prep", quick, rules, on: true, failed: S.startFailed });
  const { plan, chosen, busy } = run;
  const listening = !!plan?.rows.some((r) => r.on && r.listening);
  const time = rules.time === "own" ? fill(S.minutes, { n: rules.minutes }) : S.timeFree;
  const facts: [string, string][] = chosen
    ? [[S.tMade, setWhen(chosen, locale)], [S.tDone, chosen.in_progress ? fill(S.tPartsN, { a: chosen.answered, b: chosen.total }) : chosen.score === null ? S.setEnded : fill(S.scoreN, { n: chosen.score })]]
    : [...ruleFacts(S, rules, listening), [S.focus, rules.focus.length ? rules.focus.map((x) => S.focuses[x]).join(", ") : S.focusAll], [S.time, time]];
  const total = chosen ? chosen.total : (plan?.total ?? 0);
  return (
    <section className="pp-setup" aria-labelledby="pp-setup" data-testid="prep-mine">
      <h2 id="pp-setup" className="jh-serif">
        {S.mine}
      </h2>
      <dl className="pp-mine">
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {!chosen && plan && (
        <dl data-testid="prep-mix">
          {plan.rows.map((r) => (
            <div key={r.key}>
              <dt lang="ja">{r.ja}</dt>
              <dd>{r.on ? fill(T.n, { n: r.got }) : S.off}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="pp-setup-note" aria-live="polite" data-testid="prep-note">
        {runWarning(S, run) ?? (chosen ? (chosen.in_progress ? S.resumeNote : S.againNote) : S.inUsePrep)}{" "}
        {run.failed && (
          <button type="button" className="ec-instead" onClick={run.retry}>
            {S.tryAgain}
          </button>
        )}
      </p>
      <button type="button" className="rb-btn is-red" disabled={busy || !run.ready} onClick={() => void run.start()} data-testid="prep-start">
        {chosen ? (chosen.in_progress ? S.goResume : S.goAgain) : fill(T.start, { n: total })} {busy ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRight aria-hidden />}
      </button>
      <OptionLinks T={T} at={at} edit={S.editMine} />
      <button type="button" className="pp-quick" onClick={onQuick} data-testid="prep-quick">
        {S.quickMode}
      </button>
    </section>
  );
}
