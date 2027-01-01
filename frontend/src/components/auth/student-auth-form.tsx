"use client";

import { Cormorant_Garamond, Noto_Serif_Khmer, Noto_Serif_Myanmar, Noto_Serif_Thai } from "next/font/google";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Eye, EyeOff, Pause, Play } from "lucide-react";
import { Captcha, type CaptchaHandle } from "./captcha";
import { nameToKana } from "@/components/intro/name-kana";
import { Spinner } from "@/components/ui/spinner";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { api, ApiError } from "@/lib/api";
import { ENROLL_TEXT } from "@/lib/enroll-i18n";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { loadLoginOptions, type LoginOptions } from "@/lib/login-guard";
import { myEnrollmentsSchema } from "@/lib/programs";
import { makeRegisterFormSchema, userSchema, type AuthFormMessages } from "@/lib/schemas";
import { studentSchema } from "@/lib/student-schemas";

const latin = Cormorant_Garamond({ variable: "--lg-latin", subsets: ["latin", "vietnamese"], weight: ["600"] });
const thai = Noto_Serif_Thai({ variable: "--lg-th", subsets: ["thai"], weight: ["500"], preload: false });
const khmer = Noto_Serif_Khmer({ variable: "--lg-km", subsets: ["khmer"], weight: ["500"], preload: false });
const myanmar = Noto_Serif_Myanmar({ variable: "--lg-my", subsets: ["myanmar"], weight: ["500"], preload: false });
// ようこそ selalu diam di atas, enam bahasa ini bergantian di bawahnya (diminta user, docs/173)
const WELCOME = [["id", "Selamat datang"], ["en", "Welcome"], ["vi", "Chào mừng"], ["th", "ยินดีต้อนรับ"], ["km", "សូមស្វាគមន៍"], ["my", "ကြိုဆိုပါတယ်"]];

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

/** ようこそ diam di atas, sapaan di bawahnya berganti bahasa sendiri, mulai dari bahasa situs, dan bisa dijeda. Diam bila perangkat meminta gerakan dikurangi. */
function Greeting({ locale, pause, play, children }: { locale: string; pause: string; play: string; children: ReactNode }) {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const first = Math.max(0, WELCOME.findIndex(([lang]) => lang === locale));
  const at = (first + step) % WELCOME.length;
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setStep((n) => n + 1), 2400);
    return () => window.clearInterval(timer);
  }, [paused]);
  return (
    <>
      <h1 id="auth-title" data-testid="auth-title" lang="ja" translate="no">ようこそ</h1>
      <div className="lg-turn" translate="no" aria-hidden>
        {WELCOME.map(([lang, text], i) => <span key={lang} lang={lang} className={i === at ? "is-on" : undefined}>{text}</span>)}
      </div>
      <p>{children}</p>
      <ul translate="no" aria-hidden>
        {WELCOME.map(([lang, text], i) => <li key={lang} lang={lang} className={i === at ? "is-on" : undefined}>{text}</li>)}
      </ul>
      <button type="button" className="lg-pause" onClick={() => setPaused((on) => !on)} aria-label={paused ? play : pause} data-testid="auth-pause">
        {paused ? <Play size={13} aria-hidden /> : <Pause size={13} aria-hidden />}
      </button>
    </>
  );
}

/**
 * Login Siswa / Daftar Akun Baru dengan panel sapaan biru nila (docs/173). Memakai sistem auth yang sudah ada (tidak ada auth paralel):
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
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const resetId = useId();
  // Pengaman login (docs/235). Gagal dimuat = form tetap bisa dipakai, server yang memutuskan
  const [options, setOptions] = useState<LoginOptions | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const captcha = useRef<CaptchaHandle>(null);
  const [second, setSecond] = useState<{ ticket: string; remember: boolean } | null>(null);
  const [reset, setReset] = useState<"idle" | "busy" | "sent">("idle");
  useEffect(() => {
    let alive = true;
    loadLoginOptions().then((o) => alive && setOptions(o)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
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

  function showError(err: unknown, remember = true) {
    const code = err instanceof ApiError ? err.code : "";
    captcha.current?.reset();
    if (code === "second_step" && err instanceof ApiError) return setSecond({ ticket: String(err.extra?.ticket), remember });
    const own = { captcha_failed: T.captchaFailed, captcha_required: T.captchaFirst, too_many_attempts: T.tooMany, wrong_code: T.wrongCode, ticket_expired: T.ticketExpired }[code];
    if (code === "ticket_expired") setSecond(null);
    if (own) return setFormError(own);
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

  /** Centang wajib lebih dulu, kecuali Cloudflare tidak bisa dimuat di browser ini. */
  function unticked() {
    if (!options?.captcha || token || blocked) return false;
    setFormError(T.captchaFirst);
    return true;
  }

  async function onSecond(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || !second) return;
    const code = String(new FormData(e.currentTarget).get("code") ?? "").trim();
    setFormError(null);
    if (code.length < 6) return setFormError(T.wrongCode);
    setPending(true);
    try {
      await api("/auth/second-step", userSchema, { method: "POST", body: { ...second, code } });
      router.replace(next ?? "/");
      router.refresh();
    } catch (err) {
      showError(err);
      setPending(false);
    }
  }

  async function sendReset() {
    const typed = (document.getElementById("identifier") as HTMLInputElement).value.trim();
    setFormError(null);
    if (!typed) {
      setErrs({ identifier: T.identifierRequired });
      document.getElementById("identifier")?.focus();
      return;
    }
    if (unticked()) return;
    setReset("busy");
    try {
      await api("/auth/forgot-password", null, { method: "POST", body: { identifier: typed, captcha: token } });
      captcha.current?.reset();
      setReset("sent");
    } catch (err) {
      showError(err);
      setReset("idle");
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const m = messages();

    if (isLogin) {
      const typed = (data.identifier ?? "").trim();
      const fe: FieldErrors = {};
      if (!typed) fe.identifier = T.identifierRequired;
      if (!data.password) fe.password = m.passwordRequired;
      setErrs(fe);
      if (fe.identifier || fe.password) {
        document.getElementById(fe.identifier ? "identifier" : "password")?.focus();
        return;
      }
      if (unticked()) return;
      setPending(true);
      const remember = data.remember === "on";
      try {
        if (looksLikeStudentId(typed)) {
          await api("/student-portal/login", studentSchema, {
            method: "POST",
            body: { student_id: typed, password: data.password, remember, captcha: token },
          });
          router.replace(next ?? "/");
        } else {
          await api("/auth/login", userSchema, { method: "POST", body: { email: typed, password: data.password, remember, captcha: token } });
          router.replace(await afterAccountLogin());
        }
        router.refresh();
      } catch (err) {
        showError(err, remember);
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
    if (unticked()) return;
    setPending(true);
    try {
      await api("/auth/register", userSchema, { method: "POST", body: { ...parsed.data, captcha: token } });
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

  const eye = (
    <button type="button" onClick={() => setShowPw((on) => !on)} aria-label={showPw ? T.hide : T.show} aria-pressed={showPw} aria-controls="password">
      {showPw ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
    </button>
  );
  return (
    <main id="lp-main" className={`lg ${latin.variable} ${thai.variable} ${khmer.variable} ${myanmar.variable}`} data-testid={isLogin ? "auth-login" : "auth-register"}>
      <section className="lg-card" aria-labelledby="auth-title">
        <header>
          <Greeting locale={locale} pause={T.pause} play={T.play}>{isLogin ? T.loginSub : T.registerSub}</Greeting>
        </header>
        <div className="lg-main">
          <nav aria-label={T.tablist}>
            <Link href={`/login${qs}`} aria-current={isLogin ? "page" : undefined} data-testid="tab-login">{T.submitLogin}</Link>
            <Link href={`/register${qs}`} aria-current={!isLogin ? "page" : undefined} data-testid="tab-register">{T.tabRegister}</Link>
          </nav>
          {second ? (
            <form onSubmit={onSecond} noValidate aria-busy={pending} data-testid="second-step">
              {formError && <p role="alert" className="lg-note is-err">{formError}</p>}
              <Field id="code" label={T.code} hint={T.codeInfo}>
                <input id="code" name="code" autoFocus inputMode="text" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} maxLength={20} aria-describedby="code-msg" />
              </Field>
              <button type="submit" className="lg-go" disabled={pending} data-testid="second-submit">{pending && <Spinner />}{pending ? T.loadingLogin : T.submitLogin}</button>
              <div className="lg-row"><button type="button" onClick={() => (setSecond(null), setFormError(null), setPending(false))}>{T.otherAccount}</button></div>
            </form>
          ) : (
          <form onSubmit={onSubmit} noValidate aria-busy={pending}>
            {isLogin && params.get("student") === "1" && <p className="lg-note" data-testid="student-login-hint">{T.studentHint}</p>}
            {formError && <p role="alert" className="lg-note is-err">{formError}</p>}
            {isLogin ? (
              <Field id="identifier" label={T.identifier} error={errs.identifier} hint={/^mnb/i.test(identifier) ? T.identifierHelp : undefined}>
                <input id="identifier" name="identifier" type="text" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
                  placeholder={T.identifierPh} defaultValue={identifier} onChange={(e) => setIdentifier(e.target.value)} aria-invalid={!!errs.identifier || undefined} aria-describedby="identifier-msg" />
              </Field>
            ) : (
              <>
                <Field id="display_name" reading={kana && <output data-testid="auth-kana">{T.reading} <span lang="ja">{kana}</span></output>} label={T.name} error={errs.display_name}>
                  <input id="display_name" name="display_name" autoComplete="name" onChange={(e) => setName(e.target.value)} aria-invalid={!!errs.display_name || undefined} />
                </Field>
                <Field id="email" label={T.email} error={errs.email}>
                  <input id="email" name="email" type="email" autoComplete="email" placeholder={T.emailPh} aria-invalid={!!errs.email || undefined} />
                </Field>
              </>
            )}
            <Field id="password" label={T.password} error={errs.password} hint={!isLogin ? T.passwordHint : undefined} trailing={eye}>
              <input id="password" name="password" type={showPw ? "text" : "password"} autoComplete={isLogin ? "current-password" : "new-password"} aria-invalid={!!errs.password || undefined} />
            </Field>
            {isLogin && (
              <div className="lg-row">
                <label><input type="checkbox" name="remember" defaultChecked /> {T.remember}</label>
                <button type="button" onClick={() => (setShowReset((on) => !on), setReset("idle"))} aria-expanded={showReset} aria-controls={resetId}>{T.forgot}</button>
              </div>
            )}
            {isLogin && showReset && (
              <p id={resetId} role="status" className="lg-note">
                {reset === "sent" ? T.resetSent : options?.reset_email ? (
                  <>{T.forgotHow} <button type="button" onClick={() => void sendReset()} disabled={reset === "busy"} data-testid="send-reset">{T.sendReset}</button></>
                ) : T.forgotInfo}
              </p>
            )}
            {options?.captcha && !blocked && <Captcha ref={captcha} siteKey={options.captcha} locale={locale} onToken={setToken} onBlocked={() => setBlocked(true)} />}
            <button type="submit" className="lg-go" disabled={pending} data-testid="auth-submit">
              {pending && <Spinner />}
              {pending ? (isLogin ? T.loadingLogin : T.loadingRegister) : isLogin ? T.submitLogin : T.submitRegister}
            </button>
          </form>
          )}
        </div>
      </section>
    </main>
  );
}

function Field({ id, reading, label, error, hint, trailing, children }: {
  id: string; reading?: ReactNode; label: string; error?: string; hint?: string; trailing?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="lg-field">
      <label htmlFor={id}>{label}{reading}</label>
      <div className="lg-input">{children}{trailing}</div>
      {(error || hint) && <p id={`${id}-msg`} className={error ? "is-err" : undefined}>{error ?? hint}</p>}
    </div>
  );
}
