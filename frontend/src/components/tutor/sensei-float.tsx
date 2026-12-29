"use client";

/**
 * Tombol chat マナビ先生 di pojok kanan bawah semua halaman (docs/124, user 2026-12-25), juga untuk pengunjung tanpa akun.
 * Menjawab pertanyaan tentang MANABI dan bahasa Jepang lewat POST /site/sensei/messages: tamu dari jawaban siap pakai tanpa AI
 * (docs/203), akun yang masuk dijawab AI. Percakapan hanya tersimpan di tab
 * browser ini. Tidak tampil di kelas (sudah punya alat Chat), di halaman AI Tutor, saat ujian atau latihan, dan di alat admin.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loader2, SendHorizontal, X } from "lucide-react";
import { z } from "zod";
import { SafeText, plainText } from "@/components/tutor/safe-text";
import { api, ApiError } from "@/lib/api";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { isFocusPage } from "@/lib/focus-pages";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { chosenVoice } from "@/lib/ja-voice";
import { MIC_LANG } from "@/lib/listen";
import { answerLang, SenseiVoice } from "@/lib/sensei-voice";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import { GUIDE_HREF, GUIDE_TEXT, homeGreeting, isGuideLink } from "./sensei-float-text";
import { askLive, SenseiLive, senseiStatusSchema } from "./sensei-live";
import { SenseiTalk, TALK_TEXT, TalkStart } from "./sensei-talk";
import { useTalk } from "./use-talk";
import "./sensei-float.css";

const messageSchema = z.object({ role: z.enum(["user", "assistant"]), content: z.string(), links: z.array(z.string()).optional(), suggestions: z.array(z.string()).optional(), lang: z.string().nullish() });
type Message = z.infer<typeof messageSchema>;
const replySchema = z.object({ reply: z.string(), links: z.array(z.string()), suggestions: z.array(z.string()).default([]), lang: z.string().nullish(), speech: z.array(z.object({ text: z.string(), key: z.string() })).default([]) });

const TALK_KEY = "manabi.guide.talk";
const HELLO_KEY = "manabi.guide.hello";
const LANG_KEY = "manabi.guide.lang";
const GREET_KEY = "manabi.guide.greeted";
/** Lama setiap kalimat sapaan beranda tampil, dan kalimat terakhir yang ditinggal lebih lama. */
const LINE_MS = 2800;
const LAST_MS = 9000;
/** Sapaan beranda muncul lagi setiap 2 menit, dihitung dari kalimat pertamanya (user 2026-12-29 08:20 WIB). */
const REPEAT_MS = 120_000;
// Di luar komponen, supaya pindah halaman lalu kembali ke beranda tidak memulai sapaan lebih cepat dari jaraknya
let greetedAt: number | null = null;
let greetStopped = false;
/** Pesan terakhir yang ikut dikirim sebagai konteks, sama dengan batas di server. */
const SENT = 9;
/** Bahasa percakapan suara: hanya yang punya suara di server (speech.Lang di backend). */
const TALK_LANGS = ["ja", "id", "en", "ko", "vi", "es"];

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

const isSiteLang = (code: string): code is AuthLocale => code in GUIDE_TEXT;

/** Bahasa jawaban yang pernah dipilih tamu di perangkat ini, terpisah dari bahasa situs. */
function savedLang(): string | null {
  try {
    const code = window.localStorage.getItem(LANG_KEY);
    return TRANSLATE_LANGS.some((x) => x.code === code) ? code : null;
  } catch {
    return null;
  }
}

function seenHello() {
  try {
    window.localStorage.setItem(HELLO_KEY, "1");
  } catch {
    // penyimpanan diblokir
  }
}

export function SenseiFloat() {
  const pathname = usePathname();
  return isFocusPage(pathname) ? null : <Float home={pathname === "/"} />;
}

function Float({ home }: { home: boolean }) {
  const { locale, setLocale } = useI18n();
  const T = GUIDE_TEXT[locale];
  const [open, setOpen] = useState(false);
  const [hello, setHello] = useState(false);
  const [lines, setLines] = useState<string[]>([]);
  const [line, setLine] = useState(-1);
  const [again, setAgain] = useState(false);
  const [held, setHeld] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "off" | "error">("loading");
  /** null = belum diketahui, jadi belum ditulis siapa yang menjawab. */
  const [ai, setAi] = useState<boolean | null>(null);
  /** Bahasa jawaban pilihan tamu, null = ikut bahasa situs. Akun yang masuk selalu ikut bahasa situs. */
  const [picked, setPicked] = useState<string | null>(null);
  const lang = (ai === false && picked) || locale;
  /** Kalimat pembuka dari server untuk bahasa di luar bahasa situs. */
  const [start, setStart] = useState<{ lang: string; intro: string; questions: string[] } | null>(null);
  const [talk, setTalk] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);
  /** Bahasa percakapan suara. null = bahasa jawaban, bila bahasanya punya suara di server. */
  const [spokenIn, setSpokenIn] = useState<string | null>(null);
  const talkLang = spokenIn ?? (TALK_LANGS.includes(lang) ? lang : locale);
  /** Bahasa jawaban siap pakai yang akan dibacakan, null = jawaban AI. */
  const replyLang = useRef<string | null>(null);
  const speech = useRef<z.infer<typeof replySchema>["speech"]>([]);
  const player = useRef<SenseiVoice | null>(null);
  useEffect(() => () => player.current?.dispose(), []);
  const voice = useTalk({
    mic: MIC_LANG[talkLang],
    ask: (text) => send(text, true),
    say: async (reply) => {
      const told = replyLang.current;
      if (told && !TALK_LANGS.includes(told)) return "noLang";
      const r = await player.current?.speakSigned(speech.current, { voice: chosenVoice(), lang: told ?? answerLang(reply, talkLang) });
      return r === "done" || r === "stopped" ? "spoken" : "off";
    },
    quiet: () => {
      player.current ??= new SenseiVoice(() => undefined);
      player.current.stop();
      player.current.unlock();
    },
  });
  const talking = voice.step !== null;
  // Panel ditutup dengan cara apa pun: percakapan suara ikut berakhir
  const endTalk = voice.end;
  useEffect(() => {
    if (!open) endTalk();
  }, [open, endTalk]);

  // Panel ditutup lewat X atau Esc: fokus kembali ke tombolnya, yang baru ada lagi setelah panel hilang
  useEffect(() => {
    if (open || !refocus.current) return;
    refocus.current = false;
    button.current?.focus();
  }, [open]);

  // Beranda: empat kalimat Sensei keluar satu per satu dan diulang setiap 2 menit (docs/199), hanya bila chatnya bisa menjawab
  const quiet = line < 0;
  useEffect(() => {
    if (!home || !quiet || open || greetStopped) return;
    try {
      if (window.sessionStorage.getItem(GREET_KEY)) return;
    } catch {
      // penyimpanan diblokir: sapaan tetap diputar
    }
    let id = 0;
    let alive = true;
    void askLive().then((on) => {
      if (!on || !alive) return;
      const wait = greetedAt === null ? 0 : greetedAt + REPEAT_MS - performance.now();
      id = window.setTimeout(() => {
        setAgain(greetedAt !== null);
        greetedAt = performance.now();
        seenHello();
        setLines(homeGreeting(new Date().getHours()));
        setLine(0);
      }, Math.max(1200, wait));
    });
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [home, quiet, open]);

  // Kalimat berikutnya. Berhenti selama disorot atau difokuskan, supaya sempat dibaca.
  useEffect(() => {
    if (line < 0 || held || open || !home) return;
    const last = line === lines.length - 1;
    const id = window.setTimeout(() => setLine(last ? -1 : line + 1), last ? LAST_MS : LINE_MS);
    return () => window.clearTimeout(id);
  }, [line, lines, held, open, home]);

  // Halaman lain: sapaan kecil sekali saja, untuk pengunjung yang belum pernah melihat tombol ini
  useEffect(() => {
    if (home) return;
    let seen = true;
    try {
      seen = window.localStorage.getItem(HELLO_KEY) !== null;
    } catch {
      // penyimpanan diblokir: tanpa sapaan, supaya tidak muncul di setiap halaman
    }
    if (seen) return;
    const id = window.setTimeout(() => setHello(true), 1500);
    return () => window.clearTimeout(id);
  }, [home]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    api("/site/sensei", senseiStatusSchema)
      .then((s) => {
        if (!alive) return;
        setAi(s.ai);
        setStatus(s.configured ? "ready" : "off");
      })
      .catch(() => alive && setStatus("error"));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", esc);
    return () => {
      alive = false;
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  // Pembuka dalam bahasa pilihan tamu. Gagal dimuat = pembuka bahasa situs, chatnya tetap jalan.
  useEffect(() => {
    if (!open || isSiteLang(lang)) return;
    let alive = true;
    api(`/site/sensei?lang=${lang}`, senseiStatusSchema)
      .then((s) => alive && s.intro && setStart({ lang, intro: s.intro, questions: s.questions }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [open, lang]);

  // Kolom tulis difokuskan setelah siap. Di layar sentuh tidak, karena papan ketik akan menutupi pertanyaan contoh.
  useEffect(() => {
    if (open && status === "ready" && window.matchMedia("(hover: hover)").matches) field.current?.focus();
  }, [open, status]);

  useEffect(() => {
    const box = list.current;
    if (open && !talking && box && talk.length) box.scrollTo({ top: box.scrollHeight });
  }, [open, talking, talk, sending, error]);

  /** Ditutup atau chatnya dibuka: tidak menyapa lagi selama tab ini terbuka. */
  function greeted() {
    setHello(false);
    setLine(-1);
    setHeld(false);
    greetStopped = true;
    seenHello();
    try {
      window.sessionStorage.setItem(GREET_KEY, "1");
    } catch {
      // sapaan hanya ditutup untuk halaman ini
    }
  }

  function show() {
    greeted();
    setTalk(readTalk());
    setPicked(savedLang());
    setOpen(true);
  }

  function pickLang(code: string) {
    setPicked(code);
    try {
      window.localStorage.setItem(LANG_KEY, code);
    } catch {
      // penyimpanan diblokir: pilihannya berlaku sampai halaman ditutup
    }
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

  /** aloud = percakapan suara: jawabannya pendek dan bisa dibacakan. Hasilnya jawaban Sensei, atau null bila gagal. */
  async function send(text: string, aloud = false): Promise<string | null> {
    const content = text.trim().slice(0, 500);
    if (!content || sending || status !== "ready") return null;
    const next: Message[] = [...talk, { role: "user", content }];
    setTalk(next);
    setInput("");
    setError(null);
    setSending(true);
    try {
      const r = await api("/site/sensei/messages", replySchema, {
        method: "POST",
        body: { messages: next.slice(-SENT).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) })), lang: aloud ? talkLang : lang, ...(aloud && { spoken: true }) },
      });
      const done: Message[] = [...next, { role: "assistant", content: r.reply, links: r.links, suggestions: r.suggestions, lang: r.lang }];
      // Ditulis dalam bahasa lain: server menjawab dalam bahasa itu, dan pilihannya ikut
      if (!aloud && r.lang && r.lang !== lang) pickLang(r.lang);
      setTalk(done);
      saveTalk(done);
      speech.current = r.speech;
      replyLang.current = r.lang ?? null;
      return plainText(r.reply);
    } catch (e) {
      setTalk(talk);
      setInput(content);
      const code = e instanceof ApiError ? e.code : "";
      setError(code === "ai_daily_limit" ? T.dayLimit : code === "rate_limited" || code === "ai_rate_limited" ? T.tooFast : T.failed);
      return null;
    } finally {
      setSending(false);
    }
  }

  const greeting = home ? lines[line] : undefined;
  const own = isSiteLang(lang) ? GUIDE_TEXT[lang] : start?.lang === lang ? start : null;
  const last = talk.at(-1);
  // Bahasanya baru diganti: pertanyaan lanjutannya masih bahasa lama, jadi mulai lagi dari pertanyaan pembuka
  const next = last?.suggestions?.length && (last.lang ?? locale) === lang ? last.suggestions : own?.questions;

  if (!open)
    return (
      <div className="snf">
        {/* Pembaca layar hanya membacakan putaran pertama, supaya tidak menyela setiap 2 menit */}
        <div className="snf-say" aria-live={again ? "off" : "polite"}>
          {(greeting || (hello && !home)) && (
            <p
              key={line}
              className="snf-hello"
              onPointerEnter={() => setHeld(true)}
              onPointerLeave={() => setHeld(false)}
              onFocus={() => setHeld(true)}
              onBlur={() => setHeld(false)}
              data-testid={greeting ? "sensei-greeting" : "sensei-float-hello"}
            >
              <button type="button" onClick={show} lang={greeting ? "ja" : undefined}>
                {greeting ?? T.hello}
              </button>
              <button type="button" className="snf-x" onClick={greeted} aria-label={T.closeHello}>
                <X className="size-4" aria-hidden />
              </button>
            </p>
          )}
        </div>
        <button ref={button} type="button" className="snf-open" onClick={show} aria-label={T.open} title={T.open} data-testid="sensei-float-open">
          <SenseiLive />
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
          <p>{ai === null ? "\u00a0" : ai ? T.subtitle : T.subtitleReady}</p>
        </div>
        <button type="button" className="snf-x" onClick={close} aria-label={T.close} title={T.close} data-testid="sensei-float-close">
          <X className="size-5" aria-hidden />
        </button>
      </header>

      {ai === false && !talking && (
        <label className="snf-lang">
          <span>{T.answerIn}</span>
          <select value={lang} onChange={(e) => pickLang(e.target.value)} disabled={sending} data-testid="sensei-float-lang">
            {TRANSLATE_LANGS.map((x) => (
              <option key={x.code} value={x.code} lang={x.code}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {talking && (
        <SenseiTalk talk={voice} error={error}>
          <label className="stk-lang">
            <span>{TALK_TEXT[locale].lang}</span>
            <select
              value={talkLang}
              onChange={(e) => {
                setSpokenIn(e.target.value);
                voice.pause();
              }}
              data-testid="sensei-talk-lang"
            >
              {TRANSLATE_LANGS.filter((x) => TALK_LANGS.includes(x.code)).map((x) => (
                <option key={x.code} value={x.code} lang={x.code}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
        </SenseiTalk>
      )}

      <div className="snf-body" ref={list} aria-live="polite" hidden={talking}>
        <p className="snf-ai" lang={own ? lang : locale} data-testid="sensei-float-intro">
          {(own ?? T).intro}
        </p>
        {talk.length === 0 && status !== "off" && (
          <div className="snf-ask" lang={own ? lang : locale}>
            {(own ?? T).questions.map((q) => (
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
              <div lang={m.lang ?? undefined}>
                <SafeText text={m.content} />
              </div>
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
        {/* Tamu: pertanyaan siap pakai berikutnya, supaya tidak perlu menebak apa yang bisa ditanyakan */}
        {ai === false && !sending && talk.length > 0 && !!next?.length && (
          <div className="snf-ask" role="group" aria-label={T.more} lang={lang}>
            {next.map((q) => (
              <button key={q} type="button" onClick={() => void send(q)} data-testid="sensei-float-next">
                {q}
              </button>
            ))}
          </div>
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
        hidden={talking}
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <TalkStart
          disabled={status !== "ready" || sending}
          onClick={() => {
            setError(null);
            voice.open();
          }}
        />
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
        <small>{ai === false ? T.noteReady : T.note}</small>
      </form>
    </section>
  );
}
