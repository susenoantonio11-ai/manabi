"use client";

/** Pembahasan soal yang salah (docs/129): alasan setiap pilihan langsung terbaca, dengan bantuan membaca yang sama dengan Ruang Belajar. */
import { AiNote, Kotsu } from "@/components/exam/kotsu";
import { useItemNotes } from "@/lib/question-notes";
import { AudioLines, ChevronDown } from "lucide-react";
import { useState } from "react";
import { ClassDictionary, DictionaryIcon } from "@/components/class/class-dictionary";
import { SenseiChat } from "@/components/class/sensei-chat";
import { useClassVoice, type ClassVoice } from "@/components/class/class-voice";
import { CollectZone } from "@/components/collect/collect-provider";
import { fill } from "@/components/course/jlpt-text";
import { CLASS_JA } from "@/components/exam/exam-format";
import type { Loaded } from "@/components/exam/use-exam";
import { QuestionImage } from "@/components/media/question-image";
import { StudyAudio } from "@/components/study-room/study-audio";
import { StudyBreak } from "@/components/study-room/study-break";
import { evidenceOf, spoken, useLines } from "@/components/study-room/study-data";
import { ReadSplit } from "@/components/exam/full-view";
import { FontButton, Ruby, SpeakerIcon, StudyLines, useBoardWords } from "@/components/study-room/study-lines";
import { STUDY_TEXT, type StudyText } from "@/components/study-room/study-text";
import { SIZES, usePrefs, type Prefs } from "@/components/study-room/use-prefs";
import { isPreviewId, previewMisses } from "@/lib/exam-preview";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { SessionItem } from "@/lib/practice-schemas";
import type { PrepAt } from "@/lib/prep-links";
import type { PrepMisses } from "@/lib/prep-schemas";
import { useVoicePace } from "@/lib/sensei-voice";
import type { PrepPageText } from "./page-text";
import { catsOf } from "./prep-data";

const passageOf = (i: SessionItem) => (i.category === "listening" ? (i.transcript_ja ?? i.passage_ja) : i.passage_ja);
const textOf = (i: SessionItem) => [passageOf(i), i.stem_ja].filter(Boolean).join("\n");

type Props = {
  T: PrepPageText;
  at: PrepAt;
  name: string;
  data: Loaded<PrepMisses>;
  /** Siswa sudah menjawab soal di sini. */
  tried: boolean;
  access: boolean;
  busy: string | null;
  onRedo: (id: string) => void;
  onAll: () => void;
  /** Daftar lengkapnya sudah diminta. */
  onAllDone: boolean;
};

export function PrepMissList({ T, at, name, data, tried, access, busy, onRedo, onAll, onAllDone }: Props) {
  const { locale } = useI18n();
  const S = STUDY_TEXT[locale];
  const voice = useClassVoice();
  useVoicePace(at.exam === "jft" ? "jft" : at.level);
  const [prefs, setPrefs] = usePrefs();
  const [opened, setOpened] = useState<string | null | undefined>(undefined);
  const [dict, setDict] = useState<{ open: boolean; word: string }>({ open: false, word: "" });
  // Saat daftar lengkap dimuat, tiga soal pertama tetap terlihat
  const [last, setLast] = useState<PrepMisses | null>(null);
  if (data && data !== last) setLast(data);
  const shown = data ?? (onAllDone ? last : null);
  const waiting = access && data === undefined && !shown;
  const sample = !waiting && data !== null && !tried && !shown?.total;
  const items = sample ? previewMisses(catsOf(at), 3) : (shown?.items ?? []);
  const open = opened === undefined ? (items[0]?.question_id ?? null) : opened;
  const current = items.find((i) => i.question_id === open);
  const text = current ? spoken(textOf(current), null) : "";
  const word = (w: string) => {
    setDict({ open: true, word: w });
    void voice.speak(w);
  };
  return (
    <section className="pp-sec" aria-labelledby="pp-misses" data-testid="prep-misses" data-sample={sample || undefined}>
      <div className="pp-head">
        <h2 id="pp-misses" className="jh-serif">
          {T.missTitle}
        </h2>
        <p role="status">{waiting ? T.loading : data === null ? T.missFailed : sample ? T.missSample : items.length ? T.missBody : T.missNone}</p>
      </div>
      {items.length > 0 && (
        <div className={["rb-book pp-miss", !prefs.furigana && "is-plain", SIZES[prefs.size].cls].filter(Boolean).join(" ")}>
          <div className="rb-tools" role="group" aria-label={S.tools}>
            <button type="button" aria-pressed={prefs.furigana} onClick={() => setPrefs({ furigana: !prefs.furigana })} data-testid="miss-hiragana">
              <span className="rb-switch" aria-hidden />
              {S.hiragana}
            </button>
            <button type="button" aria-pressed={voice.playing !== null} disabled={!voice.canSpeak || !open} onClick={() => (voice.playing !== null ? voice.stop() : void voice.speak(text))} data-testid="miss-listen">
              <SpeakerIcon size={24} />
              {voice.playing !== null ? S.stop : S.listen}
            </button>
            <button type="button" aria-pressed={prefs.translate} onClick={() => setPrefs({ translate: !prefs.translate })} data-testid="miss-translate">
              <span className="rb-switch" aria-hidden />
              {S.translation}
            </button>
            <button type="button" aria-pressed={dict.open} onClick={() => setDict((d) => ({ ...d, open: !d.open }))} data-testid="miss-dict">
              <DictionaryIcon size={22} />
              {S.dictionary}
            </button>
            <FontButton T={S} size={prefs.size} onSize={(size) => setPrefs({ size })} testId="miss-font" />
            {voice.voices.length > 0 && (
              <button type="button" className="rb-lang rb-voice" title={`${S.voice}: ${voice.voice === "female" ? S.female : S.male}`} onClick={() => voice.pickVoice(voice.voice === "female" ? "male" : "female")} data-testid="miss-voice">
                <AudioLines aria-hidden />
                <span lang="ja" translate="no" aria-hidden>
                  {voice.voice === "female" ? "女" : "男"}
                </span>
                <span className="sr-only">
                  {S.voice}: {voice.voice === "female" ? S.female : S.male}
                </span>
              </button>
            )}
          </div>
          {dict.open && (
            <div className="pp-dict" data-testid="miss-dict-panel">
              <ClassDictionary key={dict.word} start={dict.word} boardText={text} voice={voice} source={{ label: name }} />
            </div>
          )}
          <ol className="mnb-scroll">
            {items.map((item, i) => {
              const on = open === item.question_id;
              return (
                <li key={item.question_id}>
                  <button
                    type="button"
                    className="pp-row"
                    aria-expanded={on}
                    onClick={() => {
                      voice.stop();
                      setOpened(on ? null : item.question_id);
                    }}
                    data-testid="miss-row"
                  >
                    <i>{i + 1}</i>
                    <span>
                      <small lang="ja">{shown?.mondai[item.question_id] ?? CLASS_JA[item.category]}</small>
                      <b lang="ja">{item.stem_ja}</b>
                    </span>
                    <ChevronDown aria-hidden />
                  </button>
                  {on && <Miss {...{ T, S, item, voice, prefs, name, busy, onRedo }} onWord={word} />}
                </li>
              );
            })}
          </ol>
          {!sample && !!shown && shown.total > items.length && !(onAllDone && data) && (
            <p className="pp-more">
              <button type="button" className="rb-btn" disabled={onAllDone} onClick={onAll} data-testid="miss-all">
                {fill(T.allMiss, { n: shown.total })}
              </button>
            </p>
          )}
        </div>
      )}
    </section>
  );
}

type MissProps = { T: PrepPageText; S: StudyText; item: SessionItem; voice: ClassVoice; prefs: Prefs; name: string; busy: string | null; onRedo: (id: string) => void; onWord: (w: string) => void };

/** Satu soal yang dibuka. Kunci dan alasannya sudah boleh terlihat karena soalnya sudah dijawab. */
function Miss({ T, S, item: plain, voice, prefs, name, busy, onRedo, onWord }: MissProps) {
  const [more, setMore] = useState<"break" | "ask" | null>(null);
  const item = useItemNotes(plain, prefs.lang);
  const sample = isPreviewId(item.question_id);
  const passage = passageOf(item);
  const { lines, translating, trError } = useLines(item, passage, prefs.lang, prefs.translate);
  const words = useBoardWords(textOf(item), true);
  const evidence = evidenceOf(item, lines.passage);
  const boxName = item.category === "listening" ? S.script : S.passage;
  const shared = { T: S, words, onWord, redSheet: false, reading: null, translate: prefs.translate };
  return (
    <div className="pp-open" data-testid="miss-open">
      <CollectZone source={{ module: item.category === "reading" ? "reading" : "practice", questionId: sample ? undefined : item.question_id, label: name }}>
        <ReadSplit
          zoom
          box={boxName}
          passage={lines.passage.length ? passage : null}
          read={(icon) => (
            <>
              {item.image_asset_id && <QuestionImage assetId={item.image_asset_id} alt="" className="rb-image" />}
              {item.audio_asset_id && <StudyAudio T={S} assetId={item.audio_asset_id} startMs={item.audio_start_ms ?? null} endMs={item.audio_end_ms ?? null} onStart={voice.stop} onListened={() => undefined} />}
              {lines.passage.length > 0 && (
                <div className="rb-script-head">
                  <b>{boxName}</b>
                  {icon}
                </div>
              )}
              {lines.passage.length > 0 && <StudyLines {...shared} small scroll={boxName} lines={lines.passage} evidence={evidence} />}
            </>
          )}
        >
          <StudyLines {...shared} lines={lines.stem} target={item.category === "kanji" || item.category === "vocabulary" ? item.target_text : null} />
          {prefs.translate && (translating || trError) && <p role="status">{translating ? S.translating : trError === "off" ? S.aiOff : S.trFailed}</p>}
          <ol className="pp-options">
            {item.options.map((o, i) => {
              const key = o.id === item.answer?.correct_option_id;
              const mine = o.id === item.answer?.selected_option_id;
              const l = lines.options[i];
              const meaning = prefs.translate && item.category !== "kanji" ? l?.translation : null;
              const why = item.why_options?.[o.id];
              return (
                <li key={o.id} className={key ? "is-key" : mine ? "is-mine" : undefined}>
                  <i>{i + 1}</i>
                  <b lang="ja">{o.text_ja.trim() === String(o.position) ? "（音声）" : <Ruby tokens={l?.tokens ?? [{ s: o.text_ja }]} />}</b>
                  {(key || mine) && <em>{key ? S.key : S.mine}</em>}
                  {(meaning || why) && (
                    <small>
                      {meaning && <span translate="no">{meaning}. </span>}
                      {why}
                    </small>
                  )}
                </li>
              );
            })}
          </ol>
        </ReadSplit>
        {item.explanation ? <p className="pp-why">{item.explanation}</p> : !Object.keys(item.why_options ?? {}).length && <p className="pp-why">{S.noWhy}</p>}
        <Kotsu points={item.why_points} />
        <AiNote lang={item.notes_lang} />
        {item.answer_origin === "ai_suggested" && <p>{S.aiKey}</p>}
      </CollectZone>
      <div className="pp-acts">
        {!sample && (
          <button type="button" className="rb-btn is-red" disabled={busy !== null} onClick={() => onRedo(item.question_id)} data-testid="miss-redo">
            {T.redo}
          </button>
        )}
        <button type="button" className="rb-btn" aria-pressed={more === "break"} onClick={() => setMore(more === "break" ? null : "break")} data-testid="miss-break">
          {T.break}
        </button>
        <button type="button" className="rb-btn" aria-pressed={more === "ask"} onClick={() => setMore(more === "ask" ? null : "ask")} data-testid="miss-ask">
          {T.sensei}
        </button>
      </div>
      {more === "break" && (
        <CollectZone source={{ module: "practice", questionId: sample ? undefined : item.question_id, label: name }}>
          <StudyBreak T={S} item={item} passage={lines.passage} stem={lines.stem} evidence={evidence} redSheet={false} />
        </CollectZone>
      )}
      {more === "ask" && (
        <div className="rb-ask">
          <SenseiChat compact questionId={sample ? undefined : item.question_id} context={`${name}. ${item.stem_ja}`} suggestions={[S.ask1, S.ask2, S.ask3]} />
        </div>
      )}
    </div>
  );
}
