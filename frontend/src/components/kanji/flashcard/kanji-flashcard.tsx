"use client";

/**
 * Kanji Flashcard (/kanji/flashcard), docs/167, desain "Kartu cincin 単語帳" dipilih user 2026-12-27. Halaman khusus untuk mengingat
 * cepat: pilih kartu, tebak, balik, lalu Lupa atau Ingat. Jawabannya mengisi jadwal ulang yang sama dengan kuis kanji.
 */
import Link from "next/link";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { z } from "zod";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/layout/page-back";
import { SourceLink } from "@/components/sources/source-link";
import { api } from "@/lib/api";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { kanjiCardSchema, notifyKanjiChanged, reviewOutSchema, studyListSchema, type KanjiCard, type KanjiFull, type LevelStat } from "@/lib/kanji-library-schemas";
import { readKanjiLevel, saveKanjiLevel, useApi, useKanjiOverview } from "../kanji-eco-data";
import { AiBadge } from "../kanji-bits";
import { Deck, Dots, firstReading, lessonHref, meaningOf, Round, type Answer } from "./flashcard-deck";
import { FLASHCARD_TEXT, type CardSource } from "./flashcard-text";
import "./kanji-flashcard.css";

const LEVELS = [5, 4, 3, 2, 1];
const SOURCES: CardSource[] = ["due", "new", "bookmark", "all"];
const AMOUNTS = [10, 20, 50];
const SECONDS = [3, 5, 10, 0];
const SAVED = "manabi.kanji.flashcard";
const COVER = [
  { mark: "土", color: "#c3bdf8" },
  { mark: "語", color: "#9fd0f7" },
  { mark: "校", color: "#ff9e8a" },
  { mark: "電", color: "#a9dcc0" },
];
const forgottenSchema = z.array(kanjiCardSchema);

const savedSchema = z.object({ amount: z.number().refine((n) => AMOUNTS.includes(n)), seconds: z.number().refine((n) => SECONDS.includes(n)) });
function readSaved(): z.infer<typeof savedSchema> {
  try {
    return savedSchema.parse(JSON.parse(window.localStorage.getItem(SAVED) ?? ""));
  } catch {
    return { amount: 10, seconds: 5 };
  }
}
const countOf = (s: LevelStat, source: CardSource) => ({ due: s.review, new: s.not_studied, bookmark: s.bookmarked, all: s.total })[source];

type Phase = { at: "start" } | { at: "round"; cards: KanjiFull[]; id: number } | { at: "result"; cards: KanjiFull[]; answers: Answer[] };
type Post = { char: string; grade: "good" | "again" };

/** Jawaban dikirim satu per satu di belakang layar. Yang gagal disimpan di sini sampai berhasil dikirim lagi. */
function useGrades() {
  const line = useRef<Promise<void>>(Promise.resolve());
  const lost = useRef<Post[]>([]);
  const [unsaved, setUnsaved] = useState(0);
  const [busy, setBusy] = useState(false);
  const send = useCallback((x: Post) => {
    line.current = line.current.then(async () => {
      // Jawaban kedua untuk kanji yang jawaban pertamanya gagal ikut menunggu, supaya urutannya benar
      const ok = !lost.current.some((l) => l.char === x.char) && (await api(`/kanji-library/kanji/${encodeURIComponent(x.char)}/review`, reviewOutSchema, { method: "POST", body: { grade: x.grade, mode: "flashcard" } }).then(() => true, () => false));
      if (!ok) lost.current.push(x);
    });
  }, []);
  /** Tunggu semuanya terkirim, lalu hitungan di halaman dimuat ulang. */
  const settle = useCallback(async () => {
    setBusy(true);
    await line.current;
    setUnsaved(lost.current.length);
    notifyKanjiChanged();
    setBusy(false);
  }, []);
  const resend = useCallback(() => {
    line.current = line.current.then(() => {
      lost.current.splice(0).forEach(send);
    });
    // Antrean barunya dipasang di dalam langkah di atas
    line.current.then(settle);
  }, [send, settle]);
  return { send, settle, resend, unsaved, busy };
}

export function KanjiFlashcard() {
  const { locale, t } = useI18n();
  const T = FLASHCARD_TEXT[locale];
  useWidePage();
  const [level, setLevel] = useState<number>(() => readKanjiLevel(false) ?? 5);
  const [picked, setPicked] = useState<CardSource | null>(null);
  const [{ amount, seconds }, setSaved] = useState(readSaved);
  const [phase, setPhase] = useState<Phase>({ at: "start" });
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const overview = useKanjiOverview();
  const { send, settle, resend, unsaved, busy } = useGrades();
  /** Kanji yang sudah keluar sejak Mulai ditekan, supaya "kartu berikutnya" tidak mengulang yang sama. */
  const seen = useRef("");
  const [seenCount, setSeenCount] = useState(0);
  /** Hari sampai muncul lagi, untuk kanji yang jawabannya baru berubah di halaman ini. null = jadwalnya tetap. */
  const [plan, setPlan] = useState<Record<string, number | null>>({});

  const stat = overview?.data?.levels.find((x) => x.level === level);
  const source: CardSource = picked ?? (!stat || stat.review ? "due" : stat.not_studied ? "new" : "all");
  const available = stat ? countOf(stat, source) : 0;
  const playing = phase.at === "round";

  // Selama putaran berjalan bagian bawah situs disembunyikan, supaya layar hanya berisi kartu
  useLayoutEffect(() => {
    if (!playing) return;
    const html = document.documentElement;
    html.dataset.flashcard = "";
    return () => {
      delete html.dataset.flashcard;
    };
  }, [playing]);

  const save = (x: Partial<{ amount: number; seconds: number }>) => {
    const next = { amount, seconds, ...x };
    setSaved(next);
    try {
      window.localStorage.setItem(SAVED, JSON.stringify(next));
    } catch {
      /* localStorage diblokir */
    }
  };
  const begin = (cards: KanjiFull[]) => setPhase({ at: "round", cards, id: Date.now() });
  const take = async (more: boolean) => {
    if (!more) seen.current = "";
    setLoading(true);
    setFailed(false);
    const query = new URLSearchParams({ level: String(level), source, limit: String(amount), exclude: seen.current.slice(-600), shuffle: String(source === "all" || source === "bookmark") });
    try {
      const { items } = await api(`/kanji-library/study?${query}`, studyListSchema);
      // Kosong = isinya berubah di tab lain. Hitungannya dimuat ulang supaya tombolnya ikut benar.
      if (!items.length) return notifyKanjiChanged();
      seen.current += items.map((k) => k.character).join("");
      setSeenCount([...seen.current].length);
      setPlan({});
      begin(items);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  const nextOf = useCallback(
    (k: KanjiFull) => {
      if (k.character in plan) return plan[k.character];
      const waiting = k.status !== "review" && k.srs?.due_at && new Date(k.srs.due_at).getTime() > Date.now();
      return waiting ? null : (k.srs?.next_days ?? 1);
    },
    [plan],
  );
  const onGrade = useCallback(
    (k: KanjiFull, ok: boolean) => {
      // Kartu yang belum waktunya diulang: ingat lebih awal tidak memundurkan jadwalnya
      if (ok && nextOf(k) === null) return;
      send({ char: k.character, grade: ok ? "good" : "again" });
      setPlan((p) => ({ ...p, [k.character]: ok ? null : 1 }));
    },
    [nextOf, send],
  );
  const cards = phase.at === "round" ? phase.cards : null;
  const onDone = useCallback(
    (answers: Answer[]) => {
      if (cards) setPhase({ at: "result", cards, answers });
      void settle();
    },
    [cards, settle],
  );
  const stop = useCallback(() => {
    setPhase({ at: "start" });
    void settle();
  }, [settle]);

  const alerts = (failed || unsaved > 0) && (
    <p className="kf-alert" role="alert" data-testid="flashcard-alert">
      {failed ? T.failed : fill(T.unsaved, { n: unsaved })}{" "}
      {!failed && (
        <button type="button" className="kf-line" onClick={resend} disabled={busy}>
          {T.save}
        </button>
      )}
    </p>
  );

  if (phase.at === "round")
    return (
      <div className="kf" data-testid="kanji-flashcard">
        <Round key={phase.id} cards={phase.cards} level={level} seconds={seconds} nextOf={nextOf} onGrade={onGrade} onDone={onDone} onQuit={stop} />
      </div>
    );
  if (phase.at === "result") {
    // Hitungan "Semua" dan "Favorit" tidak berkurang setelah dijawab, jadi yang sudah keluar dikurangkan
    const left = Math.min(amount, source === "due" || source === "new" ? available : available - seenCount);
    return (
      <div className="kf" data-testid="kanji-flashcard">
        <Result {...phase} level={level} left={busy || loading ? 0 : left} alerts={alerts} onRepeat={begin} onNext={() => take(true)} onQuit={stop} />
      </div>
    );
  }
  const n = Math.min(amount, available);
  return (
    <div className="kf" data-testid="kanji-flashcard">
      <section className="kf-hero" aria-labelledby="kf-title">
        <div className="mcl-crumbs">
          <ClassBackButton fallback="/" />
          <nav aria-label="Breadcrumb" className="mcl-crumb-list">
            <Link href="/">{t("pageBack.home" as I18nKey)}</Link>
            <span aria-hidden>›</span>
            <strong aria-current="page">Kanji Flashcard</strong>
          </nav>
        </div>
        <div className="lp-wrap kf-intro">
          <div>
            <h1 id="kf-title">
              <span>{T.title[0]}</span> <span>{T.title[1]}</span>
            </h1>
            <p className="kf-lead">{T.lead}</p>
          </div>
          <Deck className="is-cover" under={COVER}>
            <div className="kf-card kf-front" aria-hidden>
              <span lang="ja">川</span>
            </div>
          </Deck>
        </div>
      </section>
      <div className="lp-wrap">
        <section className="kf-set" aria-label={T.settings}>
          <Pick label={T.level} value={level} options={LEVELS.map((v) => [v, `N${v}`])} onPick={(v) => { setLevel(v); saveKanjiLevel(v); setPicked(null); }} id="level" />
          <Pick label={T.source} value={source} options={SOURCES.map((v) => [v, ...T.sources[v]])} onPick={setPicked} id="source" />
          <Pick label={T.amount} value={amount} options={AMOUNTS.map((v) => [v, String(v)])} onPick={(v) => save({ amount: v })} id="amount" />
          <Pick label={T.seconds} value={seconds} options={SECONDS.map((v) => [v, v ? String(v) : T.free])} onPick={(v) => save({ seconds: v })} id="seconds" />
          <button type="button" className="kf-cta" disabled={!n || loading || busy} onClick={() => take(false)} data-testid="flashcard-start">
            {!stat && !overview?.error ? T.loading : loading || busy ? T.loading : fill(T.start, { n })}
          </button>
        </section>
        {overview?.error ? (
          <p className="kf-alert" role="alert">
            {T.failed}{" "}
            <button type="button" className="kf-line" onClick={notifyKanjiChanged}>
              {T.retry}
            </button>
          </p>
        ) : (
          <p className="kf-note" data-testid="flashcard-stock">
            {stat && (available ? fill(T.stock, { level: `N${level}`, total: stat.total, n: available }) : fill(T.none[source], { level: `N${level}` }))} <SourceLink to="kanjidic2" estimate />
          </p>
        )}
        {alerts}
      </div>
      <div className="lp-wrap kf-more">
        <Often />
        <section aria-labelledby="kf-rest">
          <h2 id="kf-rest">{T.rest.title}</h2>
          <p>{T.rest.lead}</p>
          <ol className="kf-steps">
            {T.rest.steps.map(([when, what]) => (
              <li key={when}>
                <b>{when}</b>
                <i aria-hidden />
                <span>{what}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

function Pick<V extends string | number>({ label, value, options, onPick, id }: { label: string; value: V; /** [nilai, tulisan, tulisan pendek untuk ponsel] */ options: [V, string, string?][]; onPick: (v: V) => void; id: string }) {
  return (
    <div className={`kf-pick is-${id}`} role="group" aria-labelledby={`kf-${id}`}>
      <span id={`kf-${id}`}>{label}</span>
      <div>
        {options.map(([v, long, short]) => (
          <button key={v} type="button" aria-pressed={v === value} aria-label={long} onClick={() => onPick(v)} data-testid={`flashcard-${id}-${v}`}>
            {short && short !== long ? (
              <>
                <span className="is-long">{long}</span>
                <span className="is-short">{short}</span>
              </>
            ) : (
              long
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

function Often() {
  const { locale } = useI18n();
  const T = FLASHCARD_TEXT[locale].often;
  const list = useApi("/kanji-library/forgotten?limit=4", forgottenSchema);
  return (
    <section aria-labelledby="kf-often">
      <h2 id="kf-often">{T.title}</h2>
      {list?.data?.length ? (
        <>
          <p>{T.lead}</p>
          <div className="kf-tiles is-four" data-testid="flashcard-often">
            {list.data.map((k) => (
              <Tile key={k.character} k={k} />
            ))}
          </div>
        </>
      ) : (
        <p data-testid="flashcard-often-none">{list?.error ? FLASHCARD_TEXT[locale].failed : list ? T.none : ""}</p>
      )}
    </section>
  );
}

function Tile({ k, answer, newTab }: { k: KanjiCard; answer?: Answer; newTab?: boolean }) {
  const { locale } = useI18n();
  const meaning = meaningOf(k, locale, 1);
  return (
    <Link href={lessonHref(k.character)} className={`kf-tile${answer && !answer.ok ? " is-no" : ""}`} {...(newTab && { target: "_blank", rel: "noopener" })} data-testid="flashcard-tile">
      {answer && <em>{fill(FLASHCARD_TEXT[locale].sec, { n: oneDecimal(answer.seconds, locale) })}</em>}
      <span className="kf-k" lang="ja">
        {k.character}
      </span>
      <span lang="ja">{firstReading(k)}</span>
      <b lang={meaning.lang}>{meaning.text}</b>
      {meaning.ai && <AiBadge />}
    </Link>
  );
}

const oneDecimal = (n: number, locale: string) => n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function Result({ cards, answers, level, left, alerts, onRepeat, onNext, onQuit }: { cards: KanjiFull[]; answers: Answer[]; level: number; left: number; alerts: React.ReactNode; onRepeat: (cards: KanjiFull[]) => void; onNext: () => void; onQuit: () => void }) {
  const { locale } = useI18n();
  const T = FLASHCARD_TEXT[locale];
  const missed = cards.filter((_, i) => !answers[i].ok);
  const [first, second] = missed.length ? T.mix : T.perfect;
  const vars = { a: cards.length - missed.length, b: missed.length };
  const average = answers.reduce((s, a) => s + a.seconds, 0) / answers.length;
  const next = left > 0 && (
    <button type="button" className={missed.length ? "kf-line" : "kf-cta"} onClick={onNext} data-testid="flashcard-next">
      {fill(T.next, { n: left })}
    </button>
  );
  return (
    <div className="kf-play" data-testid="flashcard-result">
      <div className="lp-wrap kf-bar">
        <button type="button" className="kf-line" onClick={onQuit} data-testid="flashcard-quit">
          {T.quit}
        </button>
        <span className="kf-name">{fill(T.deck, { level: `N${level}` })}</span>
        <Dots total={cards.length} answers={answers} now={null} />
        <span className="kf-count">{fill(T.count, { x: cards.length, n: cards.length })}</span>
      </div>
      <div className="lp-wrap kf-result">
        <div>
          <h1>
            <span>{fill(first, vars)}</span> <span>{fill(second, vars)}</span>
          </h1>
          <p className="kf-lead">
            {fill(T.average, { n: oneDecimal(average, locale) })} {missed.length > 0 && T.warm}
          </p>
          {alerts}
          <div className="kf-go">
            {missed.length > 0 && (
              <button type="button" className="kf-cta" onClick={() => onRepeat(missed)} data-testid="flashcard-repeat">
                {fill(T.repeat, { n: missed.length })}
              </button>
            )}
            {next}
            {!missed.length && !next && (
              <button type="button" className="kf-cta" onClick={onQuit} data-testid="flashcard-other">
                {T.other}
              </button>
            )}
          </div>
        </div>
        <div>
          <div className="kf-tiles mnb-scroll">
            {cards.map((k, i) => (
              <Tile key={k.character} k={k} answer={answers[i]} newTab />
            ))}
          </div>
          <p className="kf-note">
            {T.open} <SourceLink to="kanjidic2" newTab />
          </p>
        </div>
      </div>
    </div>
  );
}
