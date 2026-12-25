"use client";

import { useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Eraser, PenLine, Trash2 } from "lucide-react";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;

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
