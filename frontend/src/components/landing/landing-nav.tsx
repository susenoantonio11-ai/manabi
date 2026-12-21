"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Globe, House, Menu, Search, X } from "lucide-react";
import { ManabiLogo } from "@/components/brand/manabi-logo";
import { ALL_LINKS, LANDING_MENU } from "./landing-menu";

export function LandingNav() {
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
    return t ? ALL_LINKS.filter((l) => l.label.toLowerCase().includes(t)) : ALL_LINKS;
  }, [q]);

  return (
    <header className="lp-header" data-testid="lp-header">
      <div className="lp-wrap lp-header-row" ref={ref}>
        <ManabiLogo size="sm" tagline href="/" className="lp-logo" testId="lp-logo" />
        <nav className="lp-nav" aria-label="Navigasi utama">
          {LANDING_MENU.map((m, i) =>
            m.children ? (
              <div key={m.label} className="lp-dd">
                <button
                  type="button"
                  className="lp-nav-item"
                  aria-expanded={open === m.label}
                  aria-haspopup="true"
                  onClick={() => setOpen(open === m.label ? null : m.label)}
                >
                  {m.label} <ChevronDown className="size-4" aria-hidden />
                </button>
                {open === m.label && (
                  <div className="lp-dd-menu" role="menu">
                    {m.children.map((c) => (
                      <Link key={c.href} href={c.href} role="menuitem" onClick={() => setOpen(null)}>
                        {c.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <a key={m.label} href={m.href} className={i === 0 ? "lp-nav-item is-active" : "lp-nav-item"} aria-current={i === 0 ? "page" : undefined}>
                {i === 0 && <House className="size-4" aria-hidden />}
                {m.label}
              </a>
            ),
          )}
        </nav>
        <div className="lp-header-actions">
          <div className="lp-dd">
            <button type="button" className="lp-icon-btn" aria-label="Cari program" aria-expanded={open === "search"} onClick={() => setOpen(open === "search" ? null : "search")}>
              <Search className="size-5" aria-hidden />
            </button>
            {open === "search" && (
              <div className="lp-dd-menu is-right lp-search" role="dialog" aria-label="Cari program">
                <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari program atau fitur" aria-label="Kata kunci" />
                {results.length ? (
                  results.map((r) => (
                    <Link key={r.href + r.label} href={r.href} onClick={() => setOpen(null)}>
                      {r.label}
                    </Link>
                  ))
                ) : (
                  <p className="lp-search-empty">Tidak ada hasil.</p>
                )}
              </div>
            )}
          </div>
          <div className="lp-dd lp-lang">
            <button type="button" className="lp-icon-btn is-wide" aria-label="Bahasa: Indonesia" aria-expanded={open === "lang"} onClick={() => setOpen(open === "lang" ? null : "lang")}>
              <Globe className="size-5" aria-hidden /> ID <ChevronDown className="size-4" aria-hidden />
            </button>
            {open === "lang" && (
              <div className="lp-dd-menu is-right" role="menu">
                <span className="lp-dd-static is-on">Indonesia</span>
                <span className="lp-dd-static">English (segera)</span>
                <span className="lp-dd-static">日本語 (segera)</span>
              </div>
            )}
          </div>
          <Link href="/login" className="lp-btn lp-btn-outline lp-btn-sm lp-hide-sm" data-testid="lp-login">
            Masuk
          </Link>
          <Link href="/register" className="lp-btn lp-btn-red lp-btn-sm" data-testid="lp-register">
            Daftar
          </Link>
          <button
            type="button"
            className="lp-menu-btn"
            aria-expanded={mobile}
            aria-controls="lp-mobile-nav"
            aria-label={mobile ? "Tutup menu" : "Buka menu"}
            onClick={() => setMobile((v) => !v)}
          >
            {mobile ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
      {mobile && (
        <nav id="lp-mobile-nav" className="lp-mobile-nav" aria-label="Navigasi utama (seluler)">
          {LANDING_MENU.map((m) =>
            m.children ? (
              <details key={m.label}>
                <summary>{m.label}</summary>
                {m.children.map((c) => (
                  <Link key={c.href} href={c.href} onClick={() => setMobile(false)}>
                    {c.label}
                  </Link>
                ))}
              </details>
            ) : (
              <a key={m.label} href={m.href} onClick={() => setMobile(false)}>
                {m.label}
              </a>
            ),
          )}
          <Link href="/login" onClick={() => setMobile(false)}>
            Masuk
          </Link>
        </nav>
      )}
    </header>
  );
}
