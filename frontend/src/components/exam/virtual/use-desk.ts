"use client";

/**
 * Keadaan Smart Exam Room (docs/226). Pilihan setiap kategori tersimpan sendiri di perangkat ini. Yang diubah di layar pengaturan
 * menjadi draf dan baru berlaku setelah disimpan, dan pintu ujian terkunci selama kategorinya punya draf (aturan satu pintu, docs/132).
 */
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { fill } from "@/components/course/jlpt-text";
import { openPreview } from "@/lib/exam-preview";
import { EXAM_TYPE_JA, type ExamType, type parseExamRoom } from "@/lib/exam-room";
import { fitRules, isSim, isStrict, placeOf, rulesDiff, setupBody, type Quick, type Rules, type SetupKind, type SetupPlan, type Stored } from "@/lib/exam-setup";
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { PrepAmount } from "@/lib/prep-links";
import { EXAM_CENTER_TEXT, type Activity } from "../exam-center-text";
import { JFT_PARTS, JFT_TARGETS } from "../exam-format";
import { enterFullscreen } from "../fullscreen";
import { runWarning } from "../setup/setup-facts";
import { SETUP_TEXT } from "../setup/setup-text";
import { storeRules, useHistory, usePackages, usePlan, useRules, useSetupRun, wantsFull } from "../setup/use-setup";
import { useExamSettings, type RoomData, type useExamAccess } from "../use-exam";
import { usePrep } from "../use-prep";
import { examFace, kindOf, quickOf, ticketDiff, ticketPart, TICKET_TYPE, type Ticket } from "./exam-face";
import { prepCount, prepFace, type PrepFace } from "./prep-face";

/** amount = banyaknya soal dari tautan ke halaman Persiapan, mis. "10 soal" di My Learning. */
export type Asked = Omit<ReturnType<typeof parseExamRoom>, "tab"> & { amount?: PrepAmount };
/** set = lima layar pengaturan, info = lima halaman persiapan ujian. */
export type View = { at: "front" } | { at: "set" | "info"; n: number };
type Edit = { ticket: Partial<Ticket>; rules: (Stored & { kind: SetupKind }) | null };

const KEY = "manabi.exam.quick";
type Saved = Partial<Record<Activity, Partial<Ticket>>>;
let cached: Saved | null = null;
const NONE: Saved = {};
const listeners = new Set<() => void>();
function read(): Saved {
  try {
    return (JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Saved) ?? {};
  } catch {
    return {};
  }
}
const snapshot = () => (cached ??= read());
function storeTicket(act: Activity, t: Partial<Ticket>) {
  cached = { ...snapshot(), [act]: t };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cached));
  } catch {
    // penyimpanan diblokir: pilihannya berlaku sampai halaman ditutup
  }
  listeners.forEach((l) => l());
}
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

/** Tempat berlakunya satu pilihan: jenis, isi cepat, dan pengaturan tersimpannya. Siswa tidak bisa mematikan penjaga ujian kelas dan simulasi. */
function usePlace(ticket: Ticket, on: boolean, sessions: RoomData["sessions"], admin: boolean) {
  const kind = kindOf(ticket);
  const prep = usePrep({ on: on && ticket.act === "prep", exam: ticket.exam, level: ticket.level, cat: ticket.cat, sessions });
  const quick: Quick = ticket.act === "prep" ? { ...prep.at, scale: "full", count: prepCount(prep, ticket.amount, ticket.own) } : quickOf(ticket);
  const at = placeOf(kind, quick);
  const { base, rules } = useRules(kind, at);
  const firm = (r: Rules): Rules => (isStrict(kind) && !admin ? { ...r, guard: { ...r.guard, on: true, full: true, leave: true, copy: true } } : r);
  return { kind, prep, quick, at, base, rules: firm(rules), firm };
}

export function useDesk({ asked, access, data, locale }: { asked: Asked; access: ReturnType<typeof useExamAccess>; data: RoomData; locale: AuthLocale }) {
  const T = EXAM_CENTER_TEXT[locale];
  const S = SETUP_TEXT[locale];
  const router = useRouter();
  const { user } = useAuth();
  const admin = user?.role === "admin";
  const signed = access.access;
  const [settings] = useExamSettings();
  const kept = useSyncExternalStore(subscribe, snapshot, () => NONE);
  const first = TICKET_TYPE[asked.type ?? settings.type];
  const [act, setAct] = useState<Activity>(first.act!);
  // Pilihan dari alamat berlaku untuk kategorinya sampai siswa menyimpan yang lain
  const [link, setLink] = useState<Saved>(() => {
    if (!Object.values(asked).some(Boolean)) return {};
    // Level hanya ada di JLPT, jadi tautan berlevel tidak boleh memakai JFT yang terakhir disimpan
    const to: Partial<Ticket> = { ...first, ...(asked.level && { exam: "jlpt" as const, level: asked.level }), ...(asked.type && { cat: asked.category }), ...(asked.exam && { exam: asked.exam }), ...(asked.amount && { amount: asked.amount }) };
    return { [first.act!]: to };
  });
  const [edits, setEdits] = useState<Partial<Record<Activity, Edit>>>({});
  const [askSaved, setAskSaved] = useState(asked.open === "saved");
  const [view, setView] = useState<View>(asked.open ? { at: "set", n: asked.open === "saved" ? 1 : 0 } : { at: "front" });

  const start: Ticket = { act, exam: first.act === act ? (first.exam ?? "jlpt") : "jlpt", level: settings.level, target: 2, length: settings.scale, cat: "grammar", size: 1, own: 20, amount: "20" };
  const ticket: Ticket = { ...start, ...kept[act], ...link[act], act };
  const edit = edits[act];
  const draftTicket: Ticket = { ...ticket, ...edit?.ticket, act };
  const moved = ticketDiff(draftTicket, ticket);
  const setting = view.at === "set";

  const now = usePlace(ticket, signed, data.sessions, admin);
  const next = usePlace(draftTicket, signed && setting && moved > 0, data.sessions, admin);
  const D = moved ? next : now;
  const edited = askSaved && !edit?.rules ? { ...D.rules, source: "auto" as const, resume: D.rules.resume ?? "" } : edit?.rules?.kind === D.kind ? D.firm(fitRules(edit.rules, D.at, D.base)) : D.rules;

  const inPrep = act === "prep";
  const run = useSetupRun({ kind: now.kind, quick: now.quick, rules: now.rules, on: signed && (!inPrep || setting), failed: S.startFailed });
  const history = useHistory(signed && setting && edited.source === "auto" && edited.resume !== null);
  const mine = history?.filter((s) => s.setup.kind === D.kind) ?? [];
  // Riwayat baru dibuka: yang terbaru langsung terpilih
  const draft: Rules = edited.resume === "" && mine[0] ? { ...edited, resume: mine[0].id } : edited;
  const changes = moved + rulesDiff(draft, D.rules);
  const resuming = draft.resume !== null;
  const body = setupBody(D.kind, { ...D.quick, ...draft }, 1);
  const own = usePlan(signed && setting && changes > 0 && !resuming ? body : null);
  const packages = usePackages(signed && setting && draft.source !== "auto" ? body : null);
  const plan: SetupPlan | null = changes && !resuming ? (own.plan ?? (moved ? null : run.plan)) : run.plan;
  const picked = mine.find((s) => s.id === draft.resume) ?? null;
  const block = draft.source === "pick" && !draft.packages.length ? S.pickFirst : draft.resume === "" ? (history && !mine.length ? S.historyNone : S.pickSet) : null;

  const faceOf = (t: Ticket, p: typeof now, rules: Rules, planned: SetupPlan | null, chosen: typeof picked) =>
    t.act === "prep"
      ? prepFace({ T, locale, ticket: t, prep: p.prep, rules, access: signed, official: admin })
      : examFace({ T, S, locale, act: t.act, kind: p.kind, quick: p.quick, rules, plan: planned, chosen, wait: signed && !planned });
  const face = faceOf(ticket, now, now.rules, run.plan, run.chosen);
  const prepped = "href" in face ? (face as PrepFace) : null;

  const patch = (p: Partial<Edit>) => setEdits((all) => ({ ...all, [act]: { ticket: {}, rules: null, ...all[act], ...p } }));
  const drop = () => {
    setAskSaved(false);
    setEdits((all) => ({ ...all, [act]: undefined }));
  };
  const setRules = (p: Partial<Rules>) => {
    setAskSaved(false);
    patch({ rules: { kind: D.kind, at: D.at, rules: { ...draft, ...p } } });
  };
  const setTicket = (p: Partial<Ticket>) => patch({ ticket: { ...edit?.ticket, ...p }, ...(edit?.rules && { rules: edit.rules }) });
  const commit = (t: Ticket) => {
    storeTicket(act, ticketPart(t));
    setLink((all) => ({ ...all, [act]: undefined }));
  };

  // Soal nyata belum cukup: akun official tetap bisa melihat ruangnya dengan soal contoh (docs/123)
  const official = admin && !inPrep && !run.resuming && !!run.plan && run.fresh;
  const onlySample = official && !run.ready;
  const openSample = () => {
    const { kind, quick, rules } = now;
    const cats = kind === "jft" ? JFT_PARTS.flatMap((p) => p.cats) : quick.cat && !isSim(kind) ? [quick.cat] : [];
    const title = kind === "jlpt" ? "" : `${kind === "jft" ? EXAM_TYPE_JA.jft : face.name} (${T.sampleTag})`;
    if (kind === "jlpt" || wantsFull(rules)) enterFullscreen();
    router.push(openPreview({ type: kind as ExamType, level: quick.level, title, cats, minutes: kind === "jlpt" || rules.time === "free" ? 0 : rules.time === "own" ? rules.minutes : 15, rules: { kind, reveal: rules.reveal, aids: rules.aids, audio: rules.audio, guard: rules.guard } }));
  };
  const locked = changes > 0 || (askSaved && setting);
  const warning = locked ? S.saveFirstNote : prepped ? prepped.status : runWarning(S, run);

  return {
    T, S, locale, admin, access, act, view, setView, ticket, face, prepped, kind: now.kind, rules: now.rules, run, locked, warning, official, onlySample, openSample,
    custom: rulesDiff(now.rules, now.base) > 0,
    guest: !access.signedIn && !access.loading,
    gate: !signed && !access.loading,
    /** Kategori yang dibuka. Drafnya tetap tersimpan per kategori sampai disimpan atau dibatalkan. */
    pickAct: (a: Activity) => {
      setAskSaved(false);
      setAct(a);
    },
    /** Pilihan pengganti di kartu depan, langsung berlaku (mis. level lain yang soalnya sudah ada). */
    use: (p: Partial<Ticket>) => commit({ ...ticket, ...p }),
    note: prepped || run.chosen ? null : now.kind === "jft" ? fill(T.noteTarget, { t: JFT_TARGETS[ticket.target] }) : null,
    toggleGuard: () => {
      const rules = { ...now.rules, guard: { ...now.rules.guard, on: !now.rules.guard.on } };
      storeRules(now.kind, now.at, rulesDiff(rules, now.base) ? rules : null);
    },
    set: {
      ticket: draftTicket, kind: D.kind, quick: D.quick, prep: D.prep, rules: draft, plan, history, packages, picked, resuming, changes, block,
      face: faceOf(draftTicket, D, draft, plan, picked),
      canReset: !changes && rulesDiff(D.rules, D.base) > 0,
      setTicket, setRules, undo: drop,
      reset: () => storeRules(D.kind, D.at, null),
      save: () => {
        commit(draftTicket);
        storeRules(D.kind, D.at, rulesDiff(draft, D.base) ? draft : null);
        drop();
      },
    },
  };
}
export type Desk = ReturnType<typeof useDesk>;
