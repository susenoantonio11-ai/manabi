"use client";

/**
 * Pengingat hari ujian di paling atas Smart Exam Room (user 2026-12-27 19:43 WIB, docs/158). Sisa harinya dihitung dari jam perangkat
 * dan berganti sendiri tepat tengah malam. Tanggalnya disimpan di akun (pengaturan target_exam_date), jadi sama dengan lonceng dan
 * My Learning. Pengunjung juga melihatnya di atas halaman promosi (user 19:51 WIB): tanggalnya diingat di perangkat itu, lalu menjadi
 * usulan setelah masuk. Belum ada tanggal = ditanya, tidak pernah ditebak.
 */
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth/auth-provider";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { userSettingsSchema } from "@/lib/schemas";
import type { ExamCenterText } from "./exam-center-text";

export const dayIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Selisih hari kalender, tidak terpengaruh jam atau perubahan waktu musim panas. */
export const daysTo = (iso: string, now: Date) => Math.round((Date.parse(iso) - Date.parse(dayIso(now))) / 864e5);

/** Jam perangkat, berdetak setiap detik. null = masih di server. */
export function useClock() {
  const at = useSyncExternalStore(
    (tick) => {
      const id = setInterval(tick, 1000);
      return () => clearInterval(id);
    },
    () => Math.floor(Date.now() / 1000),
    () => null,
  );
  return at === null ? null : new Date(at * 1000);
}

const DEVICE_KEY = "manabi.exam.date";
const readDevice = () => {
  try {
    return localStorage.getItem(DEVICE_KEY);
  } catch {
    return null;
  }
};
const noChange = () => () => undefined;

/** Tanggal ujian: di akun untuk siswa, di perangkat untuk pengunjung. */
export function useExamDate(planner: { plan?: { ends_on: string | null } | null } | null | undefined) {
  const { status, user, reload } = useAuth();
  const [local, setLocal] = useState<string | null>(null);
  const device = useSyncExternalStore(noChange, readDevice, () => null);
  const value = local ?? (user ? null : device) ?? user?.settings?.target_exam_date ?? planner?.plan?.ends_on ?? null;
  const save = async (next: string) => {
    if (user) {
      await api("/users/me/settings", userSettingsSchema, { method: "PATCH", body: { target_exam_date: next } });
      void reload();
    } else {
      try {
        localStorage.setItem(DEVICE_KEY, next);
      } catch {
        // Penyimpanan perangkat dimatikan: tanggalnya tetap dipakai selama halaman terbuka
      }
    }
    setLocal(next);
  };
  return { value, save, guest: !user, loading: status === "loading", suggested: device };
}
export type ExamDate = ReturnType<typeof useExamDate>;

/** Kalimat menurut sisa hari: [batas hari, urutan di T.remind]. */
const STEPS = [0, 1, 7, 30, 90, Infinity];

export function ExamReminder({ T, date }: { T: ExamCenterText; date: ExamDate }) {
  const { locale } = useI18n();
  const now = useClock();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!now || date.loading) return <div className="ec-remind is-wait" />;

  const days = date.value ? daysTo(date.value, now) : null;
  const ahead = days !== null && days >= 0;
  // Pengunjung selalu kuning, juga sebelum tanggalnya diisi (user 2026-12-27 20:01 WIB)
  const tone = date.guest ? " is-near" : !ahead ? "" : days <= 7 ? " is-now" : days <= 30 ? " is-near" : "";
  const long = (d: Date) => d.toLocaleDateString(INTL_LOCALE[locale], { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const today = dayIso(now);
  const next = draft ?? (ahead ? date.value! : date.suggested && date.suggested >= today ? date.suggested : "");
  const ok = /^\d{4}-\d\d-\d\d$/.test(next) && next >= today;
  const open = editing || !ahead;
  const text = ahead ? fill(T.remind[STEPS.findIndex((s) => days <= s)], { d: days }) : days === null ? T.remindNone : T.remindPast;

  const save = async () => {
    setBusy(true);
    try {
      await date.save(next);
      setEditing(false);
      setDraft(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : T.remindFail);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`smr ec ec-remind${tone}`} aria-label={T.remindLabel} data-testid="exam-reminder">
      <div className="lp-wrap">
        {ahead && (
          <p className="ec-remind-left" data-testid="reminder-days">
            <b>{days}</b> {T.remindDays}
          </p>
        )}
        <div className="ec-remind-say">
          <h2 data-testid="reminder-text">
            {text} {ahead && <span lang="ja">{T.remindCheer}</span>}
          </h2>
          <p>
            {fill(T.remindToday, { d: long(now) })} <time data-testid="reminder-clock">{now.toLocaleTimeString(INTL_LOCALE[locale], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}</time>
            {ahead && (
              <>
                <br />
                {fill(T.remindExam, { d: long(new Date(`${date.value}T00:00:00`)) })}
              </>
            )}
          </p>
        </div>
        {open ? (
          <form
            className="ec-remind-set"
            onSubmit={(e) => {
              e.preventDefault();
              if (ok && !busy) void save();
            }}
          >
            <label htmlFor="ec-date">{T.remindPick}</label>
            <input id="ec-date" type="date" value={next} min={today} onChange={(e) => setDraft(e.target.value)} data-testid="goal-date" />
            <button type="submit" disabled={!ok || busy} data-testid="goal-save">
              {T.remindSave} {busy && <Loader2 className="animate-spin" aria-hidden />}
            </button>
            {next && !ok && <small>{T.goalBad}</small>}
            {date.guest && <small>{T.remindGuest}</small>}
          </form>
        ) : (
          <div className="ec-remind-set">
            {date.guest ? <Link href="/register">{T.remindJoin}</Link> : <a href="#tujuan">{T.remindPlan}</a>}
            <button type="button" onClick={() => setEditing(true)} data-testid="goal-change">
              {T.remindChange}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
