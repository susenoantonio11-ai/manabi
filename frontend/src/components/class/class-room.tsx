"use client";

/**
 * Ruang belajar Smart Classroom (docs/121): kepala ruang, lima tab, roadmap di kiri, isi di tengah, alat di kanan. Panel alat
 * terbuka di dalam ruang dan menggantikan roadmap selama terpakai. TANPA lambang dan tagline.
 */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { fill } from "@/components/course/jlpt-text";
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

export const ListIcon = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
    <path d="M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1" />
  </svg>
);

/** Hitung mundur bila siswa memilih lama belajar di halaman depan, selain itu lama belajar yang berjalan. */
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
  minutes,
  addMaterial,
  tab,
  onTab,
  onExit,
  voice,
  speechLang,
  onSpeechLang,
  map,
  hasMap,
  onMap,
  panel,
  panelKey,
  chatMode,
  tools,
  children,
}: {
  root: RefObject<HTMLElement | null>;
  full: ReturnType<typeof useFullscreen>;
  heading: ReactNode;
  minutes: number | null;
  addMaterial: ReactNode;
  tab: RoomTab;
  onTab: (tab: RoomTab) => void;
  onExit: () => void;
  voice: ClassVoice;
  speechLang: string;
  onSpeechLang: (lang: string) => void;
  /** Isi roadmap yang sedang terbuka. null = tertutup. */
  map: ReactNode;
  hasMap: boolean;
  onMap: (open: boolean) => void;
  panel: ReactNode;
  panelKey: string | null;
  chatMode: "normal" | "wide" | "full";
  tools: ReactNode;
  children: ReactNode;
}) {
  const { t, locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const panelBox = useRef<HTMLDivElement>(null);
  const [settings, setSettings] = useState(false);
  // Di ponsel panel ada di bawah alat, jadi digeser ke layar
  useEffect(() => {
    const el = panelBox.current?.firstElementChild;
    if (panelKey && el && window.matchMedia("(max-width: 1100px)").matches) el.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [panelKey]);

  return (
    <>
      <section ref={root} className="scr-room" aria-label={T.room} data-testid="virtual-classroom">
        <header className="scr-head">
          <i aria-hidden />
          <b>{T.room}</b>
          {hasMap && !map && (
            <button type="button" className="scr-small is-map" aria-expanded={false} onClick={() => onMap(true)} data-testid="roadmap-show">
              <ListIcon />
              {T.roadmap}
            </button>
          )}
          <h1>{heading}</h1>
          <div className="scr-head-end">
            <Timer minutes={minutes} T={T} />
            {addMaterial}
            <button type="button" className="scr-small" aria-expanded={settings} onClick={() => setSettings(!settings)} data-testid="virtual-settings">
              {T.settings}
            </button>
            <button type="button" className="scr-small is-exit" onClick={onExit} data-testid="virtual-class-exit">
              {T.exit} <span className="scr-wide">{T.exitRest}</span>
            </button>
          </div>
        </header>
        {settings && (
          <div className="scr-settings" data-testid="virtual-settings-panel">
            <label>
              {t("virtualClass.speechLang")}
              <select value={speechLang} onChange={(e) => onSpeechLang(e.target.value)} data-testid="virtual-speech-lang">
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
            <button type="button" className="scr-small" aria-pressed={full.on} onClick={full.toggle} data-testid="virtual-fullscreen">
              {t(full.on ? "virtualClass.exitFull" : "virtualClass.full")}
            </button>
          </div>
        )}
        <div className="scr-tabs" role="tablist" aria-label={T.room}>
          {ROOM_TABS.map((x) => (
            <button key={x} type="button" role="tab" aria-selected={x === tab} onClick={() => onTab(x)} data-testid={`virtual-tab-${TEST_ID[x]}`}>
              {T.tabs[x]}
            </button>
          ))}
        </div>
        <div className={`scr-body${map ? " has-map" : ""}${panel ? ` has-panel is-chat-${chatMode}` : ""}`}>
          {map && (
            <aside className="scr-map" aria-label={T.roadmap} data-testid="class-roadmap">
              <div className="scr-map-in">{map}</div>
            </aside>
          )}
          <div className="scr-main">
            <div className="scr-doc" role="tabpanel" aria-label={T.tabs[tab]} data-testid={`virtual-panel-${TEST_ID[tab]}`}>
              {children}
            </div>
          </div>
          {panel && (
            <div ref={panelBox} className="contents">
              {panel}
            </div>
          )}
          <aside className="scr-side" aria-label={T.tools}>
            {tools}
          </aside>
        </div>
      </section>
      <p className="scr-machine">
        <VoiceSources machine newTab />
      </p>
    </>
  );
}
