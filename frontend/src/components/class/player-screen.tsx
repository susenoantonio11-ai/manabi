"use client";

/**
 * Layar pemutar Pembahasan di Smart Classroom (docs/149): papannya memenuhi ruang, dan semua tombolnya berada DI DALAM layar.
 * Tombolnya hilang selama Sensei berbicara, lalu muncul lagi saat kursor digerakkan, layar diketuk, tombol ditekan lewat keyboard,
 * atau videonya dijeda. Dipakai bersama oleh video Sensei dan papan bersuara. Tinjauan di Tambah Materi memakai dinding layar yang sama (solo).
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { setWall } from "@/components/class/room-wall";
import { Captions, CaptionsOff, Check, ChevronDown, ChevronRight, Maximize, Minimize, Pause, PenLine, Play, RotateCcw, Settings, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { BoardZoom, useBoardZoom } from "@/components/class/board-zoom";
import { CLASSROOM_TEXT } from "@/components/class/classroom-text";
import { useFullView } from "@/components/exam/full-view";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;
/** Lama tombol tetap tampil setelah gerakan terakhir. */
const HIDE_MS = 2500;
const WIDE = "(min-width: 1024px)";
const watchWide = (cb: () => void) => {
  const m = window.matchMedia(WIDE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
/** Bagian video di panel Alur dinding layar (docs/221). */
export type WallView = { live: boolean; parts: { name: string; on: boolean; done: boolean; go: () => void }[] };

export type MenuOption = { id: string; label: string; lang?: string; on: boolean; off?: boolean; testId?: string; pick: () => void };
/** Satu baris di menu roda gigi. Pilihannya terbuka di bawah baris itu. */
export type MenuRow = { id: string; label: string; icon: ReactNode; options: MenuOption[] };

export type PlayerButtons = {
  playing: boolean;
  ended: boolean;
  onPlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  prevOff: boolean;
  nextOff: boolean;
  time: ReactNode;
  mute: boolean;
  onMute: () => void;
  cc: boolean;
  onCc: () => void;
  menu: MenuRow[];
  /** Edit papan, hanya untuk akun official. */
  onEdit?: () => void;
};

function Menu({ rows: all, only, onClose }: { rows: MenuRow[]; /** Hanya baris ini, langsung terbuka dan semua pilihannya terlihat. */ only?: string; onClose: () => void }) {
  const { locale } = useI18n();
  const rows = only ? all.filter((r) => r.id === only) : all;
  const [open, setOpen] = useState<string | null>(rows[0]?.id ?? null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.(".pls-menu, .pls-gear, .pls-cc")) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose();
      box.current?.closest(".exp-screen")?.querySelector<HTMLElement>(".pls-gear")?.focus();
    };
    document.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", key, true);
    };
  }, [onClose]);
  return (
    <div className={`pls-menu mnb-scroll${only ? " is-one" : ""}`} ref={box} role="group" aria-label={CLASSROOM_TEXT[locale].settings} data-testid="explainer-menu">
      {rows.map((r) => (
        <div key={r.id}>
          <button type="button" className="pls-row" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)} data-testid={`explainer-menu-${r.id}`}>
            {r.icon}
            <span>{r.label}</span>
            <small>{r.options.find((o) => o.on)?.label}</small>
            {open === r.id ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />}
          </button>
          {open === r.id && (
            <div className="pls-options" role="radiogroup" aria-label={r.label}>
              {r.options.map((o) => (
                <button key={o.id} type="button" role="radio" aria-checked={o.on} lang={o.lang} disabled={o.off} onClick={o.pick} data-testid={o.testId}>
                  {o.label}
                  {o.on && <Check aria-hidden />}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      {!only && (
        <div className="pls-row is-zoom">
          <span>{CLASSROOM_TEXT[locale].zoom}</span>
          <BoardZoom />
        </div>
      )}
    </div>
  );
}

export function PlayerScreen({ className, buttons: b, track, caption, status, note, wall: wallView, solo, children }: { /** Di luar ruang kelas (Tambah Materi): tata letak dinding di semua lebar, tanpa tombol ruang kelas. */ solo?: boolean; /** Video Sensei seluruh badan: tombol ruang kelas masuk ke dinding layar. */ wall?: WallView; className: string; buttons: PlayerButtons; /** Garis play. */ track: ReactNode; caption: ReactNode; /** Keterangan terjemahan dan sulih suara. */ status: ReactNode; note: ReactNode; children: ReactNode }) {
  const { t, locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const full = useFullView();
  const { zoom } = useBoardZoom();
  const timer = useRef(0);
  const touch = useRef(false);
  const [awake, setAwake] = useState(false);
  const [menu, setMenu] = useState<boolean | string>(false);
  const box = useRef<HTMLDivElement>(null);
  const wide = useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => false);
  /** Tambah Materi: dinding layar dipakai selama pemutarnya sendiri cukup lebar, berapa pun lebar layarnya. */
  const [roomy, setRoomy] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!solo || !el) return;
    const o = new ResizeObserver(() => setRoomy(el.clientWidth >= 600));
    o.observe(el);
    return () => o.disconnect();
  }, [solo]);
  const wall = wallView && (solo ? roomy : wide) ? wallView : null;
  const on = !!wall;
  const tabs = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLSpanElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on || solo || !tabs.current || !end.current || !map.current || !tools.current) return;
    setWall({ tabs: tabs.current, end: end.current, map: map.current, tools: tools.current });
    return () => setWall(null);
  }, [on, solo]);
  // Ponsel dan tablet tegak: baris atas ruang kelas ikut biru dinding layar, Alur di bawah layarnya
  const bright = !!wallView;
  useEffect(() => {
    const room = box.current?.closest<HTMLElement>(".scr-room");
    if (!room || !bright) return;
    room.dataset.bright = "";
    return () => {
      delete room.dataset.bright;
    };
  }, [bright]);
  // Bagian yang sedang dibahas selalu terlihat di Alur. Hanya daftarnya yang digulung, halamannya tidak
  const part = wallView?.parts.findIndex((x) => x.on) ?? -1;
  useEffect(() => {
    const el = box.current?.parentElement?.querySelector<HTMLElement>("[data-testid=wall-flow] [aria-current]");
    const list = el?.closest<HTMLElement>("ol, nav");
    if (!el || !list) return;
    const a = el.getBoundingClientRect();
    const b = list.getBoundingClientRect();
    list.scrollBy({ top: a.top - b.top - (b.height - a.height) / 2, left: a.left - b.left - (b.width - a.width) / 2 });
  }, [part, on]);
  const shown = on || !b.playing || awake || !!menu;

  const wake = useCallback(() => {
    window.clearTimeout(timer.current);
    setAwake(true);
    timer.current = window.setTimeout(() => setAwake(false), HIDE_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Foto chat Sensei ikut hilang dan muncul bersama tombolnya
  useEffect(() => {
    const room = box.current?.closest<HTMLElement>(".scr-room");
    if (!room || (shown && !menu)) return;
    room.dataset.quiet = "";
    return () => {
      delete room.dataset.quiet;
    };
  }, [shown, menu]);

  /** Menyalakan subtitle langsung memperlihatkan 12 bahasanya, supaya siswa tahu bahasanya bisa dipilih (docs/152). */
  const captions = () => {
    setMenu(b.cc ? false : "subtitle");
    b.onCc();
  };

  const icon = (label: string, node: ReactNode, onClick: () => void, extra: { off?: boolean; pressed?: boolean; test?: string; cls?: string } = {}) => (
    <button type="button" className={extra.cls} onClick={onClick} disabled={extra.off} aria-pressed={extra.pressed} aria-label={label} title={label} data-testid={extra.test}>
      {node}
    </button>
  );
  return (
    <div className={`pls${full.on ? " is-full" : ""}`} style={{ "--zoom": zoom / 100 } as React.CSSProperties}>
      <div
        ref={box}
        className={`${className}${on ? " is-wall" : ""}${solo ? " is-solo" : ""}`}
        data-controls={shown ? "on" : "off"}
        onPointerMove={(e) => e.pointerType !== "touch" && wake()}
        onPointerDown={(e) => {
          touch.current = e.pointerType === "touch";
          if (!touch.current) wake();
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "touch") return;
          window.clearTimeout(timer.current);
          setAwake(false);
        }}
        onClick={(e) => {
          // Ponsel: ketukan di papan memunculkan atau menyembunyikan tombol
          if (!touch.current) return;
          const on = (e.target as Element).closest("button, a, [role=slider], .pls-menu");
          if (on || !shown) return wake();
          window.clearTimeout(timer.current);
          setAwake(false);
        }}
        onKeyDown={wake}
        onFocus={wake}
        data-testid="explainer-screen"
      >
        {children}
        {wall && (
          <>
            <div className="wal-top">
              <div ref={tabs} className="wal-tabs" />
              <b className="wal-live" data-on={wall.live} data-testid="wall-live">
                LIVE
              </b>
              <div ref={end} className="wal-end" />
            </div>
            <nav className="wal-left" aria-label={T.flow} data-testid="wall-flow">
              <div className="wal-pick">
                <b>{T.flow}</b>
                <span ref={map} />
              </div>
              <ol className="mnb-scroll" lang="ja">
                {wall.parts.map((p, i) => (
                  <li key={i}>
                    <button type="button" aria-current={p.on ? "step" : undefined} data-done={p.done || undefined} onClick={p.go} data-testid={`wall-part-${i + 1}`}>
                      {p.name}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          </>
        )}
        {caption}
        <div className="pls-bar" data-testid="explainer-controls">
          {track}
          <div className="pls-line">
            {icon(t(k("explainer.prev")), <SkipBack aria-hidden />, b.onPrev, { off: b.prevOff, test: "explainer-prev" })}
            {icon(
              b.playing ? t(k("explainer.pause")) : b.ended ? t(k("explainer.replay")) : t(k("explainer.play")),
              b.playing ? <Pause className="is-solid" aria-hidden /> : b.ended ? <RotateCcw aria-hidden /> : <Play className="is-solid" aria-hidden />,
              b.onPlay,
              { test: "explainer-play" },
            )}
            {icon(t(k("explainer.next")), <SkipForward aria-hidden />, b.onNext, { off: b.nextOff, test: "explainer-next" })}
            {icon(b.mute ? t(k("explainer.unmute")) : t(k("explainer.mute")), b.mute ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />, b.onMute, { pressed: b.mute, cls: "pls-volume", test: "explainer-mute" })}
            <span className="exp-count">{b.time}</span>
            {b.onEdit && icon(T.editBoard, <PenLine aria-hidden />, b.onEdit, { cls: "pls-first", test: "board-edit" })}
            {icon(t(k("explainer.captions")), b.cc ? <Captions aria-hidden /> : <CaptionsOff aria-hidden />, captions, { pressed: b.cc, cls: b.onEdit ? "pls-cc" : "pls-cc pls-first", test: "explainer-cc" })}
            <button type="button" className="pls-gear" onClick={() => setMenu(menu !== true)} aria-expanded={menu === true} aria-label={T.settings} title={T.settings} data-testid="explainer-gear">
              <Settings aria-hidden />
            </button>
            {icon(t(k(full.on ? "virtualClass.exitFull" : "virtualClass.full")), full.on ? <Minimize aria-hidden /> : <Maximize aria-hidden />, full.toggle, { pressed: full.on, test: "explainer-full" })}
            {on && <div ref={tools} className="wal-tools" />}
          </div>
        </div>
        {menu && <Menu key={String(menu)} rows={b.menu} only={menu === true ? undefined : menu} onClose={() => setMenu(false)} />}
      </div>
      {wallView && !on && (
        <nav className="wal-strip" aria-label={T.flow} lang="ja" data-testid="wall-flow">
          {wallView.parts.map((p, i) => (
            <button key={i} type="button" aria-current={p.on ? "step" : undefined} data-done={p.done || undefined} onClick={p.go} data-testid={`wall-part-${i + 1}`}>
              {p.name}
            </button>
          ))}
        </nav>
      )}
      <footer className="scr-foot pls-foot">
        {note}
        {status}
      </footer>
    </div>
  );
}
