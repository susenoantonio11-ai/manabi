"use client";

/**
 * AI Virtual Classroom (user 2026-12-21, acuan docs/design/ai-virtual-class): kartu banner dengan avatar guru live
 * マナビ先生, tab "AI Virtual Classroom" bertanda New di baris tab ClassShell, dan ruang kelas virtual yang dibuka dari
 * tombol "Masuk Kelas Virtual". Dipasang sekali di ClassShell sehingga tampil di SEMUA halaman kelas.
 *
 * Ruang kelas hanya memakai fitur nyata yang sudah ada, tanpa data atau klaim palsu:
 * - Papan Tulis Interaktif: teks Jepang dari materi yang sedang dibuka ditulis di papan lewat SlideReader
 *   (furigana SudachiPy tanpa AI, audio reader browser, terjemahan di bawah kalimat dan Comprehensive Explanation
 *   lewat AI), plus papan coret bebas (canvas, hanya di perangkat learner, tidak dikirim ke server).
 * - Dialog AI Sensei: membuka Chat マナビ先生 milik kelas (POST /ai/tutor/messages). AI mati = pesan jujur dari panel itu.
 * - Latihan Interaktif: pindah ke tab Latihan kelas ini (soal nyata dari materi kelas).
 * Avatar adalah ilustrasi resmi, suaranya dibacakan Text-to-Speech perangkat. Semua teks hitam, merah hanya aksen.
 */
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { ArrowRight, ClipboardCheck, Eraser, LogOut, MessagesSquare, MonitorPlay, PenLine, PencilLine, PlayCircle, Trash2, UsersRound, Volume2 } from "lucide-react";
import { SlideReader } from "@/components/class/slide-reader";
import { MANABI_SENSEI_LIVE } from "@/lib/brand-assets";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { readSentences, speechSupported } from "@/lib/speech";

const k = (key: string) => key as I18nKey;
const JA_RE = /[\u3040-\u30ff\u3400-\u9fff]/g;
const LATIN_RE = /[A-Za-z]/g;
/** Baris dianggap teks Jepang bila minimal separuh hurufnya kana/kanji (penjelasan berbahasa Indonesia/Inggris dibuang). */
const isJapaneseLine = (line: string) => {
  const ja = line.match(JA_RE)?.length ?? 0;
  return ja >= 2 && ja >= (line.match(LATIN_RE)?.length ?? 0);
};
const GREETING = ["みなさん、こんにちは。", "マナビ先生です。", "今日もいっしょに、楽しく勉強しましょう。"];
export type VirtualFocus = "board" | "dialog" | "practice";

/**
 * Ambil teks Jepang dari panel materi yang sedang dibuka (furigana <rt>, tombol dan isian dibuang).
 * Satu baris per blok, hanya baris yang sebagian besar kana/kanji, tanpa duplikat, maksimal 1.500 karakter.
 */
export function lessonJapaneseText(root: HTMLElement | null): string {
  if (!root) return "";
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("rt, rp, button, select, option, input, textarea, svg, script, style").forEach((n) => n.remove());
  clone.querySelectorAll("p, div, li, h1, h2, h3, h4, h5, h6, br, tr, dt, dd, q, blockquote").forEach((n) => n.after(document.createTextNode("\n")));
  const seen = new Set<string>();
  const lines: string[] = [];
  let size = 0;
  for (const raw of (clone.textContent ?? "").split("\n")) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!isJapaneseLine(line) || seen.has(line)) continue;
    if (size + line.length > 1500) break;
    seen.add(line);
    lines.push(line);
    size += line.length;
  }
  return lines.join("\n");
}

function LiveAvatar({ sizes, priority = false, speaking = false }: { sizes: string; priority?: boolean; speaking?: boolean }) {
  return (
    <span className={`avc-avatar${speaking ? " is-speaking" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- aset statis /public dengan srcset native + setengah eksplisit */}
      <img
        src={MANABI_SENSEI_LIVE.half}
        srcSet={`${MANABI_SENSEI_LIVE.half} 470w, ${MANABI_SENSEI_LIVE.src} ${MANABI_SENSEI_LIVE.width}w`}
        sizes={sizes}
        width={MANABI_SENSEI_LIVE.width}
        height={MANABI_SENSEI_LIVE.height}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        alt="マナビ先生 (Live)"
      />
    </span>
  );
}

/** Kartu banner AI Virtual Classroom di atas area kelas. */
export function AIVirtualClassBanner({ open, onEnter, onExit }: { open: boolean; onEnter: (focus?: VirtualFocus) => void; onExit: () => void }) {
  const { t } = useI18n();
  const features: { id: VirtualFocus; icon: typeof PenLine; label: string }[] = [
    { id: "board", icon: PencilLine, label: t(k("virtualClass.board")) },
    { id: "dialog", icon: UsersRound, label: t(k("virtualClass.dialog")) },
    { id: "practice", icon: ClipboardCheck, label: t(k("virtualClass.practice")) },
  ];
  return (
    <section className="avc-banner" aria-labelledby="avc-banner-title" data-testid="virtual-class-banner">
      <LiveAvatar sizes="(max-width: 760px) 7rem, 8.5rem" priority />
      <div className="avc-banner-text">
        <h3 id="avc-banner-title">
          <MonitorPlay className="avc-title-icon" aria-hidden />
          AI Virtual Classroom
        </h3>
        <p>{t(k("virtualClass.bannerText"))}</p>
      </div>
      <ul className="avc-features">
        {features.map(({ id, icon: Icon, label }) => (
          <li key={id}>
            <button type="button" onClick={() => onEnter(id)} data-testid={`virtual-class-feature-${id}`}>
              <Icon className="size-6" aria-hidden />
              <span>{label}</span>
            </button>
          </li>
        ))}
      </ul>
      {open ? (
        <button type="button" className="avc-cta is-exit" onClick={onExit} data-testid="virtual-class-exit-banner">
          <LogOut className="size-5" aria-hidden />
          {t(k("virtualClass.exit"))}
        </button>
      ) : (
        <button type="button" className="avc-cta" onClick={() => onEnter()} data-testid="virtual-class-enter">
          <PlayCircle className="size-5" aria-hidden />
          {t(k("virtualClass.enter"))}
          <ArrowRight className="size-5" aria-hidden />
        </button>
      )}
    </section>
  );
}

/** Ruang kelas virtual (isi tab AI Virtual Classroom). */
export function AIVirtualClassroom({
  lessonText,
  focus,
  onDialog,
  onPractice,
  onExit,
}: {
  lessonText: string;
  focus: VirtualFocus;
  /** null = kelas ini tidak punya Chat. */
  onDialog: (() => void) | null;
  /** null = kelas ini tidak punya tab Latihan. */
  onPractice: (() => void) | null;
  onExit: () => void;
}) {
  const { t } = useI18n();
  const [mode, setMode] = useState<"lesson" | "free">("lesson");
  const [text, setText] = useState(lessonText);
  const [draft, setDraft] = useState(lessonText);
  const [editing, setEditing] = useState(!lessonText);
  const [speaking, setSpeaking] = useState(false);
  const [support, setSupport] = useState<boolean | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dukungan Web Speech hanya bisa dicek di browser
    setSupport(speechSupported());
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    return () => {
      if (speechSupported()) window.speechSynthesis.cancel();
    };
  }, []);

  const greet = () => {
    if (!speechSupported()) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    readSentences(GREETING, { gender: "male", rate: 0.95, onIndex: (i) => i < 0 && setSpeaking(false) });
  };

  return (
    <div className="avc-room" ref={rootRef} data-testid="virtual-classroom">
      <div className="avc-room-head">
        <div>
          <p className="mcl-eyebrow">AI Virtual Classroom</p>
          <h3>{t(k("virtualClass.roomTitle"))}</h3>
        </div>
        <button type="button" className="mcl-outline-btn" onClick={onExit} data-testid="virtual-class-exit">
          <LogOut className="size-4" aria-hidden />
          {t(k("virtualClass.exit"))}
        </button>
      </div>

      <div className="avc-room-grid">
        <aside className="avc-stage" aria-label="マナビ先生">
          <LiveAvatar sizes="(max-width: 760px) 60vw, 17rem" speaking={speaking} />
          <blockquote className="avc-greeting">
            <p lang="ja">{GREETING.join("")}</p>
            <small>{t(k("virtualClass.greetingMeaning"))}</small>
          </blockquote>
          <div className="avc-stage-actions">
            <button type="button" className="avc-action" onClick={greet} disabled={support === false} aria-pressed={speaking} data-testid="virtual-class-greet">
              <Volume2 className="size-4" aria-hidden />
              {speaking ? t(k("virtualClass.stop")) : t(k("virtualClass.listen"))}
            </button>
            <button
              type="button"
              className={`avc-action${focus === "dialog" ? " is-focus" : ""}`}
              onClick={onDialog ?? undefined}
              disabled={!onDialog}
              data-testid="virtual-class-dialog"
            >
              <MessagesSquare className="size-4" aria-hidden />
              {t(k("virtualClass.dialog"))}
            </button>
            <button
              type="button"
              className={`avc-action${focus === "practice" ? " is-focus" : ""}`}
              onClick={onPractice ?? undefined}
              disabled={!onPractice}
              data-testid="virtual-class-practice"
            >
              <ClipboardCheck className="size-4" aria-hidden />
              {t(k("virtualClass.practice"))}
            </button>
          </div>
          {support === false && <p className="avc-note">{t(k("virtualClass.noSpeech"))}</p>}
          {!onPractice && <p className="avc-note">{t(k("virtualClass.noPractice"))}</p>}
          <p className="avc-note">{t(k("virtualClass.honest"))}</p>
        </aside>

        <section className={`avc-board${focus === "board" ? " is-focus" : ""}`} aria-labelledby="avc-board-title" data-testid="virtual-class-board">
          <div className="avc-board-head">
            <h4 id="avc-board-title">
              <PencilLine className="size-5" aria-hidden />
              {t(k("virtualClass.board"))}
            </h4>
            <div className="avc-seg" role="tablist" aria-label={t(k("virtualClass.board"))}>
              <button type="button" role="tab" aria-selected={mode === "lesson"} onClick={() => setMode("lesson")} data-testid="virtual-board-lesson">
                {t(k("virtualClass.modeLesson"))}
              </button>
              <button type="button" role="tab" aria-selected={mode === "free"} onClick={() => setMode("free")} data-testid="virtual-board-free">
                {t(k("virtualClass.modeFree"))}
              </button>
            </div>
          </div>

          {mode === "lesson" ? (
            <>
              {editing ? (
                <div className="avc-edit">
                  <label htmlFor="avc-board-text">{text ? t(k("virtualClass.editLabel")) : t(k("virtualClass.empty"))}</label>
                  <textarea id="avc-board-text" lang="ja" rows={5} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={2000} data-testid="virtual-board-text" />
                  <div className="avc-edit-actions">
                    <button
                      type="button"
                      className="dk-btn"
                      disabled={!draft.trim()}
                      onClick={() => {
                        setText(draft.trim());
                        setEditing(false);
                      }}
                      data-testid="virtual-board-write"
                    >
                      <PenLine className="size-4" aria-hidden />
                      {t(k("virtualClass.write"))}
                    </button>
                    {text && (
                      <button type="button" className="mcl-outline-btn" onClick={() => { setDraft(text); setEditing(false); }}>
                        {t(k("classShell.close"))}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="avc-board-tools">
                  <p className="avc-note">{t(k("virtualClass.fromLesson"))}</p>
                  <button type="button" className="mcl-text-btn" onClick={() => setEditing(true)} data-testid="virtual-board-edit">
                    <PenLine className="size-3.5" aria-hidden />
                    {t(k("virtualClass.edit"))}
                  </button>
                </div>
              )}
              {text && (
                <div className="avc-chalk">
                  <SlideReader text={text} />
                </div>
              )}
            </>
          ) : (
            <FreeBoard />
          )}
        </section>
      </div>
    </div>
  );
}

/** Papan coret bebas: tulis kanji/kana dengan jari, pena atau mouse. Hanya di perangkat, tidak disimpan ke server. */
function FreeBoard() {
  const { t } = useI18n();
  const ref = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<"ink" | "red" | "eraser">("ink");
  const last = useRef<{ x: number; y: number } | null>(null);
  const W = 1200;
  const H = 600;

  const point = (e: RPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const draw = (to: { x: number; y: number }) => {
    const ctx = ref.current?.getContext("2d");
    const from = last.current;
    if (!ctx || !from) return;
    ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
    ctx.strokeStyle = tool === "red" ? "#d71920" : "#111111";
    ctx.lineWidth = tool === "eraser" ? 36 : 7;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    last.current = to;
  };
  const tools: { id: typeof tool; label: string; icon: typeof PenLine }[] = [
    { id: "ink", label: t(k("virtualClass.penBlack")), icon: PenLine },
    { id: "red", label: t(k("virtualClass.penRed")), icon: PenLine },
    { id: "eraser", label: t(k("virtualClass.eraser")), icon: Eraser },
  ];
  return (
    <div className="avc-free">
      <div className="avc-free-tools">
        {tools.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={`avc-chip${tool === id ? " is-active" : ""}${id === "red" ? " is-red" : ""}`} aria-pressed={tool === id} onClick={() => setTool(id)}>
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
        <button
          type="button"
          className="avc-chip"
          onClick={() => ref.current?.getContext("2d")?.clearRect(0, 0, W, H)}
          data-testid="virtual-board-clear"
        >
          <Trash2 className="size-4" aria-hidden />
          {t(k("virtualClass.clear"))}
        </button>
      </div>
      <canvas
        ref={ref}
        width={W}
        height={H}
        className="avc-canvas"
        aria-label={t(k("virtualClass.modeFree"))}
        data-testid="virtual-board-canvas"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = point(e);
          draw({ ...last.current, x: last.current.x + 0.01 });
        }}
        onPointerMove={(e) => last.current && draw(point(e))}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
      />
      <p className="avc-note">{t(k("virtualClass.freeNote"))}</p>
    </div>
  );
}
