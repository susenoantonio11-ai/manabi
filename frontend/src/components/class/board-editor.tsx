"use client";

/**
 * Ubah tulisan langsung di papan tulis saat meninjau hasil pencocokan suara dan tulisan (docs/88). Khusus admin di Add Material.
 *
 * Kalimat yang diucapkan tidak pernah ikut berubah: begitu tulisannya diedit, papan memakai catatan sendiri di detik yang sama,
 * sedangkan ucapannya tetap tersimpan untuk teks ucapan (CC) dan pemeriksaan kecocokan.
 */
import { useState, type ReactNode, type RefObject } from "react";
import { ArrowDown, ArrowUp, Check, Clock, Loader2, PenLine, Play, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import type { VideoControl } from "@/components/class/explainer-video-player";
import type { BoardEdit } from "@/components/class/video-board";
import { POINT_ROLES, parseTime, timeText, type VideoCaption } from "@/lib/explainer-videos";

type Tx = (key: string, vars?: Record<string, string | number>) => string;
type Role = (typeof POINT_ROLES)[number];
/** Urutan pilihan sama dengan urutan di papan dari atas ke bawah. */
const PLACES: Role[] = ["meaning", "text", "form", "group", "change", "example", "points", "summary"];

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
  tx,
  vx,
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
  tx: Tx;
  vx: Tx;
  children: (edit: BoardEdit | undefined, tools: ReactNode) => ReactNode;
}) {
  const wx: Tx = (key, vars) => vx(`boardEdit.${key}`, vars);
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
  /** Tulisan kosong tidak ditinggalkan di papan. Hanya catatan yang bisa kosong, karena ucapan tidak pernah diedit di sini. */
  const select = (c: VideoCaption | null) => {
    const kept = captions.filter((y) => !y.note || y.text.trim() || y === c);
    if (kept.length !== captions.length) onCaptions(kept);
    onOpen(c ? kept.indexOf(c) : "open");
  };
  /** Ubah poin yang dipilih. Isi dan waktu ucapan tetap, papan memakai catatan baru di tempat yang sama. */
  const change = (p: Partial<VideoCaption>) => {
    if (now.note || !("text" in p || "start" in p)) return onCaptions(captions.map((c, i) => (i === at ? { ...c, ...p } : c)));
    onCaptions([...captions.map((c, i) => (i === at ? { ...c, role: null, n: null } : c)), { ...now, end: now.start + 0.5, note: true, big: false, ...p }]);
    onOpen(captions.length);
  };
  const place = (role: Role | null) => captions.filter((c) => c.role === role).sort((a, b) => (a.n ?? 9999) - (b.n ?? 9999) || a.start - b.start);
  // Kelompok dan perubahan kata satu tabel, jadi urutannya dihitung bersama
  const list = now ? (now.role === "group" || now.role === "change" ? [...place("group"), ...place("change")].sort((a, b) => (a.n ?? 9999) - (b.n ?? 9999) || a.start - b.start) : place(now.role)) : [];
  const spot = now ? list.indexOf(now) : -1;
  const move = (step: 1 | -1) => {
    const order = [...list];
    [order[spot], order[spot + step]] = [order[spot + step], order[spot]];
    // Nomor baris yang ada dipakai lagi bila lengkap, supaya urutannya terhadap berkas materi tidak kacau
    const ns = list.map((c) => c.n);
    const full = ns.every((n) => n !== null) && new Set(ns).size === ns.length;
    onCaptions(captions.map((c) => (order.includes(c) ? { ...c, n: full ? ns[order.indexOf(c)] : order.indexOf(c) } : c)));
  };
  const remove = () => {
    onCaptions(now.note ? captions.filter((_, i) => i !== at) : captions.map((c, i) => (i === at ? { ...c, role: null, n: null } : c)));
    onOpen("open");
  };
  const add = () => {
    const start = Math.round((control.current?.time() ?? 0) * 10) / 10;
    const kept = captions.filter((c) => !c.note || c.text.trim());
    onCaptions([...kept, { start, end: start + 0.5, text: "", tokens: [], big: false, note: true, role: now?.role ?? "text", n: null, ai: null }]);
    onOpen(kept.length);
  };

  return children(
    { selected: now ?? null, label: wx("label"), onSelect: select, onText: (text) => change({ text, tokens: [] }) },
    <div className="exw" data-testid="exw-tools">
      {now ? (
        <div className="exw-row" role="group" aria-label={wx("label")}>
          <label className="exw-field">
            <span>{wx("place")}</span>
            <select value={now.role ?? "text"} onChange={(e) => change({ role: e.target.value as Role, n: null })} data-testid="exw-place">
              {PLACES.map((r) => (
                <option key={r} value={r}>
                  {wx(`places.${r}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="exw-field">
            <span>{wx("when")}</span>
            <div className="exw-when">
              <TimeField value={now.start} label={wx("when")} onChange={(start) => change({ start, end: start + 0.5 })} />
              <button type="button" className="mam-btn" onClick={() => control.current?.play(now.start, now.start + 4)} data-testid="exw-hear">
                <Play className="size-4" aria-hidden /> {wx("hear")}
              </button>
              <button
                type="button"
                className="mam-btn"
                onClick={() => {
                  const start = Math.round((control.current?.time() ?? 0) * 10) / 10;
                  change({ start, end: start + 0.5 });
                }}
              >
                <Clock className="size-4" aria-hidden /> {vx("useNow")}
              </button>
            </div>
          </div>
          <div className="exw-move">
            <button type="button" className="mam-icon-btn" onClick={() => move(-1)} disabled={spot < 1} aria-label={wx("up")} title={wx("up")} data-testid="exw-up">
              <ArrowUp className="size-4" aria-hidden />
            </button>
            <button type="button" className="mam-icon-btn" onClick={() => move(1)} disabled={spot < 0 || spot >= list.length - 1} aria-label={wx("down")} title={wx("down")} data-testid="exw-down">
              <ArrowDown className="size-4" aria-hidden />
            </button>
            <button type="button" className="mam-btn" onClick={remove} data-testid="exw-remove">
              <Trash2 className="size-4" aria-hidden /> {wx("remove")}
            </button>
          </div>
        </div>
      ) : (
        <p className="mam-hint">{wx("pick")}</p>
      )}
      <div className="exs-actions">
        <button type="button" className="mam-btn" onClick={add} data-testid="exw-add">
          <Plus className="size-4" aria-hidden /> {wx("add")}
        </button>
        <button type="button" className="dk-btn" onClick={onSave} disabled={!dirty || !!busy} data-testid="exw-save">
          {busy === "save" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} {wx(live ? "saveLive" : "save")}
        </button>
        <button type="button" className="mam-btn" onClick={onUndo} disabled={!dirty || !!busy}>
          <RotateCcw className="size-4" aria-hidden /> {tx("undo")}
        </button>
        <button
          type="button"
          className="mam-btn"
          onClick={() => {
            select(null);
            onOpen(null);
          }}
          data-testid="exw-close"
        >
          <Check className="size-4" aria-hidden /> {wx("close")}
        </button>
      </div>
      <p className="mam-hint">{wx("note")}</p>
    </div>,
  );
}
