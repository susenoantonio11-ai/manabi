"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { nameToKana } from "@/components/intro/name-kana";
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

/** Tanggal di kertas, mengikuti jam perangkat siswa. Kosong saat dirender server supaya tidak berbeda hari. */
const subscribeNever = () => () => undefined;
const jaToday = () => new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(new Date());

function safeNext(raw: string | null): string | null {
  // Cegah open redirect: hanya path internal
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  return raw;
}

/**
 * Login Siswa / Daftar Akun Baru sebagai kertas formulir Jepang (docs/137): 出席票 dan 受講申込書. Memakai sistem auth yang sudah ada (tidak ada auth paralel):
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
  const today = useSyncExternalStore(subscribeNever, jaToday, () => "");
  const [name, setName] = useState("");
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

  const first = name.trim().split(/\s+/)[0] ?? "";
  const kana = nameToKana(first).map((part) => part.kana).join("");

  return (
    <main id="lp-main" className="lp-wrap gk" data-testid={isLogin ? "auth-login" : "auth-register"}>
      <header className="gk-title">
        <h1 id="auth-title" className="hm-h1" data-testid="auth-title">
          {isLogin ? T.loginTitle : T.registerTitle}
        </h1>
        {locale !== "ja" && (
          <p className="gk-ja" lang="ja">
            {isLogin ? "おかえりなさい。" : "はじめまして。"}
          </p>
        )}
        <p>{isLogin ? T.loginSub : T.registerSub}</p>
      </header>

      <section className="gk-form" aria-labelledby="auth-title">
        <nav className="gk-tabs" aria-label={T.tablist}>
          <Link href={`/login${qs}`} aria-current={isLogin ? "page" : undefined} data-testid="tab-login">
            {T.tabLogin}
          </Link>
          <Link href={`/register${qs}`} aria-current={!isLogin ? "page" : undefined} data-testid="tab-register">
            {T.tabRegister}
          </Link>
        </nav>

        <form onSubmit={onSubmit} noValidate aria-busy={pending}>
          <div className="gk-paper-head">
            <h2>
              <span lang="ja">{isLogin ? "出席票" : "受講申込書"}</span>
              {isLogin ? T.loginPaper : T.registerPaper}
            </h2>
            <p lang="ja">{today}</p>
            <span className="gk-stamp" lang="ja" aria-hidden>
              {isLogin ? "出席" : "受付"}
            </span>
          </div>

          {isLogin && params.get("student") === "1" && (
            <p className="gk-note" data-testid="student-login-hint">
              {T.studentHint}
            </p>
          )}
          {formError && (
            <p role="alert" className="gk-note is-err">
              {formError}
            </p>
          )}

          <div className="gk-rows">
            {isLogin ? (
              <Field id="identifier" ja="ID・メール" label={T.identifier} error={errs.identifier} hint={T.identifierHelp}>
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
                <div className="gk-field gk-kana">
                  <p>
                    <span lang="ja">フリガナ</span>
                    {T.reading}
                  </p>
                  <div>
                    <output lang="ja" htmlFor="display_name" data-testid="auth-kana">
                      {kana}
                    </output>
                    <small>{kana ? T.readingNote : T.readingEmpty}</small>
                  </div>
                </div>
                <Field id="display_name" ja="氏名" label={T.name} error={errs.display_name}>
                  <input id="display_name" name="display_name" autoComplete="name" onChange={(e) => setName(e.target.value)}
                    aria-invalid={!!errs.display_name || undefined} aria-describedby={errs.display_name ? "display_name-msg" : undefined} />
                </Field>
                <Field id="email" ja="メール" label={T.email} error={errs.email}>
                  <input id="email" name="email" type="email" inputMode="email" autoComplete="email" placeholder={T.emailPh}
                    aria-invalid={!!errs.email || undefined} aria-describedby={errs.email ? "email-msg" : undefined} />
                </Field>
              </>
            )}
            <Field
              id="password"
              ja="パスワード"
              label={T.password}
              error={errs.password}
              hint={!isLogin ? T.passwordHint : undefined}
              trailing={
                <button type="button" onClick={() => setShowPw((on) => !on)} aria-label={showPw ? T.hide : T.show} aria-pressed={showPw} aria-controls="password">
                  {showPw ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
                </button>
              }
            >
              <input
                id="password"
                name="password"
                type={showPw ? "text" : "password"}
                autoComplete={isLogin ? "current-password" : "new-password"}
                aria-invalid={!!errs.password || undefined}
                aria-describedby={errs.password || !isLogin ? "password-msg" : undefined}
              />
            </Field>
          </div>

          {isLogin && (
            <div className="gk-row">
              <label>
                <input type="checkbox" name="remember" defaultChecked /> {T.remember}
              </label>
              <button type="button" className="gk-link" onClick={() => setShowReset((on) => !on)} aria-expanded={showReset} aria-controls={resetId}>
                {T.forgot}
              </button>
            </div>
          )}
          {isLogin && showReset && (
            <p id={resetId} role="status" className="gk-note">
              {T.forgotInfo}
            </p>
          )}
          <button type="submit" className="hm-cta" disabled={pending} data-testid="auth-submit">
            {pending && <Spinner />}
            {pending ? (isLogin ? T.loadingLogin : T.loadingRegister) : isLogin ? T.submitLogin : T.submitRegister}
          </button>
        </form>
        <p className="gk-small">{T.disclaimer}</p>
      </section>

      <ol className="gk-steps" aria-label={T.stepsLabel} data-testid="auth-steps">
        {T.steps.map((step, i) => (
          <li key={step.title}>
            <span lang="ja" aria-hidden>
              {"一二三"[i]}
            </span>
            <b>{step.title}</b>
            <span>{step.body}</span>
          </li>
        ))}
      </ol>
    </main>
  );
}

/** Baris formulir: istilah Jepang di atas nama isiannya. Dalam bahasa Jepang cukup satu nama. */
function Field({ id, ja, label, error, hint, trailing, children }: {
  id: string; ja: string; label: string; error?: string; hint?: string; trailing?: ReactNode; children: ReactNode;
}) {
  const { locale } = useI18n();
  return (
    <div className="gk-field">
      <label htmlFor={id}>
        <span lang="ja" aria-hidden={locale !== "ja" || undefined}>
          {ja}
        </span>
        {locale !== "ja" && label}
      </label>
      <div className="gk-input">
        {children}
        {trailing}
      </div>
      {(error || hint) && (
        <p id={`${id}-msg`} className={error ? "gk-msg is-err" : "gk-msg"}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
