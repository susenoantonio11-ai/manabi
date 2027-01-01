"use client";

/**
 * Layar penuh di halaman soal, sama untuk semua jenis soal dan semua ruang (docs/125). Halamannya menutupi seluruh jendela, lalu
 * browser diminta masuk layar penuh juga. iPhone tidak punya layar penuh browser, jadi di sana hanya halamannya yang menutupi layar.
 */
import { Maximize, Minimize } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { exitFullscreen, isFullscreenHeld } from "./fullscreen";
import "./full-view.css";

const TEXT: Record<AuthLocale, { full: string; exit: string; passage: string; question: string; part: string; big: string; small: string }> = {
  id: { full: "Layar penuh", exit: "Keluar layar penuh", passage: "Bacaan", question: "Soal", part: "Bagian yang tampil", big: "Bacaan layar penuh", small: "Kembali ke soal" },
  en: { full: "Full screen", exit: "Exit full screen", passage: "Passage", question: "Question", part: "Part on screen", big: "Passage full screen", small: "Back to the question" },
  ja: { full: "全画面", exit: "全画面を終わる", passage: "文章", question: "問題", part: "表示する部分", big: "文章を全画面で読む", small: "問題に戻る" },
};

export type FullView = { on: boolean; toggle: () => void };

/** startOn = simulasi yang dimulai dalam layar penuh browser langsung memakai tampilan ini. */
export function useFullView(startOn = false): FullView {
  const [on, setOn] = useState(() => startOn && typeof document !== "undefined" && !!document.fullscreenElement);
  useEffect(() => {
    if (!on) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const native = () => !document.fullscreenElement && setOn(false);
    // Tanpa layar penuh browser, Esc keluar dari sini. Esc untuk menutup jendela atau panel tidak ikut dihitung.
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && !document.fullscreenElement && !document.querySelector("[role=dialog], [role=menu], .fv-read.is-big")) setOn(false);
    };
    document.addEventListener("fullscreenchange", native);
    window.addEventListener("keydown", key, true);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("fullscreenchange", native);
      window.removeEventListener("keydown", key, true);
    };
  }, [on]);
  const toggle = useCallback(() => {
    setOn(!on);
    if (on) {
      if (!isFullscreenHeld()) exitFullscreen();
    }
    else if (document.fullscreenEnabled && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => undefined);
  }, [on]);
  return { on, toggle };
}

export function FullButton({ view, className }: { view: FullView; className: string }) {
  const { locale } = useI18n();
  const label = TEXT[locale][view.on ? "exit" : "full"];
  return (
    <button type="button" className={className} aria-label={label} title={label} aria-pressed={view.on} onClick={view.toggle} data-testid="tool-fullscreen">
      {view.on ? <Minimize aria-hidden /> : <Maximize aria-hidden />} <span>{label}</span>
    </button>
  );
}

/** Pembungkus untuk halaman soal di luar ruang ujian, misalnya tab Latihan di kelas. */
export function FullArea({ children, className = "", testId }: { children: ReactNode; className?: string; testId?: string }) {
  const view = useFullView();
  return (
    <div className={`fv ${className}${view.on ? " is-fullview" : ""}`} data-testid={testId}>
      <div className="fv-bar">
        <FullButton view={view} className="fv-btn" />
      </div>
      {children}
    </div>
  );
}

/**
 * Bacaan dan soalnya. Di layar penuh keduanya berdampingan dan digulir sendiri-sendiri, di ponsel berpindah lewat dua tombol.
 * passage = isi bacaannya, supaya soal berikutnya dari bacaan yang sama tetap di bagian yang sedang dibuka siswa.
 */
type SplitProps = {
  passage: string | null;
  /** Bentuk fungsi menerima ikon layar penuhnya, untuk dipasang di kotak naskah. */
  read: ReactNode | ((icon: ReactNode) => ReactNode);
  children: ReactNode;
  /** Tombol layar penuh khusus bacaannya. */
  zoom?: boolean;
  /** Nama naskah audio. Diisi = tombolnya ikon di kotak naskah, baris judul hanya tampil di layar penuh. */
  script?: string;
};

export function ReadSplit({ passage, read, children, zoom, script }: SplitProps) {
  const { locale } = useI18n();
  const T = TEXT[locale];
  const [picked, setPicked] = useState<{ passage: string | null; part: "read" | "ask" }>({ passage, part: "read" });
  const part = picked.passage === passage ? picked.part : "read";
  const [bigFor, setBigFor] = useState<string | null>(null);
  const big = !!zoom && !!passage && bigFor === passage;
  useEffect(() => {
    if (!big) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setBigFor(null);
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [big]);
  const icon = zoom && passage && !big && (
    <button type="button" className="fv-icon" aria-label={T.full} title={T.full} onClick={() => setBigFor(passage)} data-testid="script-full">
      <Maximize aria-hidden />
    </button>
  );
  return (
    <div className={passage ? `fv-split is-${part}` : "fv-split is-plain"}>
      {passage && (
        <div className="fv-switch" role="group" aria-label={T.part}>
          {(["read", "ask"] as const).map((x) => (
            <button key={x} type="button" aria-pressed={part === x} onClick={() => setPicked({ passage, part: x })} data-testid={`split-${x}`}>
              {x === "read" ? T.passage : T.question}
            </button>
          ))}
        </div>
      )}
      <div className={big ? "fv-read is-big" : "fv-read"}>
        {zoom && passage && (big || !script) && (
          <div className="fv-read-bar">
            <b>{script ?? T.passage}</b>
            <button type="button" autoFocus={!!script} aria-pressed={big} onClick={() => setBigFor(big ? null : passage)} data-testid="passage-full">
              {big ? <Minimize aria-hidden /> : <Maximize aria-hidden />} {big ? T.small : T.big}
            </button>
          </div>
        )}
        {typeof read === "function" ? read(icon) : read}
      </div>
      <div className="fv-ask">{children}</div>
    </div>
  );
}
