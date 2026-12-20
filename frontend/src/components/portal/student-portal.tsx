"use client";

import Link from "next/link";
import { useEffect, useId, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  CalendarCheck,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  ClipboardCheck,
  Eye,
  EyeOff,
  GraduationCap,
  Info,
  Layers,
  Lock,
  Mail,
  MessageCircleMore,
  MonitorPlay,
  Network,
  Route,
  UserRoundPlus,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Spinner } from "@/components/ui/spinner";
import { api, ApiError } from "@/lib/api";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { makeLoginFormSchema, userSchema, type AuthFormMessages } from "@/lib/schemas";

const BENEFITS: { key: string; icon: LucideIcon }[] = [
  { key: "answer", icon: MessageCircleMore },
  { key: "explain", icon: Layers },
  { key: "practice", icon: ClipboardCheck },
  { key: "advice", icon: ChartNoAxesColumnIncreasing },
  { key: "accompany", icon: CalendarCheck },
];

/** Tiga pintasan utama. Tsunagu (komunitas) belum punya halaman sendiri, jadi membuka マナビ 先生 di grup yang sama. */
const SHORTCUTS: { key: string; href: string; icon: LucideIcon }[] = [
  { key: "studio", href: "/practice", icon: MonitorPlay },
  { key: "assessment", href: "/exam", icon: ClipboardCheck },
  { key: "tsunagu", href: "/tutor", icon: Network },
];

/**
 * Student Portal MANABI (paket MANABI_Student_Portal_Design_Package): kartu Kelebihan MANABI dengan
 * Manabi Sensei, kartu Login Student Portal (flow /auth/login yang sudah ada) atau sapaan bila sudah masuk,
 * lalu tiga pintasan. Tidak ada Philosophy Card di sini (filosofi milik halaman About MANABI).
 */
export function StudentPortal() {
  const { t } = useI18n();
  const { status } = useAuth();
  return (
    <div className="sp-scope" data-testid="student-portal">
      <h1 className="sr-only">{t("portal.pageTitle")}</h1>
      <div className="sp-top">
        <SenseiHero />
        {status === "authenticated" ? <WelcomeCard /> : <LoginCard />}
      </div>
      <nav className="sp-shortcuts" aria-label={t("portal.shortcutsLabel")}>
        {SHORTCUTS.map(({ key, href, icon: Icon }) => (
          <Link key={key} href={href} className="sp-card sp-shortcut" data-testid={`portal-shortcut-${key}`}>
            <span className="sp-shortcut-icon" aria-hidden>
              <Icon strokeWidth={1.6} />
            </span>
            <span className="sp-shortcut-copy">
              <strong>{t(`portal.shortcut.${key}.title` as I18nKey)}</strong>
              <span>{t(`portal.shortcut.${key}.desc` as I18nKey)}</span>
            </span>
            <ChevronRight className="sp-shortcut-chevron" aria-hidden />
          </Link>
        ))}
      </nav>
    </div>
  );
}

function SenseiHero() {
  const { t } = useI18n();
  return (
    <section className="sp-card sp-hero" aria-labelledby="sp-hero-title">
      <div className="sp-hero-copy">
        <p className="sp-eyebrow">
          <MomijiDot /> {t("portal.hero.eyebrow")} <MomijiDot />
        </p>
        <h2 id="sp-hero-title" className="sp-hero-title">
          <span className="sp-hero-name">Manabi Sensei</span>
          <span className="sp-hero-accent">{t("portal.hero.accent")}</span>
          <span className="sp-hero-rest">{t("portal.hero.rest")}</span>
        </h2>
        <span className="sp-hero-rule" aria-hidden />
      </div>
      <figure className="sp-hero-mascot">
        {/* eslint-disable-next-line @next/next/no-img-element -- ilustrasi statis kecil (WebP 18 KB) */}
        <img src="/portal/manabi-sensei-robot.webp" alt={t("portal.hero.mascotAlt")} width={245} height={250} decoding="async" />
        <Link href="/tutor" className="sp-btn sp-btn-ghost" data-testid="portal-ask-sensei">
          <Bot className="size-4" aria-hidden />
          {t("portal.hero.ask")}
        </Link>
      </figure>
      <ul className="sp-benefits">
        {BENEFITS.map(({ key, icon: Icon }) => (
          <li key={key}>
            <Icon className="sp-benefit-icon" strokeWidth={1.6} aria-hidden />
            <span>{t(`portal.benefit.${key}` as I18nKey)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MomijiDot() {
  return (
    <svg viewBox="0 0 24 24" className="sp-momiji-dot" aria-hidden>
      <path
        fill="currentColor"
        d="M12 2l1.6 4.6 3.6-2.4-1 4.4 4.6-.6-3.2 3.4 3.6 2.2-4.6.8.8 3.6-3.8-2.2L12 22l-1.6-6.2-3.8 2.2.8-3.6-4.6-.8 3.6-2.2-3.2-3.4 4.6.6-1-4.4 3.6 2.4z"
      />
    </svg>
  );
}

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

  useEffect(() => {
    document.title = `${t("portal.pageTitle")} · MANABI 学び`;
  }, [t]);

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
      <GraduationCap className="sp-login-cap" strokeWidth={1.6} aria-hidden />
      <h2 id="sp-login-title" className="sp-login-title">
        {t("portal.login.title")}
      </h2>
      <p className="sp-login-sub">{t("portal.login.subtitle")}</p>

      {formError && (
        <p role="alert" className="sp-alert">
          <AlertCircle className="size-4 shrink-0" aria-hidden /> {formError}
        </p>
      )}

      <form onSubmit={onSubmit} noValidate className="sp-form" aria-busy={pending}>
        <div className="sp-field">
          <label htmlFor="sp-email" className="sr-only">
            {t("fields.email")}
          </label>
          <Mail className="sp-field-icon" aria-hidden />
          <input
            id="sp-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t("fields.email")}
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
            {t("fields.password")}
          </label>
          <Lock className="sp-field-icon" aria-hidden />
          <input
            id="sp-password"
            name="password"
            type={showPw ? "text" : "password"}
            autoComplete="current-password"
            placeholder={t("fields.password")}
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
            {showPw ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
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
          <button
            type="button"
            className="sp-link"
            onClick={() => setShowReset((v) => !v)}
            aria-expanded={showReset}
            aria-controls={resetId}
          >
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
      </form>
      <p className="sp-login-divider">
        <span>{t("portal.login.noAccount")}</span>
      </p>
      <Link href="/register" className="sp-btn sp-btn-outline" data-testid="portal-register">
        <UserRoundPlus className="size-5" aria-hidden />
        {t("portal.login.register")}
      </Link>
    </section>
  );
}

/** Pengganti kartu login bila sudah masuk: sapaan dan jalan pintas ke aktivitas utama. */
function WelcomeCard() {
  const { t } = useI18n();
  const { user } = useAuth();
  useEffect(() => {
    document.title = `${t("portal.pageTitle")} · MANABI 学び`;
  }, [t]);
  return (
    <section className="sp-card sp-login sp-welcome" aria-labelledby="sp-welcome-title" data-testid="portal-welcome">
      <GraduationCap className="sp-login-cap" strokeWidth={1.6} aria-hidden />
      <p className="sp-login-sub">{t("portal.welcome.kicker")}</p>
      <h2 id="sp-welcome-title" className="sp-login-title">
        {user?.display_name}
      </h2>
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
          <ClipboardCheck className="size-5" aria-hidden />
          {t("portal.welcome.mock")}
        </Link>
      </div>
    </section>
  );
}
