"use client";

/** Kontrol bersama halaman ujian: pengaturan, hasil, persiapan JLPT lengkap, dan ruang simulasi. */
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Clock, type LucideIcon } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { sessionHref } from "@/lib/exam-room";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import type { SessionBrief } from "@/lib/practice-schemas";
import type { RoomData } from "./use-exam";

export function CardTitle({ id, icon: Icon, sub, children }: { id: string; icon: LucideIcon; sub?: string; children: ReactNode }) {
  return (
    <div className="exr-title">
      <Icon aria-hidden />
      <div>
        <h2 id={id}>{children}</h2>
        {sub && <p>{sub}</p>}
      </div>
    </div>
  );
}

export function Verdict({ s }: { s: SessionBrief }) {
  const { t } = useI18n();
  const v = s.estimated_result?.verdict;
  if (v === "pass") return <span className="exr-pill is-pass" lang="ja" title={t("mock.v_pass")}>合格</span>;
  if (v === "fail") return <span className="exr-pill is-fail" lang="ja" title={t("mock.v_fail")}>不合格</span>;
  return <span className="exr-pill">{t(`practice.status_${s.status}` as I18nKey)}</span>;
}

/** Ujian yang belum selesai, dengan tombol untuk melanjutkan. */
export function OpenExam({ sessions }: { sessions: RoomData["sessions"] }) {
  const { t } = useI18n();
  const open = sessions?.find((s) => s.status === "in_progress");
  if (!open) return null;
  return (
    <p className="exr-notice" role="status" data-testid="exam-open">
      <Clock aria-hidden />
      <span>
        <b>{t("mock.inProgressTitle")}.</b> {t("mock.inProgressBody", { title: localizeTitle(open.title), a: open.answered, b: open.total_questions })}
      </span>
      <Link href={sessionHref(open)} className="exr-more">
        {t("mock.continue")} <ArrowRight aria-hidden />
      </Link>
    </p>
  );
}

export function Row({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div className="exr-row">
      <h3>{title}</h3>
      <div>
        {children}
        {note && <p className="mcl-note">{note}</p>}
      </div>
    </div>
  );
}

export function Choices<T extends string | number>({ label, options, value, onPick, text, testId }: { label: string; options: readonly T[]; value: T; onPick: (v: T) => void; text: (v: T) => string; testId: string }) {
  return (
    <div className="exr-choices" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" aria-pressed={o === value} onClick={() => onPick(o)} data-testid={`${testId}-${o}`}>
          {text(o)}
        </button>
      ))}
    </div>
  );
}

export function SwitchRow({ checked, onChange, title, note }: { checked: boolean; onChange: (v: boolean) => void; title: string; note: string }) {
  return (
    <label className="exr-switch">
      <Switch checked={checked} onCheckedChange={onChange} aria-label={title} />
      <span>
        <b>{title}</b>
        <small>{note}</small>
      </span>
    </label>
  );
}
