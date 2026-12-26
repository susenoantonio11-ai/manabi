"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Globe, Menu, Search, X } from "lucide-react";
import { ManabiLogo } from "@/components/brand/manabi-logo";
import { AUTH_LOCALE_LABELS, AUTH_LOCALES } from "@/lib/i18n/auth-i18n";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { ALL_LINKS, LANDING_MENU, type NavItem } from "./landing-menu";
import { MyLearning, Notices, ProfileMenu, QuickIcons, useLandingAccount } from "./landing-account";
import type { LandingText } from "./landing-i18n";
import { useLandingText } from "./use-landing-text";

/** Isi panel Program dan Fitur: huruf atau foto Sensei, nama, dan satu baris keterangan. Sama di komputer dan ponsel. */
function PanelLinks({ item, T, onPick, menu }: { item: NavItem; T: LandingText; onPick: () => void; menu?: boolean }) {
  return item.children?.map((c, i) => (
    <Link key={c.key} href={c.href} role={menu ? "menuitem" : undefined} className="lp-panel-link" onClick={onPick} data-testid={`lp-menu-${c.key}`}>
      {c.ja ? (
        <span className="lp-panel-ja" lang="ja" aria-hidden>
          {c.ja}
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- foto kecil dari /public
        <img className="lp-panel-ja" src={MANABI_SENSEI.icon} alt="" width={MANABI_SENSEI.iconSize} height={MANABI_SENSEI.iconSize} />
      )}
      <span className="lp-panel-text">
        <b>
          {item.numbered && `${i + 1}. `}
          {T.links[c.key]}
          {c.isNew && <span className="lp-new">{T.isNew}</span>}
        </b>
        <small>{T.about[c.key]}</small>
      </span>
    </Link>
  ));
}

export function LandingNav() {
  const { T, locale, setLocale } = useLandingText();
  const acc = useLandingAccount();
  const pathname = usePathname();
  // Menu aktif: Beranda hanya di "/"; selain itu menu yang memuat tautan paling spesifik untuk halaman ini
  // (mis. /practice/reading/library milik Fitur, /practice/reading milik Program).
  const under = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const owner = LANDING_MENU.filter((m) => m.key !== "home").flatMap((m) => [...(m.children ?? []), ...(m.href ? [{ href: m.href }] : [])].filter((c) => under(c.href)).map((c) => ({ key: m.key, len: c.href.length })))
    .sort((a, b) => b.len - a.len)[0]?.key;
  const isActive = (m: (typeof LANDING_MENU)[number]) => (m.key === "home" ? pathname === "/" : m.key === owner || (m.key === "features" && under("/mock-exam"))); // ruang ujian ikut Smart Exam Room
  const [mobile, setMobile] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(null);
        setMobile(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, []);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = ALL_LINKS.map((l) => ({ href: l.href, label: T.links[l.key] }));
    return t ? list.filter((l) => l.label.toLowerCase().includes(t)) : list;
  }, [q, T]);

  return (
    <header className="lp-header" data-testid="lp-header">
      <div className="lp-wrap lp-header-row" ref={ref}>
        <ManabiLogo size="sm" tagline href="/" className="lp-logo" testId="lp-logo" />
        <nav className="lp-nav" aria-label={T.nav.aria}>
          {LANDING_MENU.map((m) =>
            m.children ? (
              <div key={m.key} className="lp-dd">
                <button
                  type="button"
                  className={isActive(m) ? "lp-nav-item is-active" : "lp-nav-item"}
                  aria-expanded={open === m.key}
                  aria-haspopup="true"
                  onClick={() => setOpen(open === m.key ? null : m.key)}
                >
                  {T.nav[m.key]} <ChevronDown className="size-4" aria-hidden />
                </button>
                {open === m.key && (
                  <div className="lp-dd-menu lp-panel" role="menu" aria-label={T.nav[m.key]} data-testid={`lp-panel-${m.key}`}>
                    <PanelLinks item={m} T={T} onPick={() => setOpen(null)} menu />
                  </div>
                )}
              </div>
            ) : (
              <Link
                key={m.key}
                href={m.href ?? "/"}
                className={isActive(m) ? "lp-nav-item is-active" : "lp-nav-item"}
                aria-current={isActive(m) ? "page" : undefined}
                onClick={() => setOpen(null)}
              >
                {T.nav[m.key]}
              </Link>
            ),
          )}
        </nav>
        <div className="lp-header-actions">
          {/* Kolom pencarian memanjang (user 2026-12-21: ruang bekas menu Materi). Layar sempit: ikon saja. */}
          <div className="lp-dd lp-searchbox">
            <label className="lp-search-field">
              <Search className="size-4" aria-hidden />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setOpen("search");
                }}
                onFocus={() => setOpen("search")}
                placeholder={T.nav.searchPlaceholder}
                aria-label={T.nav.searchKeyword}
                data-testid="lp-search-field"
              />
            </label>
            <button
              type="button"
              className="lp-icon-btn lp-search-icon"
              aria-label={T.nav.search}
              aria-expanded={open === "search"}
              onClick={() => setOpen(open === "search" ? null : "search")}
            >
              <Search className="size-5" aria-hidden />
            </button>
            {open === "search" && (
              <div className="lp-dd-menu is-right lp-search" role="dialog" aria-label={T.nav.search}>
                <input className="lp-search-inner" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.nav.searchPlaceholder} aria-label={T.nav.searchKeyword} />
                {results.length ? (
                  results.map((r) => (
                    <Link key={r.href + r.label} href={r.href} onClick={() => setOpen(null)}>
                      {r.label}
                    </Link>
                  ))
                ) : (
                  <p className="lp-search-empty">{T.nav.noResult}</p>
                )}
              </div>
            )}
          </div>
          <div className="lp-dd lp-lang">
            <button
              type="button"
              className="lp-icon-btn is-wide"
              aria-label={`${T.nav.language}: ${AUTH_LOCALE_LABELS[locale]}`}
              aria-expanded={open === "lang"}
              onClick={() => setOpen(open === "lang" ? null : "lang")}
              data-testid="lp-lang"
            >
              <Globe className="size-5" aria-hidden /> {locale.toUpperCase()} <ChevronDown className="size-4" aria-hidden />
            </button>
            {open === "lang" && (
              <div className="lp-dd-menu is-right" role="menu">
                {AUTH_LOCALES.map((l) => (
                  <button
                    key={l}
                    type="button"
                    role="menuitemradio"
                    aria-checked={locale === l}
                    lang={l}
                    className={locale === l ? "lp-dd-option is-on" : "lp-dd-option"}
                    onClick={() => {
                      setLocale(l);
                      setOpen(null);
                    }}
                    data-testid={`lp-lang-${l}`}
                  >
                    {AUTH_LOCALE_LABELS[l]}
                  </button>
                ))}
              </div>
            )}
          </div>
          <MyLearning acc={acc} open={open} setOpen={setOpen} />
          <QuickIcons acc={acc} />
          {acc.state === "user" ? (
            <>
              <Notices acc={acc} open={open} setOpen={setOpen} />
              <ProfileMenu acc={acc} open={open} setOpen={setOpen} />
            </>
          ) : (
            <>
              <Link href="/login" className="lp-btn lp-btn-outline lp-btn-sm lp-hide-sm" data-testid="lp-login" onClick={() => setLocale(locale)}>
                {T.nav.login}
              </Link>
              <Link href="/register" className="lp-btn lp-btn-red lp-btn-sm" data-testid="lp-register" onClick={() => setLocale(locale)}>
                {T.nav.register}
              </Link>
            </>
          )}
          <button
            type="button"
            className="lp-menu-btn"
            aria-expanded={mobile}
            aria-controls="lp-mobile-nav"
            aria-label={mobile ? T.nav.closeMenu : T.nav.openMenu}
            onClick={() => {
              setOpen(null); // panel lonceng atau profil tidak boleh menutupi menu
              setMobile((v) => !v);
            }}
          >
            {mobile ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
      {mobile && (
        <nav id="lp-mobile-nav" className="lp-mobile-nav" aria-label={T.nav.ariaMobile}>
          {LANDING_MENU.map((m) =>
            m.children ? (
              <details key={m.key}>
                <summary>{T.nav[m.key]}</summary>
                <PanelLinks item={m} T={T} onPick={() => setMobile(false)} />
              </details>
            ) : (
              <Link key={m.key} href={m.href ?? "/"} onClick={() => setMobile(false)}>
                {T.nav[m.key]}
              </Link>
            ),
          )}
          <Link href="/analytics" onClick={() => setMobile(false)}>
            {T.account.analytics}
          </Link>
          <Link href="/program" onClick={() => setMobile(false)}>
            {T.account.cart}
          </Link>
          {acc.state !== "user" && (
            <Link
              href="/login"
              onClick={() => {
                setLocale(locale);
                setMobile(false);
              }}
            >
              {T.nav.login}
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
