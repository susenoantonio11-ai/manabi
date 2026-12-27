"use client";

/**
 * Ubah papan langsung di tempatnya saat meninjau hasil pencocokan suara dan tulisan (docs/88): tulisan, tempat, warna, simbol, dan
 * sketsa tangan (docs/98). Khusus admin di Add Material.
 *
 * Kalimat yang diucapkan tidak pernah ikut berubah: begitu tulisannya diedit, papan memakai catatan sendiri di detik yang sama,
 * sedangkan ucapannya tetap tersimpan untuk teks ucapan (CC) dan pemeriksaan kecocokan.
 */
import { useState, type ReactNode, type RefObject } from "react";
import { ArrowDown, ArrowUp, Check, Clock, Loader2, Minus, Pencil, PenLine, Play, Plus, RotateCcw, RotateCw, Save, Shapes, Trash2, Type, Undo2, X } from "lucide-react";
import { STAGE, addStroke, artPath, moveMarks, paint, sizeOf } from "@/components/class/board-art";
import type { VideoControl } from "@/components/class/explainer-video-player";
import { nearest, type BoardEdit, type BoardTarget } from "@/components/class/board-stage";
import { CHALKS, POINT_ROLES, SHAPES, SKETCHES, parseTime, timeText, type BoardArt, type BoardLook, type Chalk, type VideoCaption } from "@/lib/explainer-videos";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
type Role = (typeof POINT_ROLES)[number];
/** Urutan pilihan sama dengan urutan di papan dari atas ke bawah. */
const PLACES: Role[] = ["meaning", "text", "when", "form", "group", "change", "example", "quiz", "key", "points", "summary", "art"];
const PLAIN: BoardLook = { x: null, y: null, size: 1, color: null, marks: [] };
const isPlain = (l: BoardLook | null) => !l || (l.x === null && l.size === 1 && !l.color && !l.marks.length);
/** Kosong dan tidak perlu disimpan: tulisan tanpa huruf, atau judul yang tempat dan warnanya sudah kembali seperti semula. */
const blank = (c: VideoCaption) => c.note && (c.art ? c.art.kind === "label" && isPlain(c.look) : !c.text.trim());
const DEFAULT: Record<string, Chalk> = { title: "yellow", use: "blue", when: "green", form: "yellow", example: "pink", quiz: "orange", points: "yellow", summary: "yellow" };

/** Kotak waktu. Isinya baru dipakai setelah selesai diketik, supaya papan tidak melompat saat mengetik. */
export function TimeField({ value, label, onChange }: { value: number; label: string; onChange: (t: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    const t = text === null ? null : parseTime(text);
    if (t !== null) onChange(t);
    setText(null);
  };
  return <input className="exv-time" inputMode="decimal" value={text ?? timeText(value)} aria-label={label} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} />;
}

export function BoardEditor({
  captions,
  onCaptions,
  open,
  onOpen,
  control,
  dirty,
  busy,
  live,
  onSave,
  onUndo,
  vx,
  timeless = false,
  children,
}: {
  captions: VideoCaption[];
  onCaptions: (c: VideoCaption[]) => void;
  /** null = tidak mengedit, angka = kalimat yang dipilih. */
  open: number | "open" | null;
  onOpen: (w: number | "open" | null) => void;
  control: RefObject<VideoControl | null>;
  dirty: boolean;
  busy: string | null;
  live: boolean;
  onSave: () => void;
  onUndo: () => void;
  vx: Tx;
  /** Papan tanpa video (docs/149): tidak ada detik yang perlu diatur. */
  timeless?: boolean;
  children: (edit: BoardEdit | undefined, tools: ReactNode) => ReactNode;
}) {
  const wx: Tx = (key, vars) => vx(`boardEdit.${key}`, vars);
  const [typing, setTyping] = useState(false);
  const [pen, setPen] = useState(false);
  const [penColor, setPenColor] = useState<Chalk>("yellow");
  const [shapes, setShapes] = useState(false);
  /** Keadaan sebelum tiap langkah. Mengetik di satu tulisan dihitung satu langkah. */
  const [past, setPast] = useState<{ was: VideoCaption[]; key: string | null }[]>([]);
  if (open === null)
    return (
      <>
        <div className="exw-head">
          <button type="button" className="dk-btn" onClick={() => onOpen("open")} disabled={!!busy} data-testid="exw-open">
            <PenLine className="size-4" aria-hidden /> {wx("open")}
          </button>
          <p className="mam-hint">{wx("intro")}</p>
        </div>
        {children(undefined, null)}
      </>
    );

  const at = typeof open === "number" ? open : -1;
  const now = captions[at];
  const put = (next: VideoCaption[], key: string | null = null) => {
    if (!key || past.at(-1)?.key !== key) setPast([...past.slice(-49), { was: captions, key }]);
    onCaptions(next);
  };
  const back = () => {
    const last = past.at(-1);
    if (!last) return;
    setPast(past.slice(0, -1));
    onCaptions(last.was);
    onOpen("open");
  };
  const fresh = (p: Partial<VideoCaption>): VideoCaption => ({ start: 0, end: 0.5, text: "", tokens: [], big: false, note: true, role: "art", n: null, ai: null, look: null, art: null, ...p });
  /** Judul atau nama bagian yang belum pernah diatur mendapat catatannya sendiri. */
  const own = (all: VideoCaption[], c: BoardTarget): [VideoCaption[], number] => {
    if (typeof c !== "string") return [all, all.indexOf(c)];
    const i = all.findIndex((y) => y.art?.kind === "label" && y.art.of === c);
    return i >= 0 ? [all, i] : [[...all, fresh({ look: PLAIN, art: { kind: "label", of: c, w: 0, h: 0, turn: 0, strokes: [] } })], all.length];
  };
  /** Yang kosong tidak ditinggalkan di papan. Hanya catatan yang bisa kosong, karena ucapan tidak pernah diedit di sini. */
  const select = (c: BoardTarget | null, type = false) => {
    const kept = captions.filter((y) => !blank(y) || y === c);
    const [all, i] = c ? own(kept, c) : [kept, -1];
    if (all.length !== captions.length || all !== kept) onCaptions(all);
    setTyping(type);
    onOpen(c ? i : "open");
  };
  /** Ubah poin yang dipilih. Isi dan waktu ucapan tetap, papan memakai catatan baru di tempat yang sama. */
  const change = (p: Partial<VideoCaption>, key: string | null = null) => {
    if (now.note || !("text" in p || "start" in p)) return put(captions.map((c, i) => (i === at ? { ...c, ...p } : c)), key);
    put([...captions.map((c, i) => (i === at ? { ...c, role: null, n: null, look: null } : c)), { ...now, end: now.start + 0.5, note: true, big: false, ...p }], key && `text-${captions.length}`);
    onOpen(captions.length);
  };
  const look = (p: Partial<BoardLook>) => change({ look: { ...PLAIN, ...now.look, ...p } });
  const lookOf = (target: BoardTarget, p: Partial<BoardLook>, start?: number) => {
    const [all, i] = own(captions, target);
    put(all.map((c, k) => (k === i ? { ...c, look: { ...PLAIN, ...c.look, ...p }, ...(start === undefined ? {} : { start, end: start + 0.5 }) } : c)));
    setTyping(false);
    onOpen(i);
  };
  const paintNow = (color: Chalk) => {
    if (!now) return;
    const box = document.activeElement;
    const [a, b] = box instanceof HTMLTextAreaElement ? [box.selectionStart, box.selectionEnd] : [0, 0];
    if (typing && b > a && b - a < now.text.length) return look({ marks: paint(now.look?.marks ?? [], a, b, color) });
    look({ color: color === (now.art ? (DEFAULT[now.art.of ?? ""] ?? null) : null) ? null : color, marks: [] });
  };
  const resize = (by: number) => {
    if (now.art && now.art.kind !== "label") {
      const { w, h } = now.art;
      const k = Math.min(by, (STAGE.w - (now.look?.x ?? 0)) / w, (STAGE.h - (now.look?.y ?? 0)) / h);
      return change({ art: { ...now.art, w: Math.max(10, Math.round(w * k)), h: Math.max(6, Math.round(h * k)) } });
    }
    look({ size: Math.min(4, Math.max(0.4, Math.round((now.look?.size ?? 1) * by * 100) / 100)) });
  };
  const when = () => Math.round((control.current?.time() ?? 0) * 10) / 10;
  const insert = (c: VideoCaption, type = false) => {
    const kept = captions.filter((y) => !blank(y));
    put([...kept, c]);
    setTyping(type);
    onOpen(kept.length);
  };
  /** Gambar baru muncul bersama tulisan yang terdekat dengannya. */
  const shape = (kind: (typeof SHAPES)[number] | (typeof SKETCHES)[number], from: HTMLElement) => {
    const [w, h] = sizeOf(kind);
    const x = Math.round((STAGE.w - w) / 2 + (captions.length % 5) * 14);
    const y = Math.round((STAGE.h - h) / 2 + (captions.length % 5) * 10);
    const start = nearest(from.closest(".exp")?.querySelector<HTMLElement>(".exb-stage") ?? null, x + w / 2, y + h / 2) ?? when();
    setShapes(false);
    setPen(false);
    insert(fresh({ start, end: start + 0.5, look: { ...PLAIN, x, y, color: penColor }, art: { kind, of: null, w, h, turn: 0, strokes: [] } }));
  };
  const stroke = (raw: number[], stage: HTMLElement | null) => {
    // Goresan dengan warna yang sama menjadi satu sketsa, supaya bisa digeser bersama
    const old = now?.art?.kind === "pen" && now.look?.x != null && now.look.color === penColor && !now.art.turn && now.art.strokes.length < 80 ? { art: now.art, look: now.look } : null;
    const { art, x, y } = addStroke(old, raw);
    const next = { art, look: { ...PLAIN, x, y, color: penColor } };
    const start = nearest(stage, x + art.w / 2, y + art.h / 2) ?? when();
    if (old) return change(next);
    insert(fresh({ start, end: start + 0.5, ...next }));
  };
  const place = (role: Role | null) => captions.filter((c) => c.role === role).sort((a, b) => (a.n ?? 9999) - (b.n ?? 9999) || a.start - b.start);
  // Kelompok dan perubahan kata satu tabel, jadi urutannya dihitung bersama
  const list = now && now.role !== "art" ? (now.role === "group" || now.role === "change" ? [...place("group"), ...place("change")].sort((a, b) => (a.n ?? 9999) - (b.n ?? 9999) || a.start - b.start) : place(now.role)) : [];
  const spot = now ? list.indexOf(now) : -1;
  const move = (step: 1 | -1) => {
    const order = [...list];
    [order[spot], order[spot + step]] = [order[spot + step], order[spot]];
    // Nomor baris yang ada dipakai lagi bila lengkap, supaya urutannya terhadap berkas materi tidak kacau
    const ns = list.map((c) => c.n);
    const full = ns.every((n) => n !== null) && new Set(ns).size === ns.length;
    put(captions.map((c) => (order.includes(c) ? { ...c, n: full ? ns[order.indexOf(c)] : order.indexOf(c) } : c)));
  };
  const remove = () => {
    put(now.note ? captions.filter((_, i) => i !== at) : captions.map((c, i) => (i === at ? { ...c, role: null, n: null, look: null } : c)));
    onOpen("open");
  };
  /** Tulisan baru langsung bebas digeser, jadi tidak mendorong tulisan lain. */
  const add = () => {
    const start = when();
    setPen(false);
    const n = captions.filter((c) => c.role === "art" && !c.art).length;
    insert(fresh({ start, end: start + 0.5, look: { ...PLAIN, x: 40 + (n % 6) * 24, y: STAGE.h - 48 - (n % 6) * 12 } }), true);
  };

  const label = now?.art?.kind === "label";
  const drawing = !!now?.art && !label;
  const color: Chalk = now ? (now.look?.color ?? (now.art ? (DEFAULT[now.art.of ?? ""] ?? "yellow") : "white")) : penColor;
  const hold = (e: { preventDefault: () => void }) => e.preventDefault(); // sorotan huruf di kotak tulis tidak hilang saat warnanya dipilih
  const icon = (name: string, node: ReactNode, onClick: () => void, off = false) => (
    <button type="button" className="mam-icon-btn" onPointerDown={hold} onMouseDown={hold} onClick={onClick} disabled={off} aria-label={wx(name)} title={wx(name)} data-testid={`exw-${name}`}>
      {node}
    </button>
  );

  return children(
    {
      selected: now ?? null,
      typing,
      words: { text: wx("label"), move: wx("move"), resize: wx("resize") },
      onSelect: select,
      onText: (text) => change({ text, tokens: [], ...(now.look ? { look: { ...now.look, marks: moveMarks(now.look.marks, now.text, text) } } : {}) }, `text-${at}`),
      onLook: lookOf,
      onArt: (c, art, start) => put(captions.map((y) => (y === c ? { ...y, art: { ...y.art!, ...art }, ...(start === undefined ? {} : { start, end: start + 0.5 }) } : y))),
      pen: pen ? penColor : null,
      onStroke: stroke,
    },
    <div className="exw" data-testid="exw-tools">
      <div className="exw-bar" role="toolbar" aria-label={wx("tools")}>
        <button type="button" className="mam-btn" onClick={add} data-testid="exw-add">
          <Type className="size-4" aria-hidden /> {wx("add")}
        </button>
        <button type="button" className={`mam-btn${shapes ? " is-on" : ""}`} aria-expanded={shapes} onClick={() => setShapes(!shapes)} data-testid="exw-shapes">
          <Shapes className="size-4" aria-hidden /> {wx("symbol")}
        </button>
        <button
          type="button"
          className={`mam-btn${pen ? " is-on" : ""}`}
          aria-pressed={pen}
          onClick={() => {
            if (!pen) select(null);
            setPen(!pen);
          }}
          data-testid="exw-pen"
        >
          <Pencil className="size-4" aria-hidden /> {wx(pen ? "penOff" : "pen")}
        </button>
        <div className="exw-colors" role="group" aria-label={wx("color")}>
          {CHALKS.map((c) => (
            <button
              key={c}
              type="button"
              onPointerDown={hold}
              onMouseDown={hold}
              onClick={() => {
                if (pen || !now || drawing) setPenColor(c);
                if (now && !pen) paintNow(c);
              }}
              aria-pressed={(pen ? penColor : color) === c}
              aria-label={wx(`colors.${c}`)}
              title={wx(`colors.${c}`)}
              style={{ background: `var(--chalk-${c})` }}
              data-testid={`exw-color-${c}`}
            />
          ))}
        </div>
        {icon("back", <Undo2 className="size-4" aria-hidden />, back, !past.length)}
      </div>
      {shapes && (
        <div className="exw-shapes" role="group" aria-label={wx("symbol")}>
          {[...SHAPES, ...SKETCHES].map((kind) => (
            <button key={kind} type="button" onClick={(e) => shape(kind, e.currentTarget)} aria-label={wx(`shapes.${kind}`)} title={wx(`shapes.${kind}`)} data-testid={`exw-shape-${kind}`}>
              <svg viewBox="-4 -4 40 32" aria-hidden>
                <path d={artPath({ kind, of: null, w: 32, h: 24, turn: 0, strokes: [] } satisfies BoardArt)} />
              </svg>
            </button>
          ))}
        </div>
      )}
      {now && !pen ? (
        <div className="exw-row" role="group" aria-label={wx("label")}>
          <div className="exw-move">
            {icon("smaller", <Minus className="size-4" aria-hidden />, () => resize(1 / 1.12))}
            {icon("bigger", <Plus className="size-4" aria-hidden />, () => resize(1.12))}
            {drawing && icon("turn", <RotateCw className="size-4" aria-hidden />, () => change({ art: { ...now.art!, turn: (now.art!.turn + 15) % 360 } }))}
            {list.length > 1 && now.look?.x == null && icon("up", <ArrowUp className="size-4" aria-hidden />, () => move(-1), spot < 1)}
            {list.length > 1 && now.look?.x == null && icon("down", <ArrowDown className="size-4" aria-hidden />, () => move(1), spot < 0 || spot >= list.length - 1)}
            {!drawing && now.look && !isPlain(now.look) && (now.role !== "art" || label) && icon("reset", <RotateCcw className="size-4" aria-hidden />, () => look(PLAIN))}
            {!label && (
              <button type="button" className="mam-btn" onClick={remove} data-testid="exw-remove">
                <Trash2 className="size-4" aria-hidden /> {wx("remove")}
              </button>
            )}
          </div>
          {!now.art && (
            <label className="exw-field">
              <span>{wx("place")}</span>
              <select value={now.role ?? "text"} onChange={(e) => change({ role: e.target.value as Role, n: null, look: e.target.value === "art" ? { ...PLAIN, ...now.look, x: now.look?.x ?? 40, y: now.look?.y ?? STAGE.h - 48 } : { ...PLAIN, ...now.look, x: null, y: null, size: 1 } })} data-testid="exw-place">
                {PLACES.map((r) => (
                  <option key={r} value={r}>
                    {wx(`places.${r}`)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!label && !timeless && (
            <div className="exw-field">
              <span>{wx("when")}</span>
              <div className="exw-when">
                <TimeField value={now.start} label={wx("when")} onChange={(start) => change({ start, end: start + 0.5 })} />
                <button type="button" className="mam-btn" onClick={() => control.current?.play(now.start, now.start + 4)} data-testid="exw-hear">
                  <Play className="size-4" aria-hidden /> {wx("hear")}
                </button>
                <button type="button" className="mam-btn" onClick={() => change({ start: when(), end: when() + 0.5 })}>
                  <Clock className="size-4" aria-hidden /> {vx("useNow")}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="mam-hint">{wx(pen ? "penHint" : "pick")}</p>
      )}
      <div className="exs-actions">
        <button
          type="button"
          className="dk-btn"
          onClick={() => {
            setPast([]);
            setPen(false);
            onSave();
          }}
          disabled={!dirty || !!busy}
          data-testid="exw-save"
        >
          {busy === "save" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} {wx(live ? "saveLive" : "save")}
        </button>
        <button
          type="button"
          className="mam-btn"
          onClick={() => {
            setPast([]);
            onUndo();
          }}
          disabled={!dirty || !!busy}
        >
          <X className="size-4" aria-hidden /> {wx("cancelAll")}
        </button>
        <button
          type="button"
          className="mam-btn"
          onClick={() => {
            setPen(false);
            select(null);
            onOpen(null);
          }}
          data-testid="exw-close"
        >
          <Check className="size-4" aria-hidden /> {wx("close")}
        </button>
      </div>
      {!timeless && <p className="mam-hint">{wx("note")}</p>}
    </div>,
  );
}
