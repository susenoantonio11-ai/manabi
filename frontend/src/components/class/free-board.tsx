"use client";

/**
 * Coret bebas di buku catatan Smart Classroom (docs/155): tulis kanji atau kana dengan jari, pena, atau mouse. Coretannya disimpan
 * sebagai garis di catatan pelajaran, jadi muncul lagi di perangkat lain.
 */
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Eraser, PenLine, Trash2 } from "lucide-react";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;
const W = 1200;
/** Bidangnya persegi supaya pas di halaman kanan buku (docs/182). Coretan lama hanya memakai setengah atasnya. */
const H = 1200;
const HALF = 600;
/** Sama dengan batas server (NotePage.drawing di class_tools.py). */
const MAX_STROKES = 1500;
const MAX_NUMBERS = 30000;
const MAX_LINE = 4000;

type Pen = "ink" | "red" | "eraser";
/** Satu goresan: p = x, y, x, y, … di bidang 1200 x 1200. */
export type Stroke = { t: Pen; p: number[] };

function paint(ctx: CanvasRenderingContext2D, { t, p }: Stroke, from = 0) {
  ctx.globalCompositeOperation = t === "eraser" ? "destination-out" : "source-over";
  ctx.strokeStyle = t === "red" ? "#d71920" : "#111111";
  ctx.lineWidth = t === "eraser" ? 36 : 7;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(p[from], p[from + 1]);
  if (p.length === from + 2) ctx.lineTo(p[from] + 0.01, p[from + 1]);
  for (let i = from + 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
  ctx.stroke();
}

function useDrawing(strokes: Stroke[]) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    strokes.forEach((s) => paint(ctx, s));
  }, [strokes]);
  return ref;
}

/** Coretan yang sudah tersimpan, hanya dilihat. */
export function DrawingView({ strokes }: { strokes: Stroke[] }) {
  const { t } = useI18n();
  const ref = useDrawing(strokes);
  const half = strokes.every((s) => s.p.every((v, i) => i % 2 === 0 || v <= HALF));
  return <canvas ref={ref} width={W} height={half ? HALF : H} className="avc-canvas is-view" role="img" aria-label={t(k("virtualClass.modeFree"))} data-testid="note-drawing-view" />;
}

export function FreeBoard({ strokes, onChange, disabled }: { strokes: Stroke[]; onChange: (strokes: Stroke[]) => void; disabled: boolean }) {
  const { t } = useI18n();
  const ref = useDrawing(strokes);
  const [tool, setTool] = useState<Pen>("ink");
  const line = useRef<Stroke | null>(null);
  const used = strokes.reduce((n, s) => n + s.p.length, 0);
  const full = strokes.length >= MAX_STROKES || used >= MAX_NUMBERS;

  const add = (e: RPointerEvent<HTMLCanvasElement>) => {
    const cur = line.current;
    const ctx = ref.current?.getContext("2d");
    if (!cur || !ctx) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.min(W, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * W)));
    const y = Math.min(H, Math.max(0, Math.round(((e.clientY - r.top) / r.height) * H)));
    const n = cur.p.length;
    // Titik yang berimpit tidak menambah bentuk
    if (n && Math.hypot(x - cur.p[n - 2], y - cur.p[n - 1]) < 3) return;
    if (n >= Math.min(MAX_LINE, MAX_NUMBERS - used)) return;
    cur.p.push(x, y);
    paint(ctx, cur, Math.max(0, n - 2));
  };
  const end = () => {
    const cur = line.current;
    line.current = null;
    if (cur?.p.length) onChange([...strokes, cur]);
  };
  const tools: { id: Pen; label: string; icon: typeof PenLine }[] = [
    { id: "ink", label: t(k("virtualClass.penBlack")), icon: PenLine },
    { id: "red", label: t(k("virtualClass.penRed")), icon: PenLine },
    { id: "eraser", label: t(k("virtualClass.eraser")), icon: Eraser },
  ];
  return (
    <div className="avc-free">
      <div className="avc-free-tools">
        {tools.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={`avc-chip${tool === id ? " is-active" : ""}${id === "red" ? " is-red" : ""}`} title={label} aria-label={label} aria-pressed={tool === id} onClick={() => setTool(id)}>
            <Icon className="size-4" aria-hidden />
          </button>
        ))}
        <button type="button" className="avc-chip" title={t(k("virtualClass.clear"))} aria-label={t(k("virtualClass.clear"))} onClick={() => onChange([])} disabled={disabled || !strokes.length} data-testid="note-drawing-clear">
          <Trash2 className="size-4" aria-hidden />
        </button>
      </div>
      <canvas
        ref={ref}
        width={W}
        height={H}
        className="avc-canvas"
        aria-label={t(k("virtualClass.modeFree"))}
        data-testid="note-drawing"
        onPointerDown={(e) => {
          if (disabled || full || line.current || e.button) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          line.current = { t: tool, p: [] };
          add(e);
        }}
        onPointerMove={add}
        onPointerUp={end}
        onPointerCancel={end}
      />
      <p className="avc-note" role={full ? "alert" : undefined}>
        {t(k(full ? "virtualClass.freeFull" : "virtualClass.freeNote"))}
      </p>
    </div>
  );
}
