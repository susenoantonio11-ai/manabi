"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { NAV_SETTINGS, activeNavId, containsActive, navFor, navGroupIds, type NavNode } from "@/lib/navigation";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const OPEN_STORAGE_KEY = "manabi.sidebar.tree";

/**
 * Sidebar MANABI Student Portal: Dashboard, About MANABI, Program, Learning (Student Portal, Manabi Studio),
 * Academic (Assessment, My Journey, Information, Question Bank, Library Studio), Tsunagu, lalu Setting.
 * Grup bertingkat bisa dilipat (tombol asli dengan aria-expanded). Grup yang memuat route aktif dibuka otomatis.
 */
export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const { user } = useAuth();
  const nav = navFor(user?.role);
  const activeId = activeNavId(pathname);
  const [open, setOpen] = useState<Record<string, boolean>>(() => Object.fromEntries(navGroupIds().map((id) => [id, true])));

  // Pulihkan pilihan buka/tutup terakhir setelah mount (render server selalu default)
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(OPEN_STORAGE_KEY) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan preferensi dari localStorage setelah hydration
      if (saved && typeof saved === "object") setOpen((s) => ({ ...s, ...saved }));
    } catch {
      // abaikan, pakai default
    }
  }, []);

  // Grup yang memuat halaman aktif dibuka otomatis saat route berubah, tetapi tetap bisa dilipat
  useEffect(() => {
    const ids = navGroupIds().filter((id) => {
      const find = (nodes: NavNode[]): NavNode | undefined =>
        nodes.reduce<NavNode | undefined>((f, n) => f ?? (n.id === id ? n : n.children && find(n.children)), undefined);
      const node = find(nav);
      return node ? containsActive(node, activeId) : false;
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkron dengan route aktif
    if (ids.length) setOpen((s) => (ids.every((id) => s[id]) ? s : { ...s, ...Object.fromEntries(ids.map((id) => [id, true])) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  const toggle = (id: string) =>
    setOpen((s) => {
      const next = { ...s, [id]: !s[id] };
      try {
        window.localStorage.setItem(OPEN_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // abaikan
      }
      return next;
    });

  const label = (n: NavNode) => t(`nav.item.${n.id}` as I18nKey);

  const leaf = (n: NavNode, depth: number) => {
    const Icon = n.icon;
    const cls = `manabi-sidebar-item group manabi-sidebar-depth-${depth}`;
    if (n.soon || !n.href) {
      return (
        <div key={n.id} className={`${cls} manabi-sidebar-soon`} aria-disabled="true" data-testid={`nav-${n.id}`}>
          <Icon className="manabi-sidebar-icon shrink-0" strokeWidth={1.7} aria-hidden />
          <span className="flex-1 truncate">{label(n)}</span>
          <span className="manabi-sidebar-chip manabi-sidebar-chip-soon">{t("nav.soon")}</span>
        </div>
      );
    }
    const active = n.id === activeId;
    return (
      <Link
        key={n.id}
        href={n.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        data-active={active}
        data-testid={`nav-${n.id}`}
        className={cls}
      >
        <Icon className="manabi-sidebar-icon shrink-0" strokeWidth={1.7} aria-hidden />
        <span className="flex-1 truncate" lang={n.id === "manabiSensei" ? "ja" : undefined}>
          {label(n)}
        </span>
        {n.badge && <span className="manabi-sidebar-chip">{n.badge}</span>}
      </Link>
    );
  };

  const group = (g: NavNode, depth: number) => {
    const expanded = !!open[g.id];
    const Icon = g.icon;
    const panelId = `nav-group-${g.id}`;
    return (
      <div key={g.id} className={`manabi-sidebar-group manabi-sidebar-depth-${depth}`} data-testid={`nav-group-${g.id}`}>
        <button
          type="button"
          className={`manabi-sidebar-toggle manabi-sidebar-toggle-${depth}`}
          aria-expanded={expanded}
          aria-controls={panelId}
          data-has-active={containsActive(g, activeId)}
          onClick={() => toggle(g.id)}
        >
          <Icon className="manabi-sidebar-icon shrink-0" strokeWidth={1.8} aria-hidden />
          <span className="flex-1 truncate text-left">{label(g)}</span>
          <ChevronDown className="manabi-sidebar-chevron size-4 shrink-0" aria-hidden />
        </button>
        <div id={panelId} className="manabi-sidebar-subnav" hidden={!expanded}>
          {g.children!.map((c) => node(c, depth + 1))}
        </div>
      </div>
    );
  };

  const node = (n: NavNode, depth: number) => (n.children ? group(n, depth) : leaf(n, depth));

  return (
    <nav aria-label={t("nav.mainNav")} className="manabi-sidebar-nav">
      {nav.map((n) => (n.children ? node(n, 0) : <div key={n.id} className="manabi-sidebar-single">{leaf(n, 0)}</div>))}
      <div className="manabi-sidebar-single manabi-sidebar-settings">{leaf(NAV_SETTINGS, 0)}</div>
    </nav>
  );
}
