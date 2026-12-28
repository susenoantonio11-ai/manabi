"use client";

/**
 * Ruang baca satu berita (docs/175). Teks beritanya tidak pernah diubah: furigana dari berkas beritanya, arti kalimat dari
 * terjemahan server yang dibuat sekali untuk semua siswa, suara hanya dari server.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Ellipsis, Pause, Play, X } from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassChat, type ChatState } from "@/components/class/class-chat";
import { ClassDictionary } from "@/components/class/class-dictionary";
import { useLessonNote } from "@/components/class/class-notes";
import { useClassVoice } from "@/components/class/class-voice";
import { ChatDockContext, SenseiChat, type ChatDockMode } from "@/components/class/sensei-chat";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import { CollectZone } from "@/components/collect/collect-provider";
import { fill } from "@/components/course/jlpt-text";
import { MEANING_LANG_TEXT } from "@/components/kanji/meaning-lang";
import { ClassBackButton } from "@/components/layout/page-back";
import { VoiceSources } from "@/components/sources/voice-sources";
import { api } from "@/lib/api";
import { COLLECT_SAVED_EVENT, quickSaveOutSchema } from "@/lib/collect-schemas";
import { markReachedEnd, useTrackReading } from "@/lib/dokkai-read-progress";
import { articleKey } from "@/lib/explainers";
import { INTL_LOCALE, useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { pickMeaningLang, useMeanings } from "@/lib/meanings";
import { NEWS, NEWS_RACK, newsHref, newsRoomHref, newsTitle, sentenceText, type News, type NewsToken, type NewsWord } from "@/lib/news-reading";
import { readerSchema } from "@/lib/study-schemas";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import { Headline, newsDate, useSavedWords } from "./news-parts";
import { NewsSource } from "./news-source";
import { NEWS_TEXT, type NewsText } from "./news-text";
import "@/components/class/classroom.css";

/** Besar tulisan berita dalam piksel. */
const SIZES = [16, 18, 20.5, 23.5];
/** Tinggi header dan baris alat di atas beritanya. */
const TOP = 150;
type Tab = "text" | "find" | "words";
type Panel = "dictionary" | "notes" | null;
type Meaning = { key: string; list: string[] | null };

/** Arti semua kalimat dalam satu bahasa, diminta saat pertama kali diperlukan. list null = gagal. */
function useSentenceMeanings(n: News, lang: string, wanted: boolean) {
  const [got, setGot] = useState<Meaning | null>(null);
  const [round, setRound] = useState(0);
  const key = `${lang}|${round}`;
  const ready = got?.key === key;
  useEffect(() => {
    if (!wanted || ready) return;
    let alive = true;
    api("/study/reader", readerSchema, { method: "POST", body: { text: n.paragraphs.join("\n"), lang, translate: true } })
      .then(({ sentences }) => {
        const list = sentences.map((s) => s.translation ?? "");
        // Nomor kalimat server harus sama dengan berkas beritanya, kalau tidak artinya bisa menempel di kalimat lain
        if (alive) setGot({ key, list: list.length === n.extra.sentences.length && list.every(Boolean) ? list : null });
      })
      .catch(() => alive && setGot({ key, list: null }));
    return () => {
      alive = false;
    };
  }, [n, lang, key, wanted, ready]);
  return { list: ready ? got.list : null, failed: ready && !got.list, retry: () => setRound((r) => r + 1) };
}

export function NewsRoom({ n }: { n: News }) {
  useWidePage();
  const { t, locale } = useI18n();
  const T = NEWS_TEXT[locale];
  const router = useRouter();
  const { user } = useAuth();
  const uid = user?.id ? String(user.id) : null;
  const { sentences, questions, words } = n.extra;
  const M = useMeanings();
  const voice = useClassVoice();
  const note = useLessonNote({ course: "reading", lessonKey: articleKey(n.id), title: n.title, href: newsRoomHref(n.id), oldKey: `manabi.vc.notes.${articleKey(n.id)}` });

  const [furigana, setFurigana] = useState(true);
  const [allMeanings, setAllMeanings] = useState(false);
  const [vertical, setVertical] = useState(false);
  const [size, setSize] = useState(1);
  const [more, setMore] = useState(false);
  const [tab, setTab] = useState<Tab>("text");
  const [panel, setPanel] = useState<Panel>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [spoken, setSpoken] = useState<number | null>(null);
  const [voiceOff, setVoiceOff] = useState(false);
  const [asked, setAsked] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<number, "found" | "shown">>({});
  const [missed, setMissed] = useState(false);
  const [word, setWord] = useState<number | null>(null);
  const [chat, setChat] = useState<ChatState>("closed");
  const [chatMode, setChatMode] = useState<ChatDockMode>("normal");
  const [askAbout, setAskAbout] = useState<string | null>(null);

  const texts = useMemo(() => sentences.map(([, tokens]) => sentenceText(tokens)), [sentences]);
  const paragraphs = useMemo(() => n.paragraphs.map((_, p) => sentences.flatMap(([at, tokens], i) => (at === p ? [{ i, tokens }] : []))), [n, sentences]);
  const meanings = useSentenceMeanings(n, M.lang, allMeanings || picked !== null);

  // Kemajuan membaca: waktu baca dan sampai akhir teks (lib/dokkai-read-progress.ts), garis merah mengikuti gulungan
  useTrackReading(uid, n.id, n.minutes);
  const onEnd = useCallback(() => markReachedEnd(uid, n.id, n.minutes), [uid, n]);
  const textRef = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const room = el.scrollWidth - el.clientWidth;
      const part = vertical ? (room > 0 ? -el.scrollLeft / room : 1) : r.bottom <= window.innerHeight ? 1 : (TOP - r.top) / Math.max(1, r.height + TOP - window.innerHeight);
      if (r.height) setAt(Math.round(Math.min(1, Math.max(0, part)) * 100));
    };
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      window.removeEventListener("scroll", measure);
      el.removeEventListener("scroll", measure);
    };
  }, [vertical, tab, size]);

  /** Bawa kalimat atau kata ke layar setelah tampilannya selesai digambar. */
  const show = (selector: string) =>
    window.setTimeout(() => {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.querySelector(`.nr-text ${selector}`)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "nearest", inline: vertical ? "center" : "nearest" });
    }, 60);

  const listen = async (from: number, only = false) => {
    setVoiceOff(false);
    setSpoken(from);
    const end = await voice.read(only ? [texts[from]] : texts.slice(from), (i) => {
      setSpoken(from + i);
      show(`[data-s="${from + i}"]`);
    });
    if (end === "stopped") return;
    setSpoken(null);
    setVoiceOff(end === "failed");
  };
  const hush = () => {
    voice.stop();
    setSpoken(null);
  };

  const press = (i: number) => {
    // Kata yang sedang diblok untuk Favorit bukan tekanan pada kalimatnya
    if (window.getSelection()?.toString()) return;
    if (asked !== null && !answers[asked]) {
      const right = questions[asked].at.includes(i);
      setMissed(!right);
      if (right) setAnswers((a) => ({ ...a, [asked]: "found" }));
      return;
    }
    setPicked((p) => (p === i ? null : i));
  };
  const reveal = () => {
    if (asked === null) return;
    setAnswers((a) => ({ ...a, [asked]: "shown" }));
    setMissed(false);
    show(`[data-s="${questions[asked].at[0]}"]`);
  };
  const seek = (i: number) => {
    setAsked(i);
    setMissed(false);
    setPicked(null);
    setTab("text");
    if (answers[i]) show(`[data-s="${questions[i].at[0]}"]`);
  };
  const locate = (i: number) => {
    const next = word === i ? null : i;
    setWord(next);
    setTab("text");
    if (next !== null) show(`[data-w="${next}"]`);
  };
  const openPanel = (p: Panel) => {
    setPanel((x) => (x === p ? null : p));
    setMore(false);
    // Di layar sempit panelnya tidak di samping berita, jadi dibawa ke layar
    window.setTimeout(() => document.querySelector(".nr-card.is-panel")?.scrollIntoView({ block: "nearest" }), 60);
  };
  const keep = (i: number) => {
    const line = [texts[i], meanings.list?.[i]].filter(Boolean).join("\n");
    note.patch((p) => ({ free: (p.free.trim() ? `${p.free.trimEnd()}\n\n${line}` : line).slice(0, 5000) }));
  };
  const askSensei = (i: number) => {
    setAskAbout(texts[i]);
    setChat("open");
  };

  const marked = Object.keys(answers).map((q) => questions[Number(q)].at[0]);
  const look = (i: number) => (spoken === i ? "is-spoken" : marked.includes(i) ? "is-answer" : picked === i ? "is-on" : "");
  const q = asked === null ? null : questions[asked];
  const answer = asked === null ? undefined : answers[asked];
  const message = q && (
    <div className={`nr-message${answer ? " is-right" : ""}`} role="status" data-testid="news-message">
      {answer ? fill(answer === "found" ? T.right : T.shown, { ja: q.ja, x: locale === "en" ? q.en : q.id }) : missed ? T.notThere : fill(T.looking, { q: q.q[locale] })}
      {!answer && (
        <button type="button" onClick={reveal} data-testid="news-show">
          {T.show}
        </button>
      )}
    </div>
  );

  const langPick = (
    <select aria-label={MEANING_LANG_TEXT[locale].label} translate="no" value={M.lang} onChange={(e) => pickMeaningLang(e.target.value)} data-testid="news-lang">
      {TRANSLATE_LANGS.map((l) => (
        <option key={l.code} value={l.code}>
          {l.label}
        </option>
      ))}
    </select>
  );
  const options = (
    <>
      {langPick}
      <Toggle on={vertical} onClick={() => {
          setVertical((v) => !v);
          setMore(false);
        }} mark="縦" label={T.vertical} testid="news-vertical" />
      <span className="nr-size">
        <button type="button" onClick={() => setSize((s) => s - 1)} disabled={!size} aria-label={T.smaller}>
          A
        </button>
        <button type="button" onClick={() => setSize((s) => s + 1)} disabled={size === SIZES.length - 1} aria-label={T.larger}>
          A
        </button>
      </span>
    </>
  );
  const tools = (
    <>
      <Toggle on={panel === "dictionary"} onClick={() => openPanel("dictionary")} mark="あ" label={T.dictionary} testid="news-dictionary" />
      <Toggle on={panel === "notes"} onClick={() => openPanel("notes")} label={T.notes} testid="news-notes" />
      <Link className="nr-tool" href={newsRoomHref(n.id)} data-testid="news-smartboard">
        {T.board}
      </Link>
    </>
  );

  const box = (i: number) => (
    <div key={i} className="nr-meaning" data-testid="news-meaning">
      {meanings.failed ? (
        <p role="status">
          {T.meaningFailed}{" "}
          <button type="button" onClick={meanings.retry}>
            {T.retry}
          </button>
        </p>
      ) : (
        <p lang={meanings.list ? M.lang : undefined} translate={meanings.list ? "no" : undefined}>
          {meanings.list?.[i] ?? T.preparing}
        </p>
      )}
      {picked === i && (
        <div className="nr-actions">
          <button type="button" onClick={() => void listen(i, true)}>
            {T.hearOne}
          </button>
          <button type="button" disabled={note.state === "loading" || note.page.free.includes(texts[i])} onClick={() => keep(i)} data-testid="news-keep">
            {note.page.free.includes(texts[i]) ? T.inNotes : T.toNotes}
          </button>
          <button type="button" onClick={() => askSensei(i)} data-testid="news-ask">
            {T.ask}
          </button>
        </div>
      )}
    </div>
  );
  const open = (i: number) => picked === i || (allMeanings && !meanings.failed);
  // Kalau gagal, pesannya cukup sekali walau arti semua kalimat dinyalakan
  const failedNote = meanings.failed && allMeanings && picked === null && box(-1);

  return (
    <div className="nr nr-room" data-testid="news-room">
      <div className="nr-toolbar" data-more={more || undefined}>
        <div className="lp-wrap">
          <ClassBackButton fallback={NEWS_RACK} onBack={() => router.push(NEWS_RACK)} />
          <button type="button" className="nr-tool is-play" aria-pressed={spoken !== null} onClick={() => (spoken === null ? void listen(picked ?? 0) : hush())} data-testid="news-play">
            {spoken === null ? <Play aria-hidden /> : <Pause aria-hidden />}
            {spoken === null ? T.play : T.pause}
          </button>
          <Toggle on={furigana} onClick={() => setFurigana((v) => !v)} mark="ふり" label="Furigana" testid="news-furigana" slim />
          <Toggle on={allMeanings} onClick={() => setAllMeanings((v) => !v)} mark="訳" label={T.meaning} full={T.meaningAll} testid="news-meanings" slim />
          <div className="nr-wide">{options}</div>
          <div className="nr-wide is-end">{tools}</div>
          <button type="button" className="nr-tool nr-dots" aria-expanded={more} aria-label={T.more} onClick={() => setMore((v) => !v)} data-testid="news-more">
            <Ellipsis aria-hidden />
          </button>
        </div>
        {more && (
          <div className="lp-wrap nr-extra">
            {options}
            {tools}
          </div>
        )}
        <div className="nr-line-read" role="progressbar" aria-label={T.readProgress} aria-valuenow={at} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${at}%` }} />
        </div>
      </div>

      <div className="nr-desk" data-tab={panel ? "panel" : tab}>
        <div className="lp-wrap">
          <div className="nr-main">
            <div className="nr-tabs" role="group" aria-label={T.tabsLabel}>
              {(["text", "find", "words"] as const).map((x) => (
                <button
                  key={x}
                  type="button"
                  aria-pressed={!panel && tab === x}
                  onClick={() => {
                    setTab(x);
                    setPanel(null);
                  }}
                  data-testid={`news-tab-${x}`}
                >
                  {T.tabs[x]}
                </button>
              ))}
            </div>
            {message && <div className="nr-message-phone">{message}</div>}
            {voiceOff && (
              <p className="nr-message" role="status" data-testid="news-voice-off">
                {T.noVoice}
              </p>
            )}
            <CollectZone as="article" source={{ module: "reading", label: n.title }} className={`nr-page${vertical ? " is-vertical" : ""}`}>
              <h1 className="nr-headline" lang="ja" style={{ background: n.extra.color }} aria-label={n.title}>
                <Headline lines={n.extra.headline} />
                {n.extra.sub && <span className="nr-headline-sub">{n.extra.sub}</span>}
              </h1>
              <div className="nr-story">
                <div className="nr-meta" data-collect-ignore>
                  {n.extra.title[locale] && <b>{newsTitle(n, locale)}</b>}
                  <span>{n.extra.topic[locale]}</span>
                  <span>{newsDate(n.date, locale)}</span>
                  <span>{fill(T.minutes, { n: n.minutes })}</span>
                  <span>{fill(T.chars, { n: n.chars.toLocaleString(INTL_LOCALE[locale]) })}</span>
                </div>
                {picked === null && !allMeanings && asked === null && <p className="nr-hint">{T.tapHint}</p>}
                <div ref={textRef} className={`nr-text${furigana ? "" : " is-plain"}`} lang="ja" style={{ fontSize: SIZES[size] } as CSSProperties} tabIndex={vertical ? 0 : undefined} data-testid="dokkai-news-text">
                  {paragraphs.map((list, p) => (
                    <div key={p} className="nr-par">
                      {list.map(({ i, tokens }) => (
                        <Fragment key={i}>
                          <Sentence i={i} look={look(i)} open={picked === i} tokens={tokens} furigana={furigana} word={word} onPress={press} />
                          {!vertical && open(i) && box(i)}
                        </Fragment>
                      ))}
                    </div>
                  ))}
                </div>
                {vertical && (picked !== null ? box(picked) : allMeanings && !meanings.failed && sentences.map((_, i) => box(i)))}
                {failedNote}
                <div className="nr-end" data-collect-ignore>
                  <Link className="nr-cta" href={newsHref(NEWS[(NEWS.findIndex((x) => x.id === n.id) + 1) % NEWS.length].id)} data-testid="news-next">
                    {T.next}
                  </Link>
                  <NewsSource n={n} onSeen={onEnd} />
                  <small>
                    {T.aiNote} <VoiceSources machine newTab />
                  </small>
                </div>
              </div>
            </CollectZone>
          </div>

          <aside className="nr-side">
            {panel && (
              <section className="nr-card is-panel scr" aria-label={panel === "notes" ? T.notes : T.dictionary}>
                <div className="nr-card-head">
                  <h2>{panel === "notes" ? T.notes : T.dictionary}</h2>
                  <button type="button" onClick={() => setPanel(null)} aria-label={T.close} data-testid="news-panel-close">
                    <X aria-hidden />
                  </button>
                </div>
                {panel === "notes" ? (
                  <>
                    <label htmlFor="nr-note">{T.noteLabel}</label>
                    <textarea id="nr-note" value={note.page.free} maxLength={5000} disabled={note.state === "loading"} onChange={(e) => note.patch({ free: e.target.value })} data-testid="news-note" />
                    <p role="status">{note.state === "failed" ? T.noteFailed : T.noteHint}</p>
                  </>
                ) : (
                  <ClassDictionary boardText={picked === null ? n.paragraphs.join("\n") : texts[picked]} voice={voice} />
                )}
              </section>
            )}
            {!panel && (
              <>
                <section className="nr-card is-find" aria-labelledby="nr-find">
                  <h2 id="nr-find">{T.find}</h2>
                  <p>{T.findHint}</p>
                  {message && <div className="nr-message-wide">{message}</div>}
                  <ul className="nr-questions">
                    {questions.map((x, i) => (
                      <li key={x.tag + i} className={answers[i] ? "is-right" : asked === i ? "is-on" : ""}>
                        <button type="button" aria-pressed={asked === i} onClick={() => seek(i)} data-testid={`news-question-${i}`}>
                          <span lang="ja">{x.tag}</span>
                          <span>{x.q[locale]}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="nr-card is-words" aria-labelledby="nr-words">
                  <h2 id="nr-words">{T.keyWords}</h2>
                  <p>{T.keyWordsHint}</p>
                  <KeyWords n={n} T={T} texts={texts} words={words} shown={word} onShow={locate} />
                </section>
              </>
            )}
          </aside>
        </div>
      </div>

      <div className="scr nr-chat">
        <ClassChat state={chat} full={chatMode === "full"} title={T.chat} onOpen={() => setChat("open")}>
          <ChatDockContext.Provider
            value={{
              mode: chatMode,
              setMode: setChatMode,
              close: () => {
                setChat("closed");
                setChatMode("normal");
              },
              small: () => {
                setChat("small");
                setChatMode("normal");
              },
            }}
          >
            <SenseiChat
              context={`Dokkai berita: ${n.title}`}
              suggestions={[...(askAbout ? [fill(T.askSentence, { s: askAbout })] : []), t("dokkai.ask1" as I18nKey), t("dokkai.ask3" as I18nKey), t("dokkai.ask4" as I18nKey)]}
            />
          </ChatDockContext.Provider>
        </ClassChat>
      </div>
    </div>
  );
}

function Toggle({ on, onClick, mark, label, full, testid, slim = false }: { on: boolean; onClick: () => void; mark?: string; label: string; full?: string; testid: string; /** Di ponsel hanya lambangnya. */ slim?: boolean }) {
  return (
    <button type="button" className={`nr-tool${slim ? " is-slim" : ""}`} aria-pressed={on} aria-label={full ?? label} onClick={onClick} data-testid={testid}>
      {mark && (
        <span lang="ja" aria-hidden>
          {mark}
        </span>
      )}
      <span className="nr-label">{label}</span>
    </button>
  );
}

function Sentence({ i, look, open, tokens, furigana, word, onPress }: { i: number; look: string; open: boolean; tokens: NewsToken[]; furigana: boolean; word: number | null; onPress: (i: number) => void }) {
  return (
    <span
      role="button"
      tabIndex={0}
      className={`nr-sentence ${look}`}
      aria-expanded={open}
      data-s={i}
      onClick={() => onPress(i)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        onPress(i);
      }}
    >
      {tokens.map(([text, reading, w], x) => {
        const inside: ReactNode =
          furigana && reading ? (
            <ruby>
              {text}
              <rt>{reading}</rt>
            </ruby>
          ) : (
            text
          );
        return w < 0 ? (
          <span key={x}>{inside}</span>
        ) : (
          <span key={x} className={`nr-word${word === w ? " is-shown" : ""}`} data-w={w}>
            {inside}
          </span>
        );
      })}
    </span>
  );
}

function KeyWords({ n, T, texts, words, shown, onShow }: { n: News; T: NewsText; texts: string[]; words: NewsWord[]; shown: number | null; onShow: (i: number) => void }) {
  const M = useMeanings();
  const saved = useSavedWords();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const cardOf = (w: NewsWord) => saved?.items.find((x) => x.card.term === w.term || x.picked === w.term)?.card;

  const toggle = async (w: NewsWord) => {
    const card = cardOf(w);
    setBusy(w.term);
    setNotice(null);
    try {
      if (card) await api(`/vocab/my/${card.id}`, null, { method: "PATCH", body: { bookmarked: false } });
      else
        await api("/collect/quick", quickSaveOutSchema, {
          method: "POST",
          body: { text: w.term, kind: "vocabulary", context: { selected_text: w.term, sentence: texts.find((s) => s.includes(w.term)), source_module: "reading", source_label: n.title } },
        });
      window.dispatchEvent(new CustomEvent(COLLECT_SAVED_EVENT));
      setNotice(card ? T.unsaved : T.saved);
    } catch {
      setNotice(T.saveFailed);
    }
    setBusy(null);
  };

  return (
    <>
      <ul className="nr-words mnb-scroll">
        {words.map((w, i) => {
          const m = M.word({ term: w.term, reading: w.reading, meaning_id: w.id, meaning_id_origin: "ai_generated", meanings_en: [w.en] });
          const on = !!cardOf(w);
          return (
            <li key={w.term}>
              <button type="button" aria-pressed={shown === i} onClick={() => onShow(i)} data-testid={`news-word-${i}`}>
                <b lang="ja">{w.term}</b>
                <span lang="ja">{w.reading}</span>
                <em lang={m.lang} translate="no">
                  {m.text}
                </em>
              </button>
              <button type="button" className="nr-save" aria-pressed={on} aria-label={fill(on ? T.unsave : T.save, { w: w.term })} disabled={!saved || busy === w.term} onClick={() => void toggle(w)} data-testid={`news-save-${i}`}>
                <Bookmark aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" className="nr-small">
        {notice ?? T.wordsAi}
      </p>
    </>
  );
}
