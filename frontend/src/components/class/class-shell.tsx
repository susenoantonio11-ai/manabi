"use client";

/**
 * Shell kelas MANABI (standar permanen, docs/design/introduce-to-japanese/MANABI_CLASS_FEATURE_STANDARD.md).
 * Dipakai ulang oleh setiap halaman kelas: tombol Back, breadcrumb, judul kelas, progres, Roadmap Kelas yang bisa
 * disembunyikan, tab Class/Slide/Materi/Latihan, alat cepat Peserta/Chat/Materi/Tugas, dan Tambah Materi khusus
 * admin (peran diperiksa juga di backend, endpoint Content Studio hanya untuk admin).
 * Semua teks hitam (aturan proyek), merah hanya aksen non-teks.
 *
 * Aturan tetap user 2026-12-20 (berlaku di semua halaman kelas):
 * - Roadmap Kelas tingginya tetap (setinggi layar), daftar submateri di-scroll di dalam kartu, tidak memanjang ke bawah.
 * - Chat マナビ先生 hanya tampil sebagai panel kanan setelah ikon Chat diklik (klik lagi = tutup), bisa diperlebar
 *   dan dibuka layar penuh untuk jawaban panjang.
 * - Isi pelajaran dibungkus CollectZone: blok teks Jepang lalu simpan ke Favorit (kanji, kosakata, tata bahasa, kalimat).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Bookmark, ChevronRight, ClipboardList, FileText, ListTree, MonitorPlay, PanelLeftClose, Plus, UsersRound, X, type LucideIcon } from "lucide-react";
import { AIVirtualClassBanner, lessonJapaneseText, type VirtualFocus } from "@/components/class/ai-virtual-class";
import { ClassDashboard, DashboardHeading, useClassView, type ClassDashboardData } from "@/components/class/class-dashboard";
import { AIVirtualRoom, type VirtualLesson } from "@/components/class/ai-virtual-room";
import { CollectZone } from "@/components/collect/collect-provider";
import { ChatDockContext, type ChatDockMode } from "@/components/class/sensei-chat";
import { SMART_CLASSROOM } from "@/lib/brand-assets";
import type { ExplainTarget } from "@/lib/explainers";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;
const ROADMAP_KEY = "manabi.class.roadmapHidden";

/**
 * Tombol Back standar: kembali ke halaman sebelumnya (riwayat router), atau ke rute induk bila dibuka langsung.
 * onBack = tujuan khusus (dari isi kelas kembali ke dashboard kelas).
 */
export function ClassBackButton({ fallback, onBack }: { fallback: string; onBack?: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <button
      type="button"
      className="mcl-back"
      data-testid="class-back"
      onClick={() => {
        if (onBack) return onBack();
        const sameOrigin = typeof document !== "undefined" && document.referrer.startsWith(window.location.origin);
        if (window.history.length > 1 && sameOrigin) router.back();
        else router.push(fallback);
      }}
    >
      <ArrowLeft className="size-4" aria-hidden />
      {t(k("classShell.back"))}
    </button>
  );
}

/** Layar sempit (<= 1100 px): panel chat tampil sebagai panel kanan di atas halaman (dengan latar gelap). */
const NARROW = "(max-width: 1100px)";
function useNarrow() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(NARROW);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

/** Drawer alat (Peserta, Materi, Tugas) dipasang langsung di body supaya tidak terpotong induk yang punya transform. */
function Layer({ children }: { children: ReactNode }) {
  return createPortal(<div className="mcl-scope mcl-layer">{children}</div>, document.body);
}

export type ClassTab = { id: string; label: string; content: ReactNode };
export type ClassTool = { id: "participants" | "chat" | "materials" | "assignments"; title: string; content: ReactNode; icon?: ReactNode };

export function ClassShell({
  backFallback,
  crumbs,
  eyebrow,
  title,
  titleJa,
  subtitle,
  progress,
  roadmap,
  tabs,
  tab,
  onTab,
  tools,
  addMaterialHref,
  canAddMaterial,
  footer,
  collectModule = "other",
  virtualClass = true,
  virtualLesson = null,
  explain = null,
  dashboard = null,
  room = null,
  onRoomClose,
}: {
  backFallback: string;
  crumbs: { label: string; href?: string }[];
  eyebrow: string;
  title: string;
  titleJa?: string;
  subtitle: ReactNode;
  /** Tanpa progress = kartu progres tidak tampil (mis. Artikel & Bacaan). */
  progress?: { done: number; total: number };
  /** Tanpa roadmap = halaman tanpa panel Roadmap Kelas (mis. Artikel & Bacaan), isi selebar kolom. */
  roadmap?: ReactNode;
  tabs: ClassTab[];
  tab: string;
  onTab: (id: string) => void;
  tools: ClassTool[];
  addMaterialHref: string;
  canAddMaterial: boolean;
  footer?: ReactNode;
  /** Modul sumber untuk Favorit (CollectZone). */
  collectModule?: "reading" | "practice" | "other";
  /** Smart Classroom (banner + tab New + ruang kelas virtual). Default tampil di semua halaman kelas. */
  virtualClass?: boolean;
  /** Data pelajaran aktif untuk papan tulis dan Panel Pembelajaran ruang kelas virtual (opsional). */
  virtualLesson?: VirtualLesson | null;
  /** Materi yang sedang dibuka untuk video pembahasan マナビ先生 (docs/60). Wajib diisi setiap halaman kelas baru. */
  explain?: ExplainTarget | null;
  /** Data dashboard kelas (docs/69). Bila diisi, kelas dibuka lewat dashboard Smart Classroom dulu. */
  dashboard?: ClassDashboardData | null;
  /** Bagian ruang Smart Classroom yang langsung dibuka dari alamat (?room=), diisi setelah data pelajarannya siap (docs/112). */
  room?: VirtualFocus | null;
  /** Ruang ditutup atau diganti tab kelas: halaman menghapus ?room= dari alamat. */
  onRoomClose?: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const { view, openClass, openDashboard } = useClassView();
  const onDashboard = !!dashboard && view === "dashboard";
  const [hidden, setHidden] = useState(false);
  const [openTool, setOpenTool] = useState<ClassTool["id"] | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMode, setChatMode] = useState<ChatDockMode>("normal");
  // Smart Classroom: teks Jepang materi yang sedang dibuka diambil saat masuk kelas, lalu ditulis di papan.
  const [virtual, setVirtual] = useState<{ text: string; focus: VirtualFocus } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // Ruang kelas butuh lebar: Roadmap disembunyikan sementara saat masuk, dikembalikan seperti semula saat keluar.
  const roadmapBefore = useRef(false);
  const enterVirtual = (focus: VirtualFocus = "board") => {
    if (!virtual) {
      roadmapBefore.current = hidden;
      setHidden(true);
    }
    setVirtual((cur) => ({ text: cur ? cur.text : lessonJapaneseText(panelRef.current), focus }));
  };
  const exitVirtual = () => {
    if (virtual) setHidden(roadmapBefore.current);
    setVirtual(null);
  };
  // Dari dashboard: buka isi kelas dulu, lalu ruang Smart Classroom dibuka setelah materinya terpasang di halaman.
  const pendingFocus = useRef<VirtualFocus | null>(null);
  const cameFromDashboard = useRef(false);
  const enterFromDashboard = (focus: VirtualFocus | null, params?: Record<string, string>) => {
    exitVirtual();
    pendingFocus.current = focus;
    cameFromDashboard.current = true;
    openClass(params ?? dashboard?.enterParams);
  };
  useEffect(() => {
    if (onDashboard || !pendingFocus.current) return;
    const focus = pendingFocus.current;
    pendingFocus.current = null;
    enterVirtual(focus);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya saat berpindah dari dashboard ke isi kelas
  }, [onDashboard]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ruang dibuka setelah materi dari alamat selesai dimuat
    if (room && !onDashboard) enterVirtual(room);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya saat permintaan dari alamat berubah
  }, [room, onDashboard]);
  const backToDashboard = () => {
    exitVirtual();
    if (cameFromDashboard.current) {
      cameFromDashboard.current = false;
      router.back();
    } else openDashboard();
  };
  const leaveRoom = () => {
    if (dashboard && cameFromDashboard.current) return backToDashboard();
    exitVirtual();
    if (room) onRoomClose?.();
  };
  const pickTab = (id: string) => {
    exitVirtual();
    onTab(id);
  };

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan preferensi roadmap setelah hydration
      setHidden(window.localStorage.getItem(ROADMAP_KEY) === "1");
    } catch {
      /* localStorage diblokir: pakai default (roadmap tampil) */
    }
  }, []);
  const toggleRoadmap = (next: boolean) => {
    setHidden(next);
    try {
      window.localStorage.setItem(ROADMAP_KEY, next ? "1" : "0");
    } catch {
      /* abaikan */
    }
  };

  useEffect(() => {
    if (!openTool && chatMode !== "full") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (openTool) setOpenTool(null);
      else setChatMode("normal");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openTool, chatMode]);
  useEffect(() => {
    if (chatMode !== "full" || !chatOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [chatMode, chatOpen]);
  const closeChat = () => {
    setChatOpen(false);
    setChatMode("normal");
  };
  const chatTool = tools.find((x) => x.id === "chat") ?? null;
  const narrow = useNarrow();
  const chatDock = chatTool && (
    <ChatDockContext.Provider value={{ mode: chatMode, setMode: setChatMode, close: closeChat }}>
      <aside
        className={`mcl-chatdock is-${chatMode}`}
        aria-label={chatTool.title}
        role={chatMode === "full" || narrow ? "dialog" : undefined}
        aria-modal={chatMode === "full" || narrow ? true : undefined}
        data-testid="class-chat-panel"
      >
        {chatTool.content}
      </aside>
    </ChatDockContext.Provider>
  );

  const pct = progress?.total ? Math.round((progress.done / progress.total) * 100) : 0;
  const active = tools.find((x) => x.id === openTool && x.id !== "chat") ?? null;
  const toolIcon: Record<ClassTool["id"], LucideIcon> = { participants: UsersRound, chat: UsersRound, materials: FileText, assignments: ClipboardList };

  const addMaterial = canAddMaterial && (
    <Link href={explain?.keys[0] ? `${addMaterialHref}&explain=${encodeURIComponent(explain.keys[0])}` : addMaterialHref} className="mcl-outline-btn" data-testid="class-add-material">
      <Plus className="size-4" aria-hidden />
      {t(k("classShell.addMaterial"))}
    </Link>
  );

  return (
    <div className="mcl-scope" data-testid="class-shell">
      <div className="mcl-crumbs">
        <ClassBackButton fallback={backFallback} onBack={dashboard && !onDashboard ? backToDashboard : undefined} />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          {crumbs.map((c, i) => (
            <span key={c.label} className="contents">
              {i > 0 && <ChevronRight className="size-3.5 opacity-60" aria-hidden />}
              {c.href && i < crumbs.length - 1 ? (
                <Link href={c.href}>{c.label}</Link>
              ) : (
                <strong aria-current={i === crumbs.length - 1 ? "page" : undefined}>{c.label}</strong>
              )}
            </span>
          ))}
        </nav>
        {onDashboard && (
          <div className="cdb-crumb-actions">
            <button type="button" className="mcl-outline-btn" onClick={() => enterFromDashboard(null)} data-testid="dash-open-class">
              <ListTree className="size-4" aria-hidden />
              {t(k("classDash.openClass"))}
            </button>
            {addMaterial}
          </div>
        )}
      </div>

      {onDashboard ? <DashboardHeading /> : (
      <section className="mcl-heading">
        <div className="min-w-0">
          <p className="mcl-eyebrow">{eyebrow}</p>
          <h2>
            {title} {titleJa && <span lang="ja">({titleJa})</span>}
          </h2>
          <p className="mcl-sub">{subtitle}</p>
        </div>
        {progress && (
        <div className="mcl-progress" data-testid="class-progress">
          <div className="mcl-progress-label">
            <strong>{t(k("classShell.progress"))}</strong>
            <b>
              {progress.done} / {progress.total} ({pct}%)
            </b>
          </div>
          <div className="mcl-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <i style={{ width: `${pct}%` }} />
          </div>
        </div>
        )}
      </section>
      )}

      {virtualClass && !onDashboard && (
        <AIVirtualClassBanner open={!!virtual} onEnter={enterVirtual} onExit={leaveRoom} />
      )}

      <section
        className={`mcl-workspace${hidden || !roadmap || onDashboard ? " is-roadmap-hidden" : ""}${onDashboard ? " is-dashboard" : ""}${chatOpen && chatTool ? ` has-chat is-chat-${chatMode}` : ""}`}
        data-testid="class-workspace"
      >
        {!hidden && roadmap && !onDashboard && (
          <aside className="mcl-card mcl-roadmap" data-testid="class-roadmap" aria-label={t(k("classShell.roadmap"))}>
            <div className="mcl-roadmap-head">
              <h3>{t(k("classShell.roadmap"))}</h3>
              <button type="button" className="mcl-text-btn" onClick={() => toggleRoadmap(true)} data-testid="roadmap-hide">
                <PanelLeftClose className="size-3.5" aria-hidden />
                {t(k("classShell.hide"))}
              </button>
            </div>
            <div className="mcl-roadmap-body" data-testid="class-roadmap-body">
              {roadmap}
            </div>
          </aside>
        )}

        {onDashboard ? <ClassDashboard data={dashboard} onEnter={enterFromDashboard} /> : (
        <section className="mcl-card mcl-lesson">
          <div className="mcl-toolbar">
            {hidden && roadmap && (
              <button type="button" className="mcl-outline-btn" onClick={() => toggleRoadmap(false)} data-testid="roadmap-show">
                <ListTree className="size-4" aria-hidden />
                {t(k("classShell.show"))}
              </button>
            )}
            <div className="mcl-tabs" role="tablist" aria-label={t(k("classShell.tabs"))}>
              {tabs.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === x.id && !virtual}
                  className={`mcl-tab${tab === x.id && !virtual ? " is-active" : ""}`}
                  onClick={() => pickTab(x.id)}
                  data-testid={`class-tab-${x.id}`}
                >
                  {x.label}
                </button>
              ))}
              {virtualClass && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={!!virtual}
                  className={`mcl-tab mcl-tab-virtual${virtual ? " is-active" : ""}`}
                  onClick={() => enterVirtual()}
                  data-testid="class-tab-virtual"
                >
                  <MonitorPlay className="size-4" aria-hidden />
                  {SMART_CLASSROOM}
                  <span className="mcl-tab-new">New</span>
                </button>
              )}
            </div>
            {addMaterial}
          </div>
          <CollectZone source={{ module: collectModule, label: title }}>
            {virtual ? (
              <div role="tabpanel" data-testid="class-panel-virtual">
                <AIVirtualRoom
                  classTitle={title}
                  lesson={virtualLesson}
                  lessonText={virtual.text}
                  focus={virtual.focus}
                  progress={progress}
                  materialsNode={tools.find((x) => x.id === "materials")?.content ?? null}
                  onPractice={tabs.some((x) => x.id === "practice") ? () => pickTab("practice") : null}
                  onExit={leaveRoom}
                  explain={explain}
                />
              </div>
            ) : (
              <div role="tabpanel" ref={panelRef} data-testid={`class-panel-${tab}`}>
                {tabs.find((x) => x.id === tab)?.content}
              </div>
            )}
          </CollectZone>
          <p className="mcl-collect-hint" data-testid="class-collect-hint">
            <Bookmark className="size-3.5" aria-hidden />
            {t(k("classShell.collectHint"))}
          </p>
        </section>
        )}

        {chatOpen && chatTool && (narrow || chatMode === "full") && (
          <div className="mcl-backdrop mcl-chat-backdrop" onClick={closeChat} aria-hidden />
        )}
        {chatOpen && chatTool && chatDock}
        <aside className="mcl-tools" aria-label={t(k("classShell.tools"))}>
          {tools.map((x) => {
            const Icon = toolIcon[x.id];
            return (
              <button
                key={x.id}
                type="button"
                className={`mcl-tool${x.id === "chat" && chatOpen ? " is-active" : ""}`}
                aria-pressed={x.id === "chat" ? chatOpen : undefined}
                onClick={() => (x.id === "chat" ? (chatOpen ? closeChat() : setChatOpen(true)) : setOpenTool(x.id))}
                data-testid={`class-tool-${x.id}`}
              >
                {x.icon ?? <Icon className="size-6" aria-hidden />}
                {x.title}
              </button>
            );
          })}
        </aside>
      </section>

      {!onDashboard && footer}

      {active && (
        <Layer>
          <div className="mcl-backdrop" onClick={() => setOpenTool(null)} aria-hidden />
          <aside className="mcl-drawer" role="dialog" aria-modal="true" aria-label={active.title} data-testid="class-drawer">
            <div className="mcl-drawer-head">
              <h2>{active.title}</h2>
              <button type="button" onClick={() => setOpenTool(null)} aria-label={t(k("classShell.close"))} data-testid="class-drawer-close">
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <div className="mcl-drawer-body">{active.content}</div>
          </aside>
        </Layer>
      )}
    </div>
  );
}
