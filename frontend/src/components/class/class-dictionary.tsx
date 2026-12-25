"use client";

/**
 * Kamus Smart Classroom (docs/121): kata di papan yang sedang dibuka dan pencarian. Data JMdict (Inggris), bahasa lain
 * diterjemahkan AI sekali lalu disimpan server dan selalu ditandai. Menekan kata langsung membunyikannya.
 */
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { CLASSROOM_TEXT } from "@/components/class/classroom-text";
import type { ClassVoice } from "@/components/class/class-voice";
import { fill } from "@/components/course/jlpt-text";
import { SourceLink } from "@/components/sources/source-link";
import { api, ApiError } from "@/lib/api";
import { COLLECT_SAVED_EVENT, quickSaveOutSchema } from "@/lib/collect-schemas";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";

const wordSchema = z.object({
  word: z.string(),
  reading: z.string(),
  romaji: z.string(),
  pos: z.string().nullable(),
  en: z.array(z.string()),
  meaning: z.string().nullable(),
  ai: z.boolean(),
  example: z.object({ ja: z.string(), romaji: z.string(), en: z.string().nullable(), translation: z.string().nullable() }).nullable(),
});
const listSchema = z.object({ items: z.array(wordSchema) });
type Word = z.infer<typeof wordSchema>;
const LANG_KEY = "manabi.kamus.lang";
const idOf = (w: Pick<Word, "word" | "reading">) => `${w.word}|${w.reading}`;

export function DictionaryIcon({ size = 28 }: { size?: number }) {
  return (
    <svg className="scr-aa" width={size * 2} height={size} viewBox="0 0 48 24" aria-hidden>
      <text className="is-ja" x="11.5" y="19" lang="ja">
        あ
      </text>
      <path d="M20.5 22.5L27.5 1.5" />
      <text className="is-en" x="36.5" y="19.5">
        A
      </text>
    </svg>
  );
}

function Speaker({ on, label, plain, onClick }: { on: boolean; label: string; plain?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`scr-say${plain ? " is-plain" : ""}`} aria-label={label} aria-pressed={on} onClick={onClick}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={on ? "M7 7h10v10H7z" : "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.3a8 8 0 0 1 0 11.4"} />
      </svg>
    </button>
  );
}

export function ClassDictionary({ boardText, hints, voice, start = "", source }: { boardText: string; hints?: Record<string, string>; voice: ClassVoice; /** Kata yang langsung dicari saat kamus dibuka. */ start?: string; /** Soal yang sedang dibuka, dicatat bersama kata yang disimpan. */ source?: { questionId?: string; label: string } }) {
  const { locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const [lang, setLang] = useState<string>(locale);
  const [q, setQ] = useState(start);
  const [list, setList] = useState<{ key: string; items: Word[]; error: boolean } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [aiOff, setAiOff] = useState(false);
  const [saved, setSaved] = useState<{ id: string; text: string } | null>(null);
  useEffect(() => {
    try {
      const l = window.localStorage.getItem(LANG_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- bahasa kamus tersimpan dibaca setelah hydration
      if (l && TRANSLATE_LANGS.some((x) => x.code === l)) setLang(l);
    } catch {
      /* localStorage diblokir */
    }
  }, []);

  const query = q.trim();
  const text = boardText.trim().slice(0, 2000);
  const key = `${lang}|${query ? `q:${query}` : `b:${text}`}`;
  useEffect(() => {
    let alive = true;
    const id = window.setTimeout(
      () => {
        const load = query
          ? api(`/study/dictionary?q=${encodeURIComponent(query)}&lang=${lang}`, listSchema)
          : text
            ? api("/study/dictionary/board", listSchema, { method: "POST", body: { text, lang, hints } })
            : Promise.resolve({ items: [] });
        load.then((r) => alive && setList({ key, items: r.items, error: false })).catch(() => alive && setList({ key, items: [], error: true }));
      },
      query ? 350 : 0,
    );
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key memuat bahasa, pencarian, dan isi papan
  }, [key]);

  const items = list?.items ?? [];
  const word = items.find((w) => idOf(w) === picked) ?? items[0] ?? null;

  // Arti yang belum pernah diterjemahkan diminta sekali untuk seluruh daftar, lalu tersimpan untuk semua siswa.
  const asked = useRef<string | null>(null);
  const missing = lang !== "en" && list?.key === key ? items.filter((w) => !w.meaning) : [];
  const need = missing.length > 0 && !aiOff && word && !word.meaning;
  useEffect(() => {
    if (!need || asked.current === `${key}|${picked}`) return;
    asked.current = `${key}|${picked}`;
    const words = [word!, ...missing.filter((w) => w !== word)].slice(0, 12).map((w) => [w.word, w.reading]);
    api("/study/dictionary/translate", listSchema, { method: "POST", body: { words, lang } })
      .then((r) => {
        const got = new Map(r.items.map((w) => [idOf(w), w]));
        setList((l) => l && { ...l, items: l.items.map((w) => got.get(idOf(w)) ?? w) });
      })
      .catch((e) => e instanceof ApiError && setAiOff(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sekali per daftar dan kata yang dipilih
  }, [need, key, picked]);

  const favorite = async (w: Word) => {
    try {
      const out = await api("/collect/quick", quickSaveOutSchema, { method: "POST", body: { text: w.word, kind: "vocabulary", context: { selected_text: w.word, source_module: source ? "practice" : "library", source_label: source?.label ?? T.dictionary, question_id: source?.questionId ?? null } } });
      window.dispatchEvent(new CustomEvent(COLLECT_SAVED_EVENT));
      setSaved({ id: idOf(w), text: out.status === "saved" ? T.favSaved : T.favExists });
    } catch {
      setSaved({ id: idOf(w), text: T.favFailed });
    }
  };
  const loading = list?.key !== key;
  const pick = (w: Word) => {
    setPicked(idOf(w));
    void voice.speak(w.reading || w.word);
  };

  return (
    <div className="scr-dict" data-testid="class-dictionary">
      <label className="scr-dict-lang">
        <span>{T.meaningIn}</span>
        <select
          translate="no"
          value={lang}
          onChange={(e) => {
            setLang(e.target.value);
            setAiOff(false);
            try {
              window.localStorage.setItem(LANG_KEY, e.target.value);
            } catch {
              /* localStorage diblokir */
            }
          }}
          data-testid="dictionary-lang"
        >
          {TRANSLATE_LANGS.map((l) => (
            <option key={l.code} value={l.code}>
              {l.label}
            </option>
          ))}
        </select>
      </label>
      <input className="scr-field" type="search" aria-label={T.search} placeholder={T.searchHint} value={q} maxLength={64} onChange={(e) => setQ(e.target.value)} data-testid="dictionary-search" />
      <p className="scr-dict-title" aria-live="polite">
        {list?.error && !loading ? T.dictFailed : !items.length && !loading ? (query ? T.resultsNone : T.boardWordsNone) : query ? T.results : T.boardWords}
      </p>
      <div className="scr-dict-words" aria-busy={loading}>
        {items.map((w) => (
          <button key={idOf(w)} type="button" lang="ja" aria-pressed={w === word} onClick={() => pick(w)} data-testid="dictionary-word">
            {!query && hints?.[w.reading] ? w.reading : w.word}
          </button>
        ))}
      </div>
      {word && (
        <div className="scr-dict-card" data-testid="dictionary-card">
          <div className="scr-dict-row">
            <div>
              <p className="scr-dict-read">
                <span lang="ja">{word.reading}</span>
                <i translate="no">{word.romaji}</i>
              </p>
              <p className="scr-dict-word scr-jp" lang="ja">
                {word.word}
              </p>
            </div>
            <Speaker on={voice.playing === (word.reading || word.word)} label={fill(T.hearWord, { w: word.word })} onClick={() => voice.toggle(word.reading || word.word)} />
          </div>
          <p className="scr-dict-mean" translate="no" lang={word.meaning ? lang : "en"} data-testid="dictionary-meaning">
            {word.meaning ?? word.en.join(", ")}
          </p>
          {word.pos && <p className="scr-dict-pos">{T.pos[word.pos] ?? word.pos}</p>}
          {need && <p className="scr-dict-pos">{T.translating}</p>}
          {aiOff && !word.meaning && <p className="scr-dict-pos">{T.aiOff}</p>}
          {word.example && (
            <div className="scr-dict-row scr-dict-ex">
              <p>
                <span className="scr-jp" lang="ja">
                  {word.example.ja}
                </span>
                <span translate="no">{word.example.romaji}</span>
                <span translate="no">{word.example.translation ?? word.example.en}</span>
              </p>
              <Speaker plain on={voice.playing === word.example.ja} label={T.hearExample} onClick={() => voice.toggle(word.example!.ja)} />
            </div>
          )}
          <button type="button" className="scr-btn is-line is-full" onClick={() => void favorite(word)} data-testid="dictionary-favorite">
            {saved?.id === idOf(word) ? saved.text : T.favorite}
          </button>
        </div>
      )}
      <p className="scr-dict-foot">
        {word?.ai && word.meaning && <span>{T.aiTranslation} </span>}
        <SourceLink to="jmdict" newTab />
      </p>
    </div>
  );
}
