"use client";

/** Bagian kecil yang dipakai layar lebar (stage.tsx) dan ponsel (narrow.tsx), docs/226. Letaknya memakai koordinat gambar ruang, 1671 x 941. */
import { AppWindow, BookOpen, BookOpenCheck, ChevronRight, ClipboardList, Clock, CopyX, FileText, Headphones, Layers, LifeBuoy, LockKeyhole, Maximize, MessageCircleQuestionMark, Monitor, MonitorPlay, Pencil, School, Settings2, Shield, ShieldCheck, Smartphone, SquareMenu, Timer, Volume2, Wifi, Zap, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { toast } from "sonner";
import { fill } from "@/components/course/jlpt-text";
import { sessionHref } from "@/lib/exam-room";
import { isStrict } from "@/lib/exam-setup";
import { INTL_LOCALE } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import type { Activity } from "../exam-center-text";
import type { RoomData } from "../use-exam";
import type { Checks } from "./use-checks";
import type { Desk } from "./use-desk";
import { JA, type VirtualText } from "./virtual-text";

export type RoomProps = { V: VirtualText; desk: Desk; checks: Checks; data: RoomData; goBank: () => void };

export const ACT_ICON: Record<Activity, LucideIcon> = { prep: BookOpenCheck, class: School, sim: MonitorPlay, quiz: Zap };
export const INFO_ICON: LucideIcon[] = [ClipboardList, SquareMenu, Clock, Pencil, Headphones];
export const SET_ICON: LucideIcon[] = [ClipboardList, Layers, Timer, LifeBuoy, ShieldCheck];
export const GUARD_ICON = { full: Maximize, leave: AppWindow, copy: CopyX };
export { BookOpen, ChevronRight, Settings2, ShieldCheck };

const deg = (slope: number) => `${((Math.atan(slope) * 180) / Math.PI).toFixed(3)}deg`;
type At = { x: number; y: number; /** Ukuran huruf atau lebar ikon di gambar. */ s: number; /** Kemiringan panel. */ k?: number };

/** Tulisan di garis dasar (x, y). m = lebar terbesar, yang lebih panjang dikecilkan. */
export function P({ x, y, s, k = 0, m, w, mid, ja, className = "", children, ...rest }: At & { m?: number; w?: number; mid?: boolean; ja?: boolean; className?: string; children: ReactNode } & Record<`data-${string}`, string | undefined>) {
  return (
    <span className={`vp ${mid ? "is-mid" : ""} ${className}`} lang={ja ? "ja" : undefined} data-m={m} style={{ "--x": x, "--y": y, "--s": s, "--k": deg(k), fontWeight: w } as CSSProperties} {...rest}>
      {children}
    </span>
  );
}
/** Baris Jepang kecil. Tidak ditulis lagi saat bahasa situsnya Jepang. */
export const Ja = ({ desk, children, ...at }: At & { desk: Desk; m?: number; mid?: boolean; children: string }) => (desk.locale === "ja" ? null : <P ja w={600} {...at}>{children}</P>);

/** Ikon dengan pusat di (x, y). */
export function I({ of: Icon, x, y, s, k = 0, w = 1.9, c }: At & { of: LucideIcon; w?: number; c?: string }) {
  return <Icon aria-hidden className="vi" strokeWidth={w} style={{ "--x": x, "--y": y, "--s": s, "--k": deg(k), color: c } as CSSProperties} />;
}
/** Kotak di koordinat gambar. */
export const box = (x: number, y: number, w: number, h: number, k = 0) => ({ "--x": x, "--y": y, "--w": w, "--h": h, "--k": deg(k) }) as CSSProperties;

export function Switch({ on, label, locked, onClick, V, testId }: { on: boolean; label: string; locked?: boolean; onClick: () => void; V: VirtualText; testId: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} aria-disabled={locked || undefined} className="v-sw" onClick={() => (locked ? toast.info(V.guardLocked) : onClick())} data-testid={testId}>
      <b>{on ? V.on : V.off}</b>
      <i aria-hidden />
    </button>
  );
}

/** Sakelar anti-cheat di layar depan. Langsung berlaku, kecuali kategorinya punya perubahan yang belum disimpan. */
export function GuardSwitch({ V, desk }: Pick<RoomProps, "V" | "desk">) {
  const { rules, kind, admin, locked } = desk;
  return <Switch V={V} on={rules.guard.on} label={V.guard} locked={!locked && isStrict(kind) && !admin} onClick={() => (locked ? toast.info(desk.S.saveFirstNote) : desk.toggleGuard())} testId="guard-switch" />;
}

export type CheckRow = { id: "sound" | "net" | "device" | "full"; icon: LucideIcon; good: boolean | null; text: string; more?: string; act?: () => void };
export function checkRows(V: VirtualText, c: Checks, small: boolean): CheckRow[] {
  const { net } = c;
  return [
    { id: "sound", icon: Volume2, good: c.sound === "idle" ? null : c.sound === "ok", text: { idle: V.soundTest, ok: V.soundOk, none: V.soundNo }[c.sound], act: c.ring },
    { id: "net", icon: Wifi, good: net.state === "wait" ? null : net.state === "ok", text: { wait: V.checking, ok: V.netOk, slow: V.netSlow, off: V.netOff }[net.state], more: net.ms !== null && net.state !== "wait" ? `${net.ms} ms` : undefined },
    { id: "device", icon: small ? Smartphone : Monitor, good: c.device, text: c.device === null ? V.checking : c.device ? V.deviceOk : V.deviceNo },
    { id: "full", icon: Maximize, good: c.full, text: c.full === null ? V.checking : c.full ? V.fullOk : V.fullNo },
  ];
}
export function Mark({ good }: { good: boolean | null }) {
  return (
    <svg viewBox="-12 -12 24 24" className={`v-mark ${good ? "is-ok" : good === null ? "is-wait" : "is-low"}`} aria-hidden>
      <circle r="11" />
      {good ? <path d="M-5 .3L-1.1 4.2L5.4-3.9" /> : good === false ? <path d="M0-6V1M0 5.4v.2" /> : <path d="M-2.6-4.6L5 0L-2.6 4.6Z" />}
    </svg>
  );
}

export type Fact = { icon: LucideIcon; label: string; value: string; testId?: string };
/** Waktu, banyaknya soal, dan jenis ujian. */
export function facts(V: VirtualText, desk: Desk, settings = false): Fact[] {
  const { S, act, locale } = desk;
  const { face, rules, ticket, chosen } = settings ? { face: desk.set.face, rules: desk.set.rules, ticket: desk.set.ticket, chosen: desk.set.picked } : { face: desk.face, rules: desk.rules, ticket: desk.ticket, chosen: desk.run.chosen };
  const n = (x: number) => x.toLocaleString(INTL_LOCALE[locale]);
  const time = chosen ? V.again : face.total === 0 ? "–" : face.minutes === undefined ? "…" : face.minutes === null ? S.timeFree : fill(S.minutes, { n: face.minutes });
  const total = "ownCount" in face && face.ownCount ? S.countOwn : face.total === undefined ? "…" : fill(S.questions, { n: n(face.total) });
  return [
    { icon: Timer, label: V.time, value: time, testId: "setup-minutes" },
    { icon: MessageCircleQuestionMark, label: V.questions, value: total, testId: "setup-got" },
    act === "prep" ? { icon: LifeBuoy, label: V.help, value: rules.aids.length ? V.helpYes : V.helpNo, testId: "setup-help" } : { icon: Layers, label: V.type, value: act === "sim" ? V.types[ticket.exam === "jft" && ticket.length === "mini" ? "half" : ticket.length] : V.acts[act] },
  ];
}

export const securityRows = (desk: Desk, checks: Checks, V: VirtualText) => [
  { icon: Shield, name: V.guard, ja: JA.guard, on: null },
  { icon: LockKeyhole, name: V.secure, ja: JA.secure, on: checks.secure },
  { icon: Timer, name: V.clock, ja: JA.clock, on: desk.face.minutes !== null || (desk.face.total === 0 && desk.act !== "prep") },
  { icon: FileText, name: V.mine, ja: JA.mine, on: true },
];

/** Satu-satunya pintu ruang ujian (docs/132). */
export function EnterButton({ V, desk, className, children }: Pick<RoomProps, "V" | "desk"> & { className: string; children: (label: string, busy: boolean) => ReactNode }) {
  const { S, access, act, prepped, run, gate, guest, locked, onlySample } = desk;
  const label = guest ? V.signUp : locked ? S.saveFirst : prepped ? V.enterPrep : run.chosen ? (run.chosen.in_progress ? S.goResume : S.goAgain) : act === "quiz" ? V.enterQuiz : V.enter;
  if (gate) {
    return (
      <Link href={guest ? "/register?next=%2Fexam" : access.gateHref} className={className} data-testid="setup-start">
        {children(label, false)}
      </Link>
    );
  }
  if (prepped && !locked && !prepped.disabled && !access.loading) {
    return (
      <Link href={prepped.href} className={className} data-testid="setup-start">
        {children(label, false)}
      </Link>
    );
  }
  const ready = !locked && !prepped && (run.ready || onlySample);
  return (
    <button type="button" className={className} disabled={!ready || run.busy} onClick={() => (onlySample ? desk.openSample() : void run.start())} data-testid="setup-start">
      {children(label, run.busy)}
    </button>
  );
}

/** Kalimat di bawah pintu: alasan yang perlu diketahui lebih dulu, baru keterangan biasa. */
export function Foot({ V, desk, checks }: Pick<RoomProps, "V" | "desk" | "checks">) {
  const { S, T, gate, guest, warning, run, prepped, official, locked, access } = desk;
  const net = checks.net.state === "off" ? V.offline : checks.net.state === "slow" ? V.slow : null;
  const low = gate ? (guest ? V.guest : T.gate) : (warning ?? net);
  return (
    <p className={low ? "v-foot is-low" : "v-foot"} aria-live="polite" data-testid="setup-note">
      {low ?? desk.note ?? V.foot}
      {guest && <Link href={access.gateHref}>{V.signIn}</Link>}
      {!gate && run.failed && (
        <button type="button" onClick={run.retry}>
          {S.tryAgain}
        </button>
      )}
      {!gate && !locked && prepped?.instead && (
        <button type="button" onClick={() => desk.use(prepped.instead!.to)} data-testid="prep-instead">
          {prepped.instead.text}
        </button>
      )}
      {official && !locked && (
        <button type="button" onClick={desk.openSample} data-testid="setup-sample">
          {T.sampleSee}
        </button>
      )}
    </p>
  );
}

/** Ujian yang belum selesai. */
export function Unfinished({ desk, data }: Pick<RoomProps, "desk" | "data">) {
  const open = data.sessions?.find((s) => s.status === "in_progress");
  if (!open) return null;
  return (
    <p className="v-open" data-testid="exam-open">
      <span>
        <b>{desk.T.unfinished}</b> {fill(desk.T.unfinishedBody, { title: localizeTitle(open.title), a: open.answered, b: open.total_questions })}
      </span>
      <Link href={sessionHref(open)}>{desk.T.resume}</Link>
    </p>
  );
}

/** Ringkasan empat pengaturan di samping layar pengaturan. */
export function choiceRows(V: VirtualText, desk: Desk): { icon: LucideIcon; name: string; value: string }[] {
  const { S } = desk;
  const { rules, picked, plan, resuming } = desk.set;
  const low = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
  const [time] = facts(V, desk, true);
  const guard = rules.guard.on ? (rules.guard.limit ? fill(V.guardFact, { n: rules.guard.limit }) : V.guardFree) : V.off;
  return [
    { icon: Layers, name: V.choiceNames[0], value: resuming ? (picked ? S.autoOld : S.pickSet) : rules.source === "pick" ? fill(S.nPackages, { n: rules.packages.length }) : rules.source === "auto" && plan?.packages.length ? fill(S.mix, { n: plan.packages.length }) : S.sources[rules.source] },
    { icon: Timer, name: V.choiceNames[1], value: resuming ? "–" : `${time.value}, ${low(rules.audio === "once" ? S.audioOnce : S.audioFree)}` },
    { icon: LifeBuoy, name: V.choiceNames[2], value: resuming ? "–" : `${rules.aids.length ? fill(S.nOfFour, { n: rules.aids.length }) : S.aidsNone}, ${low(S.tRevealV[rules.reveal])}` },
    { icon: ShieldCheck, name: V.choiceNames[3], value: resuming ? "–" : guard },
  ];
}
export const unsaved = (V: VirtualText, n: number) => (n ? (n === 1 ? V.unsaved[0] : fill(V.unsaved[1], { n })) : V.noChange);

/** Tautan di bawah tombol Simpan. */
export function SaveLinks({ V, desk }: Pick<RoomProps, "V" | "desk">) {
  const { set, setView } = desk;
  const leave = () => setView({ at: "front" });
  return (
    <p className="v-foot is-links">
      {set.changes > 0 && (
        <button type="button" onClick={set.undo} data-testid="rules-undo">
          {V.undo}
        </button>
      )}
      {set.canReset && (
        <button type="button" onClick={set.reset} data-testid="setup-reset">
          {V.reset}
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          set.undo();
          leave();
        }}
        data-testid="rules-close"
      >
        {set.changes ? V.close : V.leave}
      </button>
    </p>
  );
}
