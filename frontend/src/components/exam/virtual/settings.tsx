"use client";

/** Lima layar pengaturan ujian (docs/226): isinya sama dengan panel "Atur lebih rinci" lama (docs/132), ditambah pilihan cepat dan penjaga ujian. */
import { ChevronLeft, Lock, Play, Volume2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { STUDY_TEXT } from "@/components/study-room/study-text";
import { SCALES, type Scale } from "@/lib/exam-room";
import { AIDS, COUNTS, FOCUSES, isRelaxed, isSim, isStrict, REVEALS, usesPacks, type Guard, type Rules } from "@/lib/exam-setup";
import { PREP_AMOUNTS } from "@/lib/prep-links";
import { EXAM_CLASSES, JFT_FULL, JFT_TARGETS, LEVELS_ASC } from "../exam-format";
import { PREP_TEXT } from "../prep-text";
import { Pick, PickMany, Rule, Stepper } from "../setup/setup-parts";
import { PackRule } from "../setup/setup-packs";
import { SourceRule } from "../setup/setup-source";
import { packTitle } from "../setup/setup-facts";
import { meaningOf } from "../setup/setup-text";
import { ACTS, OWN, rowJa, unitOf } from "./exam-face";
import { GUARD_ICON, ShieldCheck, Switch, type RoomProps } from "./parts";
import { JFT_CATS } from "./prep-face";
import { JA } from "./virtual-text";

type Props = Pick<RoomProps, "V" | "desk" | "checks">;

/** Kepala layar dengan tombol kembali. Kembali tidak membuang perubahan, pintunya hanya terkunci sampai disimpan. */
export function Head({ V, desk, title, ja }: Pick<Props, "V" | "desk"> & { title: string; ja: string }) {
  return (
    <div className="vs-head">
      <button type="button" onClick={() => desk.setView({ at: "front" })} data-testid="room-back">
        <ChevronLeft aria-hidden /> {V.back}
      </button>
      <h2>{title}</h2>
      {desk.locale !== "ja" && <span lang="ja">{ja}</span>}
    </div>
  );
}

export function Settings({ V, desk, checks }: Props) {
  const n = desk.view.at === "set" ? desk.view.n : 0;
  const { set, S } = desk;
  // Soal yang dilanjutkan memakai aturan saat dibuat, jadi pengaturan lain tidak bisa diubah
  const fixed = set.resuming && n > 1;
  const Body = [ExamLevel, QuestionSet, TimeAudio, HelpAnswers, Security][n];
  return (
    <div className="vs" data-testid="rules-panel" data-page={n}>
      <Head V={V} desk={desk} title={V.sets[n]} ja={JA.sets[n]} />
      {fixed ? (
        <p className="vs-note">
          <Lock aria-hidden /> {S.resumeNote}
        </p>
      ) : (
        <Body key={set.kind} V={V} desk={desk} checks={checks} />
      )}
      {set.block && <p className="vs-note is-low" data-testid="rules-note">{set.block}</p>}
    </div>
  );
}

function ExamLevel({ V, desk }: Props) {
  const { T, S, locale, act, set, setView, pickAct } = desk;
  const { ticket: t, setTicket, kind, quick, prep, plan, rules, setRules } = set;
  const P = PREP_TEXT[locale];
  const jft = act === "prep" && t.exam === "jft";
  const counts = act === "class" || act === "quiz" ? COUNTS[act] : [];
  const cat = act === "prep" ? prep.at.cat : t.cat;
  const unit = unitOf(kind, quick);
  const joined = plan?.rows.filter((r) => !rules.off.includes(r.key)) ?? [];
  const noPick = rules.source === "pick" && !rules.packages.length;
  const { weakest } = prep;
  // Paket bernomor dikerjakan utuh: banyaknya soal dan bagiannya tidak bisa diubah
  const whole = usesPacks(kind) && (plan ? !!plan.pack : rules.source !== "auto");
  return (
    <>
        <Rule title={V.category}>
      <Pick
        label={V.category}
        options={ACTS}
        value={act}
        text={(a) => V.acts[a]}
        onPick={(a) => {
          pickAct(a);
          setView({ at: "set", n: 0 });
        }}
        testId="set-act"
      />
      </Rule>
      <div className="vs-two">
        {(act === "prep" || act === "sim") && (
          <Rule title={T.exam}>
            <Pick label={T.exam} options={["jlpt", "jft"] as const} value={t.exam} text={(x) => x.toUpperCase()} onPick={(x) => setTicket({ exam: x, length: "full" })} testId="pick-exam" />
          </Rule>
        )}
        {kind === "jft" ? (
          <Rule title={T.target}>
            <Pick label={T.target} options={[0, 1, 2]} value={t.target} text={(i) => JFT_TARGETS[i]} onPick={(target) => setTicket({ target })} testId="pick-target" />
          </Rule>
        ) : (
          !jft && (
            <Rule title={T.level}>
              <Pick label={T.level} className="is-tight" options={LEVELS_ASC} value={t.level} text={(l) => `N${l}`} onPick={(level) => setTicket({ level })} testId="pick-level" />
            </Rule>
          )
        )}
      </div>
      {act !== "sim" && (
        <Rule title={jft ? S.part : T.klass}>
          <Pick className="is-many" label={T.klass} options={jft ? JFT_CATS : ([...EXAM_CLASSES, "all"] as const)} value={cat ?? "all"} text={(c) => (c === "all" ? T.all : jft ? STUDY_TEXT[locale].jftCls[c] : T.cls[c])} onPick={(c) => setTicket({ cat: c === "all" ? null : c })} testId="pick-class" />
          {act === "prep" && weakest && weakest !== cat && (
            <p className="a-kt" data-testid="prep-suggest">
              {fill(P.suggest, { x: T.cls[weakest] })}{" "}
              <button type="button" className="a-ln" onClick={() => setTicket({ cat: weakest })}>
                {fill(P.pick, { x: T.cls[weakest] })}
              </button>
            </p>
          )}
        </Rule>
      )}
      {act === "sim" && !whole && (
        <Rule title={S.length}>
          <Pick label={S.length} options={(kind === "jft" ? ["full", "half"] : Object.keys(SCALES)) as Scale[]} value={quick.scale} text={(x) => (kind === "jft" ? fill(S.lengthN, { x: S.lengths[x], n: JFT_FULL.questions * SCALES[x] }) : S.lengths[x])} onPick={(length) => setTicket({ length })} testId="pick-length" />
        </Rule>
      )}
      {act === "prep" && !whole && (
        <Rule title={P.amount}>
          <Pick label={P.amount} options={PREP_AMOUNTS} value={t.amount} text={(x) => P.amounts[x]} onPick={(amount) => setTicket({ amount })} testId="pick-amount" />
          {t.amount === "own" && <Stepper T={S} value={t.own} text={fill(S.questions, { n: t.own })} min={5} max={100} onChange={(own) => setTicket({ own })} testId="pick-own" />}
        </Rule>
      )}
      {counts.length > 0 && (
        <Rule title={S.count}>
          <Pick label={S.count} options={[0, 1, 2, OWN]} value={t.size} text={(i) => (i === OWN ? S.countOwn : String(counts[i]))} onPick={(size) => setTicket({ size, ...(size === OWN && t.size !== OWN && { own: counts[t.size] }) })} testId="pick-size" />
          {t.size === OWN && <Stepper T={S} value={t.own} text={fill(S.questions, { n: t.own })} min={5} max={100} onChange={(own) => setTicket({ own })} testId="pick-own" />}
        </Rule>
      )}
      {whole && !set.resuming && !desk.gate && (
        <p className="a-kt" data-testid="pack-count">
          {fill(S.packCount, { x: plan?.pack ? packTitle(S, plan.pack.title) : S.packSome })}{" "}
          <button type="button" className="a-ln" onClick={() => setView({ at: "set", n: 1 })}>
            {S.packChoose}
          </button>
        </p>
      )}
      {!set.resuming && !desk.gate && !whole && (
        <Rule title={S.joinTitle[unit]} note={(kind === "jft" || jft) && S.jftSplit}>
          <div className="vs-rows" data-testid="rules-join">
            {plan?.rows.map((r) => {
              const on = !rules.off.includes(r.key);
              const ja = rowJa(kind, quick.level, r);
              const name = meaningOf(ja, locale);
              const about = [name, on ? (kind === "jlpt" && r.minutes ? `${fill(S.questions, { n: r.got })}, ${fill(S.minutes, { n: r.minutes })}` : fill(S.questions, { n: r.got })) : S.off].filter(Boolean).join(", ");
              return (
                <Line key={r.key} title={ja} jaTitle note={on && r.on && r.got < r.want && !noPick ? `${about}. ${fill(S.short, { a: r.got, b: r.want })}` : about} data-testid={`setup-row-${r.key}`} data-got={String(r.got)}>
                  <button type="button" role="switch" aria-checked={on} aria-label={`${name || ja}, ${on ? S.joined : S.skipped}`} className="v-sw" disabled={on && joined.length === 1} onClick={() => setRules({ off: on ? [...rules.off, r.key] : rules.off.filter((x) => x !== r.key) })} data-testid={`setup-switch-${r.key}`}>
                    <b>{on ? V.on : V.off}</b>
                    <i aria-hidden />
                  </button>
                </Line>
              );
            }) ?? <p className="a-kt">{S.loading}</p>}
          </div>
        </Rule>
      )}
    </>
  );
}

function QuestionSet({ V, desk }: Props) {
  const { S, locale, set, gate, access } = desk;
  const { rules, setRules, plan, packages, history, kind } = set;
  if (gate) {
    return (
      <p className="vs-note">
        <Lock aria-hidden />
        <span>
          {V.setGate} <Link href={access.gateHref}>{V.signIn}</Link>
        </span>
      </p>
    );
  }
  return (
    <>
      {usesPacks(kind) ? <PackRule desk={desk} /> : <SourceRule {...{ T: S, locale, kind, rules, plan, packages, history }} set={setRules} />}
      {!set.resuming && (!usesPacks(kind) || (plan ? !plan.pack : rules.source === "auto")) && (
        <div className="vs-two">
          <Rule title={S.focus} note={plan?.matched != null && fill(S.matched, { n: plan.matched })}>
            <PickMany label={S.focus} none={S.focusAll} options={FOCUSES} value={rules.focus} text={(x) => S.focuses[x]} onPick={(focus) => setRules({ focus })} testId="setup-focus" />
          </Rule>
          <Rule title={S.keys} note={rules.unverified && S.keysNote}>
            <Pick label={S.keys} options={["checked", "all"] as const} value={rules.unverified ? "all" : "checked"} text={(x) => (x === "all" ? S.keysAll : S.keysChecked)} onPick={(x) => setRules({ unverified: x === "all", packages: [] })} testId="setup-keys" />
          </Rule>
        </div>
      )}
    </>
  );
}

function TimeAudio({ V, desk, checks }: Props) {
  const { S, set } = desk;
  const { kind, rules, setRules, plan, face } = set;
  const relaxed = isRelaxed(kind);
  const usual = plan?.pace_minutes ?? (rules.time === "usual" ? (face.minutes ?? 0) : 0);
  const listening = !plan || plan.rows.some((r) => (!!plan.pack || !rules.off.includes(r.key)) && r.listening);
  return (
    <>
      <Rule title={S.time}>
        <Pick
          label={S.time}
          options={(relaxed ? ["free", "own"] : isSim(kind) ? ["usual", "own"] : ["usual", "own", "free"]) as Rules["time"][]}
          value={rules.time}
          text={(x) => (x === "own" ? S.timeOwn : x === "free" ? S.timeFree : rules.time === "usual" && usual ? fill(kind === "class" ? S.timeEach : S.timeExam, { n: usual }) : kind === "class" ? S.timeEachPlain : S.timeExamPlain)}
          onPick={(x) => setRules({ time: x, minutes: x === "own" ? Math.min(300, Math.max(5, Math.round((usual || 30) / 5) * 5)) : 0 })}
          testId="setup-time"
        />
        {rules.time === "own" && (
          <div className="vs-clock">
            <Stepper T={S} value={rules.minutes} text={fill(S.minutes, { n: rules.minutes })} min={5} max={300} onChange={(minutes) => setRules({ minutes })} testId="setup-minutes-own" />
          </div>
        )}
      </Rule>
      <Rule title={S.audio}>
        {listening ? (
          <Pick label={S.audio} options={["once", "free"] as const} value={rules.audio} text={(x) => (x === "once" ? S.audioOnce : S.audioFree)} onPick={(x) => setRules({ audio: x })} testId="setup-audio" />
        ) : (
          <p className="vs-note">
            <Lock aria-hidden /> {S.audioNone}
          </p>
        )}
      </Rule>
      <Line icon={Volume2} title={V.bell} note={V.bellNote}>
        <button type="button" className="vs-play" onClick={checks.ring}>
          <Play aria-hidden /> {V.play}
        </button>
      </Line>
    </>
  );
}

function HelpAnswers({ desk }: Props) {
  const { S, set } = desk;
  const { kind, rules, setRules } = set;
  return (
    <>
      <Rule title={S.aids} note={kind !== "prep" && rules.aids.length > 0 && S.aidsNote}>
        <PickMany label={S.aids} none={S.aidsNone} options={AIDS} value={rules.aids} text={(x) => S.aid[x]} onPick={(aids) => setRules({ aids })} testId="setup-aids" />
      </Rule>
      <Rule title={S.reveal}>
        <Pick label={S.reveal} options={REVEALS} value={rules.reveal} text={(x) => (x === "part" && kind === "jlpt" ? S.revealPaper : S.reveals[x])} onPick={(x) => setRules({ reveal: x })} testId="setup-reveal" />
      </Rule>
      {isSim(kind) && (
        <Rule title={S.analysis}>
          <Pick label={S.analysis} options={["on", "off"] as const} value={rules.ai ? "on" : "off"} text={(x) => (x === "on" ? S.analysisOn : S.analysisOff)} onPick={(x) => setRules({ ai: x === "on" })} testId="setup-analysis" />
        </Rule>
      )}
    </>
  );
}

function Security({ V, desk }: Props) {
  const { set, admin } = desk;
  const { rules, setRules, kind } = set;
  const { guard } = rules;
  const locked = isStrict(kind) && !admin;
  const put = (p: Partial<Guard>) => setRules({ guard: { ...guard, ...p } });
  return (
    <>
      <Line big icon={ShieldCheck} title={V.guard} note={locked ? V.guardLocked : V.guardAll}>
        <Switch V={V} on={guard.on} label={V.guard} locked={locked} onClick={() => put({ on: !guard.on })} testId="set-guard-on" />
      </Line>
      <div className={guard.on ? "vs-guard" : "vs-guard is-off"}>
        {(["full", "leave", "copy"] as const).map((k) => (
          <Line key={k} icon={GUARD_ICON[k]} title={V.guardItems[k][0]} note={V.guardItems[k][1]}>
            <Switch V={V} on={guard.on && guard[k]} label={V.guardItems[k][0]} locked={locked} onClick={() => put(guard.on ? { [k]: !guard[k] } : { on: true, full: k === "full", leave: k === "leave", copy: k === "copy" })} testId={`set-guard-${k}`} />
          </Line>
        ))}
      </div>
      {guard.on && (
        <div className="vs-two">
          <Rule title={V.limit}>
            <Pick label={V.limit} className="is-tight" options={[1, 3, 5, 0] as const} value={guard.limit} text={(x) => (x ? String(x) : V.limitNone)} onPick={(limit) => put({ limit, ...(!limit && { after: "record" }) })} testId="set-guard-limit" />
          </Rule>
          {guard.limit > 0 && (
            <Rule title={V.after}>
              <Pick label={V.after} options={["record", "submit"] as const} value={guard.after} text={(x) => V.afters[x]} onPick={(after) => put({ after })} testId="set-guard-after" />
            </Rule>
          )}
        </div>
      )}
      <p className="vs-note">{V.honest}</p>
    </>
  );
}

function Line({ icon: Icon, title, jaTitle, note, big, children, ...rest }: { icon?: typeof ShieldCheck; title: string; jaTitle?: boolean; note: string; big?: boolean; children: ReactNode } & Record<`data-${string}`, string>) {
  return (
    <div className={big ? "vs-line is-big" : "vs-line"} {...rest}>
      {Icon && <Icon aria-hidden />}
      <div>
        <b lang={jaTitle ? "ja" : undefined}>{title}</b>
        <small>{note}</small>
      </div>
      {children}
    </div>
  );
}
