"use client";

import Link from "next/link";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  ClipboardList,
  Clock,
  Eye,
  EyeOff,
  GraduationCap,
  Info,
  Layers,
  Lock,
  Megaphone,
  MessageCircleMore,
  Route,
  UserRound,
  UserRoundPlus,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Spinner } from "@/components/ui/spinner";
import { api, ApiError } from "@/lib/api";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { activeIntl } from "@/lib/i18n/runtime";
import { localizeTitle } from "@/lib/i18n/server-text";
import { plannerSchema, type PlanItem } from "@/lib/planner-schemas";
import { learningCatalogSchema } from "@/lib/question-bank-schemas";
import { makeLoginFormSchema, userSchema, type AuthFormMessages } from "@/lib/schemas";

const BENEFITS: { key: string; icon: LucideIcon }[] = [
  { key: "answer", icon: MessageCircleMore },
  { key: "explain", icon: Layers },
  { key: "practice", icon: ClipboardList },
  { key: "advice", icon: ChartNoAxesColumnIncreasing },
  { key: "accompany", icon: CalendarCheck },
];

/**
 * Student Portal MANABI (MANABI_Student_Portal_Complete_Design_Kit): kartu Kelebihan MANABI dengan
 * Manabi Sensei, kartu Login Student Portal (flow /auth/login yang sama) atau sapaan bila sudah masuk,
 * tiga pintasan, lalu Pengumuman & Informasi (materi terbaru yang dipublikasikan) dan Jadwal Mendatang
 * (Study Planner). Semua data nyata dari API; tamu melihat ajakan masuk, bukan data contoh.
 */
export function StudentPortal() {
  const { t } = useI18n();
  const { status } = useAuth();
  const authed = status === "authenticated";
  return (
    <div className="sp-scope" data-testid="student-portal">
      <h1 className="sr-only">{t("portal.pageTitle")}</h1>
      <div className="sp-top">
        <SenseiHero />
        {authed ? <WelcomeCard /> : <LoginCard />}
      </div>
      <nav className="sp-shortcuts" aria-label={t("portal.shortcutsLabel")}>
        <Shortcut k="studio" href="/practice" icon={<StudioIcon />} />
        <Shortcut k="assessment" href="/exam" icon={<AssessmentIcon />} />
        <Shortcut k="tsunagu" href="/tutor" icon={<TsunaguIcon />} />
      </nav>
      <div className="sp-bottom">
        <Announcements authed={authed} />
        <Schedule authed={authed} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ hero */

function SenseiHero() {
  const { t } = useI18n();
  return (
    <section className="sp-card sp-hero" aria-labelledby="sp-hero-title">
      <MomijiCorner className="sp-hero-momiji" />
      <BookStack className="sp-hero-books" />
      <div className="sp-hero-copy">
        <p className="sp-eyebrow">
          <FlowerDot /> {t("portal.hero.eyebrow")} <FlowerDot pink />
        </p>
        <h2 id="sp-hero-title" className="sp-hero-title">
          <span className="sp-hero-name">Manabi Sensei</span>
          <span className="sp-hero-accent">{t("portal.hero.accent")}</span>
          <span className="sp-hero-rest">{t("portal.hero.rest")}</span>
        </h2>
        <span className="sp-hero-rule" aria-hidden>
          <FlowerDot />
        </span>
        <ul className="sp-benefits">
          {BENEFITS.map(({ key, icon: Icon }) => (
            <li key={key}>
              <Icon className="sp-benefit-icon" strokeWidth={1.8} aria-hidden />
              <span>{t(`portal.benefit.${key}` as I18nKey)}</span>
            </li>
          ))}
        </ul>
      </div>
      <Link href="/tutor" className="sp-hero-mascot" aria-label={t("portal.hero.ask")} data-testid="portal-ask-sensei">
        {/* eslint-disable-next-line @next/next/no-img-element -- ilustrasi statis kecil (WebP 18 KB) */}
        <img src="/portal/manabi-sensei-robot.webp" alt={t("portal.hero.mascotAlt")} width={245} height={250} decoding="async" />
      </Link>
      <span className="sp-seigaiha" aria-hidden />
    </section>
  );
}

/* ------------------------------------------------------------------ login */

const VALIDATION_KEYS: (keyof AuthFormMessages)[] = [
  "emailInvalid",
  "passwordRequired",
  "nameRequired",
  "nameTooLong",
  "passwordMin",
  "passwordMax",
  "passwordLetter",
  "passwordDigit",
];
const KNOWN_ERRORS = ["invalid_credentials", "rate_limited", "network_error"];

function usePortalTitle() {
  const { t } = useI18n();
  useEffect(() => {
    document.title = `${t("portal.pageTitle")} · MANABI`;
  }, [t]);
}

/** Kartu Login Student Portal: memakai endpoint, validasi, dan cookie sesi yang sama dengan halaman /login. */
function LoginCard() {
  const { t } = useI18n();
  const { reload } = useAuth();
  const [pending, setPending] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const resetId = useId();
  usePortalTitle();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const messages = Object.fromEntries(VALIDATION_KEYS.map((k) => [k, t(`validation.${k}` as I18nKey)])) as AuthFormMessages;
    const parsed = makeLoginFormSchema(messages).safeParse(data);
    if (!parsed.success) {
      const errs: typeof fieldErrors = {};
      for (const issue of parsed.error.issues) errs[issue.path[0] as "email" | "password"] ??= issue.message;
      setFieldErrors(errs);
      const first = parsed.error.issues[0]?.path[0];
      if (typeof first === "string") document.getElementById(`sp-${first}`)?.focus();
      return;
    }
    setFieldErrors({});
    setPending(true);
    try {
      await api("/auth/login", userSchema, { method: "POST", body: { ...parsed.data, remember: data.remember === "on" } });
      await reload();
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "";
      setFormError(KNOWN_ERRORS.includes(code) ? t(`errors.${code}` as I18nKey) : t("errors.generic"));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="sp-card sp-login" aria-labelledby="sp-login-title" data-testid="portal-login">
      <SakuraCorner className="sp-sakura-corner" />
      <div className="sp-login-head">
        <GraduationCap className="sp-login-cap" strokeWidth={1.7} aria-hidden />
        <div>
          <h2 id="sp-login-title" className="sp-login-title">
            {t("portal.login.title")}
          </h2>
          <p className="sp-login-sub">{t("portal.login.subtitle")}</p>
        </div>
      </div>

      {formError && (
        <p role="alert" className="sp-alert">
          <AlertCircle className="size-4 shrink-0" aria-hidden /> {formError}
        </p>
      )}

      <form onSubmit={onSubmit} noValidate className="sp-form" aria-busy={pending}>
        <div className="sp-field">
          <label htmlFor="sp-email" className="sr-only">
            {t("portal.login.idLabel")}
          </label>
          <UserRound className="sp-field-icon" aria-hidden />
          <input
            id="sp-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t("portal.login.idLabel")}
            aria-invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? "sp-email-err" : undefined}
          />
        </div>
        {fieldErrors.email && (
          <p id="sp-email-err" className="sp-field-err">
            {fieldErrors.email}
          </p>
        )}
        <div className="sp-field">
          <label htmlFor="sp-password" className="sr-only">
            {t("portal.login.passwordLabel")}
          </label>
          <Lock className="sp-field-icon" aria-hidden />
          <input
            id="sp-password"
            name="password"
            type={showPw ? "text" : "password"}
            autoComplete="current-password"
            placeholder={t("portal.login.passwordLabel")}
            aria-invalid={!!fieldErrors.password}
            aria-describedby={fieldErrors.password ? "sp-password-err" : undefined}
          />
          <button
            type="button"
            className="sp-field-eye"
            onClick={() => setShowPw((v) => !v)}
            aria-label={t(showPw ? "fields.hidePassword" : "fields.showPassword")}
            aria-pressed={showPw}
          >
            {showPw ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
          </button>
        </div>
        {fieldErrors.password && (
          <p id="sp-password-err" className="sp-field-err">
            {fieldErrors.password}
          </p>
        )}
        <div className="sp-form-row">
          <label className="sp-check">
            <input type="checkbox" name="remember" defaultChecked />
            <span>{t("remember")}</span>
          </label>
          <button type="button" className="sp-link" onClick={() => setShowReset((v) => !v)} aria-expanded={showReset} aria-controls={resetId}>
            {t("forgot")}
          </button>
        </div>
        {showReset && (
          <p id={resetId} role="status" className="sp-note">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> {t("forgotInfo")}
          </p>
        )}
        <button type="submit" className="sp-btn sp-btn-primary" disabled={pending} data-testid="portal-login-submit">
          {pending ? <Spinner /> : <ArrowRight className="size-5" aria-hidden />}
          {t("portal.login.submit")}
        </button>
        <Link href="/register" className="sp-btn sp-btn-outline" data-testid="portal-register">
          <UserRoundPlus className="size-5" aria-hidden />
          {t("portal.login.register")}
        </Link>
      </form>
    </section>
  );
}

/** Pengganti kartu login bila sudah masuk: sapaan dan jalan pintas ke aktivitas utama. */
function WelcomeCard() {
  const { t } = useI18n();
  const { user } = useAuth();
  usePortalTitle();
  return (
    <section className="sp-card sp-login sp-welcome" aria-labelledby="sp-welcome-title" data-testid="portal-welcome">
      <SakuraCorner className="sp-sakura-corner" />
      <div className="sp-login-head">
        <GraduationCap className="sp-login-cap" strokeWidth={1.7} aria-hidden />
        <div>
          <p className="sp-login-sub">{t("portal.welcome.kicker")}</p>
          <h2 id="sp-welcome-title" className="sp-login-title">
            {user?.display_name}
          </h2>
        </div>
      </div>
      <p className="sp-login-sub">{t("portal.welcome.subtitle")}</p>
      <div className="sp-welcome-actions">
        <Link href="/practice" className="sp-btn sp-btn-primary" data-testid="portal-continue">
          <ArrowRight className="size-5" aria-hidden />
          {t("portal.welcome.continue")}
        </Link>
        <Link href="/analytics" className="sp-btn sp-btn-outline">
          <Route className="size-5" aria-hidden />
          {t("portal.welcome.journey")}
        </Link>
        <Link href="/mock-exam" className="sp-btn sp-btn-outline">
          <ClipboardList className="size-5" aria-hidden />
          {t("portal.welcome.mock")}
        </Link>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ pintasan */

function Shortcut({ k, href, icon }: { k: string; href: string; icon: ReactNode }) {
  const { t } = useI18n();
  return (
    <Link href={href} className="sp-card sp-shortcut" data-testid={`portal-shortcut-${k}`}>
      <SakuraCorner className="sp-shortcut-sakura" small />
      <span className="sp-shortcut-icon" aria-hidden>
        {icon}
      </span>
      <span className="sp-shortcut-copy">
        <strong>{t(`portal.shortcut.${k}.title` as I18nKey)}</strong>
        <span>{t(`portal.shortcut.${k}.desc` as I18nKey)}</span>
      </span>
      <ChevronRight className="sp-shortcut-chevron" aria-hidden />
      <span className="sp-seigaiha sp-seigaiha-sm" aria-hidden />
    </Link>
  );
}

/* ------------------------------------------------------------------ pengumuman & jadwal */

type News = { id: string; title: string; level: number; at: string | null; fresh: boolean };
const NEW_DAYS = 14;

/** Pengumuman & Informasi: materi belajar yang terakhir dipublikasikan (GET /learning-materials/catalog per level). */
function Announcements({ authed }: { authed: boolean }) {
  const { t } = useI18n();
  const [news, setNews] = useState<News[] | null>(null);

  useEffect(() => {
    if (!authed) return;
    let alive = true;
    (async () => {
      const first = await api("/learning-materials/catalog?level=1", learningCatalogSchema);
      const levels = first.levels.filter((l) => l.materials > 0).map((l) => l.level);
      const cats = await Promise.all(
        levels.map((lv) => (lv === 1 ? Promise.resolve(first) : api(`/learning-materials/catalog?level=${lv}`, learningCatalogSchema))),
      );
      const now = Date.now();
      const all: News[] = cats.flatMap((c) =>
        c.materials.map((m) => {
          const at = m.published_at ?? null;
          return { id: m.id, title: m.title, level: m.jlpt_level ?? c.level, at, fresh: !!at && now - new Date(at).getTime() < NEW_DAYS * 86400000 };
        }),
      );
      all.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
      if (alive) setNews(all.slice(0, 3));
    })().catch(() => {
      if (alive) setNews([]);
    });
    return () => {
      alive = false;
    };
  }, [authed]);

  const fmt = (iso: string) => new Date(iso).toLocaleDateString(activeIntl(), { day: "2-digit", month: "short", year: "numeric" });

  return (
    <section className="sp-card sp-panel sp-news" aria-labelledby="sp-news-title" data-testid="portal-news">
      <header className="sp-panel-head">
        <h2 id="sp-news-title">
          <Megaphone className="size-6" strokeWidth={1.8} aria-hidden /> {t("portal.news.title")}
        </h2>
        <Link href="/practice" className="sp-panel-link">
          {t("portal.news.all")} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </header>
      {!authed ? (
        <p className="sp-panel-empty">{t("portal.news.guest")}</p>
      ) : news === null ? (
        <p className="sp-panel-empty">
          <Spinner />
        </p>
      ) : news.length === 0 ? (
        <p className="sp-panel-empty">{t("portal.news.empty")}</p>
      ) : (
        <ul className="sp-news-list">
          {news.map((n) => (
            <li key={n.id}>
              <Link href={`/practice/materials/${n.id}`}>
                <span className={`sp-chip${n.fresh ? "" : " sp-chip-muted"}`}>{n.fresh ? t("portal.news.new") : `N${n.level}`}</span>
                <span className="sp-news-title">{t("portal.news.item", { title: n.title, level: n.level })}</span>
                {n.at && (
                  <time dateTime={n.at}>
                    <CalendarDays className="size-4" aria-hidden /> {fmt(n.at)}
                  </time>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Jadwal Mendatang: sesi Study Planner berikutnya yang belum selesai (GET /planner). */
function Schedule({ authed }: { authed: boolean }) {
  const { t } = useI18n();
  const [items, setItems] = useState<PlanItem[] | null>(null);

  useEffect(() => {
    if (!authed) return;
    let alive = true;
    api("/planner", plannerSchema)
      .then((p) => {
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, "0");
        // Waktu planner ditulis dalam zona waktu pengguna (tanpa offset), jadi dibandingkan sebagai teks lokal
        const nowLocal = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
        const next = p.items
          .filter((i) => !i.done && i.end_at.slice(0, 16) >= nowLocal)
          .sort((a, b) => a.start_at.localeCompare(b.start_at));
        if (alive) setItems(next.slice(0, 2));
      })
      .catch(() => {
        if (alive) setItems([]);
      });
    return () => {
      alive = false;
    };
  }, [authed]);

  const month = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString(activeIntl(), { month: "short" });

  return (
    <section className="sp-card sp-panel sp-schedule" aria-labelledby="sp-schedule-title" data-testid="portal-schedule">
      <header className="sp-panel-head">
        <h2 id="sp-schedule-title">
          <CalendarDays className="size-6" strokeWidth={1.8} aria-hidden /> {t("portal.schedule.title")}
        </h2>
        <Link href="/planner" className="sp-panel-link">
          {t("portal.schedule.calendar")} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </header>
      {!authed ? (
        <p className="sp-panel-empty">{t("portal.schedule.guest")}</p>
      ) : items === null ? (
        <p className="sp-panel-empty">
          <Spinner />
        </p>
      ) : items.length === 0 ? (
        <p className="sp-panel-empty">
          {t("portal.schedule.empty")}{" "}
          <Link href="/planner" className="sp-link">
            {t("portal.schedule.create")}
          </Link>
        </p>
      ) : (
        <ul className="sp-schedule-list">
          {items.map((i) => (
            <li key={i.id}>
              <Link href={i.href || "/planner"} className="sp-schedule-row">
                <span className="sp-date" aria-hidden>
                  <b>{month(i.start_at)}</b>
                  <strong>{Number(i.start_at.slice(8, 10))}</strong>
                </span>
                <span className="sp-schedule-copy">
                  <strong>{localizeTitle(i.title)}</strong>
                  <span>
                    <Clock className="size-4" aria-hidden /> {i.start_at.slice(11, 16)} – {i.end_at.slice(11, 16)}
                  </span>
                </span>
                <span className="sp-chip sp-chip-soft">{t("portal.schedule.tag")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ ilustrasi (SVG orisinal) */

function FlowerDot({ pink }: { pink?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className={`sp-flower${pink ? " sp-flower-pink" : ""}`} aria-hidden>
      {[0, 72, 144, 216, 288].map((r) => (
        <ellipse key={r} cx="10" cy="5" rx="3.2" ry="4.4" transform={`rotate(${r} 10 10)`} fill="currentColor" />
      ))}
      <circle cx="10" cy="10" r="2.2" fill="#fff4d6" />
    </svg>
  );
}

const MAPLE =
  "M12 1.5l1.7 4.9 3.9-2.5-1.1 4.7 4.9-.7-3.4 3.6 3.8 2.3-4.9.9.9 3.8-4.1-2.3L12 22.5l-1.7-6.3-4.1 2.3.9-3.8-4.9-.9 3.8-2.3-3.4-3.6 4.9.7-1.1-4.7 3.9 2.5z";

/** Ranting momiji di sudut kiri atas kartu Manabi Sensei. */
function MomijiCorner({ className }: { className?: string }) {
  const leaves = [
    { x: 6, y: 4, s: 1.5, r: -20, c: "#d7261e" },
    { x: 34, y: 0, s: 1.15, r: 15, c: "#e8471d" },
    { x: 2, y: 34, s: 1.2, r: 30, c: "#c81d24" },
    { x: 58, y: 10, s: 0.9, r: -10, c: "#f06a1c" },
    { x: 28, y: 28, s: 1.0, r: 50, c: "#e33a22" },
    { x: 84, y: 2, s: 0.7, r: 25, c: "#f59e1c" },
    { x: 10, y: 62, s: 0.75, r: -35, c: "#ef5a1f" },
  ];
  return (
    <svg viewBox="0 0 120 100" className={className} aria-hidden>
      <path d="M0 18 C30 22 60 18 110 4" stroke="#6b3a2a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M20 20 C24 40 22 60 14 80" stroke="#6b3a2a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {leaves.map((l, i) => (
        <path key={i} d={MAPLE} fill={l.c} transform={`translate(${l.x} ${l.y}) rotate(${l.r} 12 12) scale(${l.s})`} />
      ))}
    </svg>
  );
}

/** Kuntum sakura di sudut kanan atas kartu. */
function SakuraCorner({ className, small }: { className?: string; small?: boolean }) {
  const blooms = small
    ? [
        { x: 70, y: 4, s: 1 },
        { x: 50, y: 18, s: 0.7 },
        { x: 88, y: 26, s: 0.6 },
      ]
    : [
        { x: 74, y: 4, s: 1.1 },
        { x: 52, y: 16, s: 0.8 },
        { x: 90, y: 32, s: 0.75 },
        { x: 36, y: 4, s: 0.55 },
        { x: 66, y: 40, s: 0.5 },
      ];
  return (
    <svg viewBox="0 0 110 70" className={className} aria-hidden>
      <path d="M110 6 C88 12 66 20 40 14" stroke="#8a5a52" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {blooms.map((b, i) => (
        <g key={i} transform={`translate(${b.x} ${b.y}) scale(${b.s})`}>
          {[0, 72, 144, 216, 288].map((r) => (
            <ellipse key={r} cx="10" cy="4.6" rx="4" ry="5" transform={`rotate(${r} 10 10)`} fill="#f6b9c8" stroke="#e98aa3" strokeWidth="0.6" />
          ))}
          <circle cx="10" cy="10" r="2.2" fill="#d94f73" />
        </g>
      ))}
    </svg>
  );
}

/** Tumpukan buku merah bertuliskan MANABI dengan topi wisuda. */
function BookStack({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 190" className={className} aria-hidden>
      <defs>
        <linearGradient id="spBook" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#c8232e" />
          <stop offset="1" stopColor="#8e111c" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="182" rx="84" ry="7" fill="#1b1b1b" opacity="0.12" />
      <path d="M22 140 L170 126 L184 150 L36 166 Z" fill="url(#spBook)" />
      <path d="M36 166 L184 150 L184 160 L38 176 Z" fill="#f4e7cf" />
      <path d="M22 140 L36 166 L38 176 L24 150 Z" fill="#7a0e18" />
      <text x="88" y="158" fill="#f3cf7a" fontFamily="Georgia, serif" fontWeight="700" fontSize="15" transform="rotate(-6 88 158)">
        MANABI
      </text>
      <path d="M34 106 L162 96 L172 118 L44 130 Z" fill="url(#spBook)" />
      <path d="M44 130 L172 118 L172 126 L46 138 Z" fill="#f4e7cf" />
      <path d="M34 106 L44 130 L46 138 L36 114 Z" fill="#7a0e18" />
      <path d="M70 112 l60 -5" stroke="#e7b75a" strokeWidth="2" />
      <path d="M100 30 L170 56 L100 82 L30 56 Z" fill="#23262e" />
      <path d="M64 70 L64 92 C80 104 120 104 136 92 L136 70 L100 84 Z" fill="#2f333d" />
      <circle cx="100" cy="56" r="4" fill="#e7b75a" />
      <path d="M100 56 L150 66 L150 96" stroke="#e7b75a" strokeWidth="2.4" fill="none" />
      <path d="M146 96 l8 0 l-2 16 l-4 0 z" fill="#e7b75a" />
    </svg>
  );
}

function StudioIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <rect x="8" y="12" width="48" height="32" rx="3" />
      <path d="M2 50 h60 l-4 6 H6 Z" fill="currentColor" stroke="none" />
      <path d="M32 18 l14 5 -14 5 -14 -5 z" fill="currentColor" stroke="none" />
      <path d="M24 26 v5 c4 3 12 3 16 0 v-5" />
      <path d="M28 34 l8 4 -8 4 z" fill="currentColor" stroke="none" />
    </svg>
  );
}

function AssessmentIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <rect x="12" y="10" width="40" height="50" rx="4" />
      <rect x="24" y="5" width="16" height="9" rx="2" fill="currentColor" stroke="none" />
      <path d="M19 26 l4 4 7 -8 M19 39 l4 4 7 -8 M19 52 l4 4 7 -8" />
      <path d="M35 28 h11 M35 41 h11 M35 54 h11" />
    </svg>
  );
}

function TsunaguIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor">
      <circle cx="32" cy="12" r="7" />
      <circle cx="15" cy="18" r="6" />
      <circle cx="49" cy="18" r="6" />
      <path d="M20 36 c0 -9 5 -14 12 -14 s12 5 12 14 z" />
      <path d="M4 38 c0 -8 4 -12 11 -12 c3 0 5 1 7 2 c-3 3 -4 6 -4 10 z" />
      <path d="M60 38 c0 -8 -4 -12 -11 -12 c-3 0 -5 1 -7 2 c3 3 4 6 4 10 z" />
      <path d="M6 42 c9 -2 18 0 26 5 c8 -5 17 -7 26 -5 v14 c-9 -2 -18 0 -26 5 c-8 -5 -17 -7 -26 -5 z" />
      <path d="M32 47 v14" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}
