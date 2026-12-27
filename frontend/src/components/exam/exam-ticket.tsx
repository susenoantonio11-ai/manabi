"use client";

/**
 * Pemilih kegiatan, pengaturan, dan kartu ujian 受験票 (docs/120, docs/132). Pilihan cepat langsung berlaku. Panel "Atur lebih rinci"
 * terbuka di tempat dan baru berlaku setelah disimpan. Satu-satunya tombol masuk ada di kartu, dan mati selama ada yang belum disimpan.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { fill } from "@/components/course/jlpt-text";
import { EXAM_TYPE_JA, SCALES, type ExamType, type Scale } from "@/lib/exam-room";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { openPreview } from "@/lib/exam-preview";
import { COUNTS, fitRules, isSim, placeOf, rulesDiff, type Quick, type Rules, type SetupKind, type Stored } from "@/lib/exam-setup";
import { practiceStartHref } from "@/lib/practice-links";
import type { Category } from "@/lib/schemas";
import type { PrepAmount } from "@/lib/prep-links";
import type { Activity, ExamCenterText } from "./exam-center-text";
import { CLASS_JA, countOf, EXAM_CLASSES, JFT_COUNTS, JFT_FULL, JFT_PARTS, JFT_TARGETS, LEVELS_ASC, PAPERS } from "./exam-format";
import { Options } from "./exam-options";
import { PrepCard, PrepOptions, prepCount } from "./exam-prep";
import { PREP_TEXT } from "./prep-text";
import { ruleFacts, runWarning } from "./setup/setup-facts";
import { rowJa, RulesPanel } from "./setup/rules-panel";
import { Stepper } from "./setup/setup-parts";
import { setName, setWhen } from "./setup/setup-source";
import { meaningOf, SETUP_TEXT, type SetupText } from "./setup/setup-text";
import { storeRules, useRules, useSetupRun, type SetupRun } from "./setup/use-setup";
import { useExamAccess, type RoomData } from "./use-exam";
import { usePrep } from "./use-prep";

/** size 0 sampai 2 = pilihan di COUNTS, 3 = isi sendiri (own). */
export type Ticket = { act: Activity; exam: "jlpt" | "jft"; level: number; target: number; length: Scale; cat: Category | null; size: number; own: number; amount: PrepAmount };
export const TICKET_TYPE: Record<ExamType | "prep", Partial<Ticket>> = { prep: { act: "prep" }, jlpt: { act: "sim", exam: "jlpt" }, jft: { act: "sim", exam: "jft" }, class: { act: "class" }, quiz: { act: "quiz" } };
const ACTS: Activity[] = ["prep", "sim", "class", "quiz"];
const OWN = 3;

export type Opened = "rules" | "saved" | null;
type Props = { T: ExamCenterText; ticket: Ticket; set: (patch: Partial<Ticket>) => void; ring: () => void; sessions: RoomData["sessions"]; opened: Opened };

export function ExamPicker({ T, ticket, set, ring, sessions, opened }: Props) {
  const { act, exam } = ticket;
  const { locale } = useI18n();
  const S = SETUP_TEXT[locale];
  const { access, loading, gateHref } = useExamAccess();
  const inPrep = act === "prep";
  const kind: SetupKind = act === "sim" ? exam : act;
  const prep = usePrep({ on: access && inPrep, exam, level: ticket.level, cat: ticket.cat, sessions });
  const quick: Quick = inPrep
    ? { ...prep.at, scale: "full", count: prepCount(prep, ticket.amount) }
    : { exam: kind === "jft" ? "jft" : "jlpt", level: ticket.level, cat: isSim(kind) ? null : ticket.cat, scale: kind === "jft" && ticket.length === "mini" ? "half" : ticket.length, count: act === "sim" ? 20 : ticket.size === OWN ? ticket.own : COUNTS[act][ticket.size] };
  const at = placeOf(kind, quick);
  const { base, rules: saved, custom } = useRules(kind, at);
  const [open, setOpen] = useState(opened !== null);
  // Yang sedang diubah, per jenis kegiatan. Level atau kelas yang berganti menyesuaikan bagian dan paketnya
  const [edit, setEdit] = useState<(Stored & { kind: SetupKind }) | null>(() => (opened === "saved" ? { kind, at, rules: { ...saved, source: "auto", resume: saved.resume ?? "" } } : null));
  const draft = edit?.kind === kind ? fitRules(edit, at, base) : saved;
  const changes = rulesDiff(draft, saved);
  const run = useSetupRun({ kind, quick, rules: saved, on: access && (!inPrep || open), failed: S.startFailed });
  const gate = !access && !loading;
  const counts = act === "class" || act === "quiz" ? COUNTS[act] : [];
  return (
    <section id="pilih" className={open ? "smr ec ec-pick is-open" : "smr ec ec-pick"} aria-labelledby="ec-pick-title" data-testid="exam-pick">
      <div className="lp-wrap">
        <div className="exm-signboard">
          <svg viewBox="0 0 64 64" aria-hidden>
            <path d="M8 32h46M35 11l21 21-21 21" />
          </svg>
          <div>
            <b lang="ja">試験会場</b>
            <h2 id="ec-pick-title">{inPrep ? PREP_TEXT[locale].title : T.pickTitle}</h2>
          </div>
        </div>
        <div className="ec-desk-pick">
          <div className="ec-choose">
            <div role="group" aria-label={T.activity} className="ec-set is-acts">
              {ACTS.map((a) => (
                <button key={a} type="button" aria-pressed={a === act} onClick={() => set({ act: a, size: 1 })} data-testid={`pick-act-${a}`}>
                  <b>{T.acts[a][0]}</b>
                  <span>{T.acts[a][1]}</span>
                </button>
              ))}
            </div>
            {inPrep ? (
              <PrepOptions T={T} ticket={ticket} set={set} prep={prep} />
            ) : act === "sim" ? (
              <Options title={T.exam} options={["jlpt", "jft"] as const} value={exam} text={(x) => x.toUpperCase()} onPick={(x) => set({ exam: x, length: "full" })} testId="pick-exam" />
            ) : (
              <Options title={T.klass} cols={3} options={[...EXAM_CLASSES, "all"] as const} value={ticket.cat ?? "all"} text={(c) => (c === "all" ? T.all : T.cls[c])} onPick={(c) => set({ cat: c === "all" ? null : c })} testId="pick-class" />
            )}
            {inPrep ? null : kind === "jft" ? (
              <Options title={T.target} cols={3} options={[0, 1, 2]} value={ticket.target} text={(i) => JFT_TARGETS[i]} onPick={(target) => set({ target })} testId="pick-target" />
            ) : (
              <Options title={T.level} cols={5} options={LEVELS_ASC} value={ticket.level} text={(l) => `N${l}`} onPick={(level) => set({ level })} testId="pick-level" />
            )}
            {act === "sim" && (
              <Options
                title={S.length}
                cols={kind === "jft" ? 2 : 3}
                options={(kind === "jft" ? ["full", "half"] : Object.keys(SCALES)) as Scale[]}
                value={quick.scale}
                text={(x) => (kind === "jft" ? fill(S.lengthN, { x: S.lengths[x], n: JFT_FULL.questions * SCALES[x] }) : S.lengths[x])}
                onPick={(length) => set({ length })}
                testId="pick-length"
              />
            )}
            {counts.length > 0 && (
              <>
                <Options title={S.count} cols={4} options={[0, 1, 2, OWN]} value={ticket.size} text={(i) => (i === OWN ? S.countOwn : String(counts[i]))} onPick={(size) => set({ size, ...(size === OWN && ticket.size !== OWN && { own: counts[ticket.size] }) })} testId="pick-size" />
                {ticket.size === OWN && <Stepper T={S} value={ticket.own} text={fill(S.questions, { n: ticket.own })} min={5} max={100} onChange={(own) => set({ own })} testId="pick-own" />}
              </>
            )}
            <RulesPanel
              key={kind}
              {...{ T: S, title: T.detail, locale, kind, quick, draft, changes, custom, run, open }}
              onOpen={setOpen}
              onDraft={(p) => setEdit({ kind, at, rules: { ...draft, ...p } })}
              onSave={(r) => {
                storeRules(kind, at, rulesDiff(r, base) ? r : null);
                setEdit(null);
              }}
              onUndo={() => setEdit(null)}
              onReset={() => storeRules(kind, at, null)}
              gate={
                gate ? (
                  <p>
                    {T.gate} <Link href={gateHref}>{T.signIn}</Link>
                  </p>
                ) : null
              }
            />
            {act === "quiz" && (
              <nav className="ec-links" aria-label={T.again}>
                {(["review", "random", "bookmark"] as const).map((m) => (
                  <Link key={m} href={practiceStartHref(m)} data-testid={`exam-quick-${m}`}>
                    {T.againLinks[m]}
                  </Link>
                ))}
              </nav>
            )}
          </div>
          {inPrep ? (
            <PrepCard T={T} S={S} ticket={ticket} set={set} prep={prep} rules={saved} custom={custom} locked={changes > 0} />
          ) : (
            <TicketCard key={kind} {...{ T, S, locale, act, kind, quick, run, custom, ring }} target={ticket.target} rules={saved} locked={changes > 0} />
          )}
        </div>
      </div>
    </section>
  );
}

/** Baris kartu dari format ujian, untuk tamu dan selama soal yang siap masih dihitung. */
function formatOf(kind: SetupKind, q: Quick) {
  const share = (rows: { ja: string; n: number }[], total: number) => {
    const all = rows.reduce((a, r) => a + r.n, 0) || 1;
    let left = total;
    return rows.map((r, i) => {
      const n = i === rows.length - 1 ? left : Math.round((total * r.n) / all);
      left -= n;
      return { key: r.ja, ja: r.ja, on: true, got: n, minutes: 0, listening: false };
    });
  };
  const mondai = PAPERS[q.level].flatMap((p) => p.mondai);
  if (kind === "jlpt") {
    const rows = PAPERS[q.level].map((p) => ({ key: p.section, ja: p.ja, on: true, got: Math.round(countOf(p) * SCALES[q.scale]), minutes: Math.round(p.minutes * SCALES[q.scale]), listening: p.key === "listening" }));
    return { rows, total: rows.reduce((a, r) => a + r.got, 0), minutes: rows.reduce((a, r) => a + r.minutes, 0) };
  }
  if (kind === "jft") {
    const total = JFT_FULL.questions * SCALES[q.scale];
    return { rows: share(JFT_PARTS.map((p) => ({ ja: p.ja, n: JFT_COUNTS[p.cats[0]] })), total), total, minutes: JFT_FULL.minutes * SCALES[q.scale] };
  }
  const rows = q.cat ? mondai.filter((m) => m[2] === q.cat).map(([ja, n]) => ({ ja, n })) : EXAM_CLASSES.map((c) => ({ ja: CLASS_JA[c], n: mondai.filter((m) => m[2] === c).reduce((a, m) => a + m[1], 0) }));
  return { rows: share(rows, q.count), total: q.count, minutes: kind === "quiz" ? null : Math.round(q.count * (q.count > 40 ? 1 : 0.75)) };
}

type CardProps = { T: ExamCenterText; S: SetupText; locale: AuthLocale; act: Exclude<Activity, "prep">; kind: SetupKind; quick: Quick; target: number; rules: Rules; custom: boolean; locked: boolean; run: SetupRun; ring: () => void };

function TicketCard({ T, S, locale, act, kind, quick, target, rules, custom, locked, run, ring }: CardProps) {
  const { user } = useAuth();
  const { access, loading, gateHref } = useExamAccess();
  const [tested, setTested] = useState(false);
  const router = useRouter();
  const gate = !access && !loading;
  const { plan, chosen, busy } = run;
  const text = T.ticket[act];
  const cls = quick.cat ? T.cls[quick.cat] : T.all;
  const level = kind === "jft" ? "JFT" : `N${quick.level}`;
  const name = chosen ? setName(S, chosen) : isSim(kind) ? fill(text.name, { x: kind === "jft" ? "JFT" : `JLPT ${level}` }) : `${fill(text.name, { x: cls })} ${level}`;
  const ja = isSim(kind) ? EXAM_TYPE_JA[kind as ExamType] : `${kind === "quiz" ? "クイズ" : "クラス試験"} ${quick.cat ? CLASS_JA[quick.cat] : "全科目"}`;

  // Selama dihitung, namanya sudah terlihat dan angkanya menyusul
  const shown = plan ?? formatOf(kind, quick);
  const wait = access && !plan;
  const parts = shown.rows.map((r) => {
    const own = rowJa(kind, quick.level, r);
    const value = wait ? "…" : rules.off.includes(r.key) ? S.off : kind === "jlpt" && r.minutes ? fill(S.minutes, { n: r.minutes }) : fill(S.questions, { n: r.got });
    return { name: meaningOf(own, locale), ja: own, value };
  });
  const listening = plan ? plan.rows.some((r) => r.on && r.listening) : isSim(kind) || !quick.cat || quick.cat === "listening";
  const rows: { name: string; ja?: string; value: string }[] = chosen
    ? [
        [S.tMade, setWhen(chosen, locale)],
        [S.tDone, chosen.in_progress ? fill(S.tPartsN, { a: chosen.answered, b: chosen.total }) : chosen.score === null ? S.setEnded : fill(S.scoreN, { n: chosen.score })],
        [S.source, fill(S.nPackages, { n: chosen.packages })],
      ].map(([n, value]) => ({ name: n, value }))
    : [...parts, ...ruleFacts(S, rules, listening).map(([n, value]) => ({ name: n, value }))];
  const minutes = chosen ? null : shown.minutes;
  const time = wait && !chosen ? "…" : chosen ? "" : minutes === null ? S.timeFree : fill(S.minutes, { n: minutes });
  const total = chosen ? chosen.total : wait ? null : shown.total;

  // Soal nyata belum cukup: akun official tetap bisa melihat ruangnya dengan soal contoh (docs/123)
  const official = user?.role === "admin" && !chosen && !!plan && run.fresh;
  const onlySample = official && !run.ready;
  const openSample = () => {
    const cats = kind === "jft" ? JFT_PARTS.flatMap((p) => p.cats) : quick.cat && !isSim(kind) ? [quick.cat] : [];
    const title = kind === "jlpt" ? "" : `${kind === "jft" ? EXAM_TYPE_JA.jft : name} (${T.sampleTag})`;
    router.push(openPreview({ type: kind as ExamType, level: quick.level, title, cats, minutes: kind === "jlpt" || rules.time === "free" ? 0 : rules.time === "own" ? rules.minutes : 15, rules: { kind, reveal: rules.reveal, aids: rules.aids, audio: rules.audio } }));
  };
  const note = chosen ? (chosen.in_progress ? S.resumeNote : S.againNote) : kind === "jlpt" ? S.noteJlpt : kind === "jft" ? `${fill(T.noteTarget, { t: JFT_TARGETS[target] })} ${S.noteJft}` : kind === "class" ? S.noteClass : S.noteQuiz;
  const label = chosen ? (chosen.in_progress ? S.goResume : S.goAgain) : kind === "quiz" ? T.startQuiz : T.enter;
  return (
    <div className="ec-ticket" data-testid="exam-ticket">
      <div className="ec-ticket-main">
        <div className="ec-ticket-top">
          <span lang="ja">{kind === "quiz" ? "小テスト" : "受験票"}</span>
          {custom ? <b className="ec-mine" data-testid="ticket-mine">{S.mine}</b> : <span>{text.corner}</span>}
        </div>
        <p className="jh-serif ec-ticket-name" aria-live="polite" data-testid="ticket-name">
          {name}
        </p>
        <p lang="ja">{ja}</p>
        <dl data-testid="ticket-rows">
          {rows.map((r) => (
            <div key={r.ja ?? r.name}>
              <dt>
                {r.name} {r.ja && <span lang="ja">{r.ja}</span>}
              </dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
        {gate ? (
          <Link href={gateHref} className="jh-btn is-red" data-testid="setup-start">
            {label} <ArrowRight aria-hidden />
          </Link>
        ) : locked ? (
          <button type="button" className="jh-btn is-red is-lock" disabled data-testid="setup-start">
            {S.saveFirst}
          </button>
        ) : (
          <button type="button" className="jh-btn is-red" disabled={busy || (!run.ready && !onlySample)} onClick={() => (onlySample ? openSample() : void run.start())} data-testid="setup-start">
            {label} {busy ? <Loader2 className="animate-spin" aria-hidden /> : <ArrowRight aria-hidden />}
          </button>
        )}
        <p className="ec-ticket-status" aria-live="polite" data-testid="setup-note">
          {gate ? T.gate : locked ? S.saveFirstNote : (runWarning(S, run) ?? note)}{" "}
          {run.failed && !gate && (
            <button type="button" className="ec-instead" onClick={run.retry}>
              {S.tryAgain}
            </button>
          )}
        </p>
        {official && !locked && (
          <p className="ec-ticket-sample">
            {onlySample ? `${T.sampleOpen} ` : null}
            <button type="button" onClick={openSample} data-testid="setup-sample">
              {T.sampleSee}
            </button>
          </p>
        )}
      </div>
      <div className="ec-stub">
        <dl>
          {time && (
            <div>
              <dt>{T.time}</dt>
              <dd className="jh-serif" data-testid="setup-minutes">
                {time}
              </dd>
            </div>
          )}
          <div>
            <dt>{T.count}</dt>
            <dd data-testid="setup-got">{total === null ? "…" : fill(S.questions, { n: total })}</dd>
          </div>
        </dl>
        <div className={tested ? "ec-stamp is-done" : "ec-stamp"} lang="ja" aria-hidden>
          音声
          <br />
          確認
        </div>
        <button
          type="button"
          className="ec-btn"
          onClick={() => {
            ring();
            setTested(true);
          }}
          data-testid="exam-bell-test"
        >
          {tested ? T.stampAgain : T.stamp}
        </button>
      </div>
    </div>
  );
}
