"use client";

/**
 * Pengingat hari ujian di paling atas My Learning (user 2026-12-28 19:45 WIB, docs/187): satu baris kecil dengan gayanya sendiri.
 * Tanggalnya sama dengan pengingat di Smart Exam Room, disimpan di akun siswa. Belum ada tanggal = ditanya, tidak pernah ditebak.
 */
import { CalendarDays, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { dayIso, daysTo, useClock, useExamDate } from "@/components/exam/exam-reminder";
import { fill } from "@/components/course/jlpt-text";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { formatDay } from "@/lib/my-learning";
import { counted, type MyLearningText } from "./text";

export function ExamLine({ T, locale, exam, planEnd }: { T: MyLearningText; locale: AuthLocale; exam: string; planEnd: string | null }) {
  const E = T.exam;
  const now = useClock();
  const date = useExamDate(planEnd ? { plan: { ends_on: planEnd } } : null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!now || date.loading) return <div className="ml-exam" aria-hidden />;

  const today = dayIso(now);
  const days = date.value ? daysTo(date.value, now) : null;
  const ahead = days !== null && days >= 0;
  const next = draft ?? (ahead ? date.value! : date.suggested && date.suggested >= today ? date.suggested : "");
  const ok = /^\d{4}-\d\d-\d\d$/.test(next) && next >= today;
  const text = days === null ? E.none : days < 0 ? E.past : fill(days === 0 ? E.today : days === 1 ? E.tomorrow : counted(E.left, days), { x: exam });
  const close = () => {
    setEditing(false);
    setDraft(null);
  };
  const save = async () => {
    setBusy(true);
    try {
      await date.save(next);
      close();
    } catch {
      toast.error(E.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="ml-exam" aria-label={E.label} data-testid="ml-exam">
      <CalendarDays aria-hidden />
      <p>
        <b data-testid="ml-exam-text">{text}</b>
        {ahead && <time dateTime={date.value!}>{formatDay(date.value!, INTL_LOCALE[locale], { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</time>}
      </p>
      {editing || !ahead ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (ok && !busy) void save();
          }}
        >
          <input type="date" aria-label={E.date} value={next} min={today} onChange={(e) => setDraft(e.target.value)} data-testid="ml-exam-date" />
          <button type="submit" className="is-save" disabled={!ok || busy} data-testid="ml-exam-save">
            {busy && <Loader2 className="animate-spin" aria-hidden />} {E.save}
          </button>
          {ahead && (
            <button type="button" onClick={close}>
              {E.cancel}
            </button>
          )}
        </form>
      ) : (
        <button type="button" onClick={() => setEditing(true)} data-testid="ml-exam-change">
          {E.change}
        </button>
      )}
    </section>
  );
}
