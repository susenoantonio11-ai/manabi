"use client";

/** Ruang mesin (docs/172): pemakaian AI, saldo HeyGen, AI Worker, suara server, dan email. Semuanya dari pemeriksaan saat itu juga. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { loadHeyGen, loadMachine, type HeyGen, type Machine } from "@/lib/control-room";
import { INTL_LOCALE, type AuthLocale } from "@/lib/i18n/auth-i18n";
import type { ControlText } from "./control-room-text";
import { Missing } from "./site-switches";

type Use = keyof ControlText["mc"]["uses"];
const COLOR: Record<Use, string> = { chat: "#1d2b62", subtitle: "#7f9be0", meaning: "#ffbf1f", writing: "#e58672" };
const GROUP: Record<string, Use> = {
  tutor: "chat", site_guide: "chat", subtitle: "subtitle",
  enrich: "meaning", collect: "meaning", kanji: "meaning", vocab_translate: "meaning", kanji_translate: "meaning", kanji_origin: "meaning", dictionary: "meaning",
  reader_translate: "meaning", reader_explain: "meaning", mock_analysis: "meaning",
};
/** Halaman asal setiap keterangan. */
const FROM = {
  ai: "/settings#ai-usage",
  heygen: "/settings#heygen",
  worker: "/course/add-material?section=all&stage=working#daftar",
  voices: "/sources#suara",
  mail: "/settings#mail",
  captcha: "/settings#captcha",
} as const;
const LIGHT = { good: "#35b06b", warn: "#ffbf1f", bad: "#c71925" };

function Light({ tone, text }: { tone: keyof typeof LIGHT; text: string }) {
  return (
    <span className="rk-light">
      <i style={{ background: LIGHT[tone] }} aria-hidden />
      {text}
    </span>
  );
}

export function MachineRoom({ T, locale }: { T: ControlText; locale: AuthLocale }) {
  const M = T.mc;
  const [data, setData] = useState<Machine | null>();
  const [money, setMoney] = useState<HeyGen | null>();
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let alive = true;
    loadMachine()
      .catch(() => null)
      .then((x) => alive && setData(x));
    // Terpisah: saldo ditanyakan ke HeyGen dan bisa lebih lama
    loadHeyGen()
      .catch(() => null)
      .then((x) => alive && setMoney(x));
    return () => {
      alive = false;
    };
  }, [turn]);
  const num = (n: number) => n.toLocaleString(INTL_LOCALE[locale]);
  const uses = (Object.keys(COLOR) as Use[])
    .map((k) => ({ k, n: (data?.uses ?? []).filter((x) => (GROUP[x.purpose] ?? "writing") === k).reduce((a, x) => a + x.calls, 0) }))
    .filter((x) => x.n);
  const names = new Intl.DisplayNames(INTL_LOCALE[locale], { type: "language" });
  return (
    <section aria-labelledby="rk-machine" data-testid="rk-machine">
      <div className="rk-head">
        <h2 id="rk-machine">{M.title}</h2>
        <Link href="/settings" className="rk-link">
          {M.open}
        </Link>
      </div>
      {!data ? (
        <Missing T={T} failed={data === null} onRetry={() => setTurn((n) => n + 1)} />
      ) : (
        <>
          <Link href={FROM.ai} className="rk-row is-block" data-testid="rk-from-ai">
            <b>{M.ai}</b>
            <p>{data.calls ? fill(M.calls, { n: num(data.calls), t: num(data.errors) }) : M.noCalls}</p>
            {uses.length > 0 && (
              <>
                <div className="rk-bar" aria-hidden>
                  {uses.map((x) => (
                    <span key={x.k} style={{ flexGrow: x.n, background: COLOR[x.k] }} />
                  ))}
                </div>
                <ul className="rk-key">
                  {uses.map((x) => (
                    <li key={x.k}>
                      <i style={{ background: COLOR[x.k] }} aria-hidden />
                      {M.uses[x.k]} {num(x.n)}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Link>
          <Link href={FROM.heygen} className="rk-row" data-testid="rk-from-heygen">
            <span>
              <b>{M.heygen[0]}</b>
              <small>{money?.message ?? M.heygen[1]}</small>
            </span>
            <b data-testid="rk-heygen">{money === undefined ? T.loading : (money?.balance ?? (money && !money.configured ? M.noKey : M.unknown))}</b>
          </Link>
          <Link href={FROM.worker} className="rk-row" data-testid="rk-from-worker">
            <span>
              <b>{M.worker}</b>
              <small>{fill(M.jobs, { n: num(data.working), t: num(data.queued) })}</small>
            </span>
            <Light tone={data.worker === "on" ? "good" : data.worker === "off" ? "warn" : "bad"} text={M[data.worker]} />
          </Link>
          <Link href={FROM.voices} className="rk-row" data-testid="rk-from-voices">
            <span>
              <b>{M.voices}</b>
              <small>{data.voices.length ? data.voices.map((x) => names.of(x) ?? x).join(", ") : M.voicesNote}</small>
            </span>
            <Light tone={data.voices.length ? "good" : "bad"} text={data.voices.length ? M.voicesOn : M.voicesOff} />
          </Link>
          <Link href={FROM.mail} className="rk-row" data-testid="rk-from-mail">
            <span>
              <b>{M.mail[0]}</b>
              <small>{M.mail[1]}</small>
            </span>
            <Light tone={data.mail ? "good" : "warn"} text={data.mail ? M.mailOn : M.mailOff} />
          </Link>
          <Link href={FROM.captcha} className="rk-row" data-testid="rk-from-captcha">
            <span>
              <b>{M.captcha[0]}</b>
              <small>{M.captcha[1]}</small>
              <small data-testid="rk-login-fails">{data.login_fails ? fill(M.fails, { n: num(data.login_fails), t: num(data.login_places) }) : M.noFails}</small>
            </span>
            <Light tone={data.captcha ? "good" : "warn"} text={data.captcha ? M.voicesOn : M.mailOff} />
          </Link>
        </>
      )}
    </section>
  );
}
