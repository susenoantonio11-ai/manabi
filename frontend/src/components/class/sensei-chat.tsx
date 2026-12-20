"use client";

/**
 * Template Chat マナビ先生 (Manabi Sensei AI Tutor) untuk halaman kelas. Wajib ada di semua halaman kelas
 * (aturan user 2026-12-20), walau tidak tampak di contoh desain. Memakai API tutor yang sudah ada
 * (POST /ai/tutor/messages, percakapan tersimpan dan bisa dilanjutkan di /tutor), ikon resmi dari MANABI_SENSEI.
 * Soal yang sedang dibuka dikirim sebagai question_id supaya jawaban AI memakai konteks soal dan bacaannya.
 * Bila AI belum diaktifkan admin, panel menampilkan status jujur, tanpa jawaban palsu.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Loader2, MessageCircle, SendHorizontal } from "lucide-react";
import { api } from "@/lib/api";
import {
  aiStatusSchema,
  conversationDetailSchema,
  type AIStatus,
  type ChatMessage,
} from "@/lib/ai-schemas";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;
const CTX_RE = /^\[Konteks: [^\]]*\]\n/;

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
  const { t } = useI18n();
  const [status, setStatus] = useState<AIStatus | null | "error">(null);
  const [convId, setConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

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
    setMessages([]);
    setError(null);
  }

  useEffect(() => {
    const box = listRef.current;
    if (box && (messages.length || sending))
      box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  const configured = status !== null && status !== "error" && status.configured;

  async function send(text: string) {
    const body = text.trim();
    if (!body || sending || !configured) return;
    const content = convId ? body : `[Konteks: ${context}]\n${body}`;
    setSending(true);
    setError(null);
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
        },
      });
      setConvId(d.id);
      setMessages(d.messages);
    } catch (e) {
      setMessages((m) => m.filter((x) => !x.id.startsWith("tmp-")));
      setInput(body);
      setError(e instanceof Error ? e.message : t(k("sensei.failed")));
    } finally {
      setSending(false);
    }
  }

  return (
    <section
      className={`mss-chat${compact ? " is-compact" : ""}`}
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
          <p>{t(k("sensei.subtitle"))}</p>
        </div>
      </header>

      <div className="mss-body" ref={listRef} aria-live="polite">
        {messages.length === 0 ? (
          <>
            <p className="mss-intro">{t(k("sensei.intro"))}</p>
            <div className="mss-suggest">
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
                {m.content.replace(CTX_RE, "")}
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
        {error && (
          <p className="mss-note" role="alert">
            {error}
          </p>
        )}
      </div>

      <form
        className="mss-input"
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
          placeholder={t(k("sensei.placeholder"))}
          disabled={!configured}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
        />
        <button
          type="submit"
          disabled={!configured || sending || !input.trim()}
          aria-label={t(k("sensei.send"))}
          data-testid="sensei-send"
        >
          <SendHorizontal className="size-4" aria-hidden />
        </button>
      </form>
      {convId && (
        <Link href={`/tutor?c=${convId}`} className="mss-continue">
          {t(k("sensei.continue"))}
        </Link>
      )}
    </section>
  );
}
