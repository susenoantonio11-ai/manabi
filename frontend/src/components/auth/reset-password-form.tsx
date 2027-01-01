"use client";

/** Kata sandi baru dari tautan di email (docs/235). Tandanya ada sesudah # di alamat, jadi tidak ikut tercatat di log server. */
import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Spinner } from "@/components/ui/spinner";
import { api, ApiError } from "@/lib/api";
import { ENROLL_TEXT } from "@/lib/enroll-i18n";
import { useI18n } from "@/lib/i18n/auth-i18n";

const hash = () => window.location.hash.slice(1);
const watch = (on: () => void) => {
  window.addEventListener("hashchange", on);
  return () => window.removeEventListener("hashchange", on);
};

export function ResetPasswordForm() {
  const { locale, t } = useI18n();
  const T = ENROLL_TEXT[locale].auth;
  const token = useSyncExternalStore(watch, hash, () => null);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [phase, setPhase] = useState<"idle" | "busy" | "done" | "expired">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 10 || !/\p{L}/u.test(password) || !/\d/.test(password)) return setError(T.passwordHint);
    setError(null);
    setPhase("busy");
    try {
      await api("/auth/reset-password", null, { method: "POST", body: { token, new: password } });
      setPassword("");
      setPhase("done");
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "";
      setPhase(code === "reset_expired" || err instanceof ApiError && err.fields?.some((f) => f.field === "token") ? "expired" : "idle");
      if (code !== "reset_expired") setError(code === "validation_error" ? T.passwordHint : code === "rate_limited" ? t("errors.rate_limited") : code === "network_error" ? t("errors.network_error") : t("errors.generic"));
    }
  }

  const expired = phase === "expired" || token === "";
  return (
    <main id="lp-main" className="lg" data-testid="reset-password">
      <section className="lg-card is-small" aria-labelledby="reset-title">
        <div className="lg-main">
          <h1 id="reset-title">{T.newPassword}</h1>
          {phase === "done" || expired ? (
            <div className="lg-end">
              <p role="status" className="lg-note">{expired ? T.resetExpired : T.resetDone}</p>
              <Link href="/login" className="lg-go">{expired ? T.resetAgain : T.submitLogin}</Link>
            </div>
          ) : (
            <form onSubmit={(e) => void submit(e)} noValidate aria-busy={phase === "busy"}>
              <div className="lg-field">
                <label htmlFor="new-password">{T.newPassword}</label>
                <div className="lg-input">
                  <input id="new-password" type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" maxLength={128} aria-invalid={!!error || undefined} aria-describedby="new-password-msg" />
                </div>
                <p id="new-password-msg" role={error ? "alert" : undefined} className={error ? "is-err" : undefined}>{error ?? T.passwordHint}</p>
              </div>
              <div className="lg-row"><label><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> {T.show}</label></div>
              <button type="submit" className="lg-go" disabled={phase === "busy" || !token} data-testid="reset-submit">{phase === "busy" && <Spinner />}{T.savePassword}</button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
