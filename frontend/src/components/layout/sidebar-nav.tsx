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
 * Sidebar MANABI (MANABI_Sidebar_Refresh, 20 Des 2026): putih bersih, teks hitam, tanpa ikon pada item.
 * Dashboard, About MANABI, Program di atas; lalu seksi Learning, Academic, Tsunagu sebagai judul (tidak dilipat);
 * Manabi Studio dan Assessment bisa dilipat (tombol asli dengan aria-expanded); Setting paling bawah.
 * Grup yang memuat route aktif dibuka otomatis. Merah hanya aksen garis kiri item aktif.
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

  /** Label item. Membaca selalu disertai 読解 kecil, kecuali bahasa Jepang (labelnya sudah 読解). */
  const text = (n: NavNode) => {
    const l = label(n);
    return (
      <span className="mnb-sb-label" lang={n.id === "manabiSensei" ? "ja" : undefined}>
        {l}
        {n.id === "reading" && l !== "読解" && (
          <span className="mnb-sb-hint" lang="ja">
            読解
          </span>
        )}
      </span>
    );
  };

  const leaf = (n: NavNode, sub: boolean) => {
    const cls = `mnb-sb-link${sub ? " mnb-sb-link-sub" : ""}`;
    if (n.soon || !n.href) {
      return (
        <div key={n.id} className={`${cls} mnb-sb-soon`} aria-disabled="true" data-testid={`nav-${n.id}`}>
          {text(n)}
          <span className="mnb-sb-chip">{t("nav.soon")}</span>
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
        {text(n)}
        {n.badge && <span className="mnb-sb-chip">{n.badge}</span>}
      </Link>
    );
  };

  /** Grup yang bisa dilipat (Manabi Studio, Assessment). */
  const group = (g: NavNode) => {
    const expanded = !!open[g.id];
    const panelId = `nav-group-${g.id}`;
    return (
      <div key={g.id} className="mnb-sb-group" data-testid={`nav-group-${g.id}`}>
        <button
          type="button"
          className="mnb-sb-toggle"
          aria-expanded={expanded}
          aria-controls={panelId}
          data-has-active={containsActive(g, activeId)}
          onClick={() => toggle(g.id)}
        >
          <span className="mnb-sb-label">{label(g)}</span>
          <ChevronDown className="mnb-sb-chevron" aria-hidden />
        </button>
        <div id={panelId} className="mnb-sb-submenu" hidden={!expanded}>
          {g.children!.map((c) => (c.children ? group(c) : leaf(c, true)))}
        </div>
      </div>
    );
  };

  /** Seksi utama (Learning, Academic, Tsunagu): judul tetap, isinya selalu tampil. */
  const section = (s: NavNode) => (
    <section key={s.id} className="mnb-sb-section" aria-labelledby={`nav-section-${s.id}`} data-testid={`nav-section-${s.id}`}>
      <h3 id={`nav-section-${s.id}`} className="mnb-sb-heading">
        {label(s)}
      </h3>
      {s.children!.map((c) => (c.children ? group(c) : leaf(c, false)))}
    </section>
  );

  const top = nav.filter((n) => !n.children);
  return (
    <nav aria-label={t("nav.mainNav")} className="mnb-sb-nav">
      <div className="mnb-sb-main">{top.map((n) => leaf(n, false))}</div>
      {nav.filter((n) => n.children).map(section)}
      <section className="mnb-sb-section mnb-sb-settings">{leaf(NAV_SETTINGS, false)}</section>
    </nav>
  );
}
