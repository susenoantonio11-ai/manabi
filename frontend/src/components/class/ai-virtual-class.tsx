"use client";

/**
 * AI Virtual Classroom (user 2026-12-21, acuan docs/design/ai-virtual-class): kartu banner dengan avatar guru live
 * マナビ先生, tab "AI Virtual Classroom" bertanda New di baris tab ClassShell, dan ruang kelas virtual yang dibuka dari
 * tombol "Masuk Kelas Virtual". Dipasang sekali di ClassShell sehingga tampil di SEMUA halaman kelas.
 *
 * Ruang kelasnya ada di ai-virtual-room.tsx (papan tulis, Team Sensei, Panel Pembelajaran, toolbar). File ini memuat
 * banner, avatar live, pengambil teks Jepang materi, dan papan coret bebas yang dipakai ruang kelas.
 * Avatar adalah ilustrasi resmi, suaranya dibacakan Text-to-Speech perangkat. Semua teks hitam, merah hanya aksen.
 */
import { useRef, useState, type PointerEvent as RPointerEvent, type Ref } from "react";
import { ArrowRight, ClipboardCheck, Eraser, LogOut, MonitorPlay, PenLine, PencilLine, PlayCircle, Trash2, UsersRound } from "lucide-react";
import { MANABI_SENSEI_LIVE } from "@/lib/brand-assets";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;
const JA_RE = /[\u3040-\u30ff\u3400-\u9fff]/g;
const LATIN_RE = /[A-Za-z]/g;
/** Baris dianggap teks Jepang bila minimal separuh hurufnya kana/kanji (penjelasan berbahasa Indonesia/Inggris dibuang). */
const isJapaneseLine = (line: string) => {
  const ja = line.match(JA_RE)?.length ?? 0;
  return ja >= 2 && ja >= (line.match(LATIN_RE)?.length ?? 0);
};
export const GREETING = ["みなさん、こんにちは。", "マナビ先生です。", "今日もいっしょに、楽しく勉強しましょう。"];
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

export function LiveAvatar({
  sizes,
  priority = false,
  speaking = false,
  talking = false,
  ref,
}: {
  sizes: string;
  priority?: boolean;
  speaking?: boolean;
  /** Ruang kelas: salinan bagian mulut gambar resmi direntang mengikuti --mouth (0..1) dari suara yang diputar. */
  talking?: boolean;
  ref?: Ref<HTMLSpanElement>;
}) {
  const img = {
    src: MANABI_SENSEI_LIVE.half,
    srcSet: `${MANABI_SENSEI_LIVE.half} 470w, ${MANABI_SENSEI_LIVE.src} ${MANABI_SENSEI_LIVE.width}w`,
    sizes,
    width: MANABI_SENSEI_LIVE.width,
    height: MANABI_SENSEI_LIVE.height,
    decoding: "async" as const,
  };
  return (
    <span ref={ref} className={`avc-avatar${speaking ? " is-speaking" : ""}${talking ? " is-talking" : ""}`}>
      <span className="avc-face">
        {/* eslint-disable-next-line @next/next/no-img-element -- aset statis /public dengan srcset native + setengah eksplisit */}
        <img {...img} loading={priority ? "eager" : "lazy"} alt="マナビ先生 (Live)" />
        {talking && (
          // Gambar yang sama (tidak digambar ulang): hanya area mulut yang terlihat lewat mask dan direntang ke bawah.
          // eslint-disable-next-line @next/next/no-img-element -- lapisan mulut memakai aset yang sama
          <img {...img} loading="eager" alt="" aria-hidden className="avc-mouth" />
        )}
      </span>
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

/** Papan coret bebas: tulis kanji/kana dengan jari, pena atau mouse. Hanya di perangkat, tidak disimpan ke server. */
export function FreeBoard() {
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
