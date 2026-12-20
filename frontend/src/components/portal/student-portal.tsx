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
  IdCard,
  Info,
  Layers,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  MessageCircleMore,
  Route,
  Target,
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
import { enrolledSchema, JLPT_TARGETS, studentEmailSchema, studentSchema, type Enrolled } from "@/lib/student-schemas";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { useStudent } from "./student-session";

const BENEFITS: { key: string; icon: LucideIcon }[] = [
  { key: "answer", icon: MessageCircleMore },
  { key: "explain", icon: Layers },
  { key: "practice", icon: ClipboardList },
  { key: "advice", icon: ChartNoAxesColumnIncreasing },
  { key: "accompany", icon: CalendarCheck },
];

/**
 * Student Portal MANABI (MANABI_Student_Portal_Complete_Design_Kit): kartu Kelebihan MANABI dengan
 * Manabi Sensei, kartu Login Student Portal (Student ID + password portal, terpisah dari login akun)
 * atau Welcome Student setelah login portal, tiga jalur (Manabi Studio, Academic, Tsunagu), lalu
 * Pengumuman & Informasi dan Jadwal Mendatang. Ketiga jalur dan datanya terkunci sampai login portal.
 */
export function StudentPortal() {
  const { t } = useI18n();
  const { status } = useAuth();
  const student = useStudent();
  const unlocked = status === "authenticated" && student.access;
  return (
    <div className="sp-scope" data-testid="student-portal">
      <h1 className="sr-only">{t("portal.pageTitle")}</h1>
      <div className="sp-top">
        <SenseiHero />
        <PortalAccessCard />
      </div>
      <nav className="sp-shortcuts" aria-label={t("portal.shortcutsLabel")}>
        <Shortcut k="studio" href="/practice" icon={<StudioIcon />} locked={!unlocked} />
        <Shortcut k="assessment" href="/exam" icon={<AssessmentIcon />} locked={!unlocked} />
        <Shortcut k="tsunagu" href="/tutor" icon={<TsunaguIcon />} locked={!unlocked} />
      </nav>
      {!unlocked && (
        <p id="sp-locked-note" className="sr-only">
          {t("portal.locked")}
        </p>
      )}
      <div className="sp-bottom">
        <Announcements authed={unlocked} />
        <Schedule authed={unlocked} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ hero */

function SenseiHero() {
  const { t } = useI18n();
  return (
    <section className="sp-card sp-hero sp-why" aria-labelledby="sp-hero-title" data-testid="why-manabi-card">
      <div className="sp-why-scene">
        {/* eslint-disable-next-line @next/next/no-img-element -- ilustrasi statis (WebP) */}
        <img src="/portal/manabi-aisatsu.webp" alt={t("portal.hero.aisatsuAlt")} width={334} height={253} decoding="async" className="sp-why-aisatsu" />
        <MomijiCorner className="sp-hero-momiji" />
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- ilustrasi statis (WebP) */}
      <img src="/portal/manabi-five-books.webp" alt={t("portal.hero.booksAlt")} width={276} height={227} decoding="async" className="sp-hero-books" />
      <div className="sp-hero-copy">
        <p className="sp-eyebrow-wrap">
          <span className="sp-eyebrow">{t("portal.hero.eyebrow")}</span>
        </p>
        <h2 id="sp-hero-title" className="sp-hero-title">
          <span className="sp-hero-name">Manabi Sensei</span>
          <span className="sp-hero-accent">{t("portal.hero.accent")}</span>
          <span className="sp-hero-rest">{t("portal.hero.rest")}</span>
        </h2>
        <span className="sp-hero-rule" aria-hidden>
          <i />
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
        {/* eslint-disable-next-line @next/next/no-img-element -- ikon resmi Manabi Sensei (lib/brand-assets) */}
        <img src={MANABI_SENSEI.full} alt={t("portal.hero.mascotAlt")} width={MANABI_SENSEI.fullWidth} height={MANABI_SENSEI.fullHeight} decoding="async" />
      </Link>
      <span className="sp-seigaiha" aria-hidden />
    </section>
  );
}

/* ------------------------------------------------------------------ login */

const PORTAL_ERRORS = ["invalid_student_credentials", "student_inactive", "already_enrolled", "rate_limited", "network_error", "unauthorized"];

function usePortalTitle() {
  const { t } = useI18n();
  useEffect(() => {
    document.title = `${t("portal.pageTitle")} · MANABI`;
  }, [t]);
}

function portalError(t: ReturnType<typeof useI18n>["t"], err: unknown): string {
  const code = err instanceof ApiError ? err.code : "";
  return PORTAL_ERRORS.includes(code) ? t(`portal.errors.${code}` as I18nKey) : t("errors.generic");
}

/**
 * Kartu kanan Student Portal. Login Student Portal BERBEDA dari login akun: memakai Student ID dan
 * password portal. Akun yang sudah login tetapi belum login Student Portal tetap melihat kartu ini,
 * dan fitur belajar (Manabi Studio, Academic, Tsunagu) terkunci. Setelah login portal: Welcome Student.
 */
function PortalAccessCard() {
  const { status } = useAuth();
  const student = useStudent();
  const [mode, setMode] = useState<"login" | "enroll">("login");
  const [enrolled, setEnrolled] = useState<Enrolled | null>(null);
  usePortalTitle();

  if (enrolled) return <EnrollSuccess student={enrolled} onDone={() => setEnrolled(null)} />;
  if (status === "loading" || (status === "authenticated" && student.loading && !student.status)) {
    return (
      <section className="sp-card sp-login sp-login-loading" aria-busy="true">
        <Spinner />
      </section>
    );
  }
  if (status === "authenticated" && student.access) return <WelcomeStudent />;
  if (mode === "enroll") return <EnrollCard onCancel={() => setMode("login")} onEnrolled={setEnrolled} />;
  return <LoginCard onEnroll={() => setMode("enroll")} />;
}

function CardHead({ title, subtitle, id }: { title: string; subtitle: string; id: string }) {
  return (
    <>
      <MomijiSprig className="sp-momiji-corner" />
      <div className="sp-login-head">
        <GraduationCap className="sp-login-cap" strokeWidth={1.7} aria-hidden />
        <div>
          <h2 id={id} className="sp-login-title">
            {title}
          </h2>
          <p className="sp-login-sub">{subtitle}</p>
        </div>
      </div>
    </>
  );
}

function PasswordField({ id, name, placeholder, autoComplete, invalid, describedBy }: {
  id: string; name: string; placeholder: string; autoComplete: string; invalid?: boolean; describedBy?: string;
}) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  return (
    <div className="sp-field">
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <Lock className="sp-field-icon" aria-hidden />
      <input id={id} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} placeholder={placeholder}
        aria-invalid={invalid || undefined} aria-describedby={describedBy} />
      <button type="button" className="sp-field-eye" onClick={() => setShow((v) => !v)}
        aria-label={t(show ? "fields.hidePassword" : "fields.showPassword")} aria-pressed={show}>
        {show ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

/** Login Student Portal: Student ID + password portal (POST /student-portal/login). Sekaligus membuka sesi akun. */
function LoginCard({ onEnroll }: { onEnroll: () => void }) {
  const { t } = useI18n();
  const { status, reload } = useAuth();
  const student = useStudent();
  const [pending, setPending] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ student_id?: string; password?: string }>({});
  const resetId = useId();
  const authed = status === "authenticated";
  const hasStudentId = !!student.status?.enrolled;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const errs: typeof fieldErrors = {};
    if (!data.student_id?.trim()) errs.student_id = t("portal.login.idRequired");
    if (!data.password) errs.password = t("validation.passwordRequired");
    setFieldErrors(errs);
    if (errs.student_id || errs.password) {
      document.getElementById(errs.student_id ? "sp-student-id" : "sp-password")?.focus();
      return;
    }
    setPending(true);
    try {
      await api("/student-portal/login", studentSchema, {
        method: "POST",
        body: { student_id: data.student_id.trim(), password: data.password, remember: data.remember === "on" },
      });
      await reload();
      await student.reload();
    } catch (err) {
      setFormError(portalError(t, err));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="sp-card sp-login" aria-labelledby="sp-login-title" data-testid="portal-login">
      <CardHead id="sp-login-title" title={t("portal.login.title")} subtitle={t("portal.login.subtitle")} />

      {authed && (
        <p className="sp-note" data-testid="portal-login-hint">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {hasStudentId
            ? t("portal.login.hintEnrolled", { id: student.status?.student?.student_id ?? "" })
            : t("portal.login.hintNoId")}
        </p>
      )}
      {formError && (
        <p role="alert" className="sp-alert">
          <AlertCircle className="size-4 shrink-0" aria-hidden /> {formError}
        </p>
      )}

      <form onSubmit={onSubmit} noValidate className="sp-form" aria-busy={pending}>
        <div className="sp-field">
          <label htmlFor="sp-student-id" className="sr-only">
            {t("portal.login.idLabel")}
          </label>
          <IdCard className="sp-field-icon" aria-hidden />
          <input
            id="sp-student-id"
            name="student_id"
            type="text"
            autoComplete="username"
            autoCapitalize="characters"
            spellCheck={false}
            defaultValue={student.status?.student?.student_id ?? ""}
            placeholder={t("portal.login.idLabel")}
            aria-invalid={!!fieldErrors.student_id || undefined}
            aria-describedby={fieldErrors.student_id ? "sp-student-id-err" : undefined}
          />
        </div>
        {fieldErrors.student_id && (
          <p id="sp-student-id-err" className="sp-field-err">
            {fieldErrors.student_id}
          </p>
        )}
        <PasswordField id="sp-password" name="password" placeholder={t("portal.login.passwordLabel")} autoComplete="current-password"
          invalid={!!fieldErrors.password} describedBy={fieldErrors.password ? "sp-password-err" : undefined} />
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
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> {t("portal.login.forgotInfo")}
          </p>
        )}
        <button type="submit" className="sp-btn sp-btn-primary" disabled={pending} data-testid="portal-login-submit">
          {pending ? <Spinner /> : <ArrowRight className="size-5" aria-hidden />}
          {t("portal.login.submit")}
        </button>
        {!hasStudentId && (
          <button type="button" className="sp-btn sp-btn-outline" onClick={onEnroll} data-testid="portal-enroll-open">
            <UserRoundPlus className="size-5" aria-hidden />
            {t("portal.login.register")}
          </button>
        )}
      </form>
    </section>
  );
}

/** Daftar Student ID (POST /student-portal/enroll). Butuh akun MANABI yang sudah login. */
function EnrollCard({ onCancel, onEnrolled }: { onCancel: () => void; onEnrolled: (s: Enrolled) => void }) {
  const { t } = useI18n();
  const { status, user } = useAuth();
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errs, setErrs] = useState<{ full_name?: string; password?: string; confirm?: string }>({});

  if (status !== "authenticated") {
    const next = encodeURIComponent("/student-portal");
    return (
      <section className="sp-card sp-login" aria-labelledby="sp-enroll-title" data-testid="portal-enroll-guest">
        <CardHead id="sp-enroll-title" title={t("portal.enroll.title")} subtitle={t("portal.enroll.needAccount")} />
        <div className="sp-welcome-actions">
          <Link href={`/login?next=${next}`} className="sp-btn sp-btn-primary">
            <ArrowRight className="size-5" aria-hidden />
            {t("portal.enroll.signIn")}
          </Link>
          <Link href={`/register?next=${next}`} className="sp-btn sp-btn-outline">
            <UserRoundPlus className="size-5" aria-hidden />
            {t("portal.enroll.createAccount")}
          </Link>
          <button type="button" className="sp-link sp-back" onClick={onCancel}>
            {t("portal.enroll.back")}
          </button>
        </div>
      </section>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const next: typeof errs = {};
    if (!d.full_name?.trim()) next.full_name = t("validation.nameRequired");
    if (!d.password || d.password.length < 8 || !/[A-Za-z]/.test(d.password) || !/\d/.test(d.password))
      next.password = t("portal.enroll.passwordRule");
    else if (d.password !== d.confirm) next.confirm = t("portal.enroll.mismatch");
    setErrs(next);
    if (Object.keys(next).length) return;
    setPending(true);
    try {
      const s = await api("/student-portal/enroll", enrolledSchema, {
        method: "POST",
        body: { full_name: d.full_name.trim(), target_level: d.target_level, password: d.password },
      });
      onEnrolled(s);
    } catch (err) {
      setFormError(portalError(t, err));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="sp-card sp-login" aria-labelledby="sp-enroll-title" data-testid="portal-enroll">
      <CardHead id="sp-enroll-title" title={t("portal.enroll.title")} subtitle={t("portal.enroll.subtitle")} />
      {formError && (
        <p role="alert" className="sp-alert">
          <AlertCircle className="size-4 shrink-0" aria-hidden /> {formError}
        </p>
      )}
      <form onSubmit={onSubmit} noValidate className="sp-form" aria-busy={pending}>
        <div className="sp-field">
          <label htmlFor="sp-full-name" className="sr-only">
            {t("portal.enroll.name")}
          </label>
          <UserRound className="sp-field-icon" aria-hidden />
          <input id="sp-full-name" name="full_name" type="text" autoComplete="name" maxLength={120}
            defaultValue={user?.display_name ?? ""} placeholder={t("portal.enroll.name")} aria-invalid={!!errs.full_name || undefined} />
        </div>
        {errs.full_name && <p className="sp-field-err">{errs.full_name}</p>}
        <div className="sp-field">
          <label htmlFor="sp-level" className="sr-only">
            {t("portal.enroll.level")}
          </label>
          <Target className="sp-field-icon" aria-hidden />
          <select id="sp-level" name="target_level" defaultValue="N5" className="sp-select">
            {JLPT_TARGETS.map((lv) => (
              <option key={lv} value={lv}>
                {t("portal.enroll.levelOption", { level: lv })}
              </option>
            ))}
          </select>
        </div>
        <PasswordField id="sp-new-password" name="password" placeholder={t("portal.enroll.password")} autoComplete="new-password"
          invalid={!!errs.password} />
        {errs.password && <p className="sp-field-err">{errs.password}</p>}
        <PasswordField id="sp-confirm" name="confirm" placeholder={t("portal.enroll.confirm")} autoComplete="new-password"
          invalid={!!errs.confirm} />
        {errs.confirm && <p className="sp-field-err">{errs.confirm}</p>}
        <button type="submit" className="sp-btn sp-btn-primary" disabled={pending} data-testid="portal-enroll-submit">
          {pending ? <Spinner /> : <IdCard className="size-5" aria-hidden />}
          {t("portal.enroll.submit")}
        </button>
        <button type="button" className="sp-link sp-back" onClick={onCancel}>
          {t("portal.enroll.back")}
        </button>
      </form>
    </section>
  );
}

/** Setelah daftar: tampilkan Student ID baru, dan info bahwa Student ID juga dikirim ke email akun. */
function EnrollSuccess({ student, onDone }: { student: Enrolled; onDone: () => void }) {
  const { t } = useI18n();
  const ctx = useStudent();
  return (
    <section className="sp-card sp-login sp-welcome" aria-labelledby="sp-enrolled-title" data-testid="portal-enrolled">
      <CardHead id="sp-enrolled-title" title={t("portal.enroll.successTitle")} subtitle={t("portal.enroll.successBody")} />
      <p className="sp-student-id" data-testid="portal-new-student-id">
        <IdCard className="size-5" aria-hidden /> <strong>{student.student_id}</strong>
      </p>
      <p className="sp-note" data-testid="portal-email-note">
        <Mail className="mt-0.5 size-4 shrink-0" aria-hidden />
        {student.email_to ? t("portal.email.sentTo", { email: student.email_to }) : t("portal.enroll.saveHint")}
      </p>
      <button
        type="button"
        className="sp-btn sp-btn-primary"
        onClick={() => {
          void ctx.reload().then(onDone);
        }}
        data-testid="portal-enrolled-continue"
      >
        <ArrowRight className="size-5" aria-hidden />
        {t("portal.enroll.continue")}
      </button>
    </section>
  );
}

/** Kirim ulang Student ID ke email akun (POST /student-portal/send-id-email). */
function ResendIdEmail() {
  const { t } = useI18n();
  const [state, setState] = useState<{ busy: boolean; msg: string | null; ok: boolean }>({ busy: false, msg: null, ok: false });
  async function send() {
    if (state.busy) return;
    setState({ busy: true, msg: null, ok: false });
    try {
      const r = await api("/student-portal/send-id-email", studentEmailSchema, { method: "POST" });
      setState({ busy: false, msg: t("portal.email.sentTo", { email: r.sent_to }), ok: true });
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "";
      const key = code === "email_unavailable" ? "portal.email.unavailable" : code === "rate_limited" ? "portal.errors.rate_limited" : "errors.generic";
      setState({ busy: false, msg: t(key as I18nKey), ok: false });
    }
  }
  return (
    <>
      <button type="button" className="sp-link sp-back" onClick={() => void send()} disabled={state.busy} data-testid="portal-resend-email">
        {state.busy ? <Spinner /> : <Mail className="size-4" aria-hidden />} {t("portal.email.resend")}
      </button>
      {state.msg && (
        <p role="status" className={state.ok ? "sp-note" : "sp-alert"}>
          {state.msg}
        </p>
      )}
    </>
  );
}

/** Welcome Student: muncul hanya setelah login Student Portal (atau untuk admin). */
function WelcomeStudent() {
  const { t } = useI18n();
  const { user } = useAuth();
  const student = useStudent();
  const s = student.status?.signed_in ? student.status.student : null;
  return (
    <section className="sp-card sp-login sp-welcome" aria-labelledby="sp-welcome-title" data-testid="portal-welcome">
      <MomijiSprig className="sp-momiji-corner" />
      <div className="sp-login-head">
        <GraduationCap className="sp-login-cap" strokeWidth={1.7} aria-hidden />
        <div>
          <p className="sp-login-sub">{t("portal.welcome.kicker")}</p>
          <h2 id="sp-welcome-title" className="sp-login-title">
            {s?.full_name ?? user?.display_name}
          </h2>
        </div>
      </div>
      <div className="sp-student-meta">
        {s ? (
          <>
            <span className="sp-chip" data-testid="portal-student-id">
              <IdCard className="size-3.5" aria-hidden /> {s.student_id}
            </span>
            <span className="sp-chip sp-chip-muted">{t("portal.welcome.target", { level: s.target_level })}</span>
          </>
        ) : (
          <span className="sp-chip sp-chip-muted">{t("portal.welcome.admin")}</span>
        )}
      </div>
      <div className="sp-welcome-actions">
        <Link href="/practice" className="sp-btn sp-btn-primary" data-testid="portal-continue">
          <ArrowRight className="size-5" aria-hidden />
          {t("portal.welcome.continue")}
        </Link>
        <Link href="/analytics" className="sp-btn sp-btn-outline">
          <Route className="size-5" aria-hidden />
          {t("portal.welcome.journey")}
        </Link>
        {s && <ResendIdEmail />}
        {s && (
          <button type="button" className="sp-link sp-back" onClick={() => void student.signOut()} data-testid="portal-signout">
            <LogOut className="size-4" aria-hidden /> {t("portal.welcome.signOut")}
          </button>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ pintasan */

function Shortcut({ k, href, icon, locked }: { k: string; href: string; icon: ReactNode; locked: boolean }) {
  const { t } = useI18n();
  return (
    <Link href={href} className="sp-card sp-shortcut" data-locked={locked || undefined} data-testid={`portal-shortcut-${k}`}
      aria-describedby={locked ? "sp-locked-note" : undefined}>
      <MomijiSprig className="sp-shortcut-momiji" small />
      <span className="sp-shortcut-icon" aria-hidden>
        {icon}
      </span>
      <span className="sp-shortcut-copy">
        <strong>{t(`portal.shortcut.${k}.title` as I18nKey)}</strong>
        <span>{t(`portal.shortcut.${k}.desc` as I18nKey)}</span>
      </span>
      {locked ? (
        <Lock className="sp-shortcut-chevron sp-shortcut-lock" aria-label={t("portal.locked")} />
      ) : (
        <ChevronRight className="sp-shortcut-chevron" aria-hidden />
      )}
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

/** Ranting momiji kecil di sudut kanan atas kartu (tanpa sakura, kit Why MANABI Refresh). */
function MomijiSprig({ className, small }: { className?: string; small?: boolean }) {
  const leaves = small
    ? [
        { x: 74, y: 0, s: 0.8, r: 20, c: "#d7261e" },
        { x: 54, y: 12, s: 0.6, r: -15, c: "#ef5a1f" },
        { x: 88, y: 22, s: 0.55, r: 40, c: "#f59e1c" },
      ]
    : [
        { x: 78, y: 0, s: 0.95, r: 20, c: "#d7261e" },
        { x: 56, y: 10, s: 0.7, r: -15, c: "#e8471d" },
        { x: 90, y: 28, s: 0.65, r: 40, c: "#f06a1c" },
        { x: 38, y: 2, s: 0.5, r: 10, c: "#c81d24" },
        { x: 70, y: 36, s: 0.45, r: -30, c: "#f59e1c" },
      ];
  return (
    <svg viewBox="0 0 110 70" className={className} aria-hidden>
      <path d="M110 6 C88 12 66 20 40 14" stroke="#6b3a2a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {leaves.map((l, i) => (
        <path key={i} d={MAPLE} fill={l.c} transform={`translate(${l.x} ${l.y}) rotate(${l.r} 12 12) scale(${l.s})`} />
      ))}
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
