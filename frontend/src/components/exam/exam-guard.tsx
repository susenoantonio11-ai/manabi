"use client";

/**
 * Penjaga ujian (docs/226), dipasang di semua ruang soal. Ia hanya bekerja bila sesinya dibuat dengan penjaga yang menyala: mencatat
 * setiap kali siswa keluar dari halaman atau dari layar penuh, dan memblokir salin, tempel, serta klik kanan. Hitungannya disimpan server.
 * Browser tidak bisa melihat HP kedua atau orang lain, jadi jangan pernah menjanjikan itu.
 */
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { fill } from "@/components/course/jlpt-text";
import { sessionApi } from "@/lib/exam-preview";
import { sessionRules, type SessionRules } from "@/lib/exam-setup";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { guardSchema, type GuardLog, type PracticeSession } from "@/lib/practice-schemas";
import { holdFullscreen, leaveFullscreen, useIsFullscreen } from "./fullscreen";
import "./exam-guard.css";

const TEXT: Record<AuthLocale, Record<"leave" | "full" | "away" | "nth" | "nthFree" | "submit" | "record" | "back" | "openTitle" | "openBody" | "open" | "copy" | "note" | "clean" | "page" | "pageFull" | "limit", string>> = {
  id: {
    leave: "Kamu keluar dari halaman ujian", full: "Kamu keluar dari layar penuh", away: "Selama {n} detik.", nth: "Peringatan {a} dari {b}.", nthFree: "Sudah {a} kali, dan tercatat.",
    submit: "Kalau lewat dari {b}, ujianmu dikumpulkan.", record: "Ini tertulis di hasilmu. Waktu tetap berjalan.", back: "Kembali ke ujian",
    openTitle: "Ujian ini dikerjakan di layar penuh", openBody: "Waktunya sudah berjalan. Buka layar penuh untuk melihat soalnya.", open: "Buka layar penuh", copy: "Salin, tempel, dan klik kanan dimatikan selama ujian.",
    note: "Penjaga ujian", clean: "Kamu tidak pernah keluar dari halaman ujian.", page: "Keluar halaman {a} kali, total {n} detik.", pageFull: "Keluar layar penuh {a} kali.", limit: "Batas peringatan terlewati, jadi ujianmu dikumpulkan.",
  },
  en: {
    leave: "You left the exam page", full: "You left full screen", away: "For {n} seconds.", nth: "Warning {a} of {b}.", nthFree: "{a} times so far, and recorded.",
    submit: "Past {b} warnings, your exam is submitted.", record: "This is written in your result. The time keeps running.", back: "Back to the exam",
    openTitle: "This exam is done in full screen", openBody: "The time is already running. Open full screen to see the questions.", open: "Open full screen", copy: "Copy, paste and right click are off during the exam.",
    note: "Anti-cheat", clean: "You never left the exam page.", page: "Left the page {a} times, {n} seconds in total.", pageFull: "Left full screen {a} times.", limit: "The warning limit was passed, so your exam was submitted.",
  },
  ja: {
    leave: "試験のページから離れました", full: "全画面が終了しました", away: "{n}秒間。", nth: "警告 {b}回中{a}回目。", nthFree: "これで{a}回目です。記録しました。",
    submit: "{b}回を超えると、試験は提出されます。", record: "結果に表示されます。時間は止まりません。", back: "試験に戻る",
    openTitle: "この試験は全画面で受けます", openBody: "時間はもう進んでいます。全画面にすると問題が見えます。", open: "全画面にする", copy: "試験中はコピー、貼り付け、右クリックが使えません。",
    note: "不正防止", clean: "試験のページから一度も離れませんでした。", page: "ページから離れた回数 {a}回、合計{n}秒。", pageFull: "全画面の終了 {a}回。", limit: "警告の上限を超えたため、試験を提出しました。",
  },
};

type Rule = NonNullable<SessionRules["guard"]>;
type Kind = "leave" | "full" | "copy";
/** Kehilangan fokus sesingkat ini wajar, misalnya jendela izin browser. */
const SHORT = 2000;
const gone = (id: string) => `manabi.guard.${id}`;
/** Catatan terbaru, karena halaman hasil bisa memakai data sesi yang diambil sebelum kejadian terakhir. */
const latest = new Map<string, GuardLog>();

export function ExamGuard({ s, onClosed }: { s: PracticeSession; onClosed: () => void }) {
  const rule = sessionRules(s)?.guard;
  return rule?.on && s.status === "in_progress" ? <Watch key={s.id} s={s} rule={rule} onClosed={onClosed} /> : null;
}

function Watch({ s, rule, onClosed }: { s: PracticeSession; rule: Rule; onClosed: () => void }) {
  const { locale } = useI18n();
  const T = TEXT[locale];
  const { id } = s;
  const [warning, setWarning] = useState<{ kind: "leave" | "full"; seconds: number; n: number } | null>(null);
  const [skip, setSkip] = useState(false);
  const screen = useIsFullscreen();
  const live = useRef({ T, onClosed });
  useEffect(() => {
    live.current = { T, onClosed };
  });

  useEffect(() => {
    const waiting: { kind: Kind; seconds: number }[] = [];
    let sending = false;
    let warnings = (s.guard_log?.leave ?? 0) + (s.guard_log?.full ?? 0);
    const send = async () => {
      if (sending) return;
      sending = true;
      try {
        while (waiting.length) {
          const r = await sessionApi(`/practice/sessions/${id}/guard`, guardSchema, { method: "POST", body: waiting[0] });
          waiting.shift();
          latest.set(id, r);
          if (r.closed || (rule.after === "submit" && rule.limit && r.warnings > rule.limit)) {
            toast.warning(live.current.T.limit);
            live.current.onClosed();
          }
        }
      } catch {
        // koneksi putus: dikirim lagi saat tersambung atau pada kejadian berikutnya
      }
      sending = false;
    };
    const report = (kind: Kind, seconds: number) => {
      if (!rule[kind]) return;
      waiting.push({ kind, seconds: Math.min(86_400, Math.round(seconds)) });
      if (kind !== "copy") setWarning({ kind, seconds: Math.round(seconds), n: ++warnings });
      void send();
    };

    // Keluar halaman: tab lain, aplikasi lain, atau pindah ke halaman lain lalu kembali
    let left: { at: number; hidden: boolean } | null = null;
    const away = () => {
      left = { at: left?.at ?? Date.now(), hidden: !!left?.hidden || document.hidden };
    };
    const back = () => {
      if (!left || document.hidden) return;
      const { at, hidden } = left;
      left = null;
      const ms = Date.now() - at;
      if (hidden || ms >= SHORT) report("leave", ms / 1000);
    };
    const seen = () => (document.hidden ? away() : back());
    const before = Number(window.localStorage.getItem(gone(id)));
    window.localStorage.removeItem(gone(id));
    if (before && Date.now() - before >= SHORT) report("leave", (Date.now() - before) / 1000);
    const close = () => window.localStorage.setItem(gone(id), String(left?.at ?? Date.now()));

    // Keluar layar penuh. Bila itu bagian dari keluar halaman, cukup dihitung sekali
    let timer = 0;
    const screened = () => {
      window.clearTimeout(timer);
      if (document.fullscreenElement) return;
      timer = window.setTimeout(() => {
        if (!left && !document.fullscreenElement) report("full", 0);
      }, 700);
    };

    let told = 0;
    const block = (e: Event) => {
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, [contenteditable]")) return;
      e.preventDefault();
      if (Date.now() - told < 3000) return;
      told = Date.now();
      toast.info(live.current.T.copy);
      report("copy", 0);
    };
    const blocked = ["copy", "cut", "paste", "contextmenu"];

    if (rule.leave) {
      document.addEventListener("visibilitychange", seen);
      window.addEventListener("blur", away);
      window.addEventListener("focus", back);
      window.addEventListener("pagehide", close);
    }
    if (rule.full) {
      holdFullscreen(true);
      document.addEventListener("fullscreenchange", screened);
    }
    if (rule.copy) blocked.forEach((x) => document.addEventListener(x, block));
    window.addEventListener("online", send);
    return () => {
      window.clearTimeout(timer);
      if (rule.leave) close();
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("blur", away);
      window.removeEventListener("focus", back);
      window.removeEventListener("pagehide", close);
      document.removeEventListener("fullscreenchange", screened);
      blocked.forEach((x) => document.removeEventListener(x, block));
      window.removeEventListener("online", send);
      if (rule.full) {
        holdFullscreen(false);
        leaveFullscreen();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- aturan dan catatan awal tidak berubah selama sesi ini terbuka
  }, [id]);

  const needScreen = rule.full && !skip && !screen && typeof document !== "undefined" && document.fullscreenEnabled;
  const resume = useCallback(() => {
    setWarning(null);
    // Perangkat yang menolak layar penuh tidak boleh terkunci di jendela ini
    if (rule.full && document.fullscreenEnabled && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => setSkip(true));
  }, [rule.full]);
  if (!warning && !needScreen) return null;
  return (
    <div className="xg" role="alertdialog" aria-modal="true" aria-labelledby="xg-title" aria-describedby="xg-body" data-testid="exam-guard" data-kind={warning?.kind ?? "open"}>
      <div>
        <ShieldAlert aria-hidden />
        <h2 id="xg-title">{warning ? T[warning.kind] : T.openTitle}</h2>
        <p id="xg-body">
          {warning ? (
            <>
              {warning.seconds > 0 && `${fill(T.away, { n: warning.seconds })} `}
              <b data-testid="guard-count">{rule.limit ? fill(T.nth, { a: Math.min(warning.n, rule.limit), b: rule.limit }) : fill(T.nthFree, { a: warning.n })}</b> {rule.after === "submit" && rule.limit ? fill(T.submit, { b: rule.limit }) : T.record}
            </>
          ) : (
            T.openBody
          )}
        </p>
        <button type="button" autoFocus onClick={resume} data-testid="guard-back">
          {warning ? T.back : T.open}
        </button>
      </div>
    </div>
  );
}

/** Catatan penjaga ujian di halaman hasil. */
export function GuardNote({ s }: { s: PracticeSession }) {
  const { locale } = useI18n();
  const T = TEXT[locale];
  if (!sessionRules(s)?.guard?.on) return null;
  const log = latest.get(s.id) ?? s.guard_log;
  const left = log?.leave ?? 0;
  const full = log?.full ?? 0;
  return (
    <p className="xg-note" data-testid="guard-note">
      <ShieldCheck aria-hidden />
      <span>
        <b>{T.note}.</b> {!left && !full ? T.clean : [left && fill(T.page, { a: left, n: log?.seconds ?? 0 }), full && fill(T.pageFull, { a: full })].filter(Boolean).join(" ")}
      </span>
    </p>
  );
}
