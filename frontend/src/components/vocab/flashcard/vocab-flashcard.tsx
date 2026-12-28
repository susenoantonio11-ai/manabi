"use client";

/**
 * Vocabulary Flashcard (/vocabulary/flashcard, docs/171): kartu cincin kuning dan biru nila untuk mengingat kosakata dengan cepat,
 * artinya dalam bahasa pilihan siswa. Paket, putaran, dan jadwal ulangnya memakai bagian yang sama dengan Kanji Flashcard, dan
 * jawabannya masuk jadwal ulang kosakata yang sama dengan Vocabulary Master Class.
 */
import { Volume2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { z } from "zod";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import { AmountPick, CardBox, Group, lengthOf, LevelTabs, SecondsPick, shortTerm, SourcePick } from "@/components/kanji/flashcard/flashcard-box";
import { Deck, type Answer } from "@/components/kanji/flashcard/flashcard-deck";
import { Alerts, DueRow, EmptyBox, Hero, More, Result, StartRow, TileLink, useDeckName } from "@/components/kanji/flashcard/flashcard-parts";
import { useFlashRun, usePicks, type FlashKind } from "@/components/kanji/flashcard/flashcard-run";
import { FlashTextContext } from "@/components/kanji/flashcard/flashcard-text";
import { Mean, MEANING_LANG_TEXT } from "@/components/kanji/meaning-lang";
import { SourceLink } from "@/components/sources/source-link";
import { VoiceSources } from "@/components/sources/voice-sources";
import { api } from "@/lib/api";
import { cardStatsSchema } from "@/lib/card-schemas";
import { askedLevel } from "@/lib/flashcard-links";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { meaningState, pickMeaningLang, useMeanings } from "@/lib/meanings";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import { emitVocabChanged, flashPackSchema, flashWordSchema, gradeSchema, type FlashWord } from "@/lib/vocab-schemas";
import { readSaved, save as remember, useApi } from "../vocab-class-data";
import { allowSound, lessonHref, Round } from "./vocab-flashcard-deck";
import { VOCAB_FLASHCARD_TEXT, WAYS, type Way } from "./vocab-flashcard-text";
import "@/components/kanji/flashcard/kanji-flashcard.css";
import { useVoicePace } from "@/lib/sensei-voice";
import "./vocab-flashcard.css";

const COVER = [
  { mark: "新聞", color: "#fff3c9" },
  { mark: "仕事", color: "#26325c", ink: "#fff" },
  { mark: "写真", color: "#fff3c9" },
  { mark: "家族", color: "#26325c", ink: "#fff" },
];
const packsSchema = z.array(flashPackSchema);
const wordsSchema = z.array(flashWordSchema);

const VOCAB: FlashKind<FlashWord> = {
  keyOf: (w) => w.key,
  isDue: (w) => w.state === "review",
  srs: (w) => w.srs,
  load: ({ level, source, limit, seen, shuffle, pack }) => {
    const query = new URLSearchParams({ level: String(level), source, limit: String(limit), exclude: seen.map((k) => k.slice(0, 8)).join(","), shuffle: String(shuffle), ...(pack && { pack }) });
    return api(`/vocab/flashcard/study?${query}`, wordsSchema);
  },
  post: (w, grade) => api("/vocab/study/grade", gradeSchema, { method: "POST", body: { ...(w.vocabulary_id ? { vocabulary_id: w.vocabulary_id } : { card_id: w.card_id }), grade } }),
  notify: emitVocabChanged,
};

export function VocabFlashcard() {
  const T = VOCAB_FLASHCARD_TEXT[useI18n().locale];
  return (
    <FlashTextContext value={T}>
      <div className="kf vf" data-testid="vocab-flashcard">
        <Pages />
      </div>
    </FlashTextContext>
  );
}

function Pages() {
  const T = VOCAB_FLASHCARD_TEXT[useI18n().locale];
  useWidePage();
  const [level, setLevel] = useState<number>(() => askedLevel() ?? (Number(readSaved("level")) || 5));
  useVoicePace(level);
  const { amount, seconds, way, save } = usePicks("manabi.vocab.flashcard");
  const loaded = useApi(`/vocab/flashcard/packs?level=${level}`, packsSchema);
  const outside = useApi("/vocab/flashcard/packs?level=0&material=true", packsSchema);
  const often = useApi("/vocab/forgotten?limit=4", wordsSchema);
  const stats = useApi("/cards/stats", cardStatsSchema);
  // Kotaknya menunggu pengingat di atasnya, supaya tombolnya tidak bergeser saat akan ditekan
  const state = stats && (level ? loaded : outside);
  const packs = state?.data ?? undefined;
  const run = useFlashRun(VOCAB, { level, packs, amount, due: stats?.data?.due_vocabulary ?? 0 });
  const { phase, pack, inPack } = run;
  const deck = useDeckName(level, pack);
  const played = run.allDue ? T.due.name : deck;
  const name = `${played}, ${T.ways[way]}`;
  const start = (more: boolean, everyDue?: boolean) => {
    allowSound();
    void run.take(more, everyDue);
  };

  if (phase.at === "round") return <Round key={phase.id} cards={phase.cards} name={name} way={way} seconds={seconds} nextOf={run.nextOf} onGrade={run.onGrade} onDone={run.onDone} onQuit={run.stop} />;
  if (phase.at === "result")
    return (
      <Result run={run} cards={phase.cards} answers={phase.answers} name={played} note={<Sources newTab cards={phase.cards} />} onRepeat={run.begin} onNext={() => start(true)}>
        {(w, answer) => <Tile key={w.key} w={w} answer={answer} newTab />}
      </Result>
    );
  return (
    <>
      <Hero
        page="Vocabulary Flashcard"
        cover={
          <Deck className="is-cover" under={COVER} fullRing>
            <div className="kf-card kf-front" aria-hidden>
              <span lang="ja">音楽</span>
            </div>
          </Deck>
        }
      />
      <div className="lp-wrap">
        <section className="kf-set" aria-label={T.settings}>
          <DueRow run={run} amount={amount} onStart={() => start(false, true)} />
          <LevelTabs level={level} outside={!!outside?.data?.length} onPick={(v) => { setLevel(v); if (v) remember("level", v); run.openPack(null); }} />
          {packs?.length ? (
            <CardBox level={level} packs={packs} pack={pack} onPack={run.openPack}>
              <div className="kf-options">
                <SourcePick items={inPack} value={run.source} onPick={run.pickSource} />
                <WayPick value={way} onPick={(v) => save({ way: v })} />
                <div className="kf-two">
                  <AmountPick value={amount} onPick={(v) => save({ amount: v })} />
                  <SecondsPick value={seconds} onPick={(v) => save({ seconds: v })} />
                </div>
                <LangPick />
                <StartRow run={run} amount={amount} name={deck} onStart={() => start(false)} />
              </div>
            </CardBox>
          ) : (
            <EmptyBox state={state} level={level} onRetry={emitVocabChanged} />
          )}
        </section>
        <p className="kf-note">
          <Sources estimate />
        </p>
        <Alerts run={run} />
      </div>
      <More list={often}>{(w) => <Tile key={w.key} w={w} />}</More>
    </>
  );
}

function Sources({ cards = [], ...link }: { cards?: FlashWord[]; estimate?: boolean; newTab?: boolean }) {
  return (
    <>
      <SourceLink to="jmdict" sentences={cards.map((w) => (w.example?.source === "tatoeba" ? w.example.source_ref : null))} {...link} /> · <VoiceSources newTab={link.newTab} />
    </>
  );
}

function WayPick({ value, onPick }: { value: Way; onPick: (v: Way) => void }) {
  const T = VOCAB_FLASHCARD_TEXT[useI18n().locale];
  const word = <i lang="ja">映画</i>;
  const meaning = <i className="is-meaning">{T.sample}</i>;
  const picture: Record<Way, [ReactNode, ReactNode]> = { ja: [word, meaning], meaning: [meaning, word], listen: [<i key="s"><Volume2 /></i>, meaning] };
  return (
    <Group id="way" label={T.way}>
      {WAYS.map((v) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onPick(v)} data-testid={`flashcard-way-${v}`}>
          <span className="vf-way" aria-hidden>
            {picture[v][0]}
            <svg viewBox="0 0 24 24">
              <path d="M4 12h15M13 6l6 6-6 6" />
            </svg>
            {picture[v][1]}
          </span>
          <span>{T.ways[v]}</span>
        </button>
      ))}
    </Group>
  );
}

function LangPick() {
  const T = MEANING_LANG_TEXT[useI18n().locale];
  const { lang } = useMeanings();
  const state = meaningState(lang);
  return (
    <div>
      <Group id="lang" label={T.label}>
        {TRANSLATE_LANGS.map((l) => (
          <button key={l.code} type="button" lang={l.code} translate="no" aria-pressed={l.code === lang} onClick={() => pickMeaningLang(l.code)} data-testid={`flashcard-lang-${l.code}`}>
            {l.label}
          </button>
        ))}
      </Group>
      {state && (
        <p className="kf-note" role="status">
          {T[state]}
        </p>
      )}
    </div>
  );
}

function Tile({ w, ...link }: { w: FlashWord; answer?: Answer; newTab?: boolean }) {
  return (
    <TileLink href={lessonHref(w)} {...link}>
      <span className="kf-k" lang="ja" style={lengthOf(w.term)}>
        {shortTerm(w.term)}
      </span>
      <span lang="ja">{w.reading === w.term ? "" : w.reading}</span>
      <b>
        <Mean m={useMeanings().word(w, 1)} />
      </b>
    </TileLink>
  );
}
