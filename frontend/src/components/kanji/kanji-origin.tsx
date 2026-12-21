"use client";

/**
 * Asal-usul Kanji (字源), fitur pembeda Kanji Learning MANABI.
 *
 * Sumber: bagian "Glyph origin" English Wiktionary, lisensi CC BY-SA 4.0. Teks ditampilkan apa adanya (bahasa
 * Inggris) bersama nomor revisi halaman, tautan ke revisi itu, lisensi, dan daftar perubahan. Learner bisa memilih
 * bahasa terjemahan (daftar yang sama dengan alat Slide); terjemahan memakai AI, diberi label AI, dan teks asli tetap
 * tampil di atasnya. Kanji tanpa data = status kosong yang jujur, MANABI tidak mengarang etimologi.
 */
import { useEffect, useState } from "react";
import { ExternalLink, Languages, Sprout } from "lucide-react";
import { TRANSLATE_LANGS } from "@/components/class/slide-reader";
import { ApiError, api } from "@/lib/api";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { kanjiOriginSchema, originTranslateSchema, type KanjiOrigin as Origin, type KanjiOriginPart } from "@/lib/kanji-library-schemas";

const k = (key: string) => key as I18nKey;
const PREF_KEY = "manabi.slide.reader";

function readLang(fallback: string): string {
  try {
    const raw = window.localStorage.getItem(PREF_KEY);
    const v = raw ? (JSON.parse(raw) as { tLang?: string | null }).tLang : null;
    return v && TRANSLATE_LANGS.some((l) => l.code === v) ? v : fallback;
  } catch {
    return fallback;
  }
}

function saveLang(code: string) {
  try {
    const raw = window.localStorage.getItem(PREF_KEY);
    const prev = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    window.localStorage.setItem(PREF_KEY, JSON.stringify({ ...prev, tLang: code }));
  } catch {
    /* localStorage diblokir */
  }
}

/** Teks Wiktionary: baris biasa = paragraf, baris "• " = butir. Kanji di dalamnya tetap bisa disorot (Favorit). */
function OriginText({ text, lang }: { text: string; lang?: string }) {
  const lines = text.split("\n").filter((l) => l.trim());
  const paras = lines.filter((l) => !l.startsWith("• "));
  const items = lines.filter((l) => l.startsWith("• ")).map((l) => l.slice(2));
  return (
    <div className="kj-origin__text" lang={lang}>
      {paras.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      {items.length > 0 && (
        <ul>
          {items.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function KanjiOrigin({ char, compact = false }: { char: string; compact?: boolean }) {
  const { t, locale } = useI18n();
  const [state, setState] = useState<{ char: string; data: Origin | null; error: boolean } | null>(null);
  const [lang, setLang] = useState("id");
  const [tr, setTr] = useState<{ key: string; main: string | null; variant: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- bahasa pilihan learner dibaca setelah hydration
    setLang(readLang(locale === "ja" ? "ja" : locale === "en" ? "en" : "id"));
  }, [locale]);

  useEffect(() => {
    let alive = true;
    api(`/kanji-library/kanji/${encodeURIComponent(char)}/origin`, kanjiOriginSchema)
      .then((data) => alive && setState({ char, data, error: false }))
      .catch(() => alive && setState({ char, data: null, error: true }));
    return () => {
      alive = false;
    };
  }, [char]);

  const o = state?.char === char ? state.data : null;
  const loading = !state || state.char !== char;
  const trKey = `${char}:${lang}`;
  const shown = tr?.key === trKey ? tr : null;

  async function translate() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api(`/kanji-library/kanji/${encodeURIComponent(char)}/origin/translate?lang=${lang}`, originTranslateSchema, {
        method: "POST",
      });
      setTr({ key: trKey, main: r.main, variant: r.variant });
    } catch (e) {
      setMsg(e instanceof ApiError && e.code === "ai_not_configured" ? t(k("kanjiEco.originAiOff")) : t(k("kanjiEco.originAiFailed")));
    } finally {
      setBusy(false);
    }
  }

  const part = (p: KanjiOriginPart, translated: string | null, label?: string) => (
    <div className="kj-origin__part">
      {label && <h4>{label}</h4>}
      <OriginText text={p.text} lang="en" />
      {translated && (
        <div className="kj-origin__tr" data-collect-ignore data-testid="kanji-origin-translation">
          <span className="kj-ai">{t(k("kanjiEco.originAiLabel"))}</span>
          <OriginText text={translated} lang={lang} />
        </div>
      )}
      <p className="kj-origin__src">
        {t(k("kanjiEco.originSource"), { char: p.character, rev: p.revision_id })}{" "}
        <a href={p.url} target="_blank" rel="noreferrer">
          Wiktionary <ExternalLink className="inline size-3" aria-hidden />
        </a>
      </p>
    </div>
  );

  return (
    <section className={`kj-origin${compact ? " is-compact" : ""}`} aria-labelledby={`kj-origin-${char}`} data-testid="kanji-origin">
      <h3 className="gr-sec" id={`kj-origin-${char}`}>
        <span className="gr-sec__icon" aria-hidden>
          <Sprout className="size-4" />
        </span>
        {t(k("kanjiEco.originTitle"))} <span lang="ja">（字源）</span>
      </h3>
      {loading ? (
        <div className="dk-skeleton h-16" />
      ) : !o || (!o.main && !o.variant) ? (
        <p className="mcl-note" role="status" data-testid="kanji-origin-empty">
          {state?.error ? t(k("kanjiEco.originError")) : t(k("kanjiEco.originEmpty"))}
        </p>
      ) : (
        <>
          {o.main && part(o.main, shown?.main ?? null)}
          {o.variant && part(o.variant, shown?.variant ?? null, t(k("kanjiEco.originVariant"), { char: o.variant.character }))}
          {o.references.length > 0 && (
            <details className="kj-origin__refs">
              <summary>{t(k("kanjiEco.originRefs"))}</summary>
              <ul>
                {o.references.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </details>
          )}
          <div className="kj-origin__tools">
            <label>
              <Languages className="size-4" aria-hidden />
              <span className="sr-only">{t(k("kanjiEco.originLang"))}</span>
              <select
                value={lang}
                onChange={(e) => {
                  setLang(e.target.value);
                  saveLang(e.target.value);
                }}
                aria-label={t(k("kanjiEco.originLang"))}
                data-testid="kanji-origin-lang"
              >
                {TRANSLATE_LANGS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="mcl-outline-btn" disabled={busy || !!shown} onClick={() => void translate()} data-testid="kanji-origin-translate">
              {busy ? t(k("kanjiEco.originTranslating")) : t(k("kanjiEco.originTranslate"))}
            </button>
          </div>
          {msg && (
            <p className="mcl-note" role="status">
              {msg}
            </p>
          )}
          <p className="kj-origin__license">
            {t(k("kanjiEco.originLicense"), { license: o.license, date: o.retrieved_on })} {t(k("kanjiEco.originChanges"))}
          </p>
        </>
      )}
    </section>
  );
}
