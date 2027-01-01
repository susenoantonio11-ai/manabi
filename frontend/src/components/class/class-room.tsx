"use client";

/**
 * Ruang belajar Smart Classroom (docs/121, tampilan docs/148): selebar layar, satu baris atas (Kembali, kategori, lima tab, alat),
 * panel kategori dan roadmap di kiri, papan sampai tepi kanan. Panel alat terbuka di kanan papan dan menggantikan panel kategori
 * selama terpakai. TANPA lambang dan tagline.
 */
import { createPortal } from "react-dom";
import { useWall } from "@/components/class/room-wall";
import { setDock } from "@/components/class/room-dock";
import { SMART_CLASSROOM } from "@/lib/brand-assets";
import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { fill } from "@/components/course/jlpt-text";
import { Chevron } from "@/components/class/class-category";
import { GuideDialog } from "@/components/class/class-front";
import { PLAN_LENGTHS, type PlanLength } from "@/components/class/class-plan";
import type { ClassVoice } from "@/components/class/class-voice";
import { CLASSROOM_TEXT, type ClassroomText } from "@/components/class/classroom-text";
import { VoiceSources } from "@/components/sources/voice-sources";

export const ROOM_TABS = ["board", "explain", "practice", "material", "notes"] as const;
export type RoomTab = (typeof ROOM_TABS)[number];
/** Id untuk tes, sama sejak ruang pertama. */
const TEST_ID: Record<RoomTab, string> = { board: "board", explain: "explain", practice: "practice", material: "materials", notes: "notes" };
const SPEECH_LANGS = [
  ["ja-JP", "日本語"],
  ["id-ID", "Bahasa Indonesia"],
  ["en-US", "English"],
] as const;

const PHONE = "(max-width: 820px)";
const watchPhone = (cb: () => void) => {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** Hitung mundur bila siswa memilih lama belajar (Pengaturan atau halaman depan), selain itu lama belajar yang berjalan. */
function Timer({ minutes, T }: { minutes: number | null; T: ClassroomText }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const from = Date.now();
    const id = window.setInterval(() => setSeconds(Math.floor((Date.now() - from) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, []);
  const left = minutes == null ? null : Math.ceil((minutes * 60 - seconds) / 60);
  return (
    <span role="timer" title={left == null ? T.elapsed : undefined} aria-label={left == null ? T.elapsed : undefined} data-testid="virtual-timer">
      {left == null ? `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}` : left > 0 ? fill(T.leftTime, { n: left }) : T.timeUp}
    </span>
  );
}

/** Layar penuh untuk seluruh ruang belajar. */
export function useFullscreen(root: RefObject<HTMLElement | null>) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const read = () => setOn(!!root.current && document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", read);
    return () => document.removeEventListener("fullscreenchange", read);
  }, [root]);
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.().catch(() => undefined);
  };
  return { on, toggle };
}

export function ClassRoom({
  root,
  full,
  heading,
  back,
  chip,
  hint,
  minutes,
  onMinutes,
  addMaterial,
  tab,
  onTab,
  onExit,
  voice,
  micLang,
  onMicLang,
  map,
  onMap,
  panel,
  onClosePanel,
  beside = false,
  chat,
  tools,
  stage = false,
  guest = false,
  children,
}: {
  root: RefObject<HTMLElement | null>;
  full: ReturnType<typeof useFullscreen>;
  heading: ReactNode;
  /** Tombol Kembali standar. */
  back: ReactNode;
  /** Kelas dan level yang terbuka, mis. 文 "Grammar N4". null = halaman tanpa panel kategori. */
  chip: { tile: string; name: string } | null;
  /** Petunjuk Favorit di garis bawah. */
  hint: ReactNode;
  minutes: number | null;
  /** null = tanpa batas waktu. */
  onMinutes: (n: PlanLength | null) => void;
  addMaterial: ReactNode;
  tab: RoomTab;
  onTab: (tab: RoomTab) => void;
  onExit: () => void;
  voice: ClassVoice;
  micLang: string | null;
  onMicLang: (lang: string | null) => void;
  /** Isi panel kategori yang sedang terbuka. null = tertutup. */
  map: ReactNode;
  onMap: (open: boolean) => void;
  panel: ReactNode;
  onClosePanel: () => void;
  /** Panel catatan: di layar kecil pun berdampingan dengan papan, tidak menutupinya (docs/186). */
  beside?: boolean;
  /** Chat mengambang di atas papan. */
  chat: ReactNode;
  tools: ReactNode;
  /** Pemutar Pembahasan: isinya memenuhi ruang dan membawa garis bawahnya sendiri (docs/149). */
  stage?: boolean;
  /** Ruang tamu tidak punya alat siswa, jadi di ponsel barisnya tidak dipakai (docs/166). */
  guest?: boolean;
  children: ReactNode;
}) {
  const { t, locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const [settings, setSettings] = useState(false);
  const [guide, setGuide] = useState(false);
  const phone = useSyncExternalStore(watchPhone, () => window.matchMedia(PHONE).matches, () => false);
  // Ruang selebar layar selama terpasang. Penandanya di <html>, bukan :has(), karena Next menyimpan halaman sebelumnya di DOM.
  useLayoutEffect(() => {
    const html = document.documentElement;
    html.dataset.classRoom = "";
    const header = document.querySelector<HTMLElement>(".lp-header");
    const measure = () => html.style.setProperty("--room-top", `calc(var(--mnb-promo) + ${header?.offsetHeight ?? 0}px)`);
    measure();
    const watch = header && new ResizeObserver(measure);
    if (header) watch!.observe(header);
    return () => {
      watch?.disconnect();
      delete html.dataset.classRoom;
      html.style.removeProperty("--room-top");
    };
  }, []);
  const slots = useWall();
  const wall = stage && !phone ? slots : null;
  // Ruang putih (docs/223): Materi, Latihan, dan Catatan di komputer memakai baris tombol di bawah layar
  const white = !stage && !phone;
  const flow = white && tab === "board" && !map && !panel;
  const [leftEl, setLeftEl] = useState<HTMLElement | null>(null);
  const [ownEl, setOwnEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setDock(ownEl ? { left: leftEl, own: ownEl } : null);
    return () => setDock(null);
  }, [leftEl, ownEl]);
  const mapOpen = !!map;
  useEffect(() => {
    if (!mapOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && window.matchMedia("(max-width: 1180px)").matches) onMap(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mapOpen, onMap]);

  const exit = (
    <button type="button" className="scr-exit" onClick={onExit} data-testid="virtual-class-exit">
      {T.exit}
    </button>
  );

  const chipButton = chip && (
    <button type="button" className="scr-chip" aria-expanded={mapOpen} onClick={() => onMap(!mapOpen)} data-testid={mapOpen ? "room-category" : "roadmap-show"}>
      <b lang="ja">{chip.tile}</b>
      <span>{chip.name}</span>
      <Chevron to="down" />
    </button>
  );
  const tabs = (
    <div className="scr-tabs" role="tablist" aria-label={T.room}>
      {/* Daftar materi tidak punya tab sendiri: dibuka dari tab Materi (docs/220) */}
      {ROOM_TABS.filter((x) => x !== "material").map((x) => (
        <button key={x} type="button" role="tab" aria-selected={x === tab || (x === "board" && tab === "material")} onClick={() => onTab(x)} data-testid={`virtual-tab-${TEST_ID[x]}`}>
          {T.tabs[x]}
        </button>
      ))}
    </div>
  );
  const timer = <Timer key={minutes} minutes={minutes} T={T} />;
  const side = (
    <aside className="scr-side" aria-label={T.tools}>
      {tools}
    </aside>
  );
  const gear = (
    <button type="button" className="scr-gear" aria-expanded={settings} aria-label={phone ? T.menu : T.settings} title={phone ? T.menu : T.settings} onClick={() => setSettings(!settings)} data-testid="virtual-settings">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
        {phone ? <path strokeWidth="4.4" d="M12 5h.01M12 12h.01M12 19h.01" /> : <path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5" />}
      </svg>
    </button>
  );

  return (
    <section ref={root} className={`scr-room${wall ? " is-wall" : ""}${white ? " is-white" : ""} is-${tab}${!stage && (tab === "board" || tab === "practice" || tab === "material") ? " nr" : ""}${stage ? " is-stage" : ""}${guest ? " is-guest" : ""}`} aria-label={T.room} data-testid="virtual-classroom">
      {wall ? (
        <>
          <h1 className="sr-only">{heading}</h1>
          {createPortal(
            <>
              {back}
              {tabs}
            </>,
            wall.tabs,
          )}
          {createPortal(
            <>
              {timer}
              {chipButton}
            </>,
            wall.end,
          )}
          {chip &&
            createPortal(
              <button type="button" aria-expanded={mapOpen} onClick={() => onMap(!mapOpen)} data-testid="wall-roadmap">
                {T.roadmapShort}
              </button>,
              wall.map,
            )}
          {createPortal(
            <>
              {side}
              {addMaterial}
              {gear}
              {exit}
            </>,
            wall.tools,
          )}
        </>
      ) : (
        white ? (
        <header className="scr-bar">
          <span className="scr-brand">
            <svg width="38" height="34" viewBox="0 0 38 34" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" aria-hidden>
              <rect x="2" y="2" width="34" height="23" rx="4" />
              <path d="M12 31h14" />
            </svg>
            <span>
              <b>{SMART_CLASSROOM}</b>
              <small lang="ja">スマート教室</small>
            </span>
          </span>
          {back}
          <h1 className={chip ? "sr-only" : undefined}>{heading}</h1>
          {tabs}
          <div className="scr-bar-end">
            {timer}
            {chipButton}
          </div>
        </header>
        ) : (
        <header className="scr-bar">
          {back}
          {chipButton}
          <h1 className={chip ? "sr-only" : undefined}>{heading}</h1>
          {tabs}
          <div className="scr-bar-end">
            {timer}
            {!phone && addMaterial}
            {side}
            {gear}
            {!phone && exit}
          </div>
        </header>
        )
      )}
      {settings && (
        <div className="scr-settings" data-testid="virtual-settings-panel">
          <label>
            {t("virtualClass.speechLang")}
            <select value={micLang ?? ""} onChange={(e) => onMicLang(e.target.value || null)} data-testid="virtual-speech-lang">
              <option value="">{T.micSame}</option>
              {SPEECH_LANGS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          {voice.voices.length > 1 && (
            <label>
              {t("virtualClass.voicePick")}
              <select value={voice.voice} onChange={(e) => voice.pickVoice(e.target.value === "female" ? "female" : "male")} data-testid="virtual-voice-pick">
                <option value="male">{t("virtualClass.voiceMale")}</option>
                <option value="female">{t("virtualClass.voiceFemale")}</option>
              </select>
            </label>
          )}
          <label>
            {T.timePick}
            <select value={minutes ?? ""} onChange={(e) => onMinutes(PLAN_LENGTHS.find((n) => String(n) === e.target.value) ?? null)} data-testid="room-minutes">
              <option value="">{T.noLimit}</option>
              {PLAN_LENGTHS.map((n) => (
                <option key={n} value={n}>
                  {fill(T.minutes, { n })}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="scr-small" onClick={() => setGuide(true)} data-testid="room-guide">
            {T.guide}
          </button>
          <button type="button" className="scr-small" aria-pressed={full.on} onClick={full.toggle} data-testid="virtual-fullscreen">
            {t(full.on ? "virtualClass.exitFull" : "virtualClass.full")}
          </button>
          {phone && addMaterial}
          {phone && exit}
        </div>
      )}
      <div className={`scr-body${flow ? " has-flow" : ""}${map ? " has-map" : ""}${panel ? " has-panel" : ""}${panel && beside ? " is-beside" : ""}`}>
        {map ? (
          <>
            <div className="scr-shade" onClick={() => onMap(false)} aria-hidden />
            <aside className="scr-map" aria-label={T.pickCategory} data-testid="class-roadmap">
              {map}
            </aside>
          </>
        ) : (
          chip &&
          (!panel || beside) && (
            <button type="button" className="scr-edge-tab" aria-expanded={false} onClick={() => onMap(true)} data-testid="category-edge">
              <Chevron to="right" />
              {T.pickCategory}
            </button>
          )
        )}
        {flow && (
          <nav className="scr-flow" aria-label={T.flow} data-testid="room-flow">
            <div className="scr-flow-pick">
              <b>{T.flow}</b>
              {chip && (
                <button type="button" aria-expanded={false} onClick={() => onMap(true)} data-testid="flow-roadmap">
                  {T.roadmapShort}
                </button>
              )}
            </div>
            <div ref={setLeftEl} />
          </nav>
        )}
        <div className="scr-main">
          <div className="scr-doc" role="tabpanel" aria-label={T.tabs[tab]} data-testid={`virtual-panel-${TEST_ID[tab]}`}>
            {children}
          </div>
        </div>
        {panel && (
          <>
            {!beside && <div className="scr-shade" onClick={onClosePanel} aria-hidden />}
            {panel}
          </>
        )}
      </div>
      {white && (
        <div className="scr-dock" data-testid="room-dock">
          <div className="scr-dock-in">
            <div ref={setOwnEl} className="scr-dock-own" />
            <button type="button" className="scr-gear" aria-pressed={full.on} aria-label={t(full.on ? "virtualClass.exitFull" : "virtualClass.full")} title={t(full.on ? "virtualClass.exitFull" : "virtualClass.full")} onClick={full.toggle} data-testid="dock-fullscreen">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
              </svg>
            </button>
            {side}
            {addMaterial}
            {gear}
            {exit}
          </div>
        </div>
      )}
      {chat}
      {guide && <GuideDialog onClose={() => setGuide(false)} />}
      {!stage && (
        <footer className="scr-foot">
          {hint}
          <p className="scr-machine">
            <VoiceSources machine newTab />
          </p>
        </footer>
      )}
    </section>
  );
}
