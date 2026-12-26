"use client";

/** Panel rapor di bagian paling atas My Learning. Kertasnya baru tampil setelah panelnya diklik: pilihan bulan, halaman, dan bahasa, unduh PDF, dan tautan (docs/136). */
import { ChevronDown, Maximize2, Printer, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { AUTH_LOCALES, INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { formatDay, shareSchema, type Report, type Share } from "@/lib/my-learning";
import { PAPER_TEXT } from "./paper-text";
import { usePrint } from "./print";
import { ReportBack, ReportFront } from "./report-sheets";
import type { MyLearningText } from "./text";

const LANG_NAME: Record<AuthLocale, string> = { id: "Indonesia", en: "English", ja: "日本語" };

/** Kertas ukuran asli di jendela sendiri, supaya terbaca di ponsel. */
export function Zoom({ label, close, onClose, children }: { label: string; close: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = box.current;
    el?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      el?.close();
      document.documentElement.style.overflow = "";
    };
  }, []);
  return (
    <dialog ref={box} className="ml-zoom" aria-label={label} onClose={onClose} data-testid="paper-zoom">
      <button type="button" className="ml-btn" onClick={onClose} data-testid="paper-zoom-close">
        <X aria-hidden /> {close}
      </button>
      <div>{children}</div>
    </dialog>
  );
}

export function ReportPanel({ T, locale, report, months, busy, share, open, onOpen, onMonth, onShare }: { T: MyLearningText; locale: AuthLocale; open: boolean; onOpen: (v: boolean) => void; report: Report; months: string[]; busy: boolean; share: Share; onMonth: (m: string) => void; onShare: (s: Share) => void }) {
  const R = T.report;
  const [back, setBack] = useState(false);
  const [picked, setPicked] = useState<AuthLocale | null>(null);
  const [zoom, setZoom] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const lang = picked ?? locale;
  const link = share.code && share.qr ? { code: share.code, qr: share.qr } : null;
  const props = { report, lang, share: link };
  const { print, printing, sheet } = usePrint(
    () => (
      <>
        <ReportFront {...props} />
        <ReportBack {...props} />
      </>
    ),
    `${PAPER_TEXT[lang].title} ${report.student.name} ${report.month}`,
  );
  const address = link ? `${typeof window === "undefined" ? "" : window.location.origin}/rapor/${link.code}` : "";
  const toggle = async (on: boolean) => {
    setSaving(true);
    setFailed(false);
    try {
      onShare(await api("/my-learning/share", shareSchema, { method: "PUT", body: { on } }));
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Tautannya tetap terlihat dan bisa disalin sendiri
    }
  };
  const C = PAPER_TEXT[locale].counts;
  const paper = back ? <ReportBack {...props} /> : <ReportFront {...props} />;
  return (
    <section className="ml-att is-first" id="rapor" aria-labelledby="ml-rep-title" data-testid="report-panel">
      <h2 id="ml-rep-title">
        <button type="button" aria-expanded={open} aria-controls="ml-rep-body" onClick={() => onOpen(!open)} data-testid="report-open">
          <span className="ml-att-name">
            <b className="jh-serif">{R.title}</b>
            {locale !== "ja" && <span lang="ja">学習成績表</span>}
          </span>
          <span className="ml-att-go">
            {open ? R.hide : R.open}
            <ChevronDown aria-hidden />
          </span>
        </button>
      </h2>
      <dl data-testid="report-counts">
        {(["attendance", "tasks", "quizzes", "simulations"] as const).map((key) => {
          const x = report[key];
          const unit = key === "attendance" ? C.days : key === "tasks" ? (x.of ? fill(C.of, { n: x.of }) : "") : C.times;
          const monthly = key === "attendance" ? fill(C.monthDays, { n: x.month }) : key === "tasks" ? (x.of ? fill(C.monthOf, { a: x.month, b: x.month_of ?? 0 }) : C.noPlan) : x.rate === null ? fill(C.monthTimes, { n: x.month }) : fill(C.monthRate, { n: x.month, p: x.rate });
          return (
            <div key={key}>
              <dt>{C[key]}</dt>
              <dd>
                {x.total} {unit}
                <small>{monthly}</small>
              </dd>
            </div>
          );
        })}
      </dl>
      {open && (
        <div className="ml-rep" id="ml-rep-body" data-testid="report-body">
        <div className="ml-paper" aria-busy={busy}>
          {paper}
          <button type="button" className="ml-btn" onClick={() => setZoom(true)} data-testid="report-zoom">
            <Maximize2 aria-hidden /> {R.zoom}
          </button>
        </div>
        <div className="ml-rep-side">
          <p>{R.body}</p>
          <div className="ml-picks">
            <div className="ml-pick" role="group" aria-label={R.page}>
              <button type="button" aria-pressed={!back} onClick={() => setBack(false)} data-testid="report-front">
                {R.front}
              </button>
              <button type="button" aria-pressed={back} onClick={() => setBack(true)} data-testid="report-back">
                {R.back}
              </button>
            </div>
            <div className="ml-pick" role="group" aria-label={R.lang}>
              {AUTH_LOCALES.map((l) => (
                <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setPicked(l)} data-testid={`report-lang-${l}`}>
                  {LANG_NAME[l]}
                </button>
              ))}
            </div>
            {months.length > 1 && (
              <label>
                {R.month}
                <select value={report.month} disabled={busy} onChange={(e) => onMonth(e.target.value)} data-testid="report-month">
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {formatDay(m, INTL_LOCALE[locale], { month: "long", year: "numeric" })}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div className="jh-row">
            <button type="button" className="jh-btn is-red" onClick={print} disabled={printing || busy} data-testid="report-pdf">
              <Printer aria-hidden /> {R.pdf}
            </button>
            {!link && (
              <button type="button" className="jh-btn" onClick={() => void toggle(true)} disabled={saving} data-testid="report-share">
                {R.share}
              </button>
            )}
          </div>
          {link ? (
            <div className="ml-share" data-testid="report-link">
              <p>{R.shareOn}</p>
              <a href={address} target="_blank" rel="noopener">
                {address.replace(/^https?:\/\//, "")}
              </a>
              <div className="jh-row">
                <button type="button" className="ml-btn" onClick={() => void copy()}>
                  {copied ? R.copied : R.copy}
                </button>
                <button type="button" className="ml-btn" onClick={() => void toggle(false)} disabled={saving} data-testid="report-unshare">
                  {R.off}
                </button>
              </div>
            </div>
          ) : (
            <p className="ml-note">
              {R.pdfHint} {R.shareHint}
            </p>
          )}
          {failed && <p role="alert">{R.shareFailed}</p>}
        </div>
        </div>
      )}
      {zoom && (
        <Zoom label={R.zoom} close={R.close} onClose={() => setZoom(false)}>
          {paper}
        </Zoom>
      )}
      {sheet}
    </section>
  );
}
