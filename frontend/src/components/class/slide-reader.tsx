"use client";

/**
 * Alat baca tab Slide (aturan tetap user 2026-12-20, berlaku di SEMUA halaman kelas):
 * 1. Furigana: hiragana muncul di atas kanji (analisis SudachiPy di server, tanpa AI, POST /study/reader).
 * 2. Audio reader: Text-to-Speech browser dengan pilihan suara perempuan/laki-laki dan kecepatan, kalimat yang
 *    sedang dibaca ditandai.
 * 3. Terjemahan: teks Jepang asli TETAP tampil, terjemahan per kalimat ditaruh di bawah kalimat aslinya (AI, di-cache).
 * Plus Comprehensive Explanation (AI): tata bahasa di kalimat, kosakata kunci, tipe soal, tips dan trik menjawab.
 * Teks bisa diblok untuk disimpan ke Favorit (CollectZone di ClassShell): <rt> furigana tidak ikut terseleksi.
 */
import { useEffect, useMemo, useState } from "react";
import { BookOpenCheck, Languages, Lightbulb, Loader2, Pause, Play, Sparkles, Square, Volume2 } from "lucide-react";
import { ApiError, api } from "@/lib/api";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { jaVoices, readSentences, speechSupported, type VoiceGender } from "@/lib/speech";
import { explanationSchema, readerSchema, type Explanation, type ReaderOut } from "@/lib/study-schemas";

const k = (key: string) => key as I18nKey;
const PREF_KEY = "manabi.slide.reader";
type Prefs = { furigana: boolean; translate: boolean; gender: VoiceGender; rate: number; voice: string | null; tLang: string | null };
// Suara default laki-laki (user 2026-12-21). Preferensi lama tanpa versi 2 ikut pindah ke suara laki-laki sekali.
const DEFAULT_PREFS: Prefs = { furigana: true, translate: false, gender: "male", rate: 1, voice: null, tLang: null };
const PREFS_VERSION = 2;
/** Bahasa terjemahan dan Comprehensive Explanation yang bisa dipilih learner (nama ditulis dalam bahasanya sendiri). */
export const TRANSLATE_LANGS: { code: string; label: string }[] = [
  { code: "id", label: "Bahasa Indonesia" },
  { code: "en", label: "English" },
  { code: "ja", label: "やさしい日本語" },
  { code: "zh", label: "简体中文" },
  { code: "ko", label: "한국어" },
  { code: "vi", label: "Tiếng Việt" },
  { code: "th", label: "ภาษาไทย" },
  { code: "tl", label: "Filipino" },
  { code: "my", label: "မြန်မာ" },
  { code: "ne", label: "नेपाली" },
  { code: "es", label: "Español" },
];

/** "Eddy (Japanese (Japan))" -> "Eddy", "Microsoft Nanami Online (Natural) - Japanese (Japan)" -> "Nanami Online". */
function shortName(name: string) {
  return name.replace(/^Microsoft\s+/i, "").replace(/\s*\(.*$/, "").replace(/\s+-\s+.*$/, "").trim() || name;
}

function aiMessage(e: unknown, t: (k: I18nKey) => string) {
  if (e instanceof ApiError && e.code === "ai_not_configured") return t(k("slideReader.aiOff"));
  return e instanceof Error ? e.message : t(k("slideReader.failed"));
}

export function SlideReader({ text, questionId, explain = true }: { text: string; questionId?: string | null; explain?: boolean }) {
  const { t, locale } = useI18n();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  // Bahasa terjemahan pilihan learner (tersimpan). Belum memilih = bahasa UI (Indonesia bila UI Jepang).
  const lang = prefs.tLang && TRANSLATE_LANGS.some((x) => x.code === prefs.tLang) ? prefs.tLang : locale === "en" ? "en" : "id";
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PREF_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<Prefs> & { v?: number };
        const migrated = saved.v === PREFS_VERSION ? saved : { ...saved, gender: "male" as VoiceGender, voice: null };
        // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan preferensi alat baca setelah hydration
        setPrefs({ ...DEFAULT_PREFS, ...migrated });
      }
    } catch {
      /* abaikan */
    }
  }, []);
  const set = (p: Partial<Prefs>) =>
    setPrefs((cur) => {
      const next = { ...cur, ...p };
      try {
        window.localStorage.setItem(PREF_KEY, JSON.stringify({ ...next, v: PREFS_VERSION }));
      } catch {
        /* abaikan */
      }
      return next;
    });

  // Kalimat + furigana (tanpa AI). Terjemahan diminta terpisah agar furigana tetap cepat.
  const [base, setBase] = useState<{ text: string; data: ReaderOut | null; error: string | null } | null>(null);
  useEffect(() => {
    let alive = true;
    api("/study/reader", readerSchema, { method: "POST", body: { text, lang } })
      .then((data) => alive && setBase({ text, data, error: null }))
      .catch((e) => alive && setBase({ text, data: null, error: e instanceof Error ? e.message : "error" }));
    return () => {
      alive = false;
    };
  }, [text, lang]);
  const [tr, setTr] = useState<{ key: string; data: ReaderOut | null; error: string | null } | null>(null);
  const trKey = `${lang}|${text}`;
  useEffect(() => {
    if (!prefs.translate || tr?.key === trKey) return;
    let alive = true;
    api("/study/reader", readerSchema, { method: "POST", body: { text, lang, translate: true } })
      .then((data) => alive && setTr({ key: trKey, data, error: null }))
      .catch((e) => alive && setTr({ key: trKey, data: null, error: aiMessage(e, t) }));
    return () => {
      alive = false;
    };
  }, [prefs.translate, trKey, text, lang, tr?.key, t]);

  const data = base?.text === text ? base.data : null;
  const sentences = useMemo(() => data?.sentences ?? [], [data]);
  const translations = tr?.key === trKey && tr.data ? tr.data.sentences.map((s) => s.translation) : null;
  const paras = useMemo(() => {
    const out: { para: number; idx: number[] }[] = [];
    sentences.forEach((s, i) => {
      const last = out[out.length - 1];
      if (last && last.para === s.para) last.idx.push(i);
      else out.push({ para: s.para, idx: [i] });
    });
    return out;
  }, [sentences]);

  // Audio reader
  const [speaking, setSpeaking] = useState(-1);
  const [paused, setPaused] = useState(false);
  const [emulated, setEmulated] = useState(false);
  const [voicesReady, setVoicesReady] = useState(0);
  // null = belum dicek (render server), supaya hydration tidak berbeda.
  const [support, setSupport] = useState<boolean | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dukungan Web Speech hanya bisa dicek di browser
    setSupport(speechSupported());
  }, []);
  const supported = support === true;
  useEffect(() => {
    if (!supported) return;
    const on = () => setVoicesReady((n) => n + 1);
    window.speechSynthesis.addEventListener("voiceschanged", on);
    // Sebagian browser (Safari, panel WebKit) mengisi daftar suara belakangan tanpa event voiceschanged:
    // baca ulang beberapa kali supaya suara laki-laki/perempuan selalu muncul di pilihan.
    window.speechSynthesis.getVoices();
    const timers = [100, 500, 1500, 3000, 6000].map((ms) => window.setTimeout(on, ms));
    return () => {
      timers.forEach((x) => window.clearTimeout(x));
      window.speechSynthesis.removeEventListener("voiceschanged", on);
      window.speechSynthesis.cancel();
    };
  }, [supported]);
  useEffect(() => {
    if (supported) window.speechSynthesis.cancel();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- teks berganti: hentikan audio
    setSpeaking(-1);
  }, [text, supported]);
  const voices = useMemo(
    () => (supported && voicesReady >= 0 ? jaVoices() : { female: [], male: [], all: [] }),
    [supported, voicesReady],
  );
  const hasJaVoice = voices.all.length > 0;
  const pool = prefs.gender === "male" ? voices.male : voices.female;
  const voiceValue = `${prefs.gender}|${(pool.find((v) => v.voiceURI === prefs.voice) ?? pool[0])?.voiceURI ?? ""}`;
  const play = (from = 0) => {
    if (!sentences.length) return;
    setPaused(false);
    const r = readSentences(
      sentences.slice(from).map((s) => s.ja),
      { gender: prefs.gender, rate: prefs.rate, voiceURI: prefs.voice, onIndex: (i) => setSpeaking(i < 0 ? -1 : i + from) },
    );
    setEmulated(r.emulatedMale);
  };
  const stop = () => {
    window.speechSynthesis.cancel();
    setSpeaking(-1);
    setPaused(false);
  };
  const togglePause = () => {
    if (paused) window.speechSynthesis.resume();
    else window.speechSynthesis.pause();
    setPaused(!paused);
  };

  const sentenceNode = (i: number) => {
    const s = sentences[i];
    return (
      <span key={i} className={`srd-s${speaking === i ? " is-speaking" : ""}`}>
        <span
          className="srd-ja"
          onDoubleClick={() => supported && play(i)}
          title={supported ? t(k("slideReader.readFromHere")) : undefined}
        >
          {s.tokens.map((tk, j) =>
            tk.r && tk.r !== tk.s ? (
              <ruby key={j}>
                {tk.s}
                <rp>(</rp>
                <rt>{tk.r}</rt>
                <rp>)</rp>
              </ruby>
            ) : (
              <span key={j}>{tk.s}</span>
            ),
          )}
        </span>
        {prefs.translate && translations?.[i] && (
          <span className="srd-tr" lang={lang} data-collect-ignore>
            {translations[i]}
          </span>
        )}
      </span>
    );
  };

  return (
    <div className="srd" data-testid="slide-reader">
      <div className="srd-toolbar" role="toolbar" aria-label={t(k("slideReader.tools"))}>
        <button
          type="button"
          className={`srd-chip${prefs.furigana ? " is-on" : ""}`}
          aria-pressed={prefs.furigana}
          onClick={() => set({ furigana: !prefs.furigana })}
          data-testid="slide-furigana"
        >
          <span lang="ja" aria-hidden>
            あ
          </span>
          {t(k("slideReader.furigana"))}
        </button>
        <button
          type="button"
          className={`srd-chip${prefs.translate ? " is-on" : ""}`}
          aria-pressed={prefs.translate}
          onClick={() => set({ translate: !prefs.translate })}
          data-testid="slide-translate"
        >
          <Languages className="size-4" aria-hidden />
          {t(k("slideReader.translate"))}
        </button>
        <label className="srd-lang">
          <span className="sr-only">{t(k("slideReader.translateLang"))}</span>
          <select value={lang} onChange={(e) => set({ tLang: e.target.value, translate: true })} data-testid="slide-translate-lang">
            {TRANSLATE_LANGS.map((x) => (
              <option key={x.code} value={x.code}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <div className="srd-audio" role="group" aria-label={t(k("slideReader.audio"))}>
          <Volume2 className="size-4" aria-hidden />
          {speaking >= 0 ? (
            <>
              <button type="button" className="srd-icon" onClick={togglePause} aria-label={paused ? t(k("slideReader.resume")) : t(k("slideReader.pause"))}>
                {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
              </button>
              <button type="button" className="srd-icon" onClick={stop} aria-label={t(k("slideReader.stop"))}>
                <Square className="size-3.5" aria-hidden />
              </button>
            </>
          ) : (
            <button type="button" className="srd-icon" onClick={() => play(0)} disabled={!supported || !sentences.length} aria-label={t(k("slideReader.play"))} data-testid="slide-audio-play">
              <Play className="size-4" aria-hidden />
            </button>
          )}
          <select
            value={voiceValue}
            onChange={(e) => {
              const [g, uri] = e.target.value.split("|");
              set({ gender: g as VoiceGender, voice: uri || null });
            }}
            aria-label={t(k("slideReader.voice"))}
            data-testid="slide-voice"
          >
            <optgroup label={t(k("slideReader.female"))}>
              {voices.female.length ? (
                voices.female.map((v) => (
                  <option key={v.voiceURI} value={`female|${v.voiceURI}`}>
                    {t(k("slideReader.femaleShort"))} · {shortName(v.name)}
                  </option>
                ))
              ) : (
                <option value="female|">{t(k("slideReader.female"))}</option>
              )}
            </optgroup>
            <optgroup label={t(k("slideReader.male"))}>
              {voices.male.length ? (
                voices.male.map((v) => (
                  <option key={v.voiceURI} value={`male|${v.voiceURI}`}>
                    {t(k("slideReader.maleShort"))} · {shortName(v.name)}
                  </option>
                ))
              ) : (
                <option value="male|">{t(k("slideReader.maleEmulated"))}</option>
              )}
            </optgroup>
          </select>
          <select value={prefs.rate} onChange={(e) => set({ rate: Number(e.target.value) })} aria-label={t(k("slideReader.speed"))}>
            {[0.7, 0.85, 1, 1.2].map((r) => (
              <option key={r} value={r}>
                {r}x
              </option>
            ))}
          </select>
        </div>
      </div>
      {(support === false || (supported && voicesReady > 0 && !hasJaVoice) || emulated) && (
        <p className="srd-note">{!supported ? t(k("slideReader.noSpeech")) : emulated ? t(k("slideReader.emulatedMale")) : t(k("slideReader.noJaVoice"))}</p>
      )}
      {prefs.translate && tr?.key === trKey && tr.error && (
        <p className="srd-note" role="status">
          {tr.error}
        </p>
      )}
      {prefs.translate && tr?.key !== trKey && (
        <p className="srd-note">
          <Loader2 className="inline size-3.5 animate-spin" aria-hidden /> {t(k("slideReader.translating"))}
        </p>
      )}

      <article className={`srd-text${prefs.furigana ? "" : " no-furigana"}${prefs.translate && translations ? " is-translated" : ""}`} lang="ja" data-testid="slide-text">
        {!data ? (
          base?.text === text && base.error ? (
            <p className="whitespace-pre-wrap">{text}</p>
          ) : (
            <p className="srd-muted">
              <Loader2 className="inline size-4 animate-spin" aria-hidden />
            </p>
          )
        ) : (
          paras.map((p) => (
            <p key={p.para} className="srd-para">
              {p.idx.map(sentenceNode)}
            </p>
          ))
        )}
      </article>
      <p className="srd-hint">{t(k("slideReader.collectHint"))}</p>

      {explain && <ComprehensiveExplanation text={text} questionId={questionId ?? null} lang={lang} />}
    </div>
  );
}

function ComprehensiveExplanation({ text, questionId, lang }: { text: string; questionId: string | null; lang: string }) {
  const { t } = useI18n();
  const key = `${lang}|${questionId}|${text}`;
  const [state, setState] = useState<{ key: string; data: Explanation | null; error: string | null; loading: boolean } | null>(null);
  const cur = state?.key === key ? state : null;
  const run = () => {
    setState({ key, data: null, error: null, loading: true });
    api("/study/explain", explanationSchema, { method: "POST", body: { text, question_id: questionId, lang } })
      .then((data) => setState((s) => (s?.key === key ? { key, data, error: null, loading: false } : s)))
      .catch((e) => setState((s) => (s?.key === key ? { key, data: null, error: aiMessage(e, t), loading: false } : s)));
  };
  return (
    <section className="srd-explain" aria-labelledby="srd-explain-title" data-testid="comprehensive-explanation">
      <div className="srd-explain__head">
        <h4 id="srd-explain-title">
          <Sparkles className="size-5" aria-hidden /> Comprehensive Explanation
        </h4>
        <button type="button" className="dk-btn" onClick={run} disabled={cur?.loading} data-testid="explain-run">
          {cur?.loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
          {cur?.data ? t(k("slideReader.explainAgain")) : t(k("slideReader.explainRun"))}
        </button>
      </div>
      {!cur ? (
        <p className="srd-muted">{t(k("slideReader.explainIntro"))}</p>
      ) : cur.error ? (
        <p className="srd-note" role="status">
          {cur.error}
        </p>
      ) : cur.data ? (
        <div className="srd-explain__body">
          <div className="srd-explain__summary">
            <p>{cur.data.summary}</p>
            <span className="dk-tag">{cur.data.question_type}</span>
          </div>
          {cur.data.grammar.length > 0 && (
            <div>
              <h5>
                <BookOpenCheck className="size-4" aria-hidden /> {t(k("slideReader.grammar"))}
              </h5>
              <ul className="srd-grammar">
                {cur.data.grammar.map((g, i) => (
                  <li key={i}>
                    <b lang="ja">{g.pattern}</b> <span>{g.meaning}</span>
                    <q lang="ja">{g.in_text}</q>
                    <p>{g.explanation}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {cur.data.vocabulary.length > 0 && (
            <div>
              <h5>
                <Languages className="size-4" aria-hidden /> {t(k("slideReader.vocab"))}
              </h5>
              <ul className="srd-vocab">
                {cur.data.vocabulary.map((v, i) => (
                  <li key={i}>
                    <b lang="ja">{v.word}</b>
                    <small lang="ja">{v.reading}</small>
                    <span>{v.meaning}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <h5>
              <Lightbulb className="size-4" aria-hidden /> {t(k("slideReader.tips"))}
            </h5>
            <ul className="srd-tips">
              {cur.data.tips.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
            {cur.data.strategy && <p className="srd-strategy">{cur.data.strategy}</p>}
          </div>
          <p className="srd-muted">{t(k("slideReader.aiNotice"))}</p>
        </div>
      ) : (
        <p className="srd-muted">
          <Loader2 className="inline size-4 animate-spin" aria-hidden /> {t(k("slideReader.explaining"))}
        </p>
      )}
    </section>
  );
}
