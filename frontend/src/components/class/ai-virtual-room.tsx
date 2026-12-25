"use client";

/**
 * Ruang kelas Smart Classroom (dulu AI Virtual Classroom, user 2026-12-21, kit ~/Downloads/MANABI_AI_Virtual_Classroom_E2E_Kit, salinan
 * acuan docs/design/ai-virtual-class). Dibuka dari "Masuk Smart Classroom" atau tab Smart Classroom di ClassShell,
 * jadi kolom kanan 4 alat kelas dan kartu Learning Progress tetap tampil (aturan user).
 *
 * Tata letak mengikuti mockup: kepala ruang kelas (garis merah + "Smart Classroom" tanpa lambang dan tagline MANABI, judul pelajaran, timer sesi,
 * status koneksi), tab Smartboard/Pembahasan/Video/Materi/Latihan/Kuis/Catatan, papan hijau tanpa avatar (user 2026-12-22,
 * docs/64: figur マナビ先生 hanya ada di papan Pembahasan), panel kanan Team Sensei/Transkrip/Peserta, Panel Pembelajaran 4 kartu yang bisa disembunyikan, toolbar bawah.
 *
 * Semua fitur nyata, tanpa klaim palsu:
 * - Smartboard: isi yang sama dengan tab Pembahasan (docs/66). Belum ada pembahasan = data pelajaran dari halaman kelas
 *   (mis. pola Grammar Library), atau teks Jepang materi yang sedang dibuka lewat SlideReader. Mode coret bebas = papan lokal.
 *   "Sensei, jelaskan" dan pertanyaan tertulis di Smartboard dijawab dengan tulisan saja, tidak dibacakan.
 * - Team Sensei dan mikrofon memakai AI Tutor yang sudah ada (POST /ai/tutor/messages). Mikrofon = pengenalan suara
 *   browser (Web Speech API) setelah persetujuan, jawaban dibacakan Text-to-Speech perangkat. AI mati = pesan jujur.
 * - Video Jitsi, kamera dan bagikan layar belum tersedia (server Jitsi belum dipasang): ditandai jujur, tidak ada
 *   status LIVE palsu.
 * - Suara (tahap 3): teks Jepang dibacakan VOICEVOX di server, mulut avatar ikut keras-pelan audio yang diputar
 *   (lib/sensei-voice.ts). Bukan sinkron bibir per fonem, dan UI menyebutnya begitu.
 * - Progres dari data kelas (ClassShell progress dan status pola), catatan tersimpan di perangkat.
 */
import Link from "next/link";
import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  BookOpen,
  Clapperboard,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDot,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Hand,
  Loader2,
  LogOut,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  MonitorPlay,
  MonitorUp,
  NotebookPen,
  PencilLine,
  Presentation,
  SendHorizontal,
  Settings,
  Sparkles,
  Square,
  Target,
  Timer,
  UserRound,
  UsersRound,
  Video,
  VideoOff,
  Volume2,
} from "lucide-react";
import { FreeBoard, type VirtualFocus } from "@/components/class/ai-virtual-class";
import { ExplainerPanel, type PlayerVoice } from "@/components/class/explainer-player";
import { SmartBoard, boardPages } from "@/components/class/smart-board";
import { SlideReader } from "@/components/class/slide-reader";
import { api } from "@/lib/api";
import { SMART_CLASSROOM } from "@/lib/brand-assets";
import { aiStatusSchema, conversationDetailSchema, type AIStatus } from "@/lib/ai-schemas";
import type { ExplainTarget } from "@/lib/explainers";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { SenseiVoice, serverSpeaks, serverVoiceStatus, splitForVoice, suitsServerVoice, type ServerVoice, type ServerVoiceStatus } from "@/lib/sensei-voice";
import { speechSupported } from "@/lib/speech";
import { readPref, useExplainers } from "@/lib/use-explainers";

const k = (key: string) => key as I18nKey;
const CTX_RE = /^\[Konteks: [^\]]*\]\n/;

/** Data pelajaran aktif yang dikirim halaman kelas (opsional). Tanpa data ini papan memakai teks materi yang dibuka. */
export type VirtualBoard = {
  heading: string;
  reading?: string | null;
  meaning: string;
  formation?: string | null;
  examples: { ja: string; tokens?: { s: string; r?: string | null }[]; tr: string }[];
};
export type VirtualLesson = {
  /** Judul singkat pelajaran, mis. "Grammar N5 – ～たい". */
  title: string;
  board: VirtualBoard | null;
  /** Tujuan pembelajaran dari data pelajaran (bukan contoh mockup). */
  objectives: string[];
  materials: { label: string; href: string }[];
  /** Latihan cepat nyata (mis. soal Question Bank pola ini). */
  practice?: ReactNode;
  /** Halaman latihan/kuis lengkap. */
  quizHref?: string;
  /** Status pelajaran di modul (dari data learner). */
  counts?: { done: number; learning: number; todo: number };
  /** Konteks singkat untuk AI tutor. */
  context: string;
  /** Pertanyaan tombol "Sensei, jelaskan". Kosong = kalimat umum untuk pola atau teks papan. */
  explainPrompt?: string;
  /** Papan interaktif khusus kelas ini (mis. Kanji, docs/71), tampil pertama di Smartboard. Suara hanya saat siswa menekan tombol. */
  live?: { label: string; node: ReactNode };
};
/** Suara ruang kelas untuk papan interaktif (lesson.live). */
export const BoardSoundContext = createContext<{ canSpeak: boolean; speak: (text: string) => void }>({ canSpeak: false, speak: () => undefined });

type AvatarState = "idle" | "listening" | "thinking" | "speaking" | "offline";
type Line = { who: "sensei" | "you"; text: string; at: string };
type MainTab = "board" | "explain" | "video" | "materials" | "practice" | "quiz" | "notes";
type SideTab = "team" | "transcript" | "people";

// Web Speech API (pengenalan suara) belum ada di lib.dom TypeScript.
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
function recognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const SPEECH_LANGS = [
  { code: "ja-JP", label: "日本語" },
  { code: "id-ID", label: "Bahasa Indonesia" },
  { code: "en-US", label: "English" },
];
const CONSENT_KEY = "manabi.vc.micConsent";
const PANEL_KEY = "manabi.vc.panel";

const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

const VOICE_KEY = "manabi.vc.voice";

export function AIVirtualRoom({
  classTitle,
  lesson,
  lessonText,
  focus,
  progress,
  materialsNode,
  onPractice,
  onExit,
  explain,
}: {
  classTitle: string;
  lesson: VirtualLesson | null;
  lessonText: string;
  focus: VirtualFocus;
  progress?: { done: number; total: number };
  /** Isi alat Materi kelas (dipakai bila pelajaran tidak mengirim daftar materi). */
  materialsNode: ReactNode;
  onPractice: (() => void) | null;
  onExit: () => void;
  /** Materi yang sedang dibuka, untuk tab Pembahasan (video pembahasan, fitur tetap di semua kelas, docs/60). */
  explain: ExplainTarget | null;
}) {
  const { t, locale } = useI18n();
  const rootRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<MainTab>(focus === "practice" ? "practice" : "board");
  const [pickedMode, setBoardMode] = useState<"live" | "lesson" | "draw" | null>(null);
  const boardMode = pickedMode ?? (lesson?.live ? "live" : "lesson");
  const [side, setSide] = useState<SideTab>("team");
  const [panelOpen, setPanelOpen] = useState(true);
  const [avatar, setAvatar] = useState<AvatarState>("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const [seconds, setSeconds] = useState(0);
  const [full, setFull] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hand, setHand] = useState(false);
  const [speechLang, setSpeechLang] = useState(locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "id-ID");
  const [ttsOn, setTtsOn] = useState(true);
  const [support, setSupport] = useState<{ tts: boolean; mic: boolean } | null>(null);
  const [consent, setConsent] = useState(false);
  const [askConsent, setAskConsent] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [heard, setHeard] = useState("");
  const recRef = useRef<Recognition | null>(null);
  const avatarRef = useRef<HTMLSpanElement>(null);
  const voiceRef = useRef<SenseiVoice | null>(null);
  const [server, setServer] = useState<ServerVoiceStatus | null>(null);
  const [voice, setVoice] = useState<ServerVoice>("male");
  /** Sumber suara yang sedang/terakhir dipakai: server (mulut ikut audio) atau perangkat (mulut ikut batas kata). */
  const [source, setSource] = useState<"server" | "device" | null>(null);
  /** Suara yang sedang terdengar berasal dari pemutar Pembahasan (punya tombol dan keterangan suara sendiri). */
  const interruptRef = useRef<(() => void) | null>(null);
  const [explaining, setExplaining] = useState(false);
  const title = lesson?.title ?? classTitle;
  // Smartboard dan Pembahasan memakai isi yang sama (docs/66). Pilihan bahasa dan tampilan dibaca saat tab dibuka.
  const explained = useExplainers(explain);
  const pages = tab === "board" ? boardPages(explained, readPref(), lesson?.board ?? null, locale) : [];
  const [page, setPage] = useState(0);
  const at = Math.min(page, Math.max(0, pages.length - 1));

  const tutor = useTutor(lesson?.context ?? classTitle);
  const aiOff = tutor.status !== null && (tutor.status === "error" || !tutor.status.configured);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dukungan suara dan preferensi hanya bisa dibaca di browser
    setSupport({ tts: speechSupported(), mic: !!recognitionCtor() });
    try {
      setConsent(window.localStorage.getItem(CONSENT_KEY) === "1");
      setPanelOpen(window.sessionStorage.getItem(PANEL_KEY) !== "0");
    } catch {
      /* abaikan */
    }
    try {
      if (window.localStorage.getItem(VOICE_KEY) === "female") setVoice("female");
    } catch {
      /* abaikan */
    }
    const player = new SenseiVoice((v) => avatarRef.current?.style.setProperty("--mouth", v.toFixed(3)));
    voiceRef.current = player;
    let alive = true;
    void serverVoiceStatus().then((st) => alive && setServer(st));
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    const onFs = () => setFull(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("fullscreenchange", onFs);
      alive = false;
      recRef.current?.abort();
      player.dispose();
      voiceRef.current = null;
    };
  }, []);

  const add = useCallback((who: Line["who"], text: string) => setLines((l) => [...l, { who, text, at: now() }]), []);

  const stopVoice = () => {
    interruptRef.current?.(); // video di tab Pembahasan
    voiceRef.current?.stop();
    setAvatar("idle");
  };

  const onExplainerSpeaking = useCallback((on: boolean) => {
    if (on) setSource(null);
    setExplaining(on);
    setAvatar((a) => (on ? "speaking" : a === "speaking" ? "idle" : a));
  }, []);
  const explainerSound: PlayerVoice = {
    voiceRef,
    figureRef: avatarRef,
    serverReady: !!server?.available,
    languages: server?.languages ?? ["ja"],
    multiCredit: server?.multi_credit ?? null,
    narrator: server?.narrator,
    voice,
    credit: server?.voices?.find((v) => v.id === voice)?.credit ?? null,
    onSpeaking: onExplainerSpeaking,
    interruptRef,
  };

  const canSpeak = !!server?.available || !!support?.tts;

  /**
   * Bacakan teks. Suara server (Jepang VOICEVOX, Indonesia/Inggris Supertonic 3, mulut ikut amplitudo audio). Bila
   * server gagal, suara perangkat (mulut ikut batas kata). Tidak ada suara sama sekali = hanya teks di transkrip.
   */
  const speak = async (text: string, lang: string) => {
    const player = voiceRef.current;
    if (!player || !text.trim()) return;
    interruptRef.current?.();
    setAvatar("speaking");
    let result: "done" | "stopped" | "failed" = "failed";
    const code = lang.slice(0, 2).toLowerCase();
    if (serverSpeaks(server, lang) && (code !== "ja" || suitsServerVoice(text, lang))) {
      setSource("server");
      result = await player.speakServer(splitForVoice(text, code === "ja" ? undefined : 220), { voice, lang: code });
    }
    if (result === "failed" && speechSupported()) {
      setSource("device");
      result = await player.speakDevice(text, lang);
    }
    if (result !== "stopped") setAvatar((a) => (a === "speaking" ? "idle" : a));
  };

  const say = (text: string, lang = speechLang) => {
    add("sensei", text);
    if (!ttsOn) return;
    void speak(text, lang);
  };

  const readBoard = () => {
    voiceRef.current?.unlock();
    const page = pages[at];
    if (page) {
      if (!page.text) return;
      add("sensei", page.text);
      return void speak(page.text, SPEECH_LANGS.find((l) => l.code.startsWith(page.lang))!.code);
    }
    const sentences = lessonText.split("\n").filter(Boolean).slice(0, 8);
    if (!sentences.length) return;
    sentences.forEach((s) => add("sensei", s));
    void speak(sentences.map((x) => (/[。！？!?]$/.test(x) ? x : `${x}。`)).join(""), "ja-JP");
  };

  const pickVoice = (v: ServerVoice) => {
    setVoice(v);
    try {
      window.localStorage.setItem(VOICE_KEY, v);
    } catch {
      /* abaikan */
    }
  };

  /** quiet = jawaban hanya tulisan (aturan Smartboard, user 2026-12-22). Pertanyaan lewat mikrofon tetap dijawab suara. */
  const ask = async (text: string, spoken: boolean, quiet = false) => {
    voiceRef.current?.unlock();
    const q = text.trim();
    if (!q) return;
    if (spoken) add("you", q);
    setAvatar("thinking");
    const reply = await tutor.send(q);
    if (!reply) return setAvatar(aiOff ? "offline" : "idle");
    if (spoken || (ttsOn && !quiet)) say(reply);
    else setAvatar("idle");
  };

  const explainBoard = () => {
    setSide("team"); // penjelasannya muncul sebagai tulisan di Team Sensei
    void ask(
      lesson?.explainPrompt ?? (lesson?.board
        ? t(k("virtualClass.explainPrompt"), { p: lesson.board.heading })
        : t(k("virtualClass.explainPromptText"), { p: pages[at]?.text || lessonText.split("\n").slice(0, 4).join(" / ") })),
      false,
      true,
    );
  };

  const startMic = () => {
    const Ctor = recognitionCtor();
    if (!Ctor) return setMicError(t(k("virtualClass.micUnsupported")));
    if (!consent) return setAskConsent(true);
    if (avatar === "listening") {
      recRef.current?.stop();
      return;
    }
    stopVoice(); // barge-in: siswa bicara, suara Sensei berhenti
    voiceRef.current?.unlock();
    setMicError(null);
    setHeard("");
    const rec = new Ctor();
    rec.lang = speechLang;
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      setHeard(finalText + interim);
    };
    rec.onerror = (e) => {
      setMicError(e.error === "not-allowed" || e.error === "service-not-allowed" ? t(k("virtualClass.micDenied")) : e.error === "no-speech" ? t(k("virtualClass.micNoSpeech")) : t(k("virtualClass.micFailed")));
    };
    rec.onend = () => {
      recRef.current = null;
      setHeard("");
      if (finalText.trim()) void ask(finalText, true);
      else setAvatar((a) => (a === "listening" ? "idle" : a));
    };
    recRef.current = rec;
    setAvatar("listening");
    try {
      rec.start();
    } catch {
      setAvatar("idle");
      setMicError(t(k("virtualClass.micFailed")));
    }
  };

  const togglePanel = () =>
    setPanelOpen((o) => {
      try {
        window.sessionStorage.setItem(PANEL_KEY, o ? "0" : "1");
      } catch {
        /* abaikan */
      }
      return !o;
    });

  const toggleFull = () => {
    const el = rootRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => undefined);
  };

  const stateLabel: Record<AvatarState, string> = {
    idle: t(k("virtualClass.stateIdle")),
    listening: t(k("virtualClass.stateListening")),
    thinking: t(k("virtualClass.stateThinking")),
    speaking: t(k("virtualClass.stateSpeaking")),
    offline: t(k("virtualClass.stateOffline")),
  };
  const shownState: AvatarState = aiOff && avatar === "idle" ? "offline" : avatar;

  const mainTabs: { id: MainTab; icon: typeof Presentation; label: string }[] = [
    { id: "board", icon: Presentation, label: t(k("virtualClass.tabBoard")) },
    { id: "explain", icon: Clapperboard, label: t(k("explainer.tab")) },
    { id: "video", icon: Video, label: t(k("virtualClass.tabVideo")) },
    { id: "materials", icon: BookOpen, label: t(k("virtualClass.tabMaterials")) },
    { id: "practice", icon: ClipboardCheck, label: t(k("virtualClass.tabPractice")) },
    { id: "quiz", icon: ClipboardList, label: t(k("virtualClass.tabQuiz")) },
    { id: "notes", icon: NotebookPen, label: t(k("virtualClass.tabNotes")) },
  ];

  const materials = lesson?.materials.length ? (
    <ul className="avr-files">
      {lesson.materials.map((m) => (
        <li key={m.href + m.label}>
          <FileText className="size-4" aria-hidden />
          <Link href={m.href}>{m.label}</Link>
        </li>
      ))}
    </ul>
  ) : (
    materialsNode
  );

  const practiceBody = lesson?.practice ?? (
    <div className="avr-empty">
      <p>{t(k("virtualClass.practiceInClass"))}</p>
      {onPractice && (
        <button type="button" className="dk-btn" onClick={onPractice}>
          <ClipboardCheck className="size-4" aria-hidden /> {t(k("virtualClass.openPractice"))}
        </button>
      )}
    </div>
  );

  const board = (
    <section className="avr-board" aria-label={t(k("virtualClass.tabBoard"))} data-testid="virtual-chalkboard">
      <div className="avr-board-bar">
        <div className="avc-seg" role="tablist" aria-label={t(k("virtualClass.tabBoard"))}>
          {lesson?.live && (
            <button type="button" role="tab" aria-selected={boardMode === "live"} onClick={() => setBoardMode("live")} data-testid="virtual-board-live">
              {lesson.live.label}
            </button>
          )}
          <button type="button" role="tab" aria-selected={boardMode === "lesson"} onClick={() => setBoardMode("lesson")} data-testid="virtual-board-lesson">
            {t(k("virtualClass.modeLesson"))}
          </button>
          <button type="button" role="tab" aria-selected={boardMode === "draw"} onClick={() => setBoardMode("draw")} data-testid="virtual-board-free">
            {t(k("virtualClass.modeFree"))}
          </button>
        </div>
        <div className="avr-board-actions">
          {boardMode !== "live" && (
            <button type="button" className="avc-chip" onClick={readBoard} disabled={!canSpeak} data-testid="virtual-read-board">
              <Volume2 className="size-4" aria-hidden /> {t(k("virtualClass.readBoard"))}
            </button>
          )}
          <button type="button" className="avc-chip" onClick={explainBoard} disabled={aiOff || tutor.sending} data-testid="virtual-explain-board">
            <Sparkles className="size-4" aria-hidden /> {t(k("virtualClass.explainBoard"))}
          </button>
        </div>
      </div>
      {boardMode === "draw" ? (
        <FreeBoard />
      ) : boardMode === "live" && lesson?.live ? (
        <BoardSoundContext.Provider
          value={{
            canSpeak,
            speak: (text) => {
              voiceRef.current?.unlock();
              void speak(text, "ja-JP");
            },
          }}
        >
          {lesson.live.node}
        </BoardSoundContext.Provider>
      ) : pages.length ? (
        <SmartBoard
          pages={pages}
          index={at}
          onPick={setPage}
          note={
            explained.state === "ready" ? (
              <p className="avc-note" data-testid="smart-board-note">
                {t(k("virtualClass.sameAsExplainer"))}
              </p>
            ) : lesson?.board && !lesson.board.examples.length ? (
              <p className="avc-note">{t(k("virtualClass.noExamples"))}</p>
            ) : null
          }
        />
      ) : explained.state === "loading" ? (
        <p className="avr-empty">{t(k("explainer.loading"))}</p>
      ) : lessonText ? (
        <div className="avc-chalk">
          <SlideReader text={lessonText} />
        </div>
      ) : (
        <p className="avr-empty">{t(k("virtualClass.empty"))}</p>
      )}
    </section>
  );

  const content: Record<MainTab, ReactNode> = {
    board,
    explain: <ExplainerPanel explained={explained} sound={explainerSound} full={full} onFull={toggleFull} />,
    video: (
      <div className="avr-empty avr-video" data-testid="virtual-video">
        <VideoOff className="size-8" aria-hidden />
        <b>{t(k("virtualClass.videoTitle"))}</b>
        <p>{t(k("virtualClass.videoNote"))}</p>
      </div>
    ),
    materials: <div className="avr-pane">{materials}</div>,
    practice: <div className="avr-pane">{practiceBody}</div>,
    quiz: (
      <div className="avr-empty">
        <p>{t(k("virtualClass.quizNote"))}</p>
        {lesson?.quizHref ? (
          <Link href={lesson.quizHref} className="dk-btn">
            <ClipboardList className="size-4" aria-hidden /> {t(k("virtualClass.openQuiz"))}
          </Link>
        ) : (
          onPractice && (
            <button type="button" className="dk-btn" onClick={() => (lesson?.practice ? setTab("practice") : onPractice())}>
              <ClipboardList className="size-4" aria-hidden /> {t(k("virtualClass.openPractice"))}
            </button>
          )
        )}
      </div>
    ),
    notes: <Notes storageKey={`manabi.vc.notes.${title}`} />,
  };

  const pct = progress?.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className={`avr${full ? " is-full" : ""}`} ref={rootRef} data-testid="virtual-classroom">
      <header className="avr-head">
        <span className="avr-name">{SMART_CLASSROOM}</span>
        <h3 className="avr-title">{title}</h3>
        <div className="avr-status">
          <span className="avr-chip" title={t(k("virtualClass.timer"))}>
            <Timer className="size-4" aria-hidden /> <span data-testid="virtual-timer">{mmss(seconds)}</span>
          </span>
          <span className={`avr-chip ${aiOff ? "is-off" : "is-on"}`} data-testid="virtual-ai-status">
            <CircleDot className="size-4" aria-hidden />
            {tutor.status === null ? "AI …" : aiOff ? t(k("virtualClass.aiOff")) : t(k("virtualClass.aiOn"))}
          </span>
          <span className="avr-chip is-off" title={t(k("virtualClass.videoNote"))}>
            <VideoOff className="size-4" aria-hidden /> {t(k("virtualClass.jitsiOff"))}
          </span>
          <button type="button" className="avr-icon-btn" onClick={() => setSettingsOpen((o) => !o)} aria-expanded={settingsOpen} aria-label={t(k("virtualClass.settings"))}>
            <Settings className="size-4" aria-hidden />
          </button>
          <button type="button" className="avc-cta avr-leave" onClick={onExit} data-testid="virtual-class-exit">
            <LogOut className="size-4" aria-hidden /> {t(k("virtualClass.exit"))}
          </button>
        </div>
      </header>

      {settingsOpen && (
        <div className="avr-settings" data-testid="virtual-settings">
          <label>
            {t(k("virtualClass.speechLang"))}
            <select value={speechLang} onChange={(e) => setSpeechLang(e.target.value)}>
              {SPEECH_LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          {server?.available && (
            <label>
              {t(k("virtualClass.voicePick"))}
              <select value={voice} onChange={(e) => pickVoice(e.target.value as ServerVoice)} data-testid="virtual-voice-pick">
                {(server.voices ?? []).map((v) => (
                  <option key={v.id} value={v.id}>
                    {t(k(v.id === "male" ? "virtualClass.voiceMale" : "virtualClass.voiceFemale"))} ({v.credit})
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="avr-check">
            <input type="checkbox" checked={ttsOn} onChange={(e) => setTtsOn(e.target.checked)} />
            {t(k("virtualClass.ttsOn"))}
          </label>
          <p className="avc-note">{t(k("virtualClass.honest"))}</p>
        </div>
      )}

      <nav className="avr-tabs" role="tablist" aria-label={SMART_CLASSROOM}>
        {mainTabs.map(({ id, icon: Icon, label }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "is-active" : ""} onClick={() => setTab(id)} data-testid={`virtual-tab-${id}`}>
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </nav>

      {(heard || shownState === "listening" || shownState === "thinking" || (shownState === "speaking" && !explaining)) && (
        <div className={`avr-voicebar is-${shownState}`} role="status" data-testid="virtual-voicebar">
          {shownState === "speaking" ? (
            <span className="avr-wave" aria-hidden>
              <i />
              <i />
              <i />
              <i />
            </span>
          ) : shownState === "thinking" ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Mic className="size-4" aria-hidden />
          )}
          <b>{stateLabel[shownState]}</b>
          {heard && <q lang={speechLang}>{heard}</q>}
          {shownState === "speaking" && (
            <>
              <small data-testid="virtual-voice-source">
                {source === "server"
                  ? t(k("virtualClass.voiceServer"), { credit: [serverSpeaks(server, "id") ? server?.multi_credit : null, server?.voices?.find((v) => v.id === voice)?.credit ?? "VOICEVOX"].filter(Boolean).join(", ") })
                  : t(k(server?.available ? "virtualClass.voiceDevice" : "virtualClass.voiceDeviceNoServer"))}
              </small>
              <button type="button" className="avc-chip" onClick={stopVoice} data-testid="virtual-voice-stop">
                <Square className="size-4" aria-hidden /> {t(k("virtualClass.stop"))}
              </button>
            </>
          )}
        </div>
      )}

      <div className={`avr-stage${tab === "explain" ? " is-explain" : ""}`}>
        <div className="avr-main" role="tabpanel" data-testid={`virtual-panel-${tab}`}>
          {content[tab]}
        </div>

        <aside className="avr-side" aria-label="Team Sensei" data-testid="virtual-side">
          <div className="avr-side-tabs" role="tablist">
            {(
              [
                ["team", UsersRound, "Team Sensei"],
                ["transcript", FileText, t(k("virtualClass.transcript"))],
                ["people", UserRound, `${t(k("virtualClass.people"))} (2)`],
              ] as const
            ).map(([id, Icon, label]) => (
              <button key={id} type="button" role="tab" aria-selected={side === id} className={side === id ? "is-active" : ""} onClick={() => setSide(id)} data-testid={`virtual-side-${id}`}>
                <Icon className="size-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
          {side === "team" ? (
            <TeamSensei tutor={tutor} aiOff={aiOff} onAsk={(q) => void ask(q, false, tab === "board")} />
          ) : side === "transcript" ? (
            <div className="avr-side-body" aria-live="polite" data-testid="virtual-transcript">
              {lines.length ? (
                <ul className="avr-lines">
                  {lines.map((l, i) => (
                    <li key={i} className={l.who === "you" ? "is-you" : ""}>
                      <small>
                        {l.who === "you" ? t(k("virtualClass.you")) : "AI Manabi Sensei"} · {l.at}
                      </small>
                      <p>{l.text}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="avc-note">{t(k("virtualClass.transcriptEmpty"))}</p>
              )}
            </div>
          ) : (
            <ul className="avr-side-body avr-people" data-testid="virtual-people">
              <li>
                <UserRound className="size-4" aria-hidden />
                <span>
                  <b>{t(k("virtualClass.you"))}</b>
                  <small>{t(k("virtualClass.student"))}</small>
                </span>
              </li>
              <li>
                <Sparkles className="size-4" aria-hidden />
                <span>
                  <b>AI Manabi Sensei</b>
                  <small>{t(k("virtualClass.aiTeacher"))}</small>
                </span>
              </li>
            </ul>
          )}
        </aside>
      </div>

      {(askConsent || micError) && (
        <div className="avr-notice" role="alert" data-testid="virtual-mic-notice">
          {askConsent ? (
            <>
              <p>{t(k("virtualClass.micConsent"))}</p>
              <div className="avc-edit-actions">
                <button
                  type="button"
                  className="dk-btn"
                  onClick={() => {
                    setConsent(true);
                    setAskConsent(false);
                    try {
                      window.localStorage.setItem(CONSENT_KEY, "1");
                    } catch {
                      /* abaikan */
                    }
                  }}
                  data-testid="virtual-mic-agree"
                >
                  {t(k("virtualClass.micAgree"))}
                </button>
                <button type="button" className="mcl-outline-btn" onClick={() => setAskConsent(false)}>
                  {t(k("classShell.close"))}
                </button>
              </div>
            </>
          ) : (
            <p>{micError}</p>
          )}
        </div>
      )}

      <section className={`avr-panel${panelOpen ? "" : " is-collapsed"}`} aria-labelledby="avr-panel-title" data-testid="virtual-learning-panel">
        <div className="avr-panel-head">
          <h4 id="avr-panel-title">
            <BookOpen className="size-5" aria-hidden /> {t(k("virtualClass.panelTitle"))}
          </h4>
          <button type="button" className="mcl-outline-btn" onClick={togglePanel} aria-expanded={panelOpen} data-testid="virtual-panel-toggle">
            {panelOpen ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
            {panelOpen ? t(k("virtualClass.panelHide")) : t(k("virtualClass.panelShow"))}
          </button>
        </div>
        {panelOpen && (
          <div className="avr-cards">
            <article className="avr-card">
              <h5>
                <Target className="size-4" aria-hidden /> {t(k("virtualClass.objectives"))}
              </h5>
              {lesson?.objectives.length ? (
                <ul className="avr-checks">
                  {lesson.objectives.map((o) => (
                    <li key={o}>
                      <CheckCircle2 className="size-4" aria-hidden />
                      {o}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="avc-note">{t(k("virtualClass.objectivesNone"))}</p>
              )}
            </article>
            <article className="avr-card">
              <h5>
                <BookOpen className="size-4" aria-hidden /> {t(k("virtualClass.classMaterials"))}
              </h5>
              <div className="avr-card-scroll">{materials}</div>
            </article>
            <article className="avr-card">
              <h5>
                <PencilLine className="size-4" aria-hidden /> {t(k("virtualClass.quickPractice"))}
              </h5>
              <p className="avc-note">{t(k("virtualClass.quickPracticeNote"))}</p>
              <button type="button" className="dk-btn" onClick={() => setTab("practice")} data-testid="virtual-open-practice">
                <ClipboardCheck className="size-4" aria-hidden /> {t(k("virtualClass.startPractice"))}
              </button>
            </article>
            <article className="avr-card" data-testid="virtual-progress">
              <h5>
                <CheckCircle2 className="size-4" aria-hidden /> {t(k("virtualClass.progress"))}
              </h5>
              {progress ? (
                <>
                  <div className="avr-progress-line">
                    <span>{title}</span>
                    <b>{pct}%</b>
                  </div>
                  <div className="mcl-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                    <i style={{ width: `${pct}%` }} />
                  </div>
                </>
              ) : (
                <p className="avc-note">{t(k("virtualClass.progressNone"))}</p>
              )}
              {lesson?.counts && (
                <ul className="avr-counts">
                  <li>
                    <b>{lesson.counts.done}</b>
                    <small>{t(k("virtualClass.countDone"))}</small>
                  </li>
                  <li>
                    <b>{lesson.counts.learning}</b>
                    <small>{t(k("virtualClass.countLearning"))}</small>
                  </li>
                  <li>
                    <b>{lesson.counts.todo}</b>
                    <small>{t(k("virtualClass.countTodo"))}</small>
                  </li>
                </ul>
              )}
            </article>
          </div>
        )}
      </section>

      <footer className="avr-toolbar" aria-label={t(k("virtualClass.toolbar"))}>
        <span className="avr-mode">
          <MonitorPlay className="size-4" aria-hidden /> {t(k("virtualClass.mode"))}
        </span>
        <div className="avr-tools">
          <button type="button" className={avatar === "listening" ? "is-on" : ""} onClick={startMic} disabled={support?.mic === false || aiOff} aria-pressed={avatar === "listening"} data-testid="virtual-mic">
            {avatar === "listening" ? <Mic className="size-5" aria-hidden /> : <MicOff className="size-5" aria-hidden />}
            <span>{t(k("virtualClass.mic"))}</span>
          </button>
          <button type="button" disabled title={t(k("virtualClass.videoNote"))}>
            <VideoOff className="size-5" aria-hidden />
            <span>{t(k("virtualClass.camera"))}</span>
          </button>
          <button type="button" disabled title={t(k("virtualClass.videoNote"))}>
            <MonitorUp className="size-5" aria-hidden />
            <span>{t(k("virtualClass.share"))}</span>
          </button>
          <button
            type="button"
            className={tab === "board" && boardMode === "draw" ? "is-on" : ""}
            onClick={() => {
              setTab("board");
              setBoardMode(boardMode === "draw" ? null : "draw");
            }}
          >
            <PencilLine className="size-5" aria-hidden />
            <span>{t(k("virtualClass.tabBoard"))}</span>
          </button>
          <button type="button" className={hand ? "is-on" : ""} aria-pressed={hand} onClick={() => { setHand((h) => !h); setSide("team"); }}>
            <Hand className="size-5" aria-hidden />
            <span>{t(k("virtualClass.hand"))}</span>
          </button>
          <button type="button" className={side === "team" ? "is-on" : ""} onClick={() => setSide("team")}>
            <MessageCircle className="size-5" aria-hidden />
            <span>Chat</span>
          </button>
          <button type="button" className={settingsOpen ? "is-on" : ""} onClick={() => setSettingsOpen((o) => !o)}>
            <Settings className="size-5" aria-hidden />
            <span>{t(k("virtualClass.settings"))}</span>
          </button>
          <button type="button" onClick={toggleFull} aria-pressed={full} data-testid="virtual-fullscreen">
            {full ? <Minimize2 className="size-5" aria-hidden /> : <Maximize2 className="size-5" aria-hidden />}
            <span>{full ? t(k("virtualClass.exitFull")) : t(k("virtualClass.full"))}</span>
          </button>
        </div>
      </footer>
      {hand && <p className="avc-note avr-hand-note">{t(k("virtualClass.handNote"))}</p>}
    </div>
  );
}

type Tutor = ReturnType<typeof useTutor>;

/** Percakapan AI Tutor untuk ruang kelas (satu percakapan dipakai bersama mikrofon dan Team Sensei). */
function useTutor(context: string) {
  const { t } = useI18n();
  const [status, setStatus] = useState<AIStatus | null | "error">(null);
  const [convId, setConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<{ id: string; role: "user" | "assistant"; content: string }[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    api("/ai/status", aiStatusSchema)
      .then((s) => alive && setStatus(s))
      .catch(() => alive && setStatus("error"));
    return () => {
      alive = false;
    };
  }, []);
  const send = async (text: string): Promise<string | null> => {
    if (sending) return null;
    const content = convId ? text : `[Konteks: ${SMART_CLASSROOM}, ${context}]\n${text}`;
    setSending(true);
    setError(null);
    setMessages((m) => [...m, { id: `tmp-${Date.now()}`, role: "user", content }]);
    try {
      const d = await api("/ai/tutor/messages", conversationDetailSchema, { method: "POST", body: { content, conversation_id: convId } });
      setConvId(d.id);
      setMessages(d.messages);
      const last = [...d.messages].reverse().find((m) => m.role === "assistant");
      return last?.content ?? null;
    } catch (e) {
      setMessages((m) => m.filter((x) => !x.id.startsWith("tmp-")));
      setError(e instanceof Error ? e.message : t(k("sensei.failed")));
      return null;
    } finally {
      setSending(false);
    }
  };
  return { status, messages, sending, error, send, convId };
}

function TeamSensei({ tutor, aiOff, onAsk }: { tutor: Tutor; aiOff: boolean; onAsk: (q: string) => void }) {
  const { t } = useI18n();
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [tutor.messages, tutor.sending]);
  const submit = () => {
    if (!input.trim() || aiOff || tutor.sending) return;
    onAsk(input);
    setInput("");
  };
  return (
    <div className="avr-team" data-testid="virtual-team-sensei">
      <div className="avr-side-body" ref={listRef} aria-live="polite">
        {tutor.messages.length === 0 ? (
          <p className="avc-note">{t(k("virtualClass.teamIntro"))}</p>
        ) : (
          <ul className="mss-messages">
            {tutor.messages.map((m) => (
              <li key={m.id} className={m.role === "user" ? "is-user" : "is-ai"}>
                {m.content.replace(CTX_RE, "")}
              </li>
            ))}
            {tutor.sending && (
              <li className="is-ai is-typing">
                <Loader2 className="size-4 animate-spin" aria-hidden /> {t(k("sensei.thinking"))}
              </li>
            )}
          </ul>
        )}
        {aiOff && (
          <p className="mss-note" data-testid="virtual-ai-off">
            {t(k("sensei.notConfigured"))}
          </p>
        )}
        {tutor.error && (
          <p className="mss-note" role="alert">
            {tutor.error}
          </p>
        )}
      </div>
      <form
        className="mss-input"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="sr-only" htmlFor="avr-team-input">
          {t(k("sensei.placeholder"))}
        </label>
        <textarea
          id="avr-team-input"
          rows={2}
          value={input}
          maxLength={2000}
          placeholder={t(k("sensei.placeholder"))}
          disabled={aiOff}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          data-testid="virtual-team-input"
        />
        <button type="submit" disabled={aiOff || tutor.sending || !input.trim()} aria-label={t(k("sensei.send"))}>
          <SendHorizontal className="size-4" aria-hidden />
        </button>
      </form>
      {tutor.convId && (
        <Link href={`/tutor?c=${tutor.convId}`} className="mss-continue">
          {t(k("sensei.continue"))}
        </Link>
      )}
    </div>
  );
}

/** Catatan pelajaran: tersimpan di perangkat ini saja (localStorage), tidak dikirim ke server. */
function Notes({ storageKey }: { storageKey: string }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- catatan tersimpan dibaca setelah hydration
      setText(window.localStorage.getItem(storageKey) ?? "");
    } catch {
      /* abaikan */
    }
  }, [storageKey]);
  return (
    <div className="avr-pane avc-edit" data-testid="virtual-notes">
      <label htmlFor="avr-notes">{t(k("virtualClass.notesLabel"))}</label>
      <textarea
        id="avr-notes"
        rows={10}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          try {
            window.localStorage.setItem(storageKey, e.target.value);
          } catch {
            /* abaikan */
          }
        }}
      />
      <p className="avc-note">{t(k("virtualClass.notesNote"))}</p>
    </div>
  );
}
