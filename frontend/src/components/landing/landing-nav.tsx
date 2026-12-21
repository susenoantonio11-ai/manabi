"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { ManabiLogo } from "@/components/brand/manabi-logo";

export const LANDING_NAV = [
  { href: "#beranda", label: "Beranda" },
  { href: "#program", label: "Program" },
  { href: "#simulasi", label: "Simulasi Ujian" },
  { href: "#unggulan", label: "Program Unggulan" },
  { href: "#keunggulan", label: "Keunggulan" },
] as const;

/** Header landing page publik: lambang + tagline MANABI, menu anchor, Masuk dan Daftar. */
export function LandingNav() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="lp-header" data-testid="lp-header">
      <div className="lp-wrap lp-header-row">
        <ManabiLogo size="sm" tagline href="/" className="lp-logo" testId="lp-logo" />
        <nav className="lp-nav" aria-label="Navigasi utama">
          {LANDING_NAV.map((n) => (
            <a key={n.href} href={n.href}>
              {n.label}
            </a>
          ))}
        </nav>
        <div className="lp-header-actions">
          <Link href="/login" className="lp-btn lp-btn-outline lp-btn-sm" data-testid="lp-login">
            Masuk
          </Link>
          <Link href="/register" className="lp-btn lp-btn-red lp-btn-sm" data-testid="lp-register">
            Daftar
          </Link>
          <button
            type="button"
            className="lp-menu-btn"
            aria-expanded={open}
            aria-controls="lp-mobile-nav"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="lp-mobile-nav" className="lp-mobile-nav" aria-label="Navigasi utama (seluler)">
          {LANDING_NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setOpen(false)}>
              {n.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
