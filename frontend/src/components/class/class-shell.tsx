"use client";

/**
 * Shell kelas MANABI (docs/121, ruangnya docs/148), dipakai setiap halaman kelas. Semua belajarnya di satu ruang (ClassRoom): Smartboard,
 * Pembahasan, Latihan, Materi, Catatan. Introduce to Japanese, Vocabulary, Kanji, Grammar, Reading, dan Daily Conversation langsung
 * membuka ruangnya (docs/160, docs/163),
 * kelas lain dibuka lewat halaman depan (ClassFront).
 *
 * Aturan tetap user (berlaku di semua halaman kelas):
 * - Roadmap kelas selalu ada di panel kategori di kiri papan, tingginya tetap, daftarnya bergulir di dalam panel, dan bisa disembunyikan.
 * - Chat マナビ先生 hanya tampil setelah ditekan. Di ruang belajar mengambang di atas papan (ClassChat), bisa digeser, dikecilkan, dan dibuka layar penuh.
 * - Isi pelajaran dibungkus CollectZone: blok teks Jepang lalu simpan ke Favorit.
 * - Tambah Materi hanya untuk admin (peran diperiksa juga di backend).
 * - Semua teks hitam di atas putih, merah hanya aksen.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Bookmark, ChevronRight, NotebookPen, X } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { CollectZone } from "@/components/collect/collect-provider";
import { fill } from "@/components/course/jlpt-text";
import { ClassBoard } from "@/components/class/class-board";
import { ClassChat, type ChatState } from "@/components/class/class-chat";
import { ClassCategory } from "@/components/class/class-category";
import { useClassView, type ClassDashboardData, type EnterClass } from "@/components/class/class-dashboard";
import { ClassDictionary, DictionaryIcon } from "@/components/class/class-dictionary";
import { ClassFront } from "@/components/class/class-front";
import { NotePanel, RoomNotes } from "@/components/class/room-notes";
import { roomCategory, type ClassLevels } from "@/components/class/class-list";
import { ScoreNote } from "./material-practice/practice-sheet";
import { ClassPracticeContext, ClassroomChatContext, STEPS, boardDate, type Step, type VirtualLesson } from "@/components/class/class-lesson";
import { boardNote, NotePage, useLessonNote } from "@/components/class/class-notes";
import { GuestNote, JoinButton, LockPanel, useGuest } from "@/components/class/guest-lessons";
import { ClassRoom, ROOM_TABS, useFullscreen, type RoomTab } from "@/components/class/class-room";
import { FreeBoard } from "@/components/class/free-board";
import { TabToolsSlot } from "@/components/class/class-tabs";
import { useClassVoice } from "@/components/class/class-voice";
import { CLASSROOM_TEXT } from "@/components/class/classroom-text";
import { ExplainerPanel } from "@/components/class/explainer-player";
import { RoomBoardEdit } from "@/components/class/room-board-edit";
import { ChatDockContext, type ChatDockMode } from "@/components/class/sensei-chat";
import { nameToKana } from "@/components/intro/name-kana";
import { Spinner } from "@/components/ui/spinner";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import type { ExplainTarget } from "@/lib/explainers";
import { ClassBackButton } from "@/components/layout/page-back";
import { isDirectRoom } from "@/lib/class-doors";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { useExplainers } from "@/lib/use-explainers";
import "@/components/class/classroom.css";
import "@/components/class/class-tabs.css";
import "@/components/class/studio.css";
import "@/components/class/class-neon.css";
import { useVoicePace } from "@/lib/sensei-voice";

const k = (key: string) => key as I18nKey;
const ROADMAP_KEY = "manabi.class.roadmapHidden";
const NAME_MAX = 12;

const WIDE = "(min-width: 1181px)";
const watchWide = (cb: () => void) => {
  const m = window.matchMedia(WIDE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/** Panel alat di halaman depan dipasang langsung di body supaya tidak terpotong induknya. */
function Layer({ children }: { children: ReactNode }) {
  return createPortal(<div className="mcl-scope mcl-layer">{children}</div>, document.body);
}

export type ClassTab = { id: string; label: string; content: ReactNode };
/** "materials" hanya di Tambah Materi: isi folder tujuan. Di ruang belajar materinya ada di tab Materi. */
type ToolId = "participants" | "chat" | "dictionary" | "materials" | "assignments" | "note";
export type ClassTool = { id: Exclude<ToolId, "dictionary" | "note">; title: string; content: ReactNode; icon?: ReactNode };

const TOOL_PATH = {
  participants: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 3.5a4 4 0 0 1 0 7.2M18.5 14.4A6 6 0 0 1 22 20v1",
  assignments: "M9 4H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-3M9 2.5h6v4H9zM9 11.5h6M9 15.5h6",
  chat: "M4 5h16v11H9l-5 4z",
  materials: "M4 6h6l2 3h8v10H4z",
};
const SUB = ["class", "slide", "material"] as const;

export function ClassShell({
  backFallback,
  onBack,
  crumbs,
  eyebrow,
  title,
  titleJa,
  subtitle,
  roadmap,
  tabs = [],
  onTab = () => undefined,
  tools: pageTools,
  addMaterialHref,
  canAddMaterial,
  footer,
  collectModule = "other",
  plain = null,
  boardText,
  virtualLesson = null,
  explain = null,
  dashboard = null,
  levels = null,
}: {
  backFallback: string;
  /** Tujuan tetap tombol Kembali dan Keluar, mis. dari Smartboard kembali ke beritanya. */
  onBack?: () => void;
  crumbs: { label: string; href?: string }[];
  eyebrow: string;
  title: string;
  titleJa?: string;
  subtitle: ReactNode;
  /** Tanpa roadmap = halaman tanpa daftar pelajaran (mis. Artikel & Bacaan). */
  roadmap?: ReactNode;
  /** class, slide, dan material tampil di tab Materi, practice di tab Latihan. */
  tabs?: ClassTab[];
  onTab?: (id: string) => void;
  tools: ClassTool[];
  addMaterialHref: string;
  canAddMaterial: boolean;
  /** Keterangan tambahan di bawah tab Materi. */
  footer?: ReactNode;
  /** Modul sumber untuk Favorit (CollectZone). */
  collectModule?: "reading" | "practice" | "other";
  /** Halaman kerja admin memakai kepala kelas saja, tanpa ruang belajar (Tambah Materi). */
  plain?: ((tools: ReactNode) => ReactNode) | null;
  /** Teks pelajaran untuk papan bila halaman ini tidak punya data papan (mis. berita). */
  boardText?: string;
  /** Data pelajaran aktif untuk papan. */
  virtualLesson?: VirtualLesson | null;
  /** Materi yang sedang dibuka untuk video pembahasan マナビ先生 (docs/60). Wajib diisi setiap halaman kelas baru. */
  explain?: ExplainTarget | null;
  /** Data halaman depan kelas. Bila diisi, kelas dibuka lewat halaman depan dulu. */
  dashboard?: ClassDashboardData | null;
  /** Level kelas ini untuk panel kategori. null = kelas tanpa level. */
  levels?: ClassLevels | null;
}) {
  const { t, locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { view, openClass, openDashboard } = useClassView();
  const front = !!dashboard && view === "dashboard";
  /** Ruang tanpa halaman depan: pelajarannya masih dipilih (useRoomStart), dan isi halaman depannya ada di tab Materi dan Catatan. */
  const direct = !!dashboard && isDirectRoom(pathname);
  const starting = direct && view === "start";

  const roomRef = useRef<HTMLElement>(null);
  const full = useFullscreen(roomRef);
  /** Tamu hanya membuka Smartboard dan Pembahasan materi contoh (docs/166). */
  const { guest, open: isSample } = useGuest();
  const shut = !!explain && !explain.keys.some(isSample);
  const voice = useClassVoice(guest);
  useVoicePace(levels?.current);
  const { explained, boards, tip, reload } = useExplainers(plain || starting || shut ? null : explain);
  /** コツ dipasang di sini sekali untuk semua kelas (docs/153). */
  const lesson = useMemo(() => (tip && virtualLesson?.board ? { ...virtualLesson, board: { ...virtualLesson.board, tip } } : virtualLesson), [virtualLesson, tip]);
  /** Papan yang sedang diubah akun official (docs/149). */
  const [editing, setEditing] = useState<{ videoId: string | null } | null>(null);
  const lessonKey = explain?.keys.at(-1) ?? (lesson ? `lesson:${lesson.title}` : null);
  const heading = lesson?.board?.heading ?? lesson?.title ?? title;
  const here = new URLSearchParams(params.toString());
  for (const x of ["minutes", "step", "drill", "room"]) here.delete(x);
  here.set("view", "class");
  here.set("tab", "board");
  const note = useLessonNote({
    course: dashboard?.course ?? collectModule,
    lessonKey: front || plain || starting ? null : lessonKey?.slice(0, 200) ?? null,
    title: heading,
    href: `${pathname}?${here}`,
    oldKey: `manabi.vc.notes.${title}`,
    local: guest,
  });

  // Tab ruang dibaca langsung dari alamat, jadi tautan lama (?tab=slide, ?room=practice) tetap sampai
  const raw = params.get("tab");
  const inBoard = guest || (lesson ? !!(lesson.board || lesson.live) : !!dashboard);
  const tab: RoomTab = ROOM_TABS.includes(raw as RoomTab) && raw !== "material" ? (raw as RoomTab) : raw ? "material" : params.get("room") === "practice" ? "practice" : inBoard ? "board" : "material";
  const subs = SUB.filter((x) => tabs.some((y) => y.id === x));
  const sub = subs.find((x) => x === raw) ?? subs[0];
  const goTab = (x: RoomTab) => {
    voice.stop();
    onTab(x === "material" ? sub : x);
  };

  // Langkah papan diingat selama pelajarannya sama, supaya pindah tab tidak mengulang dari awal
  const asked = params.get("step");
  const [step, setStep] = useState<{ key: string | null; step: Step }>({ key: null, step: STEPS.find((s) => s === asked) ?? "goal" });
  const [finished, setFinished] = useState<string | null>(null);
  // Kuncinya judul papan, bukan lessonKey: kunci pembahasan bisa menyusul setelah isi pelajaran tampil
  const stepKey = lesson?.board?.heading ?? null;
  const onStep = useCallback((s: Step) => setStep({ key: stepKey, step: s }), [stepKey]);
  const [boardWords, setBoardWords] = useState("");
  const [written, setWritten] = useState<{ key: string | null; text: string[] }>({ key: null, text: [] });
  const onBoard = written.key === lessonKey ? written.text : [];
  /** Bahasa mikrofon: sama dengan bahasa jawaban, sampai siswa memilih sendiri di Pengaturan. */
  const [micLang, setMicLang] = useState<string | null>(null);
  const [toolSlot, setToolSlot] = useState<HTMLElement | null>(null);
  const [openTool, setOpenTool] = useState<ToolId | null>(null);
  /** Chat mengambang di ruang belajar. Di halaman depan dan Tambah Materi, Chat tetap salah satu alat (openTool). */
  const [roomChat, setRoomChat] = useState<ChatState>("closed");
  const [chatMode, setChatMode] = useState<ChatDockMode>("normal");
  const [date] = useState(() => boardDate(new Date()));
  const first = (user?.display_name ?? "").trim().split(/\s+/)[0];
  const kana = first.length <= NAME_MAX ? nameToKana(first).map((x) => x.kana).join("") : "";
  const name = kana || first;

  const wide = useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => true);
  const [mapPref, setMapPref] = useState(true);
  /** Pilihan siswa di layar ini. null = ikut kebiasaan (terbuka di layar lebar, tertutup saat menonton Pembahasan). */
  const [mapOpen, setMapOpen] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan preferensi roadmap setelah hydration
      setMapPref(window.localStorage.getItem(ROADMAP_KEY) !== "1");
    } catch {
      /* localStorage diblokir: roadmap tampil */
    }
  }, []);
  // Di ponsel roadmap menutup sendiri setelah pelajaran dipilih, dan pindah tab kembali ke kebiasaan
  const spot = `${lessonKey}|${tab === "explain"}`;
  const [seen, setSeen] = useState({ spot, had: !!lessonKey });
  if (seen.spot !== spot) {
    setSeen({ spot, had: !!lessonKey });
    if (seen.had && (!wide || seen.spot.split("|").at(-1) !== spot.split("|").at(-1))) setMapOpen(null);
  }
  /** Catat hanya ada di samping papan dan Pembahasan. Di tab Catatan kertasnya sudah tampil (docs/186). */
  const canJot = !front && !plain && !guest && !shut && !!lessonKey && (tab === "board" || tab === "explain");
  const tool = openTool === "note" && !canJot ? null : openTool;
  const mapShown = !!roadmap && !tool && (mapOpen ?? (wide && mapPref && tab !== "explain"));
  const pickMap = (open: boolean) => {
    setMapOpen(open);
    if (open) closeTool();
    if (!wide) return;
    setMapPref(open);
    try {
      window.localStorage.setItem(ROADMAP_KEY, open ? "0" : "1");
    } catch {
      /* localStorage diblokir */
    }
  };

  const enter: EnterClass = (to, more) => {
    closeTool();
    setRoomChat("closed");
    setMapOpen(to === "roadmap" ? true : null);
    openClass({ ...more, tab: to === "roadmap" ? "board" : to });
  };
  const leave = () => {
    voice.stop();
    closeTool();
    if (onBack) onBack();
    else if (direct) router.push(PROGRAMS_HREF);
    else if (dashboard) openDashboard(!!finished && finished === lessonKey);
    else router.push(backFallback);
  };

  const closeTool = () => {
    setOpenTool(null);
    setChatMode("normal");
  };
  const inRoom = !front && !plain;
  const chatOpen = inRoom ? roomChat === "open" : openTool === "chat";
  const smallChat = () => {
    setRoomChat("small");
    setChatMode("normal");
  };
  useEffect(() => {
    if (!openTool && !chatOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (chatMode === "full") setChatMode("normal");
      else if (front) setOpenTool(null);
      else if (chatOpen && inRoom) setRoomChat("small");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openTool, chatOpen, chatMode, front, inRoom]);
  useEffect(() => {
    if (chatMode !== "full" || !chatOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [chatMode, chatOpen]);

  const saveNotes = () => {
    if (lesson?.board) note.patch(boardNote(lesson.board));
    return note.save();
  };
  const words = boardWords || [lesson?.board?.heading, ...(lesson?.board?.examples ?? []).map((x) => x.ja)].filter(Boolean).join("\n") || boardText || "";
  type Tool = { id: ToolId; title: string; icon: ReactNode; content: ReactNode };
  const tools: Tool[] = pageTools.map((x) => ({
    ...x,
    icon: x.icon ?? (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={TOOL_PATH[x.id]} />
      </svg>
    ),
  }));
  if (guest) tools.length = 0;
  else tools.splice(tools.findIndex((x) => x.id === "chat") + 1, 0, { id: "dictionary", title: T.dictionary, icon: <DictionaryIcon />, content: <ClassDictionary boardText={words} hints={lesson?.words} voice={voice} /> });
  if (canJot)
    tools.push({
      id: "note",
      title: T.noteTool,
      icon: <NotebookPen aria-hidden />,
      content: <NotePanel key={lessonKey} title={heading} note={note} ready={note.state !== "loading"} onSave={saveNotes} onClose={closeTool} />,
    });
  const chatTool = tools.find((x) => x.id === "chat");
  const active = tools.find((x) => x.id === tool && !(inRoom && x.id === "chat")) ?? null;
  const toolButtons = tools.filter((x) => !(inRoom && x.id === "chat")).map((x) => (
    <button key={x.id} type="button" className="scr-tool" aria-pressed={x.id === tool} onClick={() => (x.id === tool ? closeTool() : (setChatMode("normal"), setOpenTool(x.id)))} data-testid={`class-tool-${x.id}`}>
      {x.icon}
      <span>{x.title}</span>
    </button>
  ));

  const chat = chatTool && (inRoom ? roomChat !== "closed" : active?.id === "chat") && (
    <ChatDockContext.Provider
      value={{
        mode: chatMode,
        setMode: setChatMode,
        close: () => {
          setRoomChat("closed");
          closeTool();
        },
        small: inRoom ? smallChat : undefined,
      }}
    >
      <ClassroomChatContext.Provider
        value={
          !inRoom
            ? null
            : {
                about: lesson?.board?.heading ?? null,
                explain: lesson?.explainPrompt ?? (lesson?.board ? t(k("virtualClass.explainPrompt"), { p: lesson.board.heading }) : words ? t(k("virtualClass.explainPromptText"), { p: words.slice(0, 600) }) : null),
                board: boardFacts(lesson),
                micLang,
                say: voice.answer,
                onMic: () => {
                  voice.stop();
                  voice.ready();
                },
                toBoard: (text) => {
                  setWritten({ key: lessonKey, text: [...onBoard, text] });
                  note.patch((p) => ({ sensei: [...p.sensei, text.slice(0, 600)].slice(-10) }));
                  goTab("board");
                  // Di layar kecil chat menutupi papan, jadi dikecilkan supaya tulisannya terlihat
                  if (chatMode === "full" || !wide) smallChat();
                },
                written: onBoard,
              }
        }
      >
        {chatTool.content}
      </ClassroomChatContext.Provider>
    </ChatDockContext.Provider>
  );

  const addMaterial = canAddMaterial && (
    <Link href={explain?.keys[0] ? `${addMaterialHref}&explain=${encodeURIComponent(explain.keys[0])}` : addMaterialHref} className="scr-small" data-testid="class-add-material">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
        <path d="M12 4v16M4 12h16" />
      </svg>
      {t(k("classShell.addMaterial"))}
    </Link>
  );

  const materialTab = (
    <CollectZone source={{ module: collectModule, label: title }} className="ctb is-material">
      <div className="mcl-heading">
        <div className="min-w-0">
          <p className="mcl-eyebrow">{eyebrow}</p>
          <h2>
            {title} {titleJa && <span lang="ja">({titleJa})</span>}
          </h2>
          <p className="mcl-sub">{subtitle}</p>
        </div>
      </div>
      <div className="ctb-bar">
        {subs.length > 1 && (
          <div className="ctb-tabs" role="tablist" aria-label={T.subLabel}>
            {subs.map((x) => (
              <button key={x} type="button" role="tab" aria-selected={x === sub} onClick={() => onTab(x)} data-testid={`class-tab-${x}`}>
                {T.sub[x]}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="ctb-link" onClick={() => goTab("board")} data-testid="material-to-screen">
          {T.toScreen}
        </button>
        <div className="ctb-end" ref={setToolSlot} />
      </div>
      {direct && sub === "material" && dashboard?.extra && <div className="mcl-scope scr-finder">{dashboard.extra(enter)}</div>}
      <TabToolsSlot.Provider value={toolSlot}>
        <div data-testid={`class-panel-${sub}`}>{tabs.find((x) => x.id === sub)?.content}</div>
      </TabToolsSlot.Provider>
      {footer}
    </CollectZone>
  );

  // Kunci materi yang sedang dibuka. Soal yang belum dijawab tidak punya papan.
  const boardKey = !plain && explain && !explain.locked ? (explain.keys.at(-1) ?? null) : null;
  const openEdit = (videoId: string | null) => {
    voice.player.interruptRef?.current?.();
    setEditing({ videoId });
  };
  const roomBody = () => {
    const samples = `${pathname}${levels?.current ? `?level=${levels.current}` : ""}`;
    if (shut) return <LockPanel what={null} samples={samples} />;
    if (guest && tab !== "board" && tab !== "explain") return <LockPanel what={T.tabs[tab]} samples={null} />;
    if (tab === "board")
      return (
        <CollectZone source={{ module: collectModule, label: title }} disabled={guest}>
          <ClassBoard
            lesson={lesson}
            lessonKey={lessonKey ?? ""}
            loading={dashboard?.next === undefined && !!dashboard}
            text={boardText}
            explained={explained}
            saved={boards.find((b) => b.key === boardKey) ?? null}
            onEdit={canAddMaterial && boardKey ? openEdit : undefined}
            voice={voice}
            note={note}
            written={onBoard.at(-1) ?? null}
            date={date}
            name={name}
            initial={step.key === null || step.key === stepKey ? step.step : "goal"}
            onStep={onStep}
            onText={setBoardWords}
            onTab={goTab}
            onFinish={() => {
              setFinished(lessonKey);
              lesson?.onFinish?.();
            }}
          />
        </CollectZone>
      );
    if (tab === "explain") return <ExplainerPanel explained={explained} sound={voice.player} onEdit={canAddMaterial ? openEdit : undefined} />;
    if (tab === "practice")
      return (
        <CollectZone source={{ module: collectModule, label: title }} className="ctb is-practice">
          <ClassPracticeContext.Provider value={{ name, askSensei: chatTool ? () => setRoomChat("open") : null }}>
            <div data-testid="class-panel-practice">{tabs.find((x) => x.id === "practice")?.content}</div>
          </ClassPracticeContext.Provider>
        </CollectZone>
      );
    if (tab === "material") return materialTab;
    const page = (
      <NotePage
        title={heading}
        page={note.page}
        date={note.finishedAt}
        finished={!!note.finishedAt}
        foldable
        facing={<FreeBoard key={lessonKey} strokes={note.page.drawing} onChange={(drawing) => note.patch({ drawing })} disabled={!lessonKey || note.state === "loading"} />}
      >
        {note.page.wrong.length > 0 && (
          <button
            type="button"
            className="ctb-link"
            onClick={() => {
              onStep("try");
              goTab("board");
            }}
            data-testid="note-redo"
          >
            {fill(T.redo, { n: note.page.wrong.length })}
          </button>
        )}
        <label className="ctb-free">
          <span className="scr-freelabel">{T.freeNote}</span>
          <textarea rows={3} maxLength={5000} value={note.page.free} onChange={(e) => note.patch({ free: e.target.value })} disabled={!lessonKey || note.state === "loading"} data-testid="virtual-notes" />
        </label>
        <p className="ctb-saved">
          {T.notesHelp}
        </p>
      </NotePage>
    );
    return (
      <div className="ctb is-notes">
        <RoomNotes
          key={lessonKey ?? ""}
          data={dashboard}
          hub={crumbs.at(-2)?.label ?? title}
          current={{ key: lessonKey, title: heading }}
          note={note}
          onSave={saveNotes}
        >
          {page}
        </RoomNotes>
      </div>
    );
  };

  if (starting)
    return (
      <div className="flex h-64 items-center justify-center gap-2 text-sm" role="status" data-testid="class-starting">
        <Spinner /> {T.loading}
      </div>
    );

  const category = roadmap ? roomCategory(dashboard?.course ?? "", { tile: [...(titleJa ?? "教")][0], name: crumbs.at(-1)?.label ?? title }, levels) : null;
  const chip = category && { tile: category.tile, name: category.levels?.current ? `${category.name} N${category.levels.current}` : category.name };

  return (
    <div className="mcl-scope scr" data-testid="class-shell">
      {!inRoom && (
        <div className="mcl-crumbs">
        <ClassBackButton fallback={backFallback} />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          {crumbs.map((c, i) => (
            <span key={c.label} className="contents">
              {i > 0 && <ChevronRight className="size-3.5 opacity-60" aria-hidden />}
              {c.href && i < crumbs.length - 1 ? <Link href={c.href}>{c.label}</Link> : <strong aria-current={i === crumbs.length - 1 ? "page" : undefined}>{c.label}</strong>}
            </span>
          ))}
        </nav>
        </div>
      )}

      {plain ? (
        plain(<div className="scr-tools is-top">{toolButtons}</div>)
      ) : front ? (
        <ClassFront data={dashboard} hub={crumbs.at(-2)?.label ?? title} addMaterial={addMaterial} tools={<div className="scr-tools">{toolButtons}</div>} onEnter={enter} />
      ) : (
        <ClassRoom
          root={roomRef}
          full={full}
          heading={<span lang={lesson?.board ? "ja" : undefined}>{heading}</span>}
          back={<ClassBackButton fallback={backFallback} onBack={onBack || (dashboard && !direct) ? leave : undefined} />}
          chip={chip}
          hint={guest ? <GuestNote /> : (tab === "board" || tab === "practice" || tab === "material") && <CollectHint />}
          minutes={Number(params.get("minutes")) || null}
          onMinutes={(n) => {
            const q = new URLSearchParams(params.toString());
            if (n) q.set("minutes", String(n));
            else q.delete("minutes");
            router.replace(`${pathname}?${q}`, { scroll: false });
          }}
          addMaterial={addMaterial}
          tab={tab}
          onTab={goTab}
          onExit={leave}
          voice={voice}
          micLang={micLang}
          onMicLang={setMicLang}
          onMap={pickMap}
          map={
            mapShown &&
            category && (
              <ClassCategory
                category={category}
                roadmap={
                  <>
                    {roadmap}
                    <ScoreNote />
                  </>
                }
                onHide={() => pickMap(false)}
              />
            )
          }
          onClosePanel={closeTool}
          guest={guest}
          stage={tab === "explain" && explained.state === "ready"}
          chat={
            <>
              {chatTool && (
                <ClassChat state={roomChat} full={chatMode === "full"} title={chatTool.title} onOpen={() => setRoomChat("open")} hush={tab === "practice"}>
                  {chat}
                </ClassChat>
              )}
              {editing && (
                <RoomBoardEdit
                  videoId={editing.videoId}
                  board={lesson?.board ?? null}
                  lessonKey={boardKey}
                  saved={boards.find((b) => b.key === boardKey) ?? null}
                  voiceRef={voice.player.voiceRef}
                  onSaved={reload}
                  onClose={() => setEditing(null)}
                />
              )}
            </>
          }
          beside={active?.id === "note"}
          panel={
            active?.id === "note" ? active.content : active && (
              <aside className="scr-panel" aria-label={active.title} data-testid="class-drawer">
                <div className="scr-panel-head">
                  <h2>{active.title}</h2>
                  <button type="button" className="scr-small" onClick={closeTool} aria-label={`${T.close} ${active.title}`} data-testid="class-drawer-close">
                    {T.close}
                  </button>
                </div>
                {active.content}
              </aside>
            )
          }
          tools={guest ? <JoinButton /> : toolButtons}
        >
          {roomBody()}
        </ClassRoom>
      )}

      {active && (front || plain) && (
        <Layer>
          <div className="mcl-backdrop" onClick={closeTool} aria-hidden />
          {chat ? (
            <aside className={`mcl-chatdock is-${chatMode}`} aria-label={active.title} role="dialog" aria-modal="true" data-testid="class-chat-panel">
              {chat}
            </aside>
          ) : (
            <aside className="mcl-drawer" role="dialog" aria-modal="true" aria-label={active.title} data-testid="class-drawer">
              <div className="mcl-drawer-head">
                <h2>{active.title}</h2>
                <button type="button" onClick={closeTool} aria-label={t(k("classShell.close"))} data-testid="class-drawer-close">
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              <div className="scr">{active.content}</div>
            </aside>
          )}
        </Layer>
      )}
    </div>
  );
}

/** Pelajaran di papan dalam satu baris, dibaca AI saat Sensei yang bertanya. */
function boardFacts(lesson: VirtualLesson | null) {
  const b = lesson?.board;
  if (!b) return null;
  return [lesson.title, b.heading, b.reading, b.meaning, b.formation, b.note, ...b.examples.slice(0, 4).map((x) => `${x.ja} (${x.tr})`)].filter(Boolean).join(" | ").slice(0, 1500);
}

function CollectHint() {
  const { t } = useI18n();
  return (
    <p className="scr-collect" data-testid="class-collect-hint">
      <Bookmark className="size-3.5" aria-hidden />
      {t(k("classShell.collectHint"))}
    </p>
  );
}
