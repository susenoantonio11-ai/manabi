"use client";

/**
 * Kanji Flashcard (/kanji/flashcard), docs/167, desain "Kartu cincin 単語帳" dipilih user 2026-12-27. Halaman khusus untuk mengingat
 * cepat: pilih kartu, tebak, balik, lalu Lupa atau Ingat. Jawabannya mengisi jadwal ulang yang sama dengan kuis kanji.
 */
import { useState } from "react";
import { z } from "zod";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import { SourceLink } from "@/components/sources/source-link";
import { VoiceSources } from "@/components/sources/voice-sources";
import { api } from "@/lib/api";
import { cardStatsSchema } from "@/lib/card-schemas";
import { askedLevel } from "@/lib/flashcard-links";
import { kanjiCardSchema, kanjiPackSchema, notifyKanjiChanged, reviewOutSchema, studyListSchema, type KanjiCard, type KanjiFull } from "@/lib/kanji-library-schemas";
import { useMeanings } from "@/lib/meanings";
import { AiBadge } from "../kanji-bits";
import { readKanjiLevel, saveKanjiLevel, useApi } from "../kanji-eco-data";
import { MeaningLang } from "../meaning-lang";
import { AmountPick, CardBox, LevelTabs, SecondsPick, SourcePick } from "./flashcard-box";
import { Deck, firstReading, lessonHref, meaningOf, Round, type Answer } from "./flashcard-deck";
import { Alerts, DueRow, EmptyBox, Hero, More, Result, StartRow, TileLink, useDeckName } from "./flashcard-parts";
import { useFlashRun, usePicks, type FlashKind } from "./flashcard-run";
import { useFlashText } from "./flashcard-text";
import { useCardVoice } from "./flashcard-voice";
import "./kanji-flashcard.css";

const COVER = [
  { mark: "土", color: "#c3bdf8" },
  { mark: "語", color: "#9fd0f7" },
  { mark: "校", color: "#ff9e8a" },
  { mark: "電", color: "#a9dcc0" },
];
const packsSchema = z.array(
  kanjiPackSchema.transform(({ kanji, ...p }) => ({ ...p, items: kanji.map(({ character, ...k }) => ({ ...k, key: character, text: character })) })),
);
const forgottenSchema = z.array(kanjiCardSchema);

const KANJI: FlashKind<KanjiFull> = {
  keyOf: (k) => k.character,
  isDue: (k) => k.status === "review",
  srs: (k) => k.srs,
  load: async ({ level, source, limit, seen, shuffle, pack }) => {
    const query = new URLSearchParams({ level: String(level), source, limit: String(limit), exclude: seen.join(""), shuffle: String(shuffle), ...(pack && { pack }) });
    return (await api(`/kanji-library/study?${query}`, studyListSchema)).items;
  },
  post: (k, grade) => api(`/kanji-library/kanji/${encodeURIComponent(k.character)}/review`, reviewOutSchema, { method: "POST", body: { grade, mode: "flashcard" } }),
  notify: notifyKanjiChanged,
};

export function KanjiFlashcard() {
  const T = useFlashText();
  useWidePage();
  const [level, setLevel] = useState<number>(() => askedLevel() ?? readKanjiLevel(false) ?? 5);
  const { amount, seconds, sound, save } = usePicks("manabi.kanji.flashcard");
  const loaded = useApi(`/kanji-library/packs?level=${level}`, packsSchema);
  const outside = useApi("/kanji-library/packs?level=0&material=true", packsSchema);
  const often = useApi("/kanji-library/forgotten?limit=4", forgottenSchema);
  const stats = useApi("/cards/stats", cardStatsSchema);
  // Kotaknya menunggu pengingat di atasnya, supaya tombolnya tidak bergeser saat akan ditekan
  const state = stats && (level ? loaded : outside);
  const packs = state?.data ?? undefined;
  const run = useFlashRun(KANJI, { level, packs, amount, due: stats?.data?.due_kanji ?? 0 });
  const { phase, pack, inPack } = run;
  const voice = useCardVoice();
  /** Browser hanya mengizinkan suara yang mulai sendiri sesudah tombol ditekan. */
  const take = (more: boolean, everyDue?: boolean) => {
    voice.unlock();
    void run.take(more, everyDue);
  };
  const repeat = (cards: KanjiFull[]) => {
    voice.unlock();
    run.begin(cards);
  };
  const deck = useDeckName(level, pack);
  const name = run.allDue ? T.due.name : deck;

  if (phase.at === "round")
    return (
      <div className="kf" data-testid="kanji-flashcard">
        <Round key={phase.id} cards={phase.cards} name={name} seconds={seconds} voice={voice} sound={sound} onSound={(v) => save({ sound: v })} nextOf={run.nextOf} onGrade={run.onGrade} onDone={run.onDone} onQuit={run.stop} />
      </div>
    );
  if (phase.at === "result")
    return (
      <div className="kf" data-testid="kanji-flashcard">
        <Result run={run} cards={phase.cards} answers={phase.answers} name={name} note={<SourceLink to="kanjidic2" newTab />} onRepeat={repeat} onNext={() => take(true)}>
          {(k, answer) => <Tile key={k.character} k={k} answer={answer} newTab />}
        </Result>
      </div>
    );
  return (
    <div className="kf" data-testid="kanji-flashcard">
      <Hero
        page="Kanji Flashcard"
        cover={
          <Deck className="is-cover" under={COVER}>
            <div className="kf-card kf-front" aria-hidden>
              <span lang="ja">川</span>
            </div>
          </Deck>
        }
      />
      <div className="lp-wrap">
        <section className="kf-set" aria-label={T.settings}>
          <DueRow run={run} amount={amount} onStart={() => take(false, true)} />
          <LevelTabs level={level} outside={!!outside?.data?.length} onPick={(v) => { setLevel(v); if (v) saveKanjiLevel(v); run.openPack(null); }} />
          {packs?.length ? (
            <CardBox level={level} packs={packs} pack={pack} onPack={run.openPack}>
              <div className="kf-options">
                <SourcePick items={inPack} value={run.source} onPick={run.pickSource} />
                <div className="kf-two">
                  <AmountPick value={amount} onPick={(v) => save({ amount: v })} />
                  <SecondsPick value={seconds} onPick={(v) => save({ seconds: v })} />
                </div>
                <MeaningLang />
                <StartRow run={run} amount={amount} name={deck} onStart={() => take(false)} />
              </div>
            </CardBox>
          ) : (
            <EmptyBox state={state} level={level} onRetry={notifyKanjiChanged} />
          )}
        </section>
        <p className="kf-note">
          <SourceLink to="kanjidic2" estimate /> <VoiceSources />
        </p>
        <Alerts run={run} />
      </div>
      <More list={often}>{(k) => <Tile key={k.character} k={k} />}</More>
    </div>
  );
}

function Tile({ k, ...link }: { k: KanjiCard; answer?: Answer; newTab?: boolean }) {
  const meaning = meaningOf(k, useMeanings(), 1);
  return (
    <TileLink href={lessonHref(k.character)} {...link}>
      <span className="kf-k" lang="ja">
        {k.character}
      </span>
      <span lang="ja">{firstReading(k)}</span>
      <b lang={meaning.lang} translate={meaning.lang === "en" ? undefined : "no"}>
        {meaning.text}
      </b>
      {meaning.ai && <AiBadge />}
    </TileLink>
  );
}
