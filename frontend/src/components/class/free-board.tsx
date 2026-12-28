"use client";

/**
 * Coret bebas di buku catatan Smart Classroom (docs/155): tulis kanji atau kana dengan jari, pena, atau mouse. Coretannya disimpan
 * sebagai garis di catatan pelajaran, jadi muncul lagi di perangkat lain.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { Eraser, PenLine, Trash2, Undo2 } from "lucide-react";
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

function repaint(canvas: HTMLCanvasElement | null, strokes: Stroke[]) {
  const ctx = canvas?.getContext("2d");
  if (!ctx) return;
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, W, canvas!.height);
  strokes.forEach((s) => paint(ctx, s));
}

/**
 * Pensil pernah dipakai selama halaman ini terbuka: sejak itu jari hanya menggulung kertas, jadi telapak tangan tidak ikut mencoret
 * (docs/186). Dimuat ulang = jari bisa menulis lagi, supaya siswa yang pensilnya habis baterai tidak terkunci.
 */
let penUsed = false;
/** Sentuhan sesaat sesudah pensil dianggap telapak tangan, bukan jari yang menggulung. */
const PALM_MS = 600;

/**
 * Kertas memenuhi tempatnya sampai bawah, dan paling pendek sepanjang coretan yang sudah ada. rolls = kertas digulung di dalam
 * tempatnya (panel di samping papan) dan selalu menyisakan ruang kosong di bawah coretan terakhir.
 */
function usePaper(strokes: Stroke[], shortest: number, rolls = false) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const content = useMemo(() => strokes.reduce((m, s) => s.p.reduce((n, v, i) => (i % 2 ? Math.max(n, v) : n), m), 0), [strokes]);
  const need = Math.max(shortest, content);
  // Sebelum diukur dipakai panjang terpendeknya, sesudahnya hanya coretan yang boleh membuatnya lebih panjang dari layar
  const base = room || shortest;
  const height = rolls && content > base * 0.7 ? Math.min(MAX_H, Math.max(base, Math.ceil(content + base * 0.5))) : Math.max(base, content);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => {
      // Tanpa lebar bilah gulung, supaya munculnya bilah itu tidak mengubah panjang kertas
      const wide = el.offsetWidth - el.clientLeft * 2;
      if (wide > 0) setRoom(Math.min(MAX_H, Math.floor((el.clientHeight / wide) * W)));
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => repaint(canvas.current, strokes), [strokes, height]);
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

/** lead = isi di kiri baris alatnya, dipakai panel di samping papan: kertasnya digulung di dalam panel dan alatnya punya Urungkan. */
export function FreeBoard({ strokes, onChange, disabled, lead }: { strokes: Stroke[]; onChange: (strokes: Stroke[]) => void; disabled: boolean; lead?: ReactNode }) {
  const { t } = useI18n();
  const rolls = lead !== undefined;
  const [canvas, box, need, height] = usePaper(strokes, SQUARE, rolls);
  const [tool, setTool] = useState<Pen>("ink");
  const line = useRef<(Stroke & { id: number; pen: boolean }) | null>(null);
  const fingers = useRef(new Map<number, number>());
  const lastPen = useRef(0);
  const used = strokes.reduce((n, s) => n + s.p.length, 0);
  const full = strokes.length >= MAX_STROKES || used >= MAX_NUMBERS;

  const add = (e: RPointerEvent<HTMLCanvasElement>) => {
    const cur = line.current;
    const ctx = canvas.current?.getContext("2d");
    if (!cur || !ctx) return;
    const r = e.currentTarget.getBoundingClientRect();
    // Pensil mengirim beberapa titik per gambar layar, semuanya dipakai supaya lengkungannya halus
    const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const near = Math.max(3, (W / r.width) * 2);
    for (const { clientX, clientY } of all.length ? all : [e]) {
      const x = Math.min(W, Math.max(0, Math.round(((clientX - r.left) / r.width) * W)));
      const y = Math.min(height, Math.max(0, Math.round(((clientY - r.top) / r.height) * height)));
      const n = cur.p.length;
      // Titik yang berimpit tidak menambah bentuk
      if (n && Math.hypot(x - cur.p[n - 2], y - cur.p[n - 1]) < near) continue;
      if (n >= Math.min(MAX_LINE, MAX_NUMBERS - used)) return;
      cur.p.push(x, y);
      paint(ctx, cur, Math.max(0, n - 2));
    }
  };
  /** Goresan yang ternyata telapak tangan atau awal gulungan dua jari dibuang. */
  const drop = () => {
    if (!line.current) return;
    line.current = null;
    repaint(canvas.current, strokes);
  };
  const down = (e: RPointerEvent<HTMLCanvasElement>) => {
    if (disabled || e.button) return;
    const pen = e.pointerType === "pen";
    if (pen) {
      penUsed = true;
      lastPen.current = e.timeStamp;
      fingers.current.clear();
      if (!line.current?.pen) drop();
    } else if (e.pointerType === "touch") {
      if (line.current?.pen || (lastPen.current && e.timeStamp - lastPen.current < PALM_MS)) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      fingers.current.set(e.pointerId, e.clientY);
      if (penUsed || fingers.current.size > 1) return drop();
    }
    if (full || line.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    line.current = { t: tool, p: [], id: e.pointerId, pen };
    add(e);
  };
  const move = (e: RPointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "pen") lastPen.current = e.timeStamp;
    if (line.current) {
      if (line.current.id === e.pointerId) add(e);
      return;
    }
    const from = fingers.current.get(e.pointerId);
    if (from === undefined) return;
    fingers.current.set(e.pointerId, e.clientY);
    const sheet = box.current;
    (sheet && sheet.scrollHeight > sheet.clientHeight + 1 ? sheet : document.scrollingElement)?.scrollBy(0, (from - e.clientY) / fingers.current.size);
  };
  const end = (e: RPointerEvent<HTMLCanvasElement>) => {
    fingers.current.delete(e.pointerId);
    const cur = line.current;
    if (cur?.id !== e.pointerId) return;
    line.current = null;
    if (cur.p.length) onChange([...strokes, { t: cur.t, p: cur.p }]);
  };
  const tools: { id: Pen; label: string; icon: typeof PenLine }[] = [
    { id: "ink", label: t(k("virtualClass.penBlack")), icon: PenLine },
    { id: "red", label: t(k("virtualClass.penRed")), icon: PenLine },
    { id: "eraser", label: t(k("virtualClass.eraser")), icon: Eraser },
  ];
  return (
    <div className={`avc-free${rolls ? " is-rolls" : ""}`}>
      <div className="avc-free-tools">
        {lead}
        {tools.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={`avc-chip${tool === id ? " is-active" : ""}${id === "red" ? " is-red" : ""}`} title={label} aria-label={label} aria-pressed={tool === id} onClick={() => setTool(id)}>
            <Icon className="size-4" aria-hidden />
          </button>
        ))}
        {rolls ? (
          <button type="button" className="avc-chip" title={t(k("virtualClass.undo"))} aria-label={t(k("virtualClass.undo"))} onClick={() => onChange(strokes.slice(0, -1))} disabled={disabled || !strokes.length} data-testid="note-drawing-undo">
            <Undo2 className="size-4" aria-hidden />
          </button>
        ) : (
          <button type="button" className="avc-chip" title={t(k("virtualClass.clear"))} aria-label={t(k("virtualClass.clear"))} onClick={() => onChange([])} disabled={disabled || !strokes.length} data-testid="note-drawing-clear">
            <Trash2 className="size-4" aria-hidden />
          </button>
        )}
      </div>
      <div className="avc-sheet">
        <div ref={box} className="avc-paper" style={rolls ? undefined : { aspectRatio: `${W} / ${need}` }}>
          <canvas
            ref={canvas}
            width={W}
            height={height}
            style={{ aspectRatio: `${W} / ${height}` }}
            className="avc-canvas"
            aria-label={t(k("virtualClass.modeFree"))}
            data-testid="note-drawing"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          />
        </div>
        {(full || !strokes.length) && (
          <p className="avc-note" role={full ? "alert" : undefined}>
            {t(k(rolls ? (full ? "virtualClass.panelFull" : "virtualClass.panelNote") : full ? "virtualClass.freeFull" : "virtualClass.freeNote"))}
          </p>
        )}
      </div>
    </div>
  );
}
