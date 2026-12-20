"use client";

/**
 * Shell kelas MANABI (standar permanen, docs/design/introduce-to-japanese/MANABI_CLASS_FEATURE_STANDARD.md).
 * Dipakai ulang oleh setiap halaman kelas: tombol Back, breadcrumb, judul kelas, progres, Roadmap Kelas yang bisa
 * disembunyikan, tab Class/Slide/Materi/Latihan, alat cepat Peserta/Chat/Materi/Tugas, dan Tambah Materi khusus
 * admin (peran diperiksa juga di backend, endpoint Content Studio hanya untuk admin).
 * Semua teks hitam (aturan proyek), merah hanya aksen non-teks.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronRight, ClipboardList, FileText, ListTree, PanelLeftClose, Plus, UsersRound, X, type LucideIcon } from "lucide-react";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;
const ROADMAP_KEY = "manabi.class.roadmapHidden";

/** Tombol Back standar: kembali ke halaman sebelumnya (riwayat router), atau ke rute induk bila dibuka langsung. */
export function ClassBackButton({ fallback }: { fallback: string }) {
  const { t } = useI18n();
  const router = useRouter();
  return (
    <button
      type="button"
      className="mcl-back"
      data-testid="class-back"
      onClick={() => {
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
}: {
  backFallback: string;
  crumbs: { label: string; href?: string }[];
  eyebrow: string;
  title: string;
  titleJa?: string;
  subtitle: ReactNode;
  progress: { done: number; total: number };
  roadmap: ReactNode;
  tabs: ClassTab[];
  tab: string;
  onTab: (id: string) => void;
  tools: ClassTool[];
  addMaterialHref: string;
  canAddMaterial: boolean;
  footer?: ReactNode;
}) {
  const { t } = useI18n();
  const [hidden, setHidden] = useState(false);
  const [openTool, setOpenTool] = useState<ClassTool["id"] | null>(null);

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
    if (!openTool) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenTool(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openTool]);

  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  const active = tools.find((x) => x.id === openTool) ?? null;
  const toolIcon: Record<ClassTool["id"], LucideIcon> = { participants: UsersRound, chat: UsersRound, materials: FileText, assignments: ClipboardList };

  return (
    <div className="mcl-scope" data-testid="class-shell">
      <div className="mcl-crumbs">
        <ClassBackButton fallback={backFallback} />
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
      </div>

      <section className="mcl-heading">
        <div className="min-w-0">
          <p className="mcl-eyebrow">{eyebrow}</p>
          <h2>
            {title} {titleJa && <span lang="ja">({titleJa})</span>}
          </h2>
          <p className="mcl-sub">{subtitle}</p>
        </div>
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
      </section>

      <section className={`mcl-workspace${hidden ? " is-roadmap-hidden" : ""}`} data-testid="class-workspace">
        {!hidden && (
          <aside className="mcl-card mcl-roadmap" data-testid="class-roadmap" aria-label={t(k("classShell.roadmap"))}>
            <div className="mcl-roadmap-head">
              <h3>{t(k("classShell.roadmap"))}</h3>
              <button type="button" className="mcl-text-btn" onClick={() => toggleRoadmap(true)} data-testid="roadmap-hide">
                <PanelLeftClose className="size-3.5" aria-hidden />
                {t(k("classShell.hide"))}
              </button>
            </div>
            {roadmap}
          </aside>
        )}

        <section className="mcl-card mcl-lesson">
          <div className="mcl-toolbar">
            {hidden && (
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
                  aria-selected={tab === x.id}
                  className={`mcl-tab${tab === x.id ? " is-active" : ""}`}
                  onClick={() => onTab(x.id)}
                  data-testid={`class-tab-${x.id}`}
                >
                  {x.label}
                </button>
              ))}
            </div>
            {canAddMaterial && (
              <Link href={addMaterialHref} className="mcl-outline-btn" data-testid="class-add-material">
                <Plus className="size-4" aria-hidden />
                {t(k("classShell.addMaterial"))}
              </Link>
            )}
          </div>
          <div role="tabpanel" data-testid={`class-panel-${tab}`}>
            {tabs.find((x) => x.id === tab)?.content}
          </div>
        </section>

        <aside className="mcl-tools" aria-label={t(k("classShell.tools"))}>
          {tools.map((x) => {
            const Icon = toolIcon[x.id];
            return (
              <button key={x.id} type="button" className="mcl-tool" onClick={() => setOpenTool(x.id)} data-testid={`class-tool-${x.id}`}>
                {x.icon ?? <Icon className="size-6" aria-hidden />}
                {x.title}
              </button>
            );
          })}
        </aside>
      </section>

      {footer}

      {active && (
        <>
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
        </>
      )}
    </div>
  );
}
