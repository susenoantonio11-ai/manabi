"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { AlertCircle, Eye, EyeOff, Info, Lock, LogIn, Mail, UserRound, UserRoundPlus } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { api, ApiError } from "@/lib/api";
import { ENROLL_TEXT } from "@/lib/enroll-i18n";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { myEnrollmentsSchema } from "@/lib/programs";
import { makeRegisterFormSchema, userSchema, type AuthFormMessages } from "@/lib/schemas";
import { studentSchema } from "@/lib/student-schemas";

type Mode = "login" | "register";
type FieldErrors = Partial<Record<"identifier" | "email" | "password" | "display_name", string>>;

const KNOWN_ERRORS = ["invalid_credentials", "email_taken", "rate_limited", "network_error"] as const;
const VALIDATION_KEYS: (keyof AuthFormMessages)[] = [
  "emailInvalid", "passwordRequired", "nameRequired", "nameTooLong", "passwordMin", "passwordMax", "passwordLetter", "passwordDigit",
];
// ID Siswa resmi: MNB-YY-NNNNN. Isian tanpa "@" juga diperlakukan sebagai ID Siswa.
const looksLikeStudentId = (v: string) => /^mnb-/i.test(v) || !v.includes("@");

function safeNext(raw: string | null): string | null {
  // Cegah open redirect: hanya path internal
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  return raw;
}

/**
 * Kartu Login Siswa / Daftar Siswa Baru. Memakai sistem auth yang sudah ada (tidak ada auth paralel):
 * - Email + password akun -> POST /auth/login.
 * - ID Siswa + password Student ID -> POST /student-portal/login (sekaligus membuka sesi akun).
 * - Daftar -> POST /auth/register, lalu ke daftar program di beranda. Akun baru belum punya ID Siswa: ID Siswa
 *   terbit setelah enrollment program aktif.
 */
export function StudentAuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const { t, locale } = useI18n();
  const T = ENROLL_TEXT[locale].auth;
  const isLogin = mode === "login";
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errs, setErrs] = useState<FieldErrors>({});
  const [showPw, setShowPw] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const resetId = useId();
  const next = safeNext(params.get("next"));
  const qs = next ? `?next=${encodeURIComponent(next)}` : "";

  useEffect(() => {
    document.title = `${isLogin ? T.tabLogin : T.tabRegister} · MANABI 学び`;
  }, [T, isLogin]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pesan lama ditulis dalam bahasa sebelumnya
    setErrs({});
    setFormError(null);
  }, [locale]);

  function messages(): AuthFormMessages {
    return Object.fromEntries(VALIDATION_KEYS.map((k) => [k, t(`validation.${k}` as I18nKey)])) as AuthFormMessages;
  }

  async function afterAccountLogin() {
    if (next) return next;
    // Akun tanpa enrollment aktif diarahkan ke daftar program di beranda, bukan ke fitur siswa
    try {
      const mine = await api("/programs/enrollments", myEnrollmentsSchema);
      return mine.has_active ? "/" : PROGRAMS_HREF;
    } catch {
      return "/";
    }
  }

  function showError(err: unknown) {
    const code = err instanceof ApiError ? err.code : "";
    if (code === "invalid_student_credentials") return setFormError(T.invalidStudent);
    if (code === "student_inactive") return setFormError(T.inactiveStudent);
    setFormError(
      (KNOWN_ERRORS as readonly string[]).includes(code)
        ? t(`errors.${code}` as I18nKey)
        : locale === "id" && err instanceof Error && err.message
          ? err.message
          : t("errors.generic"),
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const m = messages();

    if (isLogin) {
      const identifier = (data.identifier ?? "").trim();
      const fe: FieldErrors = {};
      if (!identifier) fe.identifier = T.identifierRequired;
      if (!data.password) fe.password = m.passwordRequired;
      setErrs(fe);
      if (fe.identifier || fe.password) {
        document.getElementById(fe.identifier ? "identifier" : "password")?.focus();
        return;
      }
      setPending(true);
      try {
        const remember = data.remember === "on";
        if (looksLikeStudentId(identifier)) {
          await api("/student-portal/login", studentSchema, {
            method: "POST",
            body: { student_id: identifier, password: data.password, remember },
          });
          router.replace(next ?? "/");
        } else {
          await api("/auth/login", userSchema, { method: "POST", body: { email: identifier, password: data.password, remember } });
          router.replace(await afterAccountLogin());
        }
        router.refresh();
      } catch (err) {
        showError(err);
        setPending(false);
      }
      return;
    }

    const parsed = makeRegisterFormSchema(m).safeParse(data);
    if (!parsed.success) {
      const fe: FieldErrors = {};
      for (const issue of parsed.error.issues) fe[issue.path[0] as keyof FieldErrors] ??= issue.message;
      setErrs(fe);
      const first = parsed.error.issues[0]?.path[0];
      if (typeof first === "string") document.getElementById(first)?.focus();
      return;
    }
    setErrs({});
    setPending(true);
    try {
      await api("/auth/register", userSchema, { method: "POST", body: parsed.data });
      // Akun baru belum punya program: lanjut ke daftar program di beranda
      router.replace(PROGRAMS_HREF);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.fields?.length) {
        const local: Record<string, string> = { email: m.emailInvalid, password: T.passwordHint, display_name: m.nameRequired };
        const fe: FieldErrors = {};
        for (const f of err.fields) fe[f.field as keyof FieldErrors] ??= locale === "id" ? f.message : (local[f.field] ?? f.message);
        setErrs(fe);
      }
      showError(err);
      setPending(false);
    }
  }

  return (
    <section className="enr-auth-card" aria-labelledby="auth-title" data-testid={isLogin ? "auth-login" : "auth-register"}>
      <nav className="enr-tabs" aria-label={T.tablist}>
        <Link href={`/login${qs}`} className="enr-tab" aria-current={isLogin ? "page" : undefined} data-testid="tab-login">
          {T.tabLogin}
        </Link>
        <Link href={`/register${qs}`} className="enr-tab" aria-current={!isLogin ? "page" : undefined} data-testid="tab-register">
          {T.tabRegister}
        </Link>
      </nav>

      <header className="enr-auth-head">
        <h1 id="auth-title" data-testid="auth-title">
          {isLogin ? T.loginTitle : T.registerTitle}
        </h1>
        <p>{isLogin ? T.loginSub : T.registerSub}</p>
      </header>

      {isLogin && params.get("student") === "1" && (
        <p className="enr-note" data-testid="student-login-hint">
          {T.studentHint}
        </p>
      )}
      {formError && (
        <p role="alert" className="enr-alert">
          <AlertCircle className="size-4 shrink-0" aria-hidden /> {formError}
        </p>
      )}

      <form onSubmit={onSubmit} noValidate className="enr-form" aria-busy={pending}>
        {isLogin ? (
          <Field id="identifier" label={T.identifier} icon={<Mail />} error={errs.identifier} hint={T.identifierHelp}>
            <input
              id="identifier"
              name="identifier"
              type="text"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={T.identifierPh}
              aria-invalid={!!errs.identifier || undefined}
              aria-describedby="identifier-msg"
            />
          </Field>
        ) : (
          <>
            <Field id="display_name" label={T.name} icon={<UserRound />} error={errs.display_name}>
              <input id="display_name" name="display_name" autoComplete="name" placeholder={T.namePh}
                aria-invalid={!!errs.display_name || undefined} aria-describedby={errs.display_name ? "display_name-msg" : undefined} />
            </Field>
            <Field id="email" label={T.email} icon={<Mail />} error={errs.email}>
              <input id="email" name="email" type="email" inputMode="email" autoComplete="email" placeholder={T.emailPh}
                aria-invalid={!!errs.email || undefined} aria-describedby={errs.email ? "email-msg" : undefined} />
            </Field>
          </>
        )}

        <Field
          id="password"
          label={T.password}
          icon={<Lock />}
          error={errs.password}
          hint={!isLogin ? T.passwordHint : undefined}
          trailing={
            <button type="button" className="enr-eye" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? T.hide : T.show}
              aria-pressed={showPw} aria-controls="password">
              {showPw ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
            </button>
          }
        >
          <input
            id="password"
            name="password"
            type={showPw ? "text" : "password"}
            autoComplete={isLogin ? "current-password" : "new-password"}
            placeholder={T.passwordPh}
            aria-invalid={!!errs.password || undefined}
            aria-describedby={errs.password || !isLogin ? "password-msg" : undefined}
          />
        </Field>

        {isLogin && (
          <>
            <div className="enr-row">
              <label className="enr-check">
                <input type="checkbox" name="remember" defaultChecked />
                <span>{T.remember}</span>
              </label>
              <button type="button" className="enr-link" onClick={() => setShowReset((v) => !v)} aria-expanded={showReset} aria-controls={resetId}>
                {T.forgot}
              </button>
            </div>
            {showReset && (
              <p id={resetId} role="status" className="enr-note">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden /> {T.forgotInfo}
              </p>
            )}
          </>
        )}

        <button type="submit" className="enr-btn enr-btn-primary" disabled={pending} data-testid="auth-submit">
          {pending ? <Spinner /> : isLogin ? <LogIn className="size-5" aria-hidden /> : <UserRoundPlus className="size-5" aria-hidden />}
          {pending ? (isLogin ? T.loadingLogin : T.loadingRegister) : isLogin ? T.submitLogin : T.submitRegister}
        </button>
      </form>

      <div className="enr-or" aria-hidden>
        <span>{T.or}</span>
      </div>
      {isLogin ? (
        <Link href={`/register${qs}`} className="enr-btn enr-btn-outline" data-testid="auth-to-register">
          <UserRoundPlus className="size-5" aria-hidden /> {T.toRegister}
        </Link>
      ) : (
        <Link href={`/login${qs}`} className="enr-btn enr-btn-outline" data-testid="auth-to-login">
          <LogIn className="size-5" aria-hidden /> {T.toLogin}
        </Link>
      )}
      <p className="enr-disclaimer">{T.disclaimer}</p>
    </section>
  );
}

function Field({ id, label, icon, error, hint, trailing, children }: {
  id: string; label: string; icon: ReactNode; error?: string; hint?: string; trailing?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="enr-field">
      <label htmlFor={id}>
        <span className="enr-field-icon" aria-hidden>
          {icon}
        </span>
        {label}
      </label>
      <div className="enr-input">
        {children}
        {trailing}
      </div>
      {error ? (
        <p id={`${id}-msg`} className="enr-field-err">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-msg`} className="enr-field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
