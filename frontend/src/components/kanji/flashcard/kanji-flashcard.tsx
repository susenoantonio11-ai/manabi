"use client";

/**
 * Kanji Flashcard (/kanji/flashcard), docs/167, desain "Kartu cincin 単語帳" dipilih user 2026-12-27. Halaman khusus untuk mengingat
 * cepat: pilih kartu, tebak, balik, lalu Lupa atau Ingat. Jawabannya mengisi jadwal ulang yang sama dengan kuis kanji.
 */
import Link from "next/link";
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { z } from "zod";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/layout/page-back";
import { SourceLink } from "@/components/sources/source-link";
import { VoiceSources } from "@/components/sources/voice-sources";
import { api } from "@/lib/api";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { kanjiCardSchema, kanjiPackSchema, notifyKanjiChanged, reviewOutSchema, studyListSchema, type KanjiCard, type KanjiFull, type KanjiPack } from "@/lib/kanji-library-schemas";
import { readKanjiLevel, saveKanjiLevel, useApi } from "../kanji-eco-data";
import { useMeanings } from "@/lib/meanings";
import { AiBadge } from "../kanji-bits";
import { MeaningLang } from "../meaning-lang";
import { ALL, AMOUNTS, AmountPick, CardBox, countOf, isDone, kanjiOf, levelName, LevelTabs, PackState, SECONDS, SecondsPick, SourcePick } from "./flashcard-box";
import { Deck, Dots, firstReading, lessonHref, meaningOf, Round, type Answer } from "./flashcard-deck";
import { FLASHCARD_TEXT, type CardSource } from "./flashcard-text";
import { useCardVoice } from "./flashcard-voice";
import "./kanji-flashcard.css";

const SAVED = "manabi.kanji.flashcard";
const COVER = [
  { mark: "土", color: "#c3bdf8" },
  { mark: "語", color: "#9fd0f7" },
  { mark: "校", color: "#ff9e8a" },
  { mark: "電", color: "#a9dcc0" },
];
const packsSchema = z.array(kanjiPackSchema);
const NO_PACKS: KanjiPack[] = [];
const forgottenSchema = z.array(kanjiCardSchema);

const savedSchema = z.object({ amount: z.number().refine((n) => AMOUNTS.includes(n)), seconds: z.number().refine((n) => SECONDS.includes(n)), sound: z.boolean().default(true) });
function readSaved(): z.infer<typeof savedSchema> {
  try {
    return savedSchema.parse(JSON.parse(window.localStorage.getItem(SAVED) ?? ""));
  } catch {
    return { amount: 10, seconds: 5, sound: true };
  }
}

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
  /** null = belum dipilih, jadi paket resmi pertama yang belum selesai. */
  const [chosen, setChosen] = useState<string | null>(null);
  const [picked, setPicked] = useState<CardSource | null>(null);
  const [{ amount, seconds, sound }, setSaved] = useState(readSaved);
  const [phase, setPhase] = useState<Phase>({ at: "start" });
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const loaded = useApi(`/kanji-library/packs?level=${level}`, packsSchema);
  const outside = useApi("/kanji-library/packs?level=0&material=true", packsSchema);
  const { send, settle, resend, unsaved, busy } = useGrades();
  const voice = useCardVoice();
  /** Kanji yang sudah keluar sejak Mulai ditekan, supaya "kartu berikutnya" tidak mengulang yang sama. */
  const seen = useRef("");
  const [seenCount, setSeenCount] = useState(0);
  /** Hari sampai muncul lagi, untuk kanji yang jawabannya baru berubah di halaman ini. null = jadwalnya tetap. */
  const [plan, setPlan] = useState<Record<string, number | null>>({});

  const packs = (level ? loaded : outside)?.data ?? NO_PACKS;
  const current = packs.find((p) => p.name === chosen);
  // Level 0 hanya berisi Paket Materi. Paket Materi yang selesai dilanjutkan ke Paket Materi berikutnya.
  const unfinished = packs.find((p) => p.material === (current?.material ?? !level) && !isDone(p.kanji))?.name;
  // Paket Materi yang baru saja dikosongkan di tab lain kembali ke pilihan awal
  const pack = (chosen === ALL || current ? chosen : null) ?? unfinished ?? (level ? ALL : (packs[0]?.name ?? ALL));
  const inPack = kanjiOf(packs, pack);
  const source: CardSource = picked ?? (countOf(inPack, "due") ? "due" : countOf(inPack, "new") ? "new" : "all");
  const available = countOf(inPack, source);
  const packName = pack === ALL ? T.pack.all : pack;
  const levelText = levelName(level, T.outside);
  const name = pack === ALL ? fill(T.deck, { level: levelText, pack: packName }) : pack;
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

  const save = (x: Partial<{ amount: number; seconds: number; sound: boolean }>) => {
    const next = { amount, seconds, sound, ...x };
    setSaved(next);
    try {
      window.localStorage.setItem(SAVED, JSON.stringify(next));
    } catch {
      /* localStorage diblokir */
    }
  };
  const begin = (cards: KanjiFull[]) => {
    voice.unlock();
    setPhase({ at: "round", cards, id: Date.now() });
  };
  const openPack = (name: string) => {
    setChosen(name);
    setPicked(null);
  };
  const take = async (more: boolean) => {
    voice.unlock();
    if (!more) seen.current = "";
    // Paket dan pilihannya ditahan, supaya tidak pindah sendiri setelah jawabannya mengubah hitungannya
    setChosen(pack);
    setPicked(source);
    setLoading(true);
    setFailed(false);
    const query = new URLSearchParams({ level: String(level), source, limit: String(amount), exclude: seen.current.slice(-600), shuffle: String(source === "all" || source === "bookmark"), ...(pack !== ALL && { pack }) });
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
        <Round key={phase.id} cards={phase.cards} name={name} seconds={seconds} voice={voice} sound={sound} onSound={(v) => save({ sound: v })} nextOf={nextOf} onGrade={onGrade} onDone={onDone} onQuit={stop} />
      </div>
    );
  if (phase.at === "result") {
    // Hitungan "Semua" dan "Favorit" tidak berkurang setelah dijawab, jadi yang sudah keluar dikurangkan
    const left = Math.min(amount, source === "due" || source === "new" ? available : available - seenCount);
    return (
      <div className="kf" data-testid="kanji-flashcard">
        <Result
          {...phase}
          name={name}
          left={busy || loading ? 0 : left}
          progress={
            inPack.length > 0 && (
              <div className="kf-progress" data-testid="flashcard-progress">
                <b>{name}</b>
                <PackState kanji={inPack} />
              </div>
            )
          }
          nextPack={!busy && pack !== ALL && isDone(inPack) && unfinished ? { name: unfinished, open: () => { openPack(unfinished); setPhase({ at: "start" }); } } : null}
          alerts={alerts} onRepeat={begin} onNext={() => take(true)} onQuit={stop} />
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
          <LevelTabs level={level} outside={!!outside?.data?.length} onPick={(v) => { setLevel(v); if (v) saveKanjiLevel(v); setChosen(null); setPicked(null); }} />
          {packs.length ? (
            <CardBox level={level} packs={packs} pack={pack} onPack={openPack}>
              <div className="kf-options">
                <SourcePick kanji={inPack} value={source} onPick={setPicked} />
                <div className="kf-two">
                  <AmountPick value={amount} onPick={(v) => save({ amount: v })} />
                  <SecondsPick value={seconds} onPick={(v) => save({ seconds: v })} />
                </div>
                <MeaningLang />
                <div className="kf-start">
                  <button type="button" className="kf-cta" disabled={!n || loading || busy} onClick={() => take(false)} data-testid="flashcard-start">
                    {loading || busy ? T.loading : fill(T.start, { n })}
                  </button>
                  <p data-testid="flashcard-stock">{fill(available ? T.stock : T.none[source], { pack: pack === ALL ? name : pack, total: inPack.length, n: available })}</p>
                </div>
              </div>
            </CardBox>
          ) : (
            <div className="kf-box is-empty" role="status">
              {!(level ? loaded : outside) ? (
                T.loading
              ) : (level ? loaded : outside)?.error ? (
                <>
                  {T.failed}{" "}
                  <button type="button" className="kf-line" onClick={notifyKanjiChanged}>
                    {T.retry}
                  </button>
                </>
              ) : (
                fill(T.none.all, { pack: levelText })
              )}
            </div>
          )}
        </section>
        <p className="kf-note">
          <SourceLink to="kanjidic2" estimate /> <VoiceSources />
        </p>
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
  const meaning = meaningOf(k, useMeanings(), 1);
  return (
    <Link href={lessonHref(k.character)} className={`kf-tile${answer && !answer.ok ? " is-no" : ""}`} {...(newTab && { target: "_blank", rel: "noopener" })} data-testid="flashcard-tile">
      {answer && <em>{fill(FLASHCARD_TEXT[locale].sec, { n: oneDecimal(answer.seconds, locale) })}</em>}
      <span className="kf-k" lang="ja">
        {k.character}
      </span>
      <span lang="ja">{firstReading(k)}</span>
      <b lang={meaning.lang} translate={meaning.lang === "en" ? undefined : "no"}>
        {meaning.text}
      </b>
      {meaning.ai && <AiBadge />}
    </Link>
  );
}

const oneDecimal = (n: number, locale: string) => n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function Result({ cards, answers, name, left, progress, nextPack, alerts, onRepeat, onNext, onQuit }: { cards: KanjiFull[]; answers: Answer[]; name: string; left: number; progress: ReactNode; /** Paket berikutnya yang belum selesai, kalau paket ini baru saja selesai. */ nextPack: { name: string; open: () => void } | null; alerts: ReactNode; onRepeat: (cards: KanjiFull[]) => void; onNext: () => void; onQuit: () => void }) {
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
        <span className="kf-name">{name}</span>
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
          {progress}
          {alerts}
          <div className="kf-go">
            {missed.length > 0 && (
              <button type="button" className="kf-cta" onClick={() => onRepeat(missed)} data-testid="flashcard-repeat">
                {fill(T.repeat, { n: missed.length })}
              </button>
            )}
            {next}
            {nextPack && (
              <button type="button" className={missed.length || next ? "kf-line" : "kf-cta"} onClick={nextPack.open} data-testid="flashcard-next-pack">
                {fill(T.pack.next, { pack: nextPack.name })}
              </button>
            )}
            {!missed.length && !next && !nextPack && (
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
