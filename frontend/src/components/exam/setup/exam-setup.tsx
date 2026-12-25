"use client";

/**
 * Menu Atur ujianmu 試験の設定 (/exam/setup), desain disetujui user 2026-12-26 (docs/130): satu menu untuk Persiapan, simulasi JLPT,
 * simulasi JFT, ujian kelas, dan kuis. Semua jumlah dan menit dari server, jadi yang terlihat di sini sama dengan yang dikerjakan.
 */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassBackButton } from "@/components/class/class-shell";
import { fill } from "@/components/course/jlpt-text";
import { StudentGateNotice } from "@/components/portal/student-gate";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import { openPreview } from "@/lib/exam-preview";
import { CATEGORIES, EXAM_TYPE_JA, MIN_MOCK_QUESTIONS, SMART_EXAM_ROOM, studyRoomHref, type Scale } from "@/lib/exam-room";
import {
  AIDS, COUNTS, FOCUSES, isJftSetup, isRelaxed, isRemembered, isSim, newSeed, readChoice, REVEALS, roomHref, rulesOf, saveChoice, SETUP_KINDS, setupBody, setupStartedSchema,
  type Choice, type SetupKind, type SetupPlan, type SetupRow,
} from "@/lib/exam-setup";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import type { Category } from "@/lib/schemas";
import { EXAM_CENTER_TEXT } from "../exam-center-text";
import { EXAM_CLASSES, JFT_FULL, JFT_PARTS, JFT_TARGETS, LEVELS_ASC, PAPERS } from "../exam-format";
import { enterFullscreen, exitFullscreen } from "../fullscreen";
import { ringBell } from "../school-bell";
import { useExamAccess, useExamSettings } from "../use-exam";
import { Pick, PickMany, Rule, Stepper } from "./setup-parts";
import { setName, setWhen, SourceRule } from "./setup-source";
import { meaningOf, SETUP_TEXT, type SetupText } from "./setup-text";
import { useHistory, usePackages, usePlan } from "./use-setup";
import "@/components/course/course-hub.css";
import "./exam-setup.css";

const KIND_JA: Record<SetupKind, string> = { prep: "準備", jlpt: "模試", jft: "模試", class: "試験", quiz: "小テスト" };
const CORNER: Record<SetupKind, string> = { prep: "準備", jlpt: "受験票", jft: "受験票", class: "受験票", quiz: "小テスト" };
/** Jumlah soal di empat bagian JFT, sama dengan JFT_FORMAT di mock_blueprint.py. */
const JFT_COUNTS: Record<Category, number> = { kanji: 13, vocabulary: 13, grammar: 13, listening: 12, reading: 12 };

/** Banyaknya soal kelas ini di ujian aslinya. */
function examCount(c: Choice, jft: boolean): number {
  if (jft) return c.cat ? JFT_COUNTS[c.cat] : JFT_FULL.questions;
  return PAPERS[c.level].reduce((a, p) => a + p.mondai.reduce((b, [, n, cat]) => b + (!c.cat || cat === c.cat ? n : 0), 0), 0);
}

export function ExamSetup() {
  const { locale } = useI18n();
  const T = SETUP_TEXT[locale];
  const params = useSearchParams();
  const access = useExamAccess();
  const kind = SETUP_KINDS.find((x) => x === params.get("type")) ?? "jlpt";
  return (
    <div className={kind === "prep" ? "jh mcl-scope at pr" : "jh mcl-scope at"} data-testid="exam-setup" data-kind={kind}>
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/exam" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/exam">{SMART_EXAM_ROOM}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{T.title}</strong>
        </nav>
      </div>
      <header>
        <h1 className="jh-serif">{T.title}</h1>
        {locale !== "ja" && (
          <p className="a-ja" lang="ja">
            試験の設定
          </p>
        )}
      </header>
      {access.loading ? <Skeleton className="mt-7 h-96 w-full" /> : access.access ? <SetupForm key={kind} kind={kind} asked={params} T={T} locale={locale} /> : <StudentGateNotice />}
    </div>
  );
}

function SetupForm({ kind, asked, T, locale }: { kind: SetupKind; asked: URLSearchParams; T: SetupText; locale: AuthLocale }) {
  const router = useRouter();
  const { user } = useAuth();
  const [settings] = useExamSettings();
  const X = EXAM_CENTER_TEXT[locale];
  // Pilihan terakhir di perangkat ini, lalu isi alamat halaman
  const [c, setC] = useState<Choice>(() => {
    const base = readChoice(kind, settings);
    const level = Number(asked.get("level"));
    const cat = CATEGORIES.find((x) => x === asked.get("category"));
    return { ...base, ...(level >= 1 && level <= 5 && { level }), ...(cat ? { cat } : asked.get("category") === "all" && { cat: null }), ...(asked.get("exam") === "jft" && { exam: "jft" as const }) };
  });
  const [seed, setSeed] = useState(newSeed);
  const [keep, setKeep] = useState(() => isRemembered(kind));
  const [old, setOld] = useState(asked.get("from") === "saved");
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sim = isSim(kind);
  const relaxed = isRelaxed(kind);
  const jft = isJftSetup(kind, c);
  const prep = kind === "prep";
  const set = (p: Partial<Choice>) => {
    const next = { ...c, ...p };
    // Kelas atau level lain punya susunan dan paket lain
    if ("level" in p || "cat" in p || "exam" in p) Object.assign(next, { off: [], packages: [] });
    if (prep && jft !== isJftSetup(kind, next) && next.cat === "kanji") next.cat = "vocabulary";
    setC(next);
    if (keep) saveChoice(kind, next);
  };
  const body = useMemo(() => setupBody(kind, c, seed), [kind, c, seed]);
  const { plan, fresh, failed, retry } = usePlan(body);
  const packages = usePackages(c.source === "auto" ? null : body);
  const history = useHistory(c.source === "auto");
  const sets = history?.filter((s) => s.setup.kind === kind) ?? [];
  const continuing = c.source === "auto" && old;
  const chosen = continuing ? (history?.find((s) => s.id === picked) ?? sets[0] ?? null) : null;

  const usual = plan?.pace_minutes ?? 0;
  const listening = !!plan?.rows.some((r) => r.on && r.listening);
  const total = plan?.total ?? 0;
  const noPick = c.source === "pick" && !c.packages.length;
  const tooFew = kind === "jlpt" && total > 0 && total < MIN_MOCK_QUESTIONS;
  const ready = continuing ? !!chosen : !!plan && fresh && total > 0 && !tooFew;
  // Soal nyata belum cukup: akun official tetap bisa melihat ruangnya dengan soal contoh (docs/123)
  const sample = user?.role === "admin" && !continuing && !!plan && fresh && (!total || tooFew) && !noPick;
  const name = chosen
    ? setName(T, chosen)
    : kind === "jlpt"
      ? `${T.kinds.jlpt} N${c.level}`
      : kind === "jft"
        ? `${T.kinds.jft} ${JFT_TARGETS[c.target]}`
        : `${T.kinds[kind]} ${c.cat ? (jft ? T.jftCls : T.cls)[c.cat] : jft ? T.allParts : T.allOf} ${jft ? "JFT" : `N${c.level}`}`;

  const openSample = () => {
    if (prep) return router.push(studyRoomHref({ exam: c.exam, level: c.level, category: c.cat }));
    const cats = kind === "jft" ? JFT_PARTS.flatMap((p) => p.cats) : c.cat && !sim ? [c.cat] : [];
    const title = kind === "jlpt" ? "" : `${kind === "jft" ? EXAM_TYPE_JA.jft : name} (${X.sampleTag})`;
    router.push(openPreview({ type: kind, level: c.level, title, cats, minutes: kind === "jlpt" || c.time === "free" ? 0 : c.time === "own" ? c.minutes : 15, rules: { kind, reveal: c.reveal, aids: c.aids, audio: c.audio } }));
  };
  const go = async () => {
    if (busy) return;
    if (sample) return openSample();
    const full = chosen ? chosen.room === "mock" : kind === "jlpt";
    if (full) enterFullscreen(); // harus langsung dari klik, sebelum menunggu server
    setBusy(true);
    try {
      const started = await (chosen ? api(`/practice/setup/history/${chosen.id}/resume`, setupStartedSchema, { method: "POST" }) : api("/practice/setup/start", setupStartedSchema, { method: "POST", body }));
      router.push(roomHref(started, chosen ? chosen.setup : { ...body, exam: jft ? "jft" : "jlpt" }));
    } catch (e) {
      if (full) exitFullscreen();
      toast.error(e instanceof ApiError ? e.message : T.startFailed);
      setBusy(false);
    }
  };

  const study = prep && c.reveal === "each" && c.time === "free";
  const label = continuing ? (chosen && !chosen.in_progress ? T.goAgain : T.goResume) : study ? T.openStudy : kind === "quiz" ? T.startQuiz : T.enter;
  const time = !plan ? "…" : plan.minutes === null ? T.timeFree : fill(T.minutes, { n: plan.minutes });
  const live = plan?.rows.filter((r) => r.on) ?? [];
  const aids = !c.aids.length ? T.unused : c.aids.length === AIDS.length ? T.allFour : fill(T.nOfFour, { n: c.aids.length });
  const facts: [string, string][] = chosen
    ? [
        [T.tMade, setWhen(chosen, locale)],
        [T.tCount, String(chosen.total)],
        [T.tDone, chosen.in_progress ? fill(T.tPartsN, { a: chosen.answered, b: chosen.total }) : chosen.score === null ? T.setEnded : fill(T.scoreN, { n: chosen.score })],
        [T.source, fill(T.nPackages, { n: chosen.packages })],
      ]
    : [
        [T.tCount, plan ? String(total) : "…"],
        [T.tTime, time],
        [sim ? T.tParts[kind] : c.cat ? T.tParts.one : jft ? T.tParts.jft : T.tParts.class, plan ? (live.length < plan.rows.length ? fill(T.tPartsN, { a: live.length, b: plan.rows.length }) : String(live.length)) : "…"],
        [T.tAudio, listening ? (c.audio === "once" ? T.audioOnce : T.audioFree) : T.unused],
        [T.tAids, aids],
        [T.tReveal, T.tRevealV[c.reveal]],
        [T.source, c.source === "pick" ? fill(T.nPackages, { n: c.packages.length }) : T.sources[c.source]],
      ];
  const warn = continuing
    ? !chosen && !!history?.length && T.pickSet
    : failed
      ? T.failed
      : !plan || !fresh
        ? null
        : noPick
          ? T.pickFirst
          : !total
            ? T.none
            : tooFew
              ? fill(T.tooFew, { n: total })
              : total < plan.want
                ? fill(plan.minutes === null ? T.fewFree : T.few, { a: total, b: plan.want })
                : null;
  const note = chosen ? (chosen.in_progress ? T.resumeNote : T.againNote) : prep ? (study ? T.notePrep : T.notePrepExam) : { jlpt: T.noteJlpt, jft: `${fill(X.noteTarget, { t: JFT_TARGETS[c.target] })} ${T.noteJft}`, class: T.noteClass, quiz: T.noteQuiz }[kind];
  const button = (
    <button type="button" className="a-go" disabled={busy || (!ready && !sample)} onClick={() => void go()} data-testid="setup-go">
      {label} {busy && <Loader2 className="animate-spin" aria-hidden />}
    </button>
  );

  const counts = kind === "prep" || kind === "class" || kind === "quiz" ? [...COUNTS[kind], ...(prep ? [examCount(c, jft)] : [])] : [];
  const defaults = rulesOf(kind, settings);
  const changed = Object.entries(defaults).some(([k, v]) => k !== "minutes" && JSON.stringify(v) !== JSON.stringify(c[k as keyof Choice]));
  const levels = prep ? ([...LEVELS_ASC, 0] as const) : LEVELS_ASC;

  return (
    <>
      <div className="a-tb" role="group" aria-label={T.tabs}>
        {SETUP_KINDS.map((k) => (
          <button key={k} type="button" aria-pressed={k === kind} onClick={() => k !== kind && router.replace(`/exam/setup?type=${k}`, { scroll: false })} data-testid={`setup-kind-${k}`}>
            <span lang="ja">{KIND_JA[k]}</span>
            {T.kinds[k]}
          </button>
        ))}
      </div>
      <div className="a-pn">
        {!sim && (
          <div className="s12">
            <h2>{jft ? T.part : T.klass}</h2>
            <Pick label={jft ? T.part : T.klass} className="c6" options={[...(jft ? JFT_PARTS.map((p) => p.cats.at(-1)!) : EXAM_CLASSES), "all"] as (Category | "all")[]} value={c.cat ?? "all"} text={(x) => (x === "all" ? T.all : (jft ? T.jftCls : T.cls)[x])} onPick={(x) => set({ cat: x === "all" ? null : x })} testId="setup-class" />
          </div>
        )}
        <div className="s7">
          <h2>{kind === "jft" ? T.target : prep ? T.levelOr : T.level}</h2>
          {kind === "jft" ? (
            <Pick label={T.target} options={[0, 1, 2]} value={c.target} text={(i) => JFT_TARGETS[i]} onPick={(target) => set({ target })} testId="setup-target" />
          ) : (
            <Pick label={T.level} options={levels} value={jft ? 0 : c.level} text={(l) => (l ? `N${l}` : "JFT")} onPick={(l) => set(l ? { level: l, exam: "jlpt" } : { exam: "jft" })} testId="setup-level" />
          )}
        </div>
        <div className="s5">
          <h2>{sim ? T.length : T.count}</h2>
          {sim ? (
            <Pick label={T.length} options={(kind === "jft" ? ["full", "half"] : ["full", "half", "mini"]) as Scale[]} value={c.scale} text={(x) => (kind === "jft" ? fill(T.lengthN, { x: T.lengths[x], n: x === "full" ? 50 : 25 }) : T.lengths[x])} onPick={(scale) => set({ scale })} testId="setup-scale" />
          ) : (
            <>
              <Pick label={T.count} className="w4" options={[...new Set([...counts, 0])]} value={c.own ? 0 : c.count} text={(n) => (!n ? T.countOwn : prep && n === counts.at(-1) ? fill(T.countExam, { n }) : String(n))} onPick={(n) => set(n ? { count: Math.max(5, n), own: false } : { own: true })} testId="setup-count" />
              {c.own && <Stepper T={T} value={c.count} text={fill(T.questions, { n: c.count })} min={5} max={100} onChange={(n) => set({ count: Math.round(n / 5) * 5 })} testId="setup-count-own" />}
            </>
          )}
        </div>
      </div>

      <div className="a-gd">
        <div>
          {!continuing && <Schedule T={T} locale={locale} kind={kind} c={c} set={set} plan={plan} fresh={fresh} failed={failed} retry={retry} noPick={noPick} />}
          <section className="a-sc" aria-labelledby="a-rules">
            <div className="a-hd">
              <div>
                <h2 id="a-rules" className="jh-serif">
                  {T.rules}
                </h2>
                <p>{sim ? T.rulesSim : T.rulesFree}</p>
              </div>
              {changed && !continuing && (
                <button type="button" className="a-ln" onClick={() => set(defaults)} data-testid="setup-reset">
                  {T.reset}
                </button>
              )}
            </div>
            <SourceRule {...{ T, locale, kind, c, set, plan, packages, history, old, chosen }} onOld={setOld} onChoose={(s) => setPicked(s.id)} onShuffle={() => setSeed(newSeed())} />
            {!continuing && (
              <>
                <Rule title={T.focus} note={plan?.matched != null && fill(T.matched, { n: plan.matched })}>
                  <PickMany label={T.focus} none={T.focusAll} options={FOCUSES} value={c.focus} text={(x) => T.focuses[x]} onPick={(focus) => set({ focus })} testId="setup-focus" />
                </Rule>
                <Rule title={T.time}>
                  <Pick
                    label={T.time}
                    className={kind === "class" ? "k3" : ""}
                    options={(relaxed ? ["free", "own"] : sim ? ["usual", "own"] : ["usual", "own", "free"]) as Choice["time"][]}
                    value={c.time}
                    text={(x) => (x === "own" ? T.timeOwn : x === "free" ? T.timeFree : c.time === "usual" && usual ? fill(kind === "class" ? T.timeEach : T.timeExam, { n: usual }) : kind === "class" ? T.timeEachPlain : T.timeExamPlain)}
                    onPick={(x) => set({ time: x, minutes: x === "own" ? Math.min(300, Math.max(5, Math.round(usual / 5) * 5)) : 0 })}
                    testId="setup-time"
                  />
                  {c.time === "own" && <Stepper T={T} value={c.minutes} text={fill(T.minutes, { n: c.minutes })} min={5} max={300} onChange={(minutes) => set({ minutes })} testId="setup-minutes-own" />}
                </Rule>
                <Rule title={T.audio}>
                  {plan && !listening ? (
                    <p className="tt2">
                      <Lock aria-hidden /> {T.audioNone}
                    </p>
                  ) : (
                    <Pick label={T.audio} options={["once", "free"] as const} value={c.audio} text={(x) => (x === "once" ? T.audioOnce : T.audioFree)} onPick={(audio) => set({ audio })} testId="setup-audio" />
                  )}
                </Rule>
                <Rule title={T.aids} note={!prep && c.aids.length > 0 && T.aidsNote}>
                  <PickMany label={T.aids} none={T.aidsNone} options={AIDS} value={c.aids} text={(x) => T.aid[x]} onPick={(x) => set({ aids: x })} testId="setup-aids" />
                </Rule>
                <Rule title={T.reveal}>
                  <Pick label={T.reveal} className="k3" options={REVEALS} value={c.reveal} text={(x) => (x === "part" && kind === "jlpt" ? T.revealPaper : T.reveals[x])} onPick={(reveal) => set({ reveal })} testId="setup-reveal" />
                </Rule>
                <Rule title={T.keys} note={c.unverified && T.keysNote}>
                  <Pick label={T.keys} options={["checked", "all"] as const} value={c.unverified ? "all" : "checked"} text={(x) => (x === "all" ? T.keysAll : T.keysChecked)} onPick={(x) => set({ unverified: x === "all", packages: [] })} testId="setup-keys" />
                </Rule>
                {sim && (
                  <Rule title={T.analysis}>
                    <Pick label={T.analysis} options={["on", "off"] as const} value={c.ai ? "on" : "off"} text={(x) => (x === "on" ? T.analysisOn : T.analysisOff)} onPick={(x) => set({ ai: x === "on" })} testId="setup-analysis" />
                  </Rule>
                )}
              </>
            )}
          </section>
        </div>
        <aside>
          <div className="a-tk" data-testid="setup-ticket">
            <div className="p1">
              <p className="k" lang="ja">
                {CORNER[chosen?.setup.kind ?? kind]}
              </p>
              <h2 className="jh-serif" aria-live="polite" data-testid="setup-name">
                {name}
              </h2>
              <dl>
                {facts.map(([n, v]) => (
                  <div key={n}>
                    <dt>{n}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="p2">
              {button}
              <div aria-live="polite">{warn && <p className="wr" data-testid="setup-warn">{warn}</p>}</div>
              {sample && <p>{X.sampleOpen}</p>}
              <p>{note}</p>
            </div>
          </div>
          {!continuing && (
            <button
              type="button"
              className="a-sw a-sv"
              aria-pressed={keep}
              onClick={() => {
                setKeep(!keep);
                saveChoice(kind, keep ? null : c);
              }}
              data-testid="setup-keep"
            >
              <i aria-hidden />
              <span>{fill(T.remember, { x: T.kinds[kind] })}</span>
            </button>
          )}
          <div className="a-bf">
            <h2 className="jh-serif">{T.before}</h2>
            <ul>
              {listening && (
                <li>
                  {T.soundTest}
                  <button type="button" onClick={() => ringBell()} data-testid="setup-sound">
                    {T.soundPlay}
                  </button>
                </li>
              )}
              <li>{T.autosave}</li>
              <li>{kind === "jlpt" ? T.fullAuto : T.fullButton}</li>
            </ul>
          </div>
        </aside>
      </div>
      <div className="a-br" data-testid="setup-bar">
        <p>
          <b>{fill(T.questions, { n: chosen?.total ?? total })}</b>
          {chosen ? (chosen.in_progress ? fill(T.tPartsN, { a: chosen.answered, b: chosen.total }) : "") : time}
        </p>
        {button}
      </div>
    </>
  );
}

const clock = (t: number, locale: AuthLocale) => new Date(t).toLocaleTimeString(locale === "id" ? "id-ID" : locale === "ja" ? "ja-JP" : "en-GB", { hour: "2-digit", minute: "2-digit" });

/** Susunan soal: jam setiap kertas atau jumlah setiap bagian, dan isi setiap 問題 menurut format ujian. */
function Schedule({ T, locale, kind, c, set, plan, fresh, failed, retry, noPick }: { T: SetupText; locale: AuthLocale; kind: SetupKind; c: Choice; set: (p: Partial<Choice>) => void; plan: SetupPlan | null; fresh: boolean; failed: boolean; retry: () => void; noPick: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(t);
  }, []);
  const jlpt = kind === "jlpt";
  const jft = isJftSetup(kind, c);
  const at = (minutes: number) => clock(now + minutes * 60_000, locale);
  const on = plan?.rows.filter((r) => r.on) ?? [];
  const nameOf = (r: SetupRow) => (jlpt ? (PAPERS[c.level].find((p) => p.section === r.key)?.short ?? r.ja) : r.ja);
  const startOf = (r: SetupRow) => plan!.rows.slice(0, plan!.rows.indexOf(r)).reduce((a, x) => a + (x.got ? x.minutes : 0), 0);
  const dash = "–";
  return (
    <section className={fresh ? "a-sc" : "a-sc is-old"} aria-labelledby="a-plan" aria-busy={!fresh} data-testid="setup-plan">
      <div className="a-hd">
        <div>
          <h2 id="a-plan" className="jh-serif" aria-live="polite">
            {failed ? T.failed : !plan ? T.loading : noPick ? T.pickFirst : !plan.total ? T.noneTitle : fill(plan.minutes === null ? T.endAbout : T.endAt, { t: at(plan.pace_minutes) })}
          </h2>
          <p>{jlpt ? T.rowsJlpt : jft ? T.rowsJft : T.rowsOther}</p>
        </div>
        {failed && (
          <button type="button" className="a-kc" onClick={retry}>
            {T.tryAgain}
          </button>
        )}
      </div>
      {plan?.rows.map((r) => {
        const name = nameOf(r);
        const meaning = meaningOf(name, locale);
        return (
          <div key={r.key} className={r.on ? "a-rw" : "a-rw mt"} data-testid={`setup-row-${r.key}`} data-got={r.got}>
            <p className="tm">
              {jlpt ? (r.on && r.got ? at(startOf(r)) : dash) : r.on ? r.got : 0}
              <small>{jlpt ? (r.on ? fill(T.minutes, { n: r.minutes }) : T.skipped) : fill(T.questions, { n: "" }).trim()}</small>
            </p>
            <div>
              <h3 lang="ja">{name}</h3>
              <p className="nm">{[meaning, jlpt && r.on && fill(T.questions, { n: r.got })].filter(Boolean).join(", ")}</p>
            </div>
            <button
              type="button"
              className="a-sw"
              aria-pressed={r.on}
              aria-label={`${meaning || name}, ${r.on ? T.joined : T.skipped}`}
              disabled={r.on && on.length === 1}
              onClick={() => set({ off: r.on ? [...c.off, r.key] : c.off.filter((x) => x !== r.key) })}
              data-testid={`setup-switch-${r.key}`}
            >
              <b>{r.on ? T.joined : T.skipped}</b>
              <i aria-hidden />
            </button>
            {r.on && (
              <>
                {r.kinds.length > 1 && (
                  <ul className="a-kd">
                    {r.kinds.map((k) => (
                      <li key={k.key} title={meaningOf(k.ja, locale) || undefined} data-testid={`setup-type-${k.key}`}>
                        <span lang="ja">{k.ja}</span> <b>{k.got}</b>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="a-dt" aria-hidden>
                  {Array.from({ length: Math.max(r.want, r.got) }, (_, i) => (
                    <i key={i} className={i < r.got ? undefined : "is-gap"} />
                  ))}
                </div>
                {r.got < r.want && !noPick && <p className="a-sh">{fill(T.short, { a: r.got, b: r.want })}</p>}
              </>
            )}
          </div>
        );
      })}
      {!!plan?.total && (
        <div className="a-rw">
          <p className="tm">{at(plan.pace_minutes)}</p>
          <p className="nm">{kind === "prep" ? T.end.prep : kind === "quiz" ? T.end.quiz : T.end.exam}</p>
        </div>
      )}
    </section>
  );
}
