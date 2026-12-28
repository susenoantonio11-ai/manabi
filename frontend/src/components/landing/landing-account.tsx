"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import {
  FileUp,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  Copy,
  CreditCard,
  IdCard,
  Bell,
  Clapperboard,
  Languages,
  Layers,
  LogOut,
  MessageCircle,
  ReceiptText,
  Settings,
  ShieldCheck,
  CalendarClock,
  User as UserIcon,
  type LucideIcon,
} from "lucide-react";
import { CONTROL_ROOM_HREF } from "@/lib/control-room";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { api } from "@/lib/api";
import { CARD_KINDS, FLASHCARD_HREF } from "@/lib/flashcard-links";
import { cardStatsSchema } from "@/lib/card-schemas";
import { AUTH_LOCALE_LABELS, AUTH_LOCALES, INTL_LOCALE } from "@/lib/i18n/auth-i18n";
import { studentLoginHref } from "@/lib/student-login";
import { myEnrollmentsSchema, PROGRAM_HREF, PROGRAM_TEXT, type MyEnrollments, type ProgramSlug } from "@/lib/programs";
import { userSchema, type User } from "@/lib/schemas";
import { useLandingTheme, type LandingBg } from "./landing-theme";
import { ViewBar } from "./view-bar";
import { useLandingText } from "./use-landing-text";

/**
 * Kontrol akun di header landing (user 2026-12-21, acuan "MANABI Japanese Learning Dashboard"):
 * My Learning (badge = jumlah enrollment aktif), dan menu profil.
 * Semua angka dari data nyata: GET /users/me dan GET /programs/enrollments. Tidak ada badge palsu
 * (Notifikasi/Pesan tidak diberi angka karena belum ada datanya). Item tanpa halaman ditandai "Segera".
 */

type Account =
  | { state: "loading" }
  | { state: "anon" }
  | { state: "user"; user: User; data: MyEnrollments | null; loadedAt: number };

function useAccountLoader() {
  const [acc, setAcc] = useState<Account>({ state: "loading" });
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const user = await api("/users/me", userSchema);
        const data = await api("/programs/enrollments", myEnrollmentsSchema).catch(() => null);
        if (alive) setAcc({ state: "user", user, data, loadedAt: Date.now() });
      } catch {
        // 401 (belum login) atau server tidak terjangkau: tampilkan kontrol untuk pengunjung
        if (alive) setAcc({ state: "anon" });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  return acc;
}

const AccountContext = createContext<Account>({ state: "loading" });

/** Satu kali ambil data akun untuk seluruh landing (header, hero, CTA). */
export function LandingAccountProvider({ children }: { children: ReactNode }) {
  const acc = useAccountLoader();
  return (
    <AccountContext.Provider value={acc}>
      {children}
      {acc.state === "user" && acc.user.viewing && <ViewBar />}
    </AccountContext.Provider>
  );
}

export function useLandingAccount() {
  return useContext(AccountContext);
}

/**
 * Tujuan tombol "Mulai Perjalanan Belajar" (user 2026-12-21): pengunjung -> daftar; sudah login tanpa program aktif ->
 * daftar program di beranda; sudah punya program aktif -> program aktif pertama (My Learning).
 */
export function journeyHref(acc: Account): string {
  if (acc.state !== "user") return "/register";
  const active = acc.data?.enrollments.find((e) => e.status === "active");
  if (!active) return PROGRAMS_HREF;
  return PROGRAM_HREF[active.program as ProgramSlug] ?? PROGRAMS_HREF;
}

type DdProps = { open: string | null; setOpen: (v: string | null) => void };

function programName(locale: keyof typeof PROGRAM_TEXT, slug: string) {
  return PROGRAM_TEXT[locale][slug as ProgramSlug]?.name ?? slug;
}

/** My Learning: badge = jumlah program aktif; dropdown berisi program aktif (nama, level, masa aktif). */
export function MyLearning({ acc, open, setOpen }: DdProps & { acc: Extract<Account, { state: "user" }> }) {
  const { T, locale } = useLandingText();
  const A = T.account;
  const active = (acc.data?.enrollments ?? []).filter((e) => e.status === "active");
  const fmt = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric" });
  return (
    <div className="lp-dd">
      <button
        type="button"
        className="lp-ml-btn"
        aria-expanded={open === "learning"}
        aria-haspopup="true"
        onClick={() => setOpen(open === "learning" ? null : "learning")}
        data-testid="lp-my-learning"
      >
        <BookOpen aria-hidden /> <span className="lp-ml-label">{A.myLearning}</span>
        {active.length > 0 && <span className="lp-count">{active.length}</span>}
      </button>
      {open === "learning" && (
        <div className="lp-dd-menu is-right lp-ml-menu" role="menu">
          <p className="lp-ml-head">{active.length ? A.activePrograms.replace("{n}", String(active.length)) : A.noActive}</p>
          {active.length > 0 && (
            <>
              <Link href="/my-learning#rapor" role="menuitem" className="lp-ml-item" onClick={() => setOpen(null)} data-testid="lp-ml-report">
                <b>{A.report}</b>
                <small>{A.reportNote}</small>
              </Link>
              <Link href="/my-learning#absensi" role="menuitem" className="lp-ml-item" onClick={() => setOpen(null)} data-testid="lp-ml-attendance">
                <b>{A.attendance}</b>
                <small>{A.attendanceNote}</small>
              </Link>
            </>
          )}
          {active.map((e) => (
            <Link key={e.id} href={PROGRAM_HREF[e.program as ProgramSlug] ?? PROGRAMS_HREF} role="menuitem" className="lp-ml-item" onClick={() => setOpen(null)}>
              <b>
                {programName(locale, e.program)}
                {e.level ? ` ${e.level}` : ""}
              </b>
              <small>{e.expires_at ? A.activeUntil.replace("{date}", fmt.format(new Date(e.expires_at))) : A.noExpiry}</small>
            </Link>
          ))}
          <Link href={PROGRAMS_HREF} role="menuitem" className="lp-ml-all" onClick={() => setOpen(null)}>
            {active.length ? A.viewAll : A.choose} <ChevronRight aria-hidden />
          </Link>
        </div>
      )}
    </div>
  );
}

const SOON_DAYS = 14;

export type Notice = { id: string; text: string; go: string; href: string };

/** Kartu yang perlu diulang, pembayaran yang menunggu, dan masa aktif yang hampir habis. Hanya data nyata akun ini.
 * Dipakai lonceng dan baris kabar, jadi datanya diambil sekali. */
export function useNotices(acc: Account): { ready: boolean; items: Notice[] } {
  const { T, locale } = useLandingText();
  const N = T.notices;
  const data = acc.state === "user" ? acc.data : null;
  const active = data?.has_active ?? false;
  const [due, setDue] = useState<{ vocabulary: number; kanji: number } | null>(null);
  const now = acc.state === "user" ? acc.loadedAt : 0; // jam dibaca saat data dimuat, bukan saat halaman dirender
  useEffect(() => {
    if (!active) return;
    let alive = true;
    api("/cards/stats", cardStatsSchema)
      .then((s) => alive && setDue({ vocabulary: s.due_vocabulary, kanji: s.due_kanji }))
      .catch(() => alive && setDue({ vocabulary: 0, kanji: 0 })); // belum login ID Siswa atau server sibuk: lonceng tetap tanpa kartu
    return () => {
      alive = false;
    };
  }, [active]);
  const all = data?.enrollments ?? [];
  const pending = all.filter((e) => e.status === "payment_pending").length;
  const fmt = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric" });
  return {
    ready: acc.state === "anon" || (acc.state === "user" && (!active || due !== null)),
    items: [
      ...CARD_KINDS.flatMap((k) => (due?.[k] ? [{ id: `due-${k}`, text: N.due[k].replace("{n}", String(due[k])), go: N.dueGo, href: FLASHCARD_HREF[k] }] : [])),
      ...(pending ? [{ id: "payment", text: N.payment.replace("{n}", String(pending)), go: N.paymentGo, href: "/my-learning#program" }] : []),
      ...all
        .filter((e) => e.status === "active" && e.expires_at && Date.parse(e.expires_at) > now && Date.parse(e.expires_at) - now < SOON_DAYS * 86_400_000)
        .map((e) => ({ id: e.id, text: N.expiry.replace("{name}", programName(locale, e.program)).replace("{date}", fmt.format(new Date(e.expires_at!))), go: N.expiryGo, href: "/my-learning#program" })),
    ],
  };
}

/** Ikon lonceng dengan daftar pemberitahuan. Tidak ada isi = ditulis jujur, tanpa angka. */
export function Notices({ items, open, setOpen }: DdProps & { items: Notice[] }) {
  const N = useLandingText().T.notices;
  return (
    <div className="lp-dd">
      <button
        type="button"
        className="lp-icon-btn lp-has-count lp-bell"
        aria-label={items.length ? N.unread.replace("{n}", String(items.length)) : N.title}
        title={N.title}
        aria-expanded={open === "notices"}
        aria-haspopup="true"
        onClick={() => setOpen(open === "notices" ? null : "notices")}
        data-testid="lp-bell"
      >
        <Bell className="size-5" aria-hidden />
        {items.length > 0 && <span className="lp-count is-dot">{items.length}</span>}
      </button>
      {open === "notices" && (
        <div className="lp-dd-menu is-right lp-notices" role="menu" aria-label={N.title} data-testid="lp-notices">
          <p className="lp-ml-head">{N.title}</p>
          {items.map((x) => (
            <Link key={x.id} href={x.href} role="menuitem" className="lp-notice" onClick={() => setOpen(null)}>
              <b>{x.text}</b>
              <small>{x.go}</small>
            </Link>
          ))}
          {!items.length && <p>{N.none}</p>}
        </div>
      )}
    </div>
  );
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "M";
}

type Item = { key: keyof ReturnType<typeof useLandingText>["T"]["account"]["items"]; icon: LucideIcon; href?: string };

const SECTIONS: { key: "account" | "programs" | "settings"; items: Item[] }[] = [
  {
    key: "account",
    items: [
      { key: "profile", icon: UserIcon, href: "/settings" },
      { key: "studentId", icon: IdCard, href: studentLoginHref("/") },
      { key: "myLearning", icon: BookOpen, href: "/my-learning" },
      { key: "messages", icon: MessageCircle },
    ],
  },
  {
    key: "programs",
    items: [
      { key: "myPrograms", icon: Layers, href: "/my-learning#program" },
      { key: "payments", icon: CreditCard },
      { key: "invoices", icon: ReceiptText },
      { key: "period", icon: CalendarClock, href: "/my-learning#program" },
    ],
  },
  {
    key: "settings",
    items: [
      { key: "accountSettings", icon: Settings, href: "/settings" },
      { key: "language", icon: Languages },
      { key: "security", icon: ShieldCheck, href: "/settings" },
      { key: "help", icon: CircleHelp },
    ],
  },
];

/** Avatar + menu profil (Akun Saya, Program & Pembayaran, Pengaturan, Keluar). */
export function ProfileMenu({ acc, open, setOpen }: DdProps & { acc: Extract<Account, { state: "user" }> }) {
  const { T, locale, setLocale } = useLandingText();
  const A = T.account;
  const [langOpen, setLangOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const student = acc.data?.student ?? null;
  const active = acc.data?.has_active ?? false;

  const copy = useCallback(async () => {
    if (!student) return;
    try {
      await navigator.clipboard.writeText(student.student_id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard bisa diblokir browser: ID tetap terlihat di kartu
    }
  }, [student]);

  const logout = useCallback(async () => {
    await api("/student-portal/logout", null, { method: "POST" }).catch(() => undefined);
    await api("/auth/logout", null, { method: "POST" }).catch(() => undefined);
    window.location.reload();
  }, []);

  return (
    <div className="lp-dd">
      <button
        type="button"
        className="lp-avatar-btn"
        aria-label={A.openProfile}
        aria-expanded={open === "profile"}
        aria-haspopup="true"
        onClick={() => setOpen(open === "profile" ? null : "profile")}
        data-testid="lp-profile"
      >
        <span className="lp-avatar" aria-hidden>
          {initials(acc.user.display_name)}
        </span>
        <ChevronDown className="size-4" aria-hidden />
      </button>
      {open === "profile" && (
        <div className="lp-dd-menu is-right lp-profile-menu" role="menu" data-testid="lp-profile-menu">
          <div className="lp-profile-card">
            <span className="lp-avatar is-lg" aria-hidden>
              {initials(acc.user.display_name)}
            </span>
            <div className="lp-profile-id">
              <b>{acc.user.display_name}</b>
              <small>{acc.user.email}</small>
              <span className={active ? "lp-status is-on" : "lp-status"}>
                {active && <CircleCheck aria-hidden />} {active ? A.activeStudent : A.notStudent}
              </span>
              {student && (
                <span className="lp-student-id">
                  {A.studentId}: <b>{student.student_id}</b>
                  <button type="button" onClick={copy} aria-label={A.copy} title={copied ? A.copied : A.copy}>
                    {copied ? <CircleCheck aria-hidden /> : <Copy aria-hidden />}
                  </button>
                </span>
              )}
            </div>
          </div>
          {acc.user.role === "admin" && (
            <Link href={CONTROL_ROOM_HREF} role="menuitem" className="lp-control" onClick={() => setOpen(null)} data-testid="lp-control-room">
              {A.controlRoom}
            </Link>
          )}
          {SECTIONS.map((sec) => (
            <div key={sec.key} className="lp-profile-sec">
              <p className="lp-profile-sec-title">{A.sections[sec.key]}</p>
              {sec.items.map((it) => {
                const Icon = it.icon;
                if (it.key === "language") {
                  return (
                    <div key={it.key}>
                      <button type="button" className="lp-profile-item" aria-expanded={langOpen} onClick={() => setLangOpen((v) => !v)}>
                        <Icon aria-hidden /> <span>{A.items.language}</span>
                        <small className="lp-profile-meta">{AUTH_LOCALE_LABELS[locale]}</small>
                        <ChevronRight className={langOpen ? "lp-rot" : undefined} aria-hidden />
                      </button>
                      {langOpen && (
                        <div className="lp-profile-langs" role="group" aria-label={A.items.language}>
                          {AUTH_LOCALES.map((l) => (
                            <button
                              key={l}
                              type="button"
                              lang={l}
                              role="menuitemradio"
                              aria-checked={locale === l}
                              className={locale === l ? "lp-dd-option is-on" : "lp-dd-option"}
                              onClick={() => setLocale(l)}
                            >
                              {AUTH_LOCALE_LABELS[l]}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }
                return it.href ? (
                  <Link key={it.key} href={it.href} role="menuitem" className="lp-profile-item" onClick={() => setOpen(null)}>
                    <Icon aria-hidden /> <span>{A.items[it.key]}</span>
                  </Link>
                ) : (
                  <span key={it.key} className="lp-profile-item is-soon" aria-disabled="true">
                    <Icon aria-hidden /> <span>{A.items[it.key]}</span>
                    <small className="lp-soon">{A.soon}</small>
                  </span>
                );
              })}
            </div>
          ))}
          {acc.user.role === "admin" && (
            // Menu admin yang dulu ada di sidebar (dihapus user 2026-12-21). Backend tetap menolak selain admin.
            <div className="lp-profile-sec" data-testid="lp-admin-tools">
              <p className="lp-profile-sec-title">{A.adminTools}</p>
              <Link href="/course/add-material" role="menuitem" className="lp-profile-item" onClick={() => setOpen(null)}>
                <FileUp aria-hidden /> <span>{A.addMaterial}</span>
              </Link>
            </div>
          )}
          {acc.user.role === "admin" && (
            <OfficialBgSwitch>
              <Link href="/resources/page-videos" role="menuitem" className="lp-profile-item" onClick={() => setOpen(null)} data-testid="lp-page-videos">
                <Clapperboard aria-hidden /> <span>{A.pageVideos}</span>
              </Link>
            </OfficialBgSwitch>
          )}
          <button type="button" role="menuitem" className="lp-profile-item lp-logout" onClick={logout} data-testid="lp-logout">
            <LogOut aria-hidden /> <span>{A.logout}</span>
          </button>
        </div>
      )}
    </div>
  );
}

/** Bagian Akun Official: Kelola Video dan warna dasar landing page. Hanya role admin, backend juga menolak selain admin. */
function OfficialBgSwitch({ children }: { children: ReactNode }) {
  const { T } = useLandingText();
  const A = T.account;
  const { bg, setBg } = useLandingTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const pick = async (next: LandingBg) => {
    if (busy || next === bg) return;
    setBusy(true);
    setError(false);
    try {
      await setBg(next);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  const options: { v: LandingBg; label: string }[] = [
    { v: "warm", label: A.bgWarm },
    { v: "white", label: A.bgWhite },
  ];
  return (
    <div className="lp-profile-sec" data-testid="lp-official-bg">
      <p className="lp-profile-sec-title">{A.official}</p>
      {children}
      <p className="lp-bg-label">{A.pageBg}</p>
      <div className="lp-bg-options" role="radiogroup" aria-label={A.pageBg} aria-busy={busy}>
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={bg === o.v}
            className={bg === o.v ? "lp-bg-option is-on" : "lp-bg-option"}
            disabled={busy}
            onClick={() => void pick(o.v)}
            data-testid={`lp-bg-${o.v}`}
          >
            <span className={`lp-bg-swatch is-${o.v}`} aria-hidden />
            {o.label}
          </button>
        ))}
      </div>
      <small className="lp-bg-hint" role={error ? "alert" : undefined}>
        {error ? A.bgError : A.bgHint}
      </small>
    </div>
  );
}
