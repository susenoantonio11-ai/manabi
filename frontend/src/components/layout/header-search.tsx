"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { NAV_SETTINGS, navFor, navLinks } from "@/lib/navigation";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

/**
 * Pencarian cepat di header: mencari menu dan halaman MANABI (label dalam bahasa aktif, juga label
 * bahasa lain lewat id menu) lalu membuka halaman yang dipilih. Pintasan keyboard Ctrl/⌘ + K.
 * Hanya menampilkan route yang ada dan sesuai role (menu admin tidak muncul untuk learner).
 */
export function HeaderSearch() {
  const router = useRouter();
  const { t } = useI18n();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const items = useMemo(() => {
    // Dashboard, About, Program sementara mengarah ke Student Portal, jadi tidak ditampilkan dua kali
    const skip = new Set(["dashboard", "about", "program"]);
    const all = navLinks([...navFor(user?.role), NAV_SETTINGS]).filter((l) => !skip.has(l.id));
    const needle = q.trim().toLowerCase();
    return all
      .map((l) => ({ id: l.id, href: l.href!, label: t(`nav.item.${l.id}` as I18nKey), Icon: l.icon }))
      .filter((l) => !needle || l.label.toLowerCase().includes(needle) || l.id.toLowerCase().includes(needle) || l.href.includes(needle));
  }, [q, t, user?.role]);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((s) => Math.min(s + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => Math.max(s - 1, 0));
    } else if (e.key === "Enter" && items[sel]) {
      e.preventDefault();
      go(items[sel].href);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQ("");
      }}
    >
      <DialogTrigger asChild>
        <button type="button" className="manabi-search-pill" aria-label={t("nav.search")} data-testid="header-search">
          <Search className="size-[18px] shrink-0" strokeWidth={2} aria-hidden />
          <span className="manabi-search-pill-text">{t("nav.searchPlaceholder")}</span>
          <kbd aria-hidden>⌘ K</kbd>
        </button>
      </DialogTrigger>
      <DialogContent className="manabi-search-dialog gap-0 p-0 sm:max-w-lg">
        <DialogHeader className="sr-only">
          <DialogTitle>{t("nav.search")}</DialogTitle>
          <DialogDescription>{t("nav.searchDesc")}</DialogDescription>
        </DialogHeader>
        <div className="manabi-search-field">
          <Search className="size-5 shrink-0" aria-hidden />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={t("nav.searchPlaceholder")}
            aria-label={t("nav.search")}
            aria-controls="manabi-search-results"
            data-testid="header-search-input"
          />
        </div>
        <ul id="manabi-search-results" role="listbox" aria-label={t("nav.searchResults")} className="manabi-search-results">
          {items.length === 0 && <li className="manabi-search-empty">{t("nav.searchEmpty")}</li>}
          {items.map((it, i) => (
            <li key={it.id} role="option" aria-selected={i === sel}>
              <button type="button" onMouseEnter={() => setSel(i)} onClick={() => go(it.href)} data-selected={i === sel}>
                <it.Icon className="size-4 shrink-0" strokeWidth={1.8} aria-hidden />
                <span className="flex-1 truncate text-left">{it.label}</span>
                {i === sel && <CornerDownLeft className="size-3.5 opacity-60" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
