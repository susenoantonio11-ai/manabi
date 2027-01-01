"use client";

/** Centang "Saya bukan robot" dari Cloudflare Turnstile (docs/235). Satu tanda hanya berlaku sekali, jadi diulang setelah setiap kiriman. */
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

type Turnstile = {
  render: (box: HTMLElement, o: Record<string, unknown>) => string | undefined;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<Turnstile> | null = null;

function load(): Promise<Turnstile> {
  const get = () => (window as unknown as { turnstile?: Turnstile }).turnstile;
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => {
      const t = get();
      if (t) resolve(t);
      else reject(new Error("turnstile"));
    };
    s.onerror = () => reject(new Error("turnstile"));
    document.head.append(s);
  }).catch((e) => {
    loading = null;
    throw e;
  });
  return loading;
}

export type CaptchaHandle = { reset: () => void };

/** onToken: tanda baru, null = belum dicentang. onBlocked: Cloudflare tidak bisa dimuat di browser ini, server memberi jatah kecil. */
export function Captcha({ siteKey, locale, onToken, onBlocked, ref }: {
  siteKey: string; locale: string; onToken: (token: string | null) => void; onBlocked: () => void; ref?: Ref<CaptchaHandle>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<{ t: Turnstile; id: string } | null>(null);
  const calls = useRef({ onToken, onBlocked });
  useEffect(() => {
    calls.current = { onToken, onBlocked };
  });
  useImperativeHandle(ref, () => ({
    reset: () => {
      calls.current.onToken(null);
      widget.current?.t.reset(widget.current.id);
    },
  }));
  useEffect(() => {
    let alive = true;
    load()
      .then((t) => {
        if (!alive || !box.current) return;
        const id = t.render(box.current, {
          sitekey: siteKey,
          language: locale,
          theme: "light",
          size: "flexible",
          callback: (token: string) => calls.current.onToken(token),
          "expired-callback": () => calls.current.onToken(null),
          "error-callback": () => {
            calls.current.onBlocked();
            return true;
          },
        });
        if (id) widget.current = { t, id };
        else calls.current.onBlocked();
      })
      .catch(() => alive && calls.current.onBlocked());
    return () => {
      alive = false;
      widget.current?.t.remove(widget.current.id);
      widget.current = null;
    };
  }, [siteKey, locale]);
  return <div ref={box} className="lg-captcha" data-testid="captcha" />;
}
