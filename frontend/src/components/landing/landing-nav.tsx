"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Globe, House, LayoutGrid, Menu, X } from "lucide-react";
import { ManabiLogo } from "@/components/brand/manabi-logo";
import { AUTH_LOCALE_LABELS, AUTH_LOCALES } from "@/lib/i18n/auth-i18n";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { isFocusPage } from "@/lib/focus-pages";
import { ABOUT_LINKS, FEATURE_LINKS, PROGRAM_LINKS, TSUNAGU_HREF, type PanelLink } from "./landing-menu";
import { MyLearning, Notices, ProfileMenu, useLandingAccount, useNotices } from "./landing-account";
import { LandingPromo } from "./landing-promo";
import { LandingSearch } from "./landing-search";
import { useLandingText } from "./use-landing-text";

/** Halaman aktif = tautan paling spesifik (/practice/reading/library milik Artikel, bukan Reading Master Class). */
function currentHref(pathname: string) {
  if (pathname.startsWith("/mock-exam")) return "/exam"; // ruang simulasi ikut Smart Exam Room
  return [...PROGRAM_LINKS, ...FEATURE_LINKS, ...ABOUT_LINKS]
    .map((c) => c.href)
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];
}

/** Kotak huruf atau foto Sensei, nama, dan satu baris keterangan. */
function PanelLinks({ items, group, current, onPick }: { items: PanelLink[]; group: "program" | "features"; current?: string; onPick: () => void }) {
  const { T } = useLandingText();
  return (
    <div className={`lp-panel-list is-${group}`}>
      {items.map((c) => (
        <Link key={c.key} href={c.href} className="lp-panel-link" aria-current={c.href === current ? "page" : undefined} onClick={onPick} data-testid={`lp-menu-${c.key}`}>
          {c.ja ? (
            <span className="lp-panel-ja" lang="ja" style={{ background: c.bg }} aria-hidden>
              {c.ja}
            </span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- foto kecil dari /public
            <img className="lp-panel-ja" style={{ background: c.bg }} src={MANABI_SENSEI.icon} alt="" width={MANABI_SENSEI.iconSize} height={MANABI_SENSEI.iconSize} />
          )}
          <span className="lp-panel-text">
            <b>
              {T.links[c.key]}
              {c.isNew && <span className="lp-new">{T.isNew}</span>}
            </b>
            <small>{T.about[c.key]}</small>
          </span>
        </Link>
      ))}
    </div>
  );
}

/**
 * Header semua halaman (docs/143): pita pengumuman, lalu papan nama stasiun berisi lambang, Beranda, Jelajahi, pencarian, bahasa,
 * My Learning, lonceng, dan akun. Di beranda papannya bersudut bulat di atas warna kuning.
 */
export function LandingNav() {
  const { T, locale, setLocale } = useLandingText();
  const acc = useLandingAccount();
  const notices = useNotices(acc);
  const pathname = usePathname();
  const current = currentHref(pathname);
  const [open, setOpen] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setOpen(null);
  const exploring = open === "explore";
  const toggle = () => setOpen(exploring ? null : "explore");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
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

  const home = (
    <Link href="/" className="lp-home" aria-label={T.nav.home} aria-current={pathname === "/" ? "page" : undefined} onClick={close} data-testid="lp-home">
      <House className="size-4" aria-hidden /> <span>{T.nav.home}</span>
    </Link>
  );
  const explore = (
    <button type="button" className="lp-explore" aria-expanded={exploring} aria-controls="lp-panel" onClick={toggle} data-testid="lp-explore">
      <LayoutGrid className="size-4" aria-hidden /> {T.nav.explore} <ChevronDown className="size-4" aria-hidden />
    </button>
  );

  return (
    <div className="contents" ref={ref}>
      <LandingPromo {...notices} />
      <header className={pathname === "/" ? "lp-header is-sign" : "lp-header"} data-testid="lp-header">
        <div className="lp-wrap lp-header-row">
          <ManabiLogo size="sm" tagline href="/" className="lp-logo" testId="lp-logo" />
          {home}
          {explore}
          <LandingSearch id="search" open={open} setOpen={setOpen} />
          <div className="lp-header-actions">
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
            {acc.state === "user" ? (
              <>
                <div className="lp-ml">
                  <MyLearning acc={acc} open={open} setOpen={setOpen} />
                </div>
                <Notices items={notices.items} open={open} setOpen={setOpen} />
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
            <button type="button" className="lp-menu-btn" aria-expanded={exploring} aria-controls="lp-panel" aria-label={exploring ? T.nav.closeMenu : T.nav.openMenu} onClick={toggle}>
              {exploring ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
            </button>
          </div>
        </div>
        {exploring && (
          <nav id="lp-panel" className="lp-panel" aria-label={T.nav.aria} data-testid="lp-panel">
            <div className="lp-wrap">
              <div className="lp-panel-grid">
                {/* Halaman kelas dan ujian di ponsel tidak punya baris kedua, jadi Beranda juga ada di sini */}
                <Link href="/" className="lp-panel-home" onClick={close} data-testid="lp-panel-home">
                  <House className="size-5" aria-hidden /> {T.nav.home}
                </Link>
                <section>
                  <h2>{T.nav.program}</h2>
                  <PanelLinks items={PROGRAM_LINKS} group="program" current={current} onPick={close} />
                </section>
                <section>
                  <h2>{T.nav.features}</h2>
                  <PanelLinks items={FEATURE_LINKS} group="features" current={current} onPick={close} />
                </section>
                <div className="lp-panel-side">
                  <Link href={TSUNAGU_HREF} className="lp-panel-tsunagu" onClick={close} data-testid="lp-menu-tsunagu">
                    <span lang="ja" aria-hidden>
                      繋
                    </span>
                    <b>{T.nav.community}</b>
                    <small>{T.nav.communityAbout}</small>
                  </Link>
                  <section>
                    <h2>{T.nav.aboutManabi}</h2>
                    {ABOUT_LINKS.map((c) => (
                      <Link key={c.key} href={c.href} className="lp-panel-link" aria-current={c.href === current ? "page" : undefined} onClick={close} data-testid={`lp-menu-${c.key}`}>
                        {T.links[c.key]}
                      </Link>
                    ))}
                  </section>
                </div>
                {/* Ponsel: pilihan bahasa dan tombol Masuk tidak muat di header */}
                <div className="lp-panel-foot">
                  {AUTH_LOCALES.map((l) => (
                    <button key={l} type="button" lang={l} aria-pressed={locale === l} onClick={() => setLocale(l)} data-testid={`lp-panel-lang-${l}`}>
                      {AUTH_LOCALE_LABELS[l]}
                    </button>
                  ))}
                  {acc.state !== "user" && (
                    <Link href="/login" className="lp-btn lp-btn-outline lp-btn-sm" onClick={close}>
                      {T.nav.login}
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </nav>
        )}
      </header>
      {!isFocusPage(pathname) && (
        <div className={pathname === "/" ? "lp-wrap lp-tools is-sign" : "lp-wrap lp-tools"}>
          {home}
          {explore}
          <LandingSearch id="search-phone" open={open} setOpen={setOpen} />
        </div>
      )}
    </div>
  );
}
