"use client";

/**
 * Tombol chat マナビ先生 di pojok kanan bawah semua halaman (docs/124, user 2026-12-25), juga untuk pengunjung tanpa akun.
 * Menjawab pertanyaan tentang MANABI dan bahasa Jepang lewat POST /site/sensei/messages. Percakapan hanya tersimpan di tab
 * browser ini. Tidak tampil di kelas (sudah punya alat Chat), di halaman AI Tutor, saat ujian atau latihan, dan di alat admin.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loader2, MessageCircle, SendHorizontal, X } from "lucide-react";
import { z } from "zod";
import { SafeText } from "@/components/tutor/safe-text";
import { api, ApiError } from "@/lib/api";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { GUIDE_HREF, GUIDE_TEXT, isGuideLink } from "./sensei-float-text";
import "./sensei-float.css";

const HIDDEN = [
  /^\/(course\/introduce-to-japanese\/class|course\/lesson|course\/add-material|course\/jft\/[^/]+|kanji\/learn|vocabulary\/learn|grammar\/learn|practice\/reading\/(class|library)|practice\/choukai\/learning\/class)$/,
  /^\/tutor$/,
  /^\/exam\/(study|setup)$/,
  /^\/(mock-exam|practice)\/(session|start|materials|questions)(\/|$)/,
  /^\/practice\/choukai\/[^/]+\/(exam|learn|studio)$/,
  /^\/cards\/study$/,
  /^\/(resources|import|grammar\/import|questions|media)(\/|$)/,
];

const messageSchema = z.object({ role: z.enum(["user", "assistant"]), content: z.string(), links: z.array(z.string()).optional() });
type Message = z.infer<typeof messageSchema>;
const statusSchema = z.object({ configured: z.boolean() });
const replySchema = z.object({ reply: z.string(), links: z.array(z.string()) });

const TALK_KEY = "manabi.guide.talk";
const HELLO_KEY = "manabi.guide.hello";
/** Pesan terakhir yang ikut dikirim sebagai konteks, sama dengan batas di server. */
const SENT = 9;

function readTalk(): Message[] {
  try {
    const saved = z.array(messageSchema).safeParse(JSON.parse(window.sessionStorage.getItem(TALK_KEY) ?? "[]"));
    return saved.success ? saved.data : [];
  } catch {
    return [];
  }
}

function saveTalk(talk: Message[]) {
  try {
    window.sessionStorage.setItem(TALK_KEY, JSON.stringify(talk.slice(-40)));
  } catch {
    // penyimpanan diblokir: percakapan tetap ada sampai halaman ditutup
  }
}

export function SenseiFloat() {
  const pathname = usePathname();
  return HIDDEN.some((r) => r.test(pathname)) ? null : <Float />;
}

function Float() {
  const { locale, setLocale } = useI18n();
  const T = GUIDE_TEXT[locale];
  const [open, setOpen] = useState(false);
  const [hello, setHello] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "off" | "error">("loading");
  const [talk, setTalk] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);

  // Panel ditutup lewat X atau Esc: fokus kembali ke tombolnya, yang baru ada lagi setelah panel hilang
  useEffect(() => {
    if (open || !refocus.current) return;
    refocus.current = false;
    button.current?.focus();
  }, [open]);

  // Sapaan kecil sekali saja, untuk pengunjung yang belum pernah melihat tombol ini
  useEffect(() => {
    let seen = true;
    try {
      seen = window.localStorage.getItem(HELLO_KEY) !== null;
    } catch {
      // penyimpanan diblokir: tanpa sapaan, supaya tidak muncul di setiap halaman
    }
    if (seen) return;
    const id = window.setTimeout(() => setHello(true), 1500);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    api("/site/sensei", statusSchema)
      .then((s) => alive && setStatus(s.configured ? "ready" : "off"))
      .catch(() => alive && setStatus("error"));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", esc);
    return () => {
      alive = false;
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  // Kolom tulis difokuskan setelah siap. Di layar sentuh tidak, karena papan ketik akan menutupi pertanyaan contoh.
  useEffect(() => {
    if (open && status === "ready" && window.matchMedia("(hover: hover)").matches) field.current?.focus();
  }, [open, status]);

  useEffect(() => {
    const box = list.current;
    if (open && box && talk.length) box.scrollTo({ top: box.scrollHeight });
  }, [open, talk, sending, error]);

  function greeted() {
    setHello(false);
    try {
      window.localStorage.setItem(HELLO_KEY, "1");
    } catch {
      // sapaan hanya ditutup untuk halaman ini
    }
  }

  function show() {
    greeted();
    setTalk(readTalk());
    setOpen(true);
  }

  function close() {
    refocus.current = true;
    setOpen(false);
  }

  /** Bahasa aktif disimpan supaya halaman tujuan memakai bahasa yang sama. */
  function leave() {
    setLocale(locale);
    setOpen(false);
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || sending || status !== "ready") return;
    const next: Message[] = [...talk, { role: "user", content }];
    setTalk(next);
    setInput("");
    setError(null);
    setSending(true);
    try {
      const r = await api("/site/sensei/messages", replySchema, {
        method: "POST",
        body: { messages: next.slice(-SENT).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) })), lang: locale },
      });
      const done: Message[] = [...next, { role: "assistant", content: r.reply, links: r.links }];
      setTalk(done);
      saveTalk(done);
    } catch (e) {
      setTalk(talk);
      setInput(content);
      const code = e instanceof ApiError ? e.code : "";
      setError(code === "guest_limit" ? T.guestLimit : code === "ai_daily_limit" ? T.dayLimit : code === "rate_limited" || code === "ai_rate_limited" ? T.tooFast : T.failed);
    } finally {
      setSending(false);
    }
  }

  if (!open)
    return (
      <div className="snf">
        {hello && (
          <p className="snf-hello" data-testid="sensei-float-hello">
            <button type="button" onClick={show}>
              {T.hello}
            </button>
            <button type="button" className="snf-x" onClick={greeted} aria-label={T.closeHello}>
              <X className="size-4" aria-hidden />
            </button>
          </p>
        )}
        <button ref={button} type="button" className="snf-open" onClick={show} aria-label={T.open} title={T.open} data-testid="sensei-float-open">
          {/* eslint-disable-next-line @next/next/no-img-element -- foto Sensei dari /public */}
          <img src={MANABI_SENSEI.icon} alt="" width={MANABI_SENSEI.iconSize} height={MANABI_SENSEI.iconSize} />
          <span aria-hidden>
            <MessageCircle />
          </span>
        </button>
      </div>
    );

  return (
    <section className="snf-panel" role="dialog" aria-label={T.open} data-testid="sensei-float">
      <header>
        {/* eslint-disable-next-line @next/next/no-img-element -- foto Sensei dari /public */}
        <img src={MANABI_SENSEI.icon} alt="" width={MANABI_SENSEI.iconSize} height={MANABI_SENSEI.iconSize} />
        <div>
          <h2 lang="ja">マナビ先生</h2>
          <p>{T.subtitle}</p>
        </div>
        <button type="button" className="snf-x" onClick={close} aria-label={T.close} title={T.close} data-testid="sensei-float-close">
          <X className="size-5" aria-hidden />
        </button>
      </header>

      <div className="snf-body" ref={list} aria-live="polite">
        <p className="snf-ai">{T.intro}</p>
        {talk.length === 0 && status !== "off" && (
          <div className="snf-ask">
            {T.questions.map((q) => (
              <button key={q} type="button" disabled={status !== "ready" || sending} onClick={() => void send(q)} data-testid="sensei-float-question">
                {q}
              </button>
            ))}
          </div>
        )}
        {talk.map((m, i) =>
          m.role === "user" ? (
            <p key={i} className="snf-me">
              {m.content}
            </p>
          ) : (
            <div key={i} className="snf-ai" data-testid="sensei-float-reply">
              <SafeText text={m.content} />
              {!!m.links?.length && (
                <nav aria-label={T.pages}>
                  {m.links.filter(isGuideLink).map((k) => (
                    <Link key={k} href={GUIDE_HREF[k]} onClick={leave}>
                      {T.links[k]}
                    </Link>
                  ))}
                </nav>
              )}
            </div>
          ),
        )}
        {sending && (
          <p className="snf-ai is-wait">
            <Loader2 className="size-4 animate-spin" aria-hidden /> {T.thinking}
          </p>
        )}
        {(status === "off" || status === "error") && (
          <p className="snf-note" data-testid="sensei-float-off">
            {status === "off" ? T.off : T.failed}
          </p>
        )}
        {error && (
          <p className="snf-note" role="alert">
            {error}
          </p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <textarea
          ref={field}
          rows={1}
          value={input}
          maxLength={500}
          aria-label={T.placeholder}
          placeholder={T.placeholder}
          disabled={status !== "ready"}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            // isComposing: Enter untuk memilih kanji di papan ketik Jepang tidak mengirim pesan
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(input);
            }
          }}
          data-testid="sensei-float-input"
        />
        <button type="submit" disabled={status !== "ready" || sending || !input.trim()} aria-label={T.send} title={T.send} data-testid="sensei-float-send">
          <SendHorizontal className="size-5" aria-hidden />
        </button>
        <small>{T.note}</small>
      </form>
    </section>
  );
}
