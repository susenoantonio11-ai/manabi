"use client";

/** Akun sendiri (docs/172): nama, email, bahasa, kata sandi, dan perangkat yang masuk. */
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { fill } from "@/components/course/jlpt-text";
import { api, ApiError } from "@/lib/api";
import { loadDevices, signOutDevice, type Device } from "@/lib/control-room";
import { AUTH_LOCALE_LABELS, AUTH_LOCALES, INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import type { ControlText } from "./control-room-text";
import { SecondStep } from "./second-step";
import { Missing } from "./site-switches";

type Props = { T: ControlText };
type Phase = { is: "idle" | "busy" | "saved" } | { is: "error"; code: string };
const ERRORS = (T: ControlText, code: string) => T.ac.errors[code] ?? T.ac.errors.other;
const failed = (e: unknown): Phase => ({ is: "error", code: e instanceof ApiError ? (e.status === 422 ? "validation_error" : e.code) : "other" });

export function OwnAccount({ T }: Props) {
  const A = T.ac;
  const [open, setOpen] = useState<string | null>(null);
  const rows = [
    { key: "profile", name: A.profile, go: A.edit, body: <Profile T={T} /> },
    { key: "password", name: A.password, go: A.change, body: <Password T={T} /> },
    { key: "second", name: A.second.name, go: A.second.go, body: <SecondStep T={T} /> },
    { key: "devices", name: A.devices, go: A.check, body: <Devices T={T} /> },
  ];
  return (
    <section aria-labelledby="rk-account" data-testid="rk-account">
      <h2 id="rk-account">{A.title}</h2>
      {rows.map((r) => (
        <div key={r.key} className="rk-own">
          <div className="rk-row">
            <b>{r.name}</b>
            <button type="button" className="rk-btn" aria-expanded={open === r.key} aria-label={`${open === r.key ? A.close : r.go}, ${r.name}`} onClick={() => setOpen(open === r.key ? null : r.key)} data-testid={`rk-open-${r.key}`}>
              {open === r.key ? A.close : r.go}
            </button>
          </div>
          {open === r.key && r.body}
        </div>
      ))}
    </section>
  );
}

function Submit({ T, phase, disabled }: Props & { phase: Phase; disabled: boolean }) {
  return (
    <>
      {phase.is === "error" && (
        <p className="rk-error" role="alert">
          {ERRORS(T, phase.code)}
        </p>
      )}
      <button type="submit" className="rk-cta" disabled={disabled || phase.is === "busy"} data-testid="rk-submit">
        {phase.is === "busy" ? T.ac.saving : phase.is === "saved" ? T.ac.saved : T.ac.save}
      </button>
    </>
  );
}

function Profile({ T }: Props) {
  const A = T.ac;
  const { user, reload } = useAuth();
  const { locale, setLocale } = useI18n();
  const [name, setName] = useState(user?.display_name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [password, setPassword] = useState("");
  const [phase, setPhase] = useState<Phase>({ is: "idle" });
  const moved = email.trim().toLowerCase() !== user?.email.toLowerCase();
  const changed = moved || name.trim() !== user?.display_name;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setPhase({ is: "busy" });
    try {
      await api("/auth/account", null, { method: "PATCH", body: { display_name: name.trim(), ...(moved && { email: email.trim(), password }) } });
      await reload();
      setPassword("");
      setPhase({ is: "saved" });
    } catch (err) {
      setPhase(failed(err));
    }
  };
  const typing = (set: (v: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value);
    setPhase({ is: "idle" });
  };
  return (
    <form onSubmit={(e) => void submit(e)} className="rk-form">
      <label>
        {A.name}
        <input value={name} onChange={typing(setName)} maxLength={80} required autoComplete="name" data-testid="rk-name" />
      </label>
      <label>
        {A.email}
        <input type="email" value={email} onChange={typing(setEmail)} required autoComplete="email" data-testid="rk-email" />
      </label>
      {moved && (
        <label>
          {A.confirm}
          <input type="password" value={password} onChange={typing(setPassword)} required autoComplete="current-password" data-testid="rk-confirm" />
        </label>
      )}
      <Submit T={T} phase={phase} disabled={!changed} />
      <fieldset>
        <legend>{A.language}</legend>
        <div className="rk-pills">
          {AUTH_LOCALES.map((l) => (
            <button key={l} type="button" lang={l} aria-pressed={locale === l} onClick={() => setLocale(l)}>
              {AUTH_LOCALE_LABELS[l]}
            </button>
          ))}
        </div>
      </fieldset>
    </form>
  );
}

function Password({ T }: Props) {
  const A = T.ac;
  const { user } = useAuth();
  const [current, setCurrent] = useState("");
  const [fresh, setFresh] = useState("");
  const [show, setShow] = useState(false);
  const [phase, setPhase] = useState<Phase>({ is: "idle" });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setPhase({ is: "busy" });
    try {
      await api("/auth/password", null, { method: "POST", body: { current, new: fresh } });
      setCurrent("");
      setFresh("");
      setPhase({ is: "saved" });
    } catch (err) {
      setPhase(failed(err));
    }
  };
  const type = show ? "text" : "password";
  return (
    <form onSubmit={(e) => void submit(e)} className="rk-form">
      {/* Supaya pengelola kata sandi tahu akun mana yang diperbarui */}
      <input type="hidden" name="username" autoComplete="username" value={user?.email ?? ""} />
      <label>
        {A.current}
        <input type={type} value={current} onChange={(e) => (setCurrent(e.target.value), setPhase({ is: "idle" }))} required autoComplete="current-password" data-testid="rk-current" />
      </label>
      <label>
        {A.fresh}
        <input type={type} value={fresh} onChange={(e) => (setFresh(e.target.value), setPhase({ is: "idle" }))} required minLength={10} maxLength={128} autoComplete="new-password" aria-describedby="rk-rule" data-testid="rk-fresh" />
      </label>
      <p id="rk-rule">{A.rule}</p>
      <label className="is-check">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> {A.show}
      </label>
      <Submit T={T} phase={phase} disabled={!current || !fresh} />
    </form>
  );
}

/** Nama perangkat dari user agent. Tidak dikenal = ditulis "Perangkat lain", tidak ditebak. */
function deviceName(T: ControlText, ua: string) {
  const pick = (list: [RegExp, string][]) => list.find(([r]) => r.test(ua))?.[1];
  const app = pick([[/Edg/, "Edge"], [/OPR/, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]);
  const on = pick([[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Macintosh/, "Mac"], [/Windows/, "Windows"], [/Linux/, "Linux"]]);
  return app && on ? fill(T.ac.on, { x: app, t: on }) : (app ?? on ?? T.ac.device);
}

function Devices({ T }: Props) {
  const A = T.ac;
  const { locale } = useI18n();
  const [list, setList] = useState<Device[] | null>();
  const [turn, setTurn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    loadDevices()
      .catch(() => null)
      .then((x) => alive && setList(x));
    return () => {
      alive = false;
    };
  }, [turn]);
  const out = async (id?: string) => {
    setBusy(true);
    setError(false);
    try {
      setList(await signOutDevice(id));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  if (!list) return <Missing T={T} failed={list === null} onRetry={() => setTurn((n) => n + 1)} />;
  const when = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return (
    <div className="rk-devices" data-testid="rk-devices">
      <ul className="mnb-scroll">
        {list.map((d) => (
          <li key={d.id} data-testid="rk-device">
            <span>
              <b>{deviceName(T, d.user_agent)}</b>
              <small>{d.current ? A.this : fill(A.active, { d: when.format(new Date(d.active_at)) })}</small>
            </span>
            {!d.current && (
              <button type="button" className="rk-btn" disabled={busy} aria-label={fill(A.outOf, { x: deviceName(T, d.user_agent) })} onClick={() => void out(d.id)} data-testid="rk-out">
                {A.out}
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p className="rk-error" role="alert">
          {A.errors.other}
        </p>
      )}
      <p>{A.lag}</p>
      {list.some((d) => !d.current) && (
        <button type="button" className="rk-btn" disabled={busy} onClick={() => void out()} data-testid="rk-out-all">
          {A.outAll}
        </button>
      )}
    </div>
  );
}
