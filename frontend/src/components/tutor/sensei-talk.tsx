"use client";

/** Layar percakapan suara di dalam chat Sensei (docs/201), sama di beranda dan di ruang kelas. Alurnya di use-talk.ts. */
import type { ReactNode } from "react";
import { AudioLines, Check, Mic, X } from "lucide-react";
import { MIC_ERROR } from "@/components/class/use-mic";
import { VoiceSources } from "@/components/sources/voice-sources";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import type { Talk } from "./use-talk";
import "./sensei-talk.css";

type TalkText = Record<"start" | "listen" | "think" | "speak" | "rest" | "done" | "cut" | "again" | "agree" | "end" | "you" | "silent" | "off" | "noLang" | "lang", string>;
export const TALK_TEXT: Record<AuthLocale, TalkText> = {
  id: {
    start: "Bicara langsung dengan Sensei",
    listen: "Silakan bicara",
    think: "Sensei sedang berpikir",
    speak: "Sensei berbicara",
    rest: "Mikrofon mati",
    done: "Selesai bicara",
    cut: "Potong dan bicara",
    again: "Bicara lagi",
    agree: "Setuju dan mulai",
    end: "Akhiri",
    you: "Kamu",
    silent: "Tidak ada suara yang terdengar. Tekan Bicara lagi bila sudah siap.",
    off: "Suara Sensei sedang tidak tersedia di server. Jawabannya bisa kamu baca di sini.",
    noLang: "Suara untuk bahasa ini belum tersedia. Jawabannya bisa kamu baca di sini.",
    lang: "Bahasa percakapan",
  },
  en: {
    start: "Talk with Sensei",
    listen: "Go ahead, speak",
    think: "Sensei is thinking",
    speak: "Sensei is speaking",
    rest: "Microphone is off",
    done: "I'm done speaking",
    cut: "Interrupt and speak",
    again: "Speak again",
    agree: "Agree and start",
    end: "End",
    you: "You",
    silent: "No sound was heard. Press Speak again when you are ready.",
    off: "Sensei's voice is not available on the server right now. You can read the answer here.",
    noLang: "A voice for this language is not available yet. You can read the answer here.",
    lang: "Conversation language",
  },
  ja: {
    start: "先生と声で話す",
    listen: "どうぞ話してください",
    think: "先生が考えています",
    speak: "先生が話しています",
    rest: "マイクはオフです",
    done: "話し終わりました",
    cut: "止めて話す",
    again: "もう一度話す",
    agree: "同意して始める",
    end: "終了",
    you: "あなた",
    silent: "声が聞こえませんでした。準備ができたら「もう一度話す」を押してください。",
    off: "今はサーバーの音声が使えません。答えはここで読めます。",
    noLang: "この言語の音声はまだありません。答えはここで読めます。",
    lang: "会話の言語",
  },
};

/** Tombol pembuka percakapan suara, dengan tulisan. */
export function TalkStart({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  const { locale } = useI18n();
  return (
    <button type="button" className="stk-start" onClick={onClick} disabled={disabled} data-testid="sensei-talk-start">
      <AudioLines className="size-5" aria-hidden /> {TALK_TEXT[locale].start}
    </button>
  );
}

export function SenseiTalk({ talk, error, children }: { talk: Talk; /** Alasan dari chat bila Sensei tidak bisa menjawab. */ error: string | null; /** Pilihan bahasa, bila chatnya belum punya. */ children?: ReactNode }) {
  const { t, locale } = useI18n();
  const T = TALK_TEXT[locale];
  const { step, note } = talk;
  if (step === null) return null;
  if (step === "consent")
    return (
      <div className="stk" data-testid="sensei-talk" data-step={step}>
        <p className="stk-consent">{t("virtualClass.micConsent")}</p>
        <div className="stk-row">
          <button type="button" className="stk-main" onClick={talk.agree} data-testid="sensei-talk-agree">
            {T.agree}
          </button>
          <button type="button" className="stk-end" onClick={talk.end} data-testid="sensei-talk-end">
            {t("classShell.close")}
          </button>
        </div>
      </div>
    );
  const problem = error ?? (note === null ? null : note === "silent" || note === "off" || note === "noLang" ? T[note] : t(MIC_ERROR[note]));
  return (
    <div className="stk" data-testid="sensei-talk" data-step={step}>
      {children}
      <span className="stk-face" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- foto resmi Sensei dari /public */}
        <img src={MANABI_SENSEI.icon} alt="" width={MANABI_SENSEI.iconSize} height={MANABI_SENSEI.iconSize} />
      </span>
      <p className="stk-step" role="status" data-testid="sensei-talk-step">
        {T[step]}
      </p>
      <div className="stk-words">
        {talk.heard && (
          <p>
            <b>{T.you}:</b> {talk.heard}
          </p>
        )}
        {talk.reply && step !== "think" && !(step === "listen" && talk.heard) && (
          <p data-testid="sensei-talk-reply">
            <b lang="ja">マナビ先生:</b> {talk.reply}
          </p>
        )}
        {step === "rest" && problem && (
          <p className="stk-note" role="alert">
            {problem}
          </p>
        )}
      </div>
      <div className="stk-row">
        <button type="button" className="stk-main" disabled={step === "think"} onClick={talk.main} data-testid="sensei-talk-main">
          {step === "listen" ? <Check className="size-5" aria-hidden /> : <Mic className="size-5" aria-hidden />}
          {step === "listen" ? T.done : step === "speak" ? T.cut : T.again}
        </button>
        <button type="button" className="stk-end" onClick={talk.end} data-testid="sensei-talk-end">
          <X className="size-5" aria-hidden /> {T.end}
        </button>
      </div>
      <small>
        <VoiceSources machine newTab />
      </small>
    </div>
  );
}
