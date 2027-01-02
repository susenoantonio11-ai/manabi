"use client";

/**
 * Layar Materi satu pertemuan buku 会話: percakapan bergambarnya (会話) dan kelas bicaranya (話す, docs/249). Kelas bicara wajib
 * ada di setiap pertemuan, isinya dari paket buku yang sama. Paket yang belum membawanya ditulis apa adanya.
 */
import { useEffect, useMemo, useState } from "react";
import { MessagesSquare, Mic } from "lucide-react";
import { bookSound } from "@/components/about/curriculum-api";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { ChoukaiSpeak } from "./choukai-speak";
import type { BookPictures, BookTalkLesson } from "./conversation-book";
import { ConversationStage } from "./conversation-stage";
import { bookLesson } from "./speak-data";
import { bookSpeakText, SPEAK_TEXT } from "./speak-text";

type View = "talk" | "speak";
const TEXT: Record<AuthLocale, { views: string; talk: string; none: string; loading: string; failed: string }> = {
  id: { views: "Pilih kegiatan", talk: "Percakapan", none: "Kelas bicara pertemuan ini belum ada di paket bukunya. Percakapannya tetap bisa didengar dan dimainkan di 会話.", loading: "Memuat kelas bicaranya.", failed: "Kelas bicaranya belum bisa dimuat. Muat ulang halaman ini." },
  en: { views: "Choose an activity", talk: "Conversation", none: "The package of this book has no speaking class for this session yet. You can still listen to and act out the conversations in 会話.", loading: "Loading the speaking class.", failed: "The speaking class could not be loaded. Reload this page." },
  ja: { views: "活動を選ぶ", talk: "会話", none: "この回の話す練習は、まだ本のパッケージにありません。会話は「会話」で聞いたり演じたりできます。", loading: "話す練習を読み込んでいます。", failed: "話す練習を読み込めませんでした。ページを再読み込みしてください。" },
};

export function ConversationBookBoard({ version, lesson, pictures, speak: first }: { version: string; lesson: BookTalkLesson; pictures: BookPictures; /** Langsung di kelas bicaranya. */ speak?: boolean }) {
  const { locale } = useI18n();
  const T = TEXT[locale];
  const [view, setView] = useState<View>(first ? "speak" : "talk");
  const spoken = lesson.speak ?? null;
  const key = spoken && `${version}/${spoken.sound}`;
  const [sound, setSound] = useState<{ key: string; url: string | null } | null>(null);
  useEffect(() => {
    if (view !== "speak" || !spoken || !key) return;
    let alive = true;
    bookSound(version, spoken.sound)
      .then((url) => alive && setSound({ key, url }))
      .catch(() => alive && setSound({ key, url: null }));
    return () => {
      alive = false;
    };
  }, [view, spoken, key, version]);
  const url = sound?.key === key ? sound.url : undefined;
  const book = useMemo(() => {
    const made = spoken && url ? bookLesson(spoken, url) : null;
    return made && spoken ? { lesson: made, text: bookSpeakText(locale, spoken) } : null;
  }, [spoken, url, locale]);

  return (
    <div className="kwb" data-testid="book-board" data-view={view}>
      <div className="kwb-tabs" role="group" aria-label={T.views}>
        <button type="button" aria-pressed={view === "talk"} onClick={() => setView("talk")} data-testid="book-view-talk">
          <MessagesSquare aria-hidden />
          <b lang="ja" translate="no">
            会話
          </b>
          {locale !== "ja" && <small>{T.talk}</small>}
        </button>
        <button type="button" aria-pressed={view === "speak"} onClick={() => setView("speak")} data-testid="book-view-speak">
          <Mic aria-hidden />
          <b lang="ja" translate="no">
            話す
          </b>
          <small>{SPEAK_TEXT[locale].step}</small>
        </button>
      </div>
      {view === "talk" ? (
        <ConversationStage version={version} talks={lesson.talks} pictures={pictures} />
      ) : book ? (
        <ChoukaiSpeak book={book} />
      ) : (
        <p className="kwb-note" role="status" data-testid="book-speak-none">
          {!spoken ? T.none : url === undefined ? T.loading : T.failed}
        </p>
      )}
    </div>
  );
}
