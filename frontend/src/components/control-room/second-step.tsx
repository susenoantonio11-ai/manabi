"use client";

/** Kode kedua dari aplikasi authenticator untuk akun official (docs/235). Kode cadangan hanya ditampilkan sekali. */
import { useEffect, useState, type FormEvent } from "react";
import { fill } from "@/components/course/jlpt-text";
import { ApiError } from "@/lib/api";
import { beginTotp, confirmTotp, loadTotp, stopTotp, type Totp } from "@/lib/login-guard";
import type { ControlText } from "./control-room-text";
import { Missing } from "./site-switches";

type Stage = { is: "password" } | { is: "scan"; secret: string; qr: string } | { is: "backup"; codes: string[] };

export function SecondStep({ T }: { T: ControlText }) {
  const A = T.ac, S = A.second;
  const [state, setState] = useState<Totp | null>();
  const [stage, setStage] = useState<Stage>({ is: "password" });
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let alive = true;
    loadTotp()
      .catch(() => null)
      .then((x) => alive && setState(x));
    return () => {
      alive = false;
    };
  }, [turn]);
  if (!state) return <Missing T={T} failed={state === null} onRetry={() => setTurn((n) => n + 1)} />;

  const run = (job: () => Promise<void>) => async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await job();
      setCode("");
    } catch (err) {
      setError(err instanceof ApiError ? err.code : "other");
    } finally {
      setBusy(false);
    }
  };
  const begin = run(async () => {
    setStage({ is: "scan", ...(await beginTotp(password)) });
    setPassword("");
  });
  const confirm = run(async () => setStage({ is: "backup", ...(await confirmTotp(code)) }));
  const stop = run(async () => {
    await stopTotp(password, code);
    setPassword("");
    setTurn((n) => n + 1);
  });
  const problem = error && (
    <p className="rk-error" role="alert">
      {A.errors[error] ?? A.errors.other}
    </p>
  );
  const passwordField = (
    <label>
      {A.current}
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" data-testid="rk-2-password" />
    </label>
  );
  const codeField = (
    <label>
      {S.code}
      <input value={code} onChange={(e) => setCode(e.target.value)} required minLength={6} maxLength={20} inputMode={state.on ? "text" : "numeric"} autoComplete="one-time-code" data-testid="rk-2-code" />
    </label>
  );

  if (stage.is === "backup")
    return (
      <div className="rk-form" data-testid="rk-2-backup">
        <p role="status">
          <b>{S.done}</b> {S.backup}
        </p>
        <ul className="rk-codes" translate="no">
          {stage.codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <button type="button" className="rk-cta" onClick={() => (setStage({ is: "password" }), setTurn((n) => n + 1))} data-testid="rk-2-kept">
          {S.kept}
        </button>
      </div>
    );
  if (state.on)
    return (
      <form onSubmit={(e) => void stop(e)} className="rk-form" data-testid="rk-2-on">
        <p>{fill(S.on, { n: state.backup_left })}</p>
        {passwordField}
        {codeField}
        {problem}
        <button type="submit" className="rk-btn" disabled={busy}>
          {S.stop}
        </button>
      </form>
    );
  if (stage.is === "scan")
    return (
      <form onSubmit={(e) => void confirm(e)} className="rk-form" data-testid="rk-2-scan">
        <p>{S.scan}</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- kode QR sekali pakai dari server, bukan berkas */}
        <img src={stage.qr} alt={S.qr} width={200} height={200} />
        <p>
          {S.manual} <code translate="no">{stage.secret.match(/.{1,4}/g)!.join(" ")}</code>
        </p>
        {codeField}
        {problem}
        <button type="submit" className="rk-cta" disabled={busy} data-testid="rk-2-confirm">
          {S.turnOn}
        </button>
      </form>
    );
  return (
    <form onSubmit={(e) => void begin(e)} className="rk-form">
      <p>{S.why}</p>
      {passwordField}
      {problem}
      <button type="submit" className="rk-cta" disabled={busy} data-testid="rk-2-begin">
        {S.start}
      </button>
    </form>
  );
}
