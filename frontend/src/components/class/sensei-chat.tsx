"use client";

/**
 * Template Chat マナビ先生 (Manabi Sensei AI Tutor) untuk halaman kelas. Wajib ada di semua halaman kelas
 * (aturan user 2026-12-20), walau tidak tampak di contoh desain. Memakai API tutor yang sudah ada
 * (POST /ai/tutor/messages, percakapan tersimpan dan bisa dilanjutkan di /tutor), foto Sensei dari MANABI_SENSEI.
 * Soal yang sedang dibuka dikirim sebagai question_id supaya jawaban AI memakai konteks soal dan bacaannya.
 * Jawaban mengikuti bahasa situs (`lang`, docs/122) sampai siswa memilih sendiri satu dari 12 bahasa (docs/151).
 * Bila AI belum diaktifkan admin, panel menampilkan status jujur, tanpa jawaban palsu.
 */
import Link from "next/link";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { AudioLines, Loader2, Maximize2, MessageCircle, Mic, Minimize2, Minus, PanelRightClose, PanelRightOpen, SendHorizontal, Square, X } from "lucide-react";
import { ClassroomChatContext } from "@/components/class/class-lesson";
import { CLASSROOM_TEXT } from "@/components/class/classroom-text";
import { fill } from "@/components/course/jlpt-text";
import { SafeText, plainText } from "@/components/tutor/safe-text";
import { VoiceSources } from "@/components/sources/voice-sources";
import { useMic } from "@/components/class/use-mic";
import { SenseiTalk, TALK_TEXT, TalkStart } from "@/components/tutor/sensei-talk";
import { useTalk } from "@/components/tutor/use-talk";
import { api } from "@/lib/api";
import { MIC_LANG } from "@/lib/listen";
import {
  aiStatusSchema,
  conversationDetailSchema,
  type AIStatus,
  type ChatMessage,
} from "@/lib/ai-schemas";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;
const LANG_KEY = "manabi.chat.lang";
const CTX_RE = /^\[Konteks: [^\]]*\]\n|\n\[Papan: [^\]]*\]$/g;

/**
 * Panel chat di ClassShell (aturan user 2026-12-20): マナビ先生 hanya muncul setelah ikon Chat diklik, dengan tombol
 * perbesar (panel lebih lebar), layar penuh, dan tutup. ClassShell menyediakan konteks ini, SenseiChat memasang tombolnya.
 */
export type ChatDockMode = "normal" | "wide" | "full";
export const ChatDockContext = createContext<{ mode: ChatDockMode; setMode: (m: ChatDockMode) => void; close: () => void; /** Hanya di chat mengambang: dikecilkan jadi foto Sensei, percakapannya tetap. */ small?: () => void } | null>(null);

export function SenseiChat({
  questionId,
  context,
  suggestions,
  compact = false,
}: {
  /** Soal aktif (konteks AI). Ganti soal = percakapan baru. */
  questionId?: string | null;
  /** Baris konteks singkat, mis. "Dokkai N3". Dikirim sekali di awal percakapan. */
  context: string;
  suggestions: string[];
  compact?: boolean;
}) {
  const { t, locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  /** Di dalam ruang belajar: tanya soal papan, mikrofon, dan "Tulis di papan" (docs/121). */
  const room = useContext(ClassroomChatContext);
  const dock = useContext(ChatDockContext);
  const [status, setStatus] = useState<AIStatus | null | "error">(null);
  const [convId, setConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Jawaban terakhir dibacakan suara server, atau suaranya sedang tidak tersedia. */
  const [heard, setHeard] = useState<"spoken" | "off" | "noLang" | null>(null);
  /** Bahasa jawaban yang dipilih siswa. null = bahasa situs. */
  const [picked, setPicked] = useState<string | null>(null);
  const answerIn = picked ?? locale;
  /** Sensei yang bertanya, siswa yang menjawab (docs/154). */
  const [asking, setAsking] = useState(false);
  const ask = asking && !!room?.board;
  /** Papan terakhir yang sudah diberitahukan ke AI, supaya ganti pelajaran tidak ditanya soal pelajaran lama. */
  const told = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pilihan bahasa hanya bisa dibaca di browser
      if (TRANSLATE_LANGS.some((x) => x.code === saved)) setPicked(saved);
    } catch {
      /* localStorage diblokir: bahasa situs */
    }
  }, []);
  const pickLang = (code: string) => {
    setPicked(code);
    try {
      window.localStorage.setItem(LANG_KEY, code);
    } catch {
      /* localStorage diblokir: berlaku sampai halaman ditutup */
    }
  };

  useEffect(() => {
    let alive = true;
    api("/ai/status", aiStatusSchema)
      .then((s) => alive && setStatus(s))
      .catch(() => alive && setStatus("error"));
    return () => {
      alive = false;
    };
  }, []);

  // Soal berganti: mulai percakapan baru agar konteks AI selalu soal yang sedang dibaca.
  const [forQuestion, setForQuestion] = useState(questionId ?? null);
  if ((questionId ?? null) !== forQuestion) {
    setForQuestion(questionId ?? null);
    setConvId(null);
    setAsking(false);
    setMessages([]);
    setError(null);
    setHeard(null);
  }

  useEffect(() => {
    const box = listRef.current;
    if (box && (messages.length || sending))
      box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  const configured = status !== null && status !== "error" && status.configured;

  /** voice = percakapan suara: jawabannya pendek dan dibacakan useTalk. Hasilnya jawaban Sensei, atau null bila gagal. */
  async function send(text: string, aloud = false, byAsk = ask, voice = false): Promise<string | null> {
    const body = text.trim();
    if (!body || sending || !configured) return null;
    const board = byAsk ? (room?.board ?? null) : null;
    const fresh = board !== null && board !== told.current;
    // "]" menutup baris konteks, jadi tidak boleh ada di dalamnya. Isi papan di akhir supaya judul percakapan tetap kalimatnya.
    const content = `${convId ? "" : `[Konteks: ${context}]\n`}${body}${fresh ? `\n[Papan: ${board.replaceAll("]", ")")}]` : ""}`;
    setSending(true);
    setError(null);
    setHeard(null);
    setInput("");
    setMessages((m) => [
      ...m,
      {
        id: `tmp-${Date.now()}`,
        role: "user",
        content,
        created_at: new Date().toISOString(),
      },
    ]);
    try {
      const d = await api("/ai/tutor/messages", conversationDetailSchema, {
        method: "POST",
        body: {
          content,
          conversation_id: convId,
          question_id: convId ? null : (questionId ?? null),
          lang: answerIn,
          ...(byAsk ? { mode: "ask" } : {}),
          ...(voice && { spoken: true }),
        },
      });
      setConvId(d.id);
      setMessages(d.messages);
      if (board) told.current = board;
      const reply = d.messages.at(-1);
      if (aloud && room && reply && reply.role !== "user") {
        void room.say(plainText(reply.content), answerIn).then((r) => r !== "spoken" && setHeard(r));
        setHeard("spoken");
      }
      return reply && reply.role !== "user" ? plainText(reply.content) : null;
    } catch (e) {
      setMessages((m) => m.filter((x) => !x.id.startsWith("tmp-")));
      if (body !== T.senseiAskMe) setInput(body);
      else setAsking(false);
      setError(e instanceof Error ? e.message : t(k("sensei.failed")));
      return null;
    } finally {
      setSending(false);
    }
  }

  const mic = useMic(room?.micLang ?? MIC_LANG[answerIn], (text) => void send(text, true));
  const talk = useTalk({
    mic: room?.micLang ?? MIC_LANG[answerIn],
    ask: (text) => send(text, false, ask, true),
    say: async (reply) => (await room?.say(reply, answerIn)) ?? "off",
    quiet: () => room?.onMic(),
  });
  const talking = talk.step !== null;
  const startTalk = () => {
    setError(null);
    setHeard(null);
    talk.open();
  };
  // Pelajaran berganti: percakapan suaranya juga berakhir
  const endTalk = talk.end;
  useEffect(() => endTalk(), [questionId, endTalk]);

  return (
    <section
      className={`mss-chat${compact ? " is-compact" : ""}${dock ? ` is-docked is-${dock.mode}` : ""}`}
      aria-label={t(k("sensei.title"))}
      data-testid="sensei-chat"
    >
      <header className="mss-head">
        {/* eslint-disable-next-line @next/next/no-img-element -- aset resmi MANABI Sensei dari /public */}
        <img
          src={MANABI_SENSEI.icon}
          alt=""
          width={48}
          height={48}
          className="mss-avatar"
        />
        <div className="min-w-0">
          <h3 lang="ja">マナビ先生</h3>
          <p>{room?.about ? fill(T.chatAbout, { p: room.about }) : t(k("sensei.subtitle"))}</p>
        </div>
        {dock && (
          <div className="mss-dock-actions">
            {dock.small && (
              <button
                type="button"
                onClick={() => {
                  talk.end();
                  dock.small?.();
                }} aria-label={T.chatSmall} title={T.chatSmall} data-testid="sensei-small">
                <Minus className="size-5" aria-hidden />
              </button>
            )}
            {!dock.small && dock.mode !== "full" && (
              <button
                type="button"
                onClick={() => dock.setMode(dock.mode === "wide" ? "normal" : "wide")}
                aria-label={t(k(dock.mode === "wide" ? "sensei.narrow" : "sensei.widen"))}
                title={t(k(dock.mode === "wide" ? "sensei.narrow" : "sensei.widen"))}
                data-testid="sensei-widen"
              >
                {dock.mode === "wide" ? <PanelRightClose className="size-4" aria-hidden /> : <PanelRightOpen className="size-4" aria-hidden />}
              </button>
            )}
            <button
              type="button"
              onClick={() => dock.setMode(dock.mode === "full" ? "normal" : "full")}
              aria-label={t(k(dock.mode === "full" ? "sensei.exitFull" : "sensei.fullscreen"))}
              title={t(k(dock.mode === "full" ? "sensei.exitFull" : "sensei.fullscreen"))}
              data-testid="sensei-fullscreen"
            >
              {dock.mode === "full" ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
            </button>
            <button type="button" onClick={dock.close} aria-label={t(k("sensei.close"))} title={t(k("sensei.close"))} data-testid="sensei-close">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </header>
      <label className="mss-lang">
        <span>{T.answerIn}</span>
        <select value={answerIn} onChange={(e) => {
            pickLang(e.target.value);
            if (talking && talk.step !== "consent") talk.pause();
          }} data-testid="sensei-answer-lang">
          {TRANSLATE_LANGS.map((x) => (
            <option key={x.code} value={x.code} lang={x.code}>
              {x.label}
            </option>
          ))}
        </select>
      </label>
      {room?.board && !talking && (
        <div className="mss-turn" role="group" aria-label={T.chatTurn}>
          <button type="button" aria-pressed={!ask} disabled={!configured || sending} onClick={() => setAsking(false)} data-testid="sensei-turn-you">
            {T.youAsk}
          </button>
          <button
            type="button"
            aria-pressed={ask}
            disabled={!configured || sending}
            onClick={() => {
              if (ask) return;
              setAsking(true);
              void send(T.senseiAskMe, false, true);
            }}
            data-testid="sensei-turn-ask"
          >
            {T.senseiAsks}
          </button>
        </div>
      )}

      {talking && <SenseiTalk talk={talk} error={error} />}
      <div className="mss-body" ref={listRef} aria-live="polite" hidden={talking}>
        {messages.length === 0 ? (
          <>
            {room && <TalkStart disabled={!configured || sending} onClick={startTalk} />}
            <p className="mss-intro">{t(k("sensei.intro"))}</p>
            {room?.board && <p className="mss-intro">{T.senseiAskOffer}</p>}
            <div className="mss-suggest">
              {room?.explain && (
                <button type="button" disabled={!configured || sending} onClick={() => void send(room.explain!)} data-testid="virtual-explain-board">
                  <MessageCircle className="size-4" aria-hidden />
                  <span>{T.askBoard}</span>
                </button>
              )}
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={!configured || sending}
                  onClick={() => void send(s)}
                  data-testid="sensei-suggestion"
                >
                  <MessageCircle className="size-4" aria-hidden />
                  <span>{s}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <ul className="mss-messages">
            {messages.map((m) => (
              <li
                key={m.id}
                className={m.role === "user" ? "is-user" : "is-ai"}
              >
                {m.role === "user" ? m.content.replace(CTX_RE, "") : <SafeText text={m.content} />}
                {room && m.role !== "user" && (
                  <button type="button" className="scr-small" disabled={room.written.includes(plainText(m.content))} onClick={() => room.toBoard(plainText(m.content))} data-testid="chat-to-board">
                    {room.written.includes(plainText(m.content)) ? T.written : T.toBoard}
                  </button>
                )}
              </li>
            ))}
            {sending && (
              <li className="is-ai is-typing">
                <Loader2 className="size-4 animate-spin" aria-hidden />{" "}
                {t(k("sensei.thinking"))}
              </li>
            )}
          </ul>
        )}
        {status === "error" && (
          <p className="mss-note">{t(k("sensei.statusError"))}</p>
        )}
        {status !== null && status !== "error" && !status.configured && (
          <p className="mss-note" data-testid="sensei-off">
            {t(k("sensei.notConfigured"))}
          </p>
        )}
        {heard && (
          <p className="mss-note" role="status" data-testid="sensei-voice-note">
            {heard === "off" ? T.voiceSilent : heard === "noLang" ? T.voiceNoLang : <VoiceSources machine newTab />}
          </p>
        )}
        {error && (
          <p className="mss-note" role="alert">
            {error}
          </p>
        )}
      </div>

      {room && (mic.asking || mic.on || mic.error) && (
        <div className="scr-mic" role={mic.error ? "alert" : "status"} data-testid="virtual-mic-notice">
          {mic.asking ? (
            <>
              <p>{t(k("virtualClass.micConsent"))}</p>
              <button type="button" className="scr-small" onClick={() => mic.answer(true)}>
                {t(k("virtualClass.micAgree"))}
              </button>{" "}
              <button type="button" className="scr-small" onClick={() => mic.answer(false)}>
                {t(k("classShell.close"))}
              </button>
            </>
          ) : (
            <p>{mic.error ?? (mic.heard || t(k("virtualClass.stateListening")))}</p>
          )}
        </div>
      )}
      <form
        className="mss-input"
        hidden={talking}
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <label className="sr-only" htmlFor={`mss-${forQuestion ?? "x"}`}>
          {t(k("sensei.placeholder"))}
        </label>
        <textarea
          id={`mss-${forQuestion ?? "x"}`}
          rows={2}
          value={input}
          maxLength={2000}
          placeholder={ask ? T.answerHere : t(k("sensei.placeholder"))}
          disabled={!configured}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
        />
        {room && (
          <button
            type="button"
            className="is-mic"
            disabled={!configured || sending}
            aria-pressed={mic.on}
            aria-label={mic.on ? T.micStop : T.mic}
            title={mic.on ? T.micStop : T.mic}
            onClick={() => {
              room.onMic();
              mic.toggle();
            }}
            data-testid="virtual-mic"
          >
            {mic.on ? <Square className="size-4" aria-hidden /> : <Mic className="size-4" aria-hidden />}
          </button>
        )}
        {room && messages.length > 0 && (
          <button type="button" className="is-talk" disabled={!configured || sending || mic.on} aria-label={TALK_TEXT[locale].start} title={TALK_TEXT[locale].start} onClick={startTalk} data-testid="sensei-talk-start">
            <AudioLines className="size-5" aria-hidden />
          </button>
        )}
        <button
          type="submit"
          disabled={!configured || sending || !input.trim()}
          aria-label={t(k("sensei.send"))}
          data-testid="sensei-send"
        >
          <SendHorizontal className="size-4" aria-hidden />
        </button>
      </form>
      {convId && !talking && (
        <Link href={`/tutor?c=${convId}`} className="mss-continue">
          {t(k("sensei.continue"))}
        </Link>
      )}
    </section>
  );
}
