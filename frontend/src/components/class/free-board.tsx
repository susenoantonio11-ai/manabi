"use client";

/**
 * Coret bebas di buku catatan Smart Classroom (docs/155): tulis kanji atau kana dengan jari, pena, atau mouse. Coretannya disimpan
 * sebagai garis di catatan pelajaran, jadi muncul lagi di perangkat lain.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Eraser, PenLine, Trash2 } from "lucide-react";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;
/** Lebar kertas selalu 1200, panjangnya mengikuti ruang di layar (docs/184), jadi bentuk coretan sama di semua perangkat. */
const W = 1200;
const SQUARE = 1200;
const HALF = 600;
/** Sama dengan batas server (Stroke di class_tools.py). */
const MAX_H = 6000;
/** Sama dengan batas server (NotePage.drawing di class_tools.py). */
const MAX_STROKES = 1500;
const MAX_NUMBERS = 30000;
const MAX_LINE = 4000;

type Pen = "ink" | "red" | "eraser";
/** Satu goresan: p = x, y, x, y, … di kertas selebar 1200. */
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

/** Kertas memenuhi tempatnya sampai bawah, dan paling pendek sepanjang coretan yang sudah ada. */
function usePaper(strokes: Stroke[], shortest: number) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const content = useMemo(() => strokes.reduce((m, s) => s.p.reduce((n, v, i) => (i % 2 ? Math.max(n, v) : n), m), 0), [strokes]);
  const need = Math.max(shortest, content);
  // Sebelum diukur dipakai panjang terpendeknya, sesudahnya hanya coretan yang boleh membuatnya lebih panjang dari layar
  const height = Math.max(room || shortest, content);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => el.clientWidth && setRoom(Math.min(MAX_H, Math.floor((el.clientHeight / el.clientWidth) * W))));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, W, height);
    strokes.forEach((s) => paint(ctx, s));
  }, [strokes, height]);
  return [canvas, box, need, height] as const;
}

/** Coretan yang sudah tersimpan, hanya dilihat. */
export function DrawingView({ strokes }: { strokes: Stroke[] }) {
  const { t } = useI18n();
  const [canvas, box, need, height] = usePaper(strokes, HALF);
  return (
    <div ref={box} className="avc-paper" style={{ aspectRatio: `${W} / ${need}` }}>
      <canvas ref={canvas} width={W} height={height} style={{ aspectRatio: `${W} / ${height}` }} className="avc-canvas is-view" role="img" aria-label={t(k("virtualClass.modeFree"))} data-testid="note-drawing-view" />
    </div>
  );
}

export function FreeBoard({ strokes, onChange, disabled }: { strokes: Stroke[]; onChange: (strokes: Stroke[]) => void; disabled: boolean }) {
  const { t } = useI18n();
  const [canvas, box, need, height] = usePaper(strokes, SQUARE);
  const [tool, setTool] = useState<Pen>("ink");
  const line = useRef<Stroke | null>(null);
  const used = strokes.reduce((n, s) => n + s.p.length, 0);
  const full = strokes.length >= MAX_STROKES || used >= MAX_NUMBERS;

  const add = (e: RPointerEvent<HTMLCanvasElement>) => {
    const cur = line.current;
    const ctx = canvas.current?.getContext("2d");
    if (!cur || !ctx) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.min(W, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * W)));
    const y = Math.min(height, Math.max(0, Math.round(((e.clientY - r.top) / r.height) * height)));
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
      <div ref={box} className="avc-paper" style={{ aspectRatio: `${W} / ${need}` }}>
        <canvas
          ref={canvas}
          width={W}
          height={height}
          style={{ aspectRatio: `${W} / ${height}` }}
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
        {(full || !strokes.length) && (
          <p className="avc-note" role={full ? "alert" : undefined}>
            {t(k(full ? "virtualClass.freeFull" : "virtualClass.freeNote"))}
          </p>
        )}
      </div>
    </div>
  );
}
