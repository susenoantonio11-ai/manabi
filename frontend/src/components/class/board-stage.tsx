"use client";

/**
 * Kanvas papan yang disusun admin (docs/98): tulisan, simbol, dan sketsa di tempat bebas. Kanvasnya selalu 780 x 320 lalu
 * diperkecil utuh, jadi lingkaran yang digambar di sebuah kata tetap melingkari kata itu di ponsel, dan tidak menutupi Sensei.
 */
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { Maximize2, Move } from "lucide-react";
import { LETTER, STAGE, artPath, strokePath } from "@/components/class/board-art";
import type { BoardArt, BoardLabel, BoardLook, Chalk, VideoCaption } from "@/lib/explainer-videos";

/** Yang bisa dipilih di papan: satu tulisan atau gambar, atau judul dan nama bagian yang belum pernah diatur. */
export type BoardTarget = VideoCaption | BoardLabel;

/** Papan yang bisa diubah di tempatnya (docs/88, docs/98). Hanya dipakai tinjauan admin di Add Material. */
export type BoardEdit = {
  selected: VideoCaption | null;
  /** Tulisan yang dipilih sedang diketik, bukan hanya dipilih untuk digeser. */
  typing: boolean;
  words: { text: string; move: string; resize: string };
  onSelect: (c: BoardTarget | null, typing?: boolean) => void;
  onText: (text: string) => void;
  onLook: (c: BoardTarget, look: Partial<BoardLook>, start?: number) => void;
  onArt: (c: VideoCaption, art: Partial<BoardArt>, start?: number) => void;
  /** Warna pena bila sedang menggambar. */
  pen: Chalk | null;
  onStroke: (at: number[], stage: HTMLElement | null) => void;
};

/** Detik tulisan yang paling dekat dengan satu titik papan (data-start). Gambar muncul bersama tulisan itu. */
export function nearest(stage: HTMLElement | null, x: number, y: number): number | null {
  let best: [number, number] | null = null;
  for (const el of stage?.querySelectorAll<HTMLElement>("[data-start]") ?? []) {
    const far = Math.hypot(Math.max(el.offsetLeft - x, 0, x - el.offsetLeft - el.offsetWidth), Math.max(el.offsetTop - y, 0, y - el.offsetTop - el.offsetHeight)) + Math.hypot(el.offsetLeft + el.offsetWidth / 2 - x, el.offsetTop + el.offsetHeight / 2 - y) / 100;
    if (!best || far < best[0]) best = [far, Number(el.dataset.start)];
  }
  return best?.[1] ?? null;
}

const clamp = (v: number, max: number) => Math.max(0, Math.min(Math.max(0, max), v));

/** Susunan papan dibuat muat di kanvas, lalu kanvasnya dibuat muat di papan tanpa mengubah letak apa pun. */
export function useStage(on: boolean, draft: string) {
  const stage = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = stage.current;
    const board = el?.closest<HTMLElement>(".exb");
    const sheet = el?.querySelector<HTMLElement>(".exb-sheet");
    if (!on || !el || !board || !sheet) return;
    const tip = board.querySelector<HTMLElement>(".exb-tip"); // di luar kanvas, susunan admin hanya ikut mengecil
    const fit = () => {
      board.style.setProperty("--zoom", "1"); // ukuran pilihan siswa (docs/149) dipasang lagi sesudahnya
      measure();
      board.style.removeProperty("--zoom");
    };
    const measure = () => {
      for (let n = 1; n > 0.45; n -= 0.05) {
        el.style.setProperty("--fit", n.toFixed(2));
        if (sheet.offsetHeight <= STAGE.h && sheet.scrollWidth <= STAGE.w) break;
      }
      const pad = getComputedStyle(board);
      const w = board.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight);
      const h = board.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom) - (tip ? tip.offsetHeight + parseFloat(getComputedStyle(tip).marginTop) : 0);
      if (w <= 0 || h <= 0) return;
      let [right, bottom] = [40, 40];
      for (const b of el.querySelectorAll<HTMLElement>("[data-item]:not(.is-ghost)")) {
        right = Math.max(right, b.offsetLeft + b.offsetWidth);
        bottom = Math.max(bottom, b.offsetTop + b.offsetHeight);
      }
      const whole = Math.min(w / STAGE.w, h / STAGE.h, 1.3);
      // Layar sempit: bagian kanvas yang kosong tidak ikut dihitung, supaya hurufnya sebesar mungkin
      const wide = whole >= 0.8;
      const s = wide ? whole : Math.min(w / (right + 4), h / (bottom + 4), 1);
      el.style.setProperty("--s", s.toFixed(4));
      el.parentElement!.style.width = `${Math.min(w, STAGE.w * s)}px`;
      el.parentElement!.style.height = `${(wide ? STAGE.h : bottom + 4) * s}px`;
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(board);
    void document.fonts?.ready.then(fit);
    return () => watch.disconnect();
  }, [on, draft]);
  return stage;
}

export function BoardStage({ stage, points, edit, children }: { stage: RefObject<HTMLDivElement | null>; points: VideoCaption[]; edit?: BoardEdit; children: ReactNode }) {
  const drag = useRef<{ el: HTMLElement; id: number; size: boolean; px: number; py: number; x: number; y: number; w: number; h: number; at: [number, number]; moved: boolean; typed: boolean } | null>(null);
  const lineX = useRef<HTMLElement>(null);
  const lineY = useRef<HTMLElement>(null);
  const [stroke, setStroke] = useState<number[] | null>(null);

  const scale = () => (stage.current?.getBoundingClientRect().width ?? STAGE.w) / STAGE.w;
  const target = (el: HTMLElement): BoardTarget => {
    const v = el.dataset.item!;
    return v.startsWith("@") ? (v.slice(1) as BoardLabel) : points[Number(v)];
  };
  /** Simpan tempat baru. Tulisan yang baru dilepas dari susunan mempertahankan besar hurufnya. */
  const drop = (el: HTMLElement, x: number, y: number) => {
    const c = target(el);
    const own = typeof c === "string" ? null : c;
    const look: Partial<BoardLook> = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    if (own?.look?.x == null && !(own?.art && own.art.kind !== "label")) look.size = Math.min(4, Math.max(0.4, Math.round((parseFloat(getComputedStyle(el).fontSize) / LETTER) * 100) / 100));
    const [w, h] = [el.offsetWidth, el.offsetHeight];
    edit!.onLook(c, look, follow(own, [el.offsetLeft, el.offsetTop, w, h], [x, y, w, h]));
  };
  /** Gambar atau tulisan bebas muncul bersama tulisan terdekatnya, kecuali detiknya sudah diatur sendiri. */
  const follow = (c: VideoCaption | null, from: number[], to: number[]) => {
    const at = ([x, y, w, h]: number[]) => nearest(stage.current, x + w / 2, y + h / 2);
    return c?.role === "art" && c.art?.kind !== "label" && at(from) === c.start ? (at(to) ?? undefined) : undefined;
  };

  /** Tepi kiri, atas, dan bawah ditarik ke tepi tulisan lain yang hampir sejajar, supaya papan tetap rapi. */
  const snap = (d: NonNullable<typeof drag.current>, x: number, y: number): [number, number] => {
    let [gx, gy]: (number | null)[] = [null, null];
    let [bx, by] = [5, 5];
    for (const o of stage.current!.querySelectorAll<HTMLElement>("[data-item]:not(.is-ghost)")) {
      if (o === d.el || o.contains(d.el)) continue;
      const near1 = Math.abs(o.offsetLeft - x);
      if (near1 < bx) [bx, gx] = [near1, o.offsetLeft];
      const middle = o.offsetTop + o.offsetHeight / 2 - d.h / 2;
      if (Math.abs(middle - y) < by) [by, gy] = [Math.abs(middle - y), middle];
    }
    const show = (el: HTMLElement | null, v: number | null, prop: "left" | "top") => {
      if (!el) return;
      el.style.display = v === null ? "none" : "block";
      if (v !== null) el.style[prop] = `${v}px`;
    };
    show(lineX.current, gx, "left");
    show(lineY.current, gy === null ? null : gy + d.h / 2, "top");
    return [gx ?? x, gy ?? y];
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!edit || e.button) return;
    const hit = e.target as Element;
    if (edit.pen) {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      return setStroke(point(e));
    }
    const size = !!hit.closest("[data-size]");
    const grip = !!hit.closest("[data-grip]");
    if (hit.closest("textarea")) return;
    const el = hit.closest<HTMLElement>("[data-item]");
    if (!el) return edit.onSelect(null);
    const c = target(el);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { el, id: e.pointerId, size, px: e.clientX, py: e.clientY, x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, at: [el.offsetLeft, el.offsetTop], moved: false, typed: !grip && !size && c === edit.selected };
  };
  const point = (e: PointerEvent<HTMLDivElement>) => {
    const r = stage.current!.getBoundingClientRect();
    const s = scale();
    return [Math.round(clamp((e.clientX - r.left) / s, STAGE.w) * 10) / 10, Math.round(clamp((e.clientY - r.top) / s, STAGE.h) * 10) / 10];
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (stroke) return setStroke([...stroke, ...point(e)]);
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const s = scale();
    const [dx, dy] = [(e.clientX - d.px) / s, (e.clientY - d.py) / s];
    if (!d.moved && Math.hypot(e.clientX - d.px, e.clientY - d.py) < 4) return;
    d.moved = true;
    if (d.size) {
      d.at = resized(d, dx, dy);
      d.el.style.width = `${d.at[0]}px`;
      d.el.style.height = `${d.at[1]}px`;
      return;
    }
    d.at = snap(d, clamp(d.x + dx, STAGE.w - d.w), clamp(d.y + dy, STAGE.h - d.h));
    d.at = [clamp(d.at[0], STAGE.w - d.w), clamp(d.at[1], STAGE.h - d.h)];
    d.el.classList.add("is-dragged");
    d.el.style.translate = `${d.at[0] - d.x}px ${d.at[1] - d.y}px`;
  };
  const resized = (d: NonNullable<typeof drag.current>, dx: number, dy: number): [number, number] => {
    const c = target(d.el) as VideoCaption;
    const a = (-(c.art?.turn ?? 0) * Math.PI) / 180;
    return [Math.max(10, Math.min(STAGE.w - d.x, d.w + dx * Math.cos(a) - dy * Math.sin(a))), Math.max(8, Math.min(STAGE.h - d.y, d.h + dx * Math.sin(a) + dy * Math.cos(a)))];
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (stroke) {
      setStroke(null);
      if (e.type === "pointerup") edit?.onStroke(stroke, stage.current);
      return;
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !edit) return;
    drag.current = null;
    for (const l of [lineX.current, lineY.current]) if (l) l.style.display = "none";
    d.el.classList.remove("is-dragged");
    d.el.style.translate = "";
    if (e.type !== "pointerup") {
      if (d.size) [d.el.style.width, d.el.style.height] = [`${d.w}px`, `${d.h}px`];
      return;
    }
    const c = target(d.el);
    if (!d.moved) {
      // Klik pertama pada tulisan langsung bisa mengetik, sama seperti sebelumnya. Di layar sentuh juga
      return edit.onSelect(c, !d.size && typeof c !== "string" && !c.art);
    }
    if (d.size) return edit.onArt(c as VideoCaption, { w: Math.round(d.at[0]), h: Math.round(d.at[1]) }, follow(c as VideoCaption, [d.x, d.y, d.w, d.h], [d.x, d.y, ...d.at]));
    drop(d.el, ...d.at);
  };
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const hit = e.target as HTMLElement;
    if (!edit || hit.tagName === "TEXTAREA") return;
    const el = hit.closest<HTMLElement>("[data-item]");
    if (!el) return;
    const c = target(el);
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      return edit.onSelect(c, typeof c !== "string" && !c.art);
    }
    if (e.key === "Escape") return edit.onSelect(null);
    const step = e.shiftKey ? 10 : 2;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!by) return;
    e.preventDefault();
    drop(el, clamp(el.offsetLeft + by[0], STAGE.w - el.offsetWidth), clamp(el.offsetTop + by[1], STAGE.h - el.offsetHeight));
  };

  return (
    <div className="exb-frame">
      <div ref={stage} className={`exb-stage${edit?.pen ? " is-pen" : ""}`} data-testid="exb-stage" {...(edit ? { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onKeyDown: keys } : {})}>
        {children}
        {edit && (
          <>
            <i ref={lineX} className="exb-guide is-x" />
            <i ref={lineY} className="exb-guide is-y" />
          </>
        )}
        {edit?.pen && (
          <svg className="exb-pen" viewBox={`0 0 ${STAGE.w} ${STAGE.h}`} data-testid="exb-pen" aria-hidden>
            {stroke && <path d={strokePath(stroke)} style={{ stroke: `var(--chalk-${edit.pen})` }} />}
          </svg>
        )}
      </div>
    </div>
  );
}

/** Pegangan untuk menggeser tulisan yang sedang dipilih. Panah di papan ketik juga bisa. */
export const Grip = ({ edit }: { edit: BoardEdit }) => (
  <button type="button" className="exb-grip" data-grip aria-label={edit.words.move} title={edit.words.move} data-testid="exb-grip">
    <Move aria-hidden />
  </button>
);

/** flow = gambar yang masih mengikuti susunan papan, di samping judul. */
export function ArtItem({ c, id, on, edit, flow }: { c: VideoCaption; id: string; on: boolean; edit?: BoardEdit; flow?: boolean }) {
  const art = c.art!;
  const picked = !!edit && edit.selected === c;
  const d = artPath(art);
  return (
    <span
      className={`exb-art exb-show${on ? " is-on" : ""}${picked ? " is-picked" : ""}${flow ? " is-flow" : ""}`}
      style={{ ...(flow ? {} : { left: c.look?.x ?? 0, top: c.look?.y ?? 0 }), width: art.w, height: art.h, color: `var(--chalk-${c.look?.color ?? "yellow"})` }}
      data-item={id}
      data-kind={art.kind}
      aria-hidden={edit ? undefined : true}
      {...(edit ? { role: "button", tabIndex: 0, "aria-label": edit.words.move } : {})}
      data-testid="exb-art"
    >
      <svg viewBox={`0 0 ${art.w} ${art.h}`} preserveAspectRatio="none" style={{ rotate: art.turn ? `${art.turn}deg` : undefined }}>
        <path d={d} />
        {/* Garisnya mudah disentuh, tetapi tulisan di dalam lingkaran atau kotak tetap bisa diklik */}
        {edit && (art.w < 60 && art.h < 60 ? <rect className="exb-hit" width={art.w} height={art.h} /> : <path className="exb-hit" d={d} />)}
      </svg>
      {picked && (
        <button type="button" className="exb-size" data-size aria-label={edit.words.resize} title={edit.words.resize} data-testid="exb-size">
          <Maximize2 aria-hidden />
        </button>
      )}
    </span>
  );
}
