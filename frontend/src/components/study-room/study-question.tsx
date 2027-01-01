"use client";

/**
 * Satu soal di Ruang Belajar beserta bantuannya (docs/127). Dipasang ulang dengan key di setiap soal dan setiap ulangan, jadi
 * petunjuk, naskah, dan terjemahan selalu mulai tertutup. Bantuan sebelum menjawab dicatat server lewat study/*.
 */
import { AiNote, Kotsu } from "@/components/exam/kotsu";
import { useItemNotes } from "@/lib/question-notes";
import { ArrowLeft, ArrowRight, AudioLines, ChevronDown, Ear, Ellipsis, Globe, KeyRound, Languages, MessageCircle, NotebookPen, ScrollText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { DictionaryIcon } from "@/components/class/class-dictionary";
import type { ClassVoice } from "@/components/class/class-voice";
import { CollectZone } from "@/components/collect/collect-provider";
import { fill } from "@/components/course/jlpt-text";
import { CLASS_JA, countOf, PAPERS } from "@/components/exam/exam-format";
import { FullButton, ReadSplit, type FullView } from "@/components/exam/full-view";
import { Pace } from "@/components/exam/room-parts";
import { ROOM_TEXT } from "@/components/exam/room-text";
import { TYPE_JA } from "@/components/landing/exam-room-data";
import { MediaImage } from "@/components/media/audio-player";
import { VoiceSources } from "@/components/sources/voice-sources";
import { sessionApi } from "@/lib/exam-preview";
import { sessionRules, type Aid } from "@/lib/exam-setup";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { sessionSchema, studyHintsSchema, studyScriptSchema, type PracticeSession, type SessionItem, type StudyHints } from "@/lib/practice-schemas";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import { StudyAudio } from "./study-audio";
import { StudyBreak } from "./study-break";
import { coveredWord, evidenceOf, prepOf, sampleRoom, spoken, stateOf, studyOf, useLines, type Line, type Room } from "./study-data";
import { Covered, Ruby, SpeakerIcon, StudyLines, useBoardWords, useKeyWords } from "./study-lines";
import { spotHref, StudyBoard, StudyDesk, StudyMarked, StudyNumbers, type DeskTab, type useMarked } from "./study-side";
import type { StudyText } from "./study-text";
import type { Prefs } from "./use-prefs";

export type Retry = { id: string; picked: string | null; /** Soal sesudahnya di giliran ulang ini. */ queue: string[]; turn: number };

type Props = {
  T: StudyText;
  room: Room;
  s: PracticeSession;
  /** Soal asli dari server. */
  item: SessionItem;
  index: number;
  retry: Retry | null;
  onRetry: (r: Retry) => void;
  bare: boolean;
  name: string;
  /** Nama Jepang kelas atau bagiannya. */
  ja: string;
  label: string;
  view: FullView;
  voice: ClassVoice;
  prefs: Prefs;
  onPrefs: (p: Partial<Prefs>) => void;
  marked: ReturnType<typeof useMarked>;
  onSession: (s: PracticeSession) => void;
  onOpen: (i: number) => void;
  onNext: () => void;
  nextLabel: string;
  onRepeat: () => void;
  onResult: () => void;
};

/** Baris soal diberi nomor sesudah baris bacaan supaya satu penunjuk cukup untuk keduanya. */
const STEM = 1000;
const OPTION = 2000;
const SPEEDS = [0.5, 0.75, 1, 1.25];
const SIZES = ["m", "l"] as const;
/** Milidetik sejak soal dibuka, server menerima paling lama satu jam. */
const since = (t: number) => Math.min(3_600_000, Math.max(0, Date.now() - t));
/** Nama pembicara tidak dibacakan. */
const noSpeaker = (x: string) => x.replace(/^[「『　\s]*[^：:。、]{1,8}[：:]\s*/, "");

function Switch({ on, label, onClick, id, extra }: { on: boolean; label: string; onClick: () => void; id: string; extra?: boolean }) {
  return (
    <button type="button" className={extra ? "is-extra" : undefined} aria-pressed={on} onClick={onClick} data-testid={`study-${id}`}>
      <span className="rb-switch" aria-hidden />
      {label}
    </button>
  );
}

// Dengar dulu, Kata kunci, Naskah, Arti: lambang saja di samping ikon bahasa (user 2026-12-30 19:15 WIB)
const LADDER_ICONS = [Ear, KeyRound, ScrollText, Languages];

export function StudyQuestion(p: Props) {
  const { T, room, s, item: original, index, retry, bare, voice, prefs, onPrefs, view, onSession } = p;
  const { locale } = useI18n();
  const id = original.question_id;
  const base = `/practice/sessions/${s.id}`;
  const listening = original.category === "listening";
  const plain: SessionItem = !retry
    ? original
    : retry.picked
      ? { ...original, revealed: true, answer: { selected_option_id: retry.picked, is_correct: retry.picked === original.answer?.correct_option_id, correct_option_id: original.answer?.correct_option_id ?? null } }
      : { ...original, revealed: false, answer: null, passage_ja: listening ? null : original.passage_ja, transcript_ja: null, grammar_id: null, grammar_ja: null, explanation: null, translation_id: null, why_options: undefined };
  const item = useItemNotes(plain, prefs.lang);
  const revealed = item.revealed;
  const closed = bare && !revealed;
  // Bantuan yang dipilih di menu Atur ujianmu. Sesi biasa memakai semuanya (docs/130)
  const rules = sessionRules(s);
  const allow = (x: Aid) => !rules || rules.aids.includes(x);

  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<boolean | null>(null);
  const [hints, setHints] = useState<StudyHints | null>(null);
  const [heard, setHeard] = useState(0);
  const [started, setStarted] = useState(false);
  const [ladder, setLadder] = useState(0);
  const [script, setScript] = useState<{ text: string | null } | null>(null);
  const [line, setLine] = useState<number | null>(null);
  const [desk, setDesk] = useState<{ tab: DeskTab; open: boolean; word: string }>({ tab: "dict", open: false, word: "" });
  const [more, setMore] = useState(false);
  const helped = useRef(false);
  const helping = useRef<Promise<unknown>>(Promise.resolve());
  const run = useRef(0);
  const book = useRef<HTMLElement>(null);
  const [opened] = useState(() => Date.now());

  // Soal baru mulai dari atas bukunya, juga saat tombolnya ditekan dari bawah halaman yang panjang
  useEffect(() => {
    const el = book.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
  }, []);
  const { stop } = voice;
  useEffect(() => () => stop(), [stop]);

  /** Bantuan sebelum menjawab dicatat sekali per soal. Sesudah dijawab bantuan tidak dihitung lagi. */
  const help = () => {
    if (revealed || helped.current) return;
    helped.current = true;
    if (retry || studyOf(s)[id]?.help) return;
    helping.current = sessionApi(`${base}/study/help`, sessionSchema, { method: "POST", body: { question_id: id } })
      .then(onSession)
      .catch(() => {
        helped.current = false;
      });
  };

  // Terjemahan hanya lewat satu lambang di samping Naskah: di soal mendengar lambang Arti, di kelas lain lambang yang sama
  const translate = !closed && allow("translation") && (listening ? ladder === 3 : (shown ?? (revealed && prefs.translate)));
  // Naskah audio hanya tampil saat lambang Naskah atau Arti ditekan, juga sesudah soalnya dijawab
  const spokenText = revealed ? (item.transcript_ja ?? item.passage_ja ?? null) : (script?.text ?? null);
  const text = listening ? (ladder >= 2 && (revealed || heard >= 2) ? spokenText : null) : item.passage_ja;
  const { lines, translating, trError } = useLines(item, text, prefs.lang, translate || (!closed && ladder === 3));
  const covered = revealed ? null : coveredWord(item);
  const target = item.category === "kanji" || item.category === "vocabulary" ? item.target_text : null;
  const full = [item.passage_ja && !listening ? item.passage_ja : text, item.stem_ja].filter(Boolean).join("\n");
  const boardText = covered ? full.replaceAll(covered, "　") : full;
  const words = useBoardWords(boardText, !closed && allow("dictionary"));
  const keys = useKeyWords(listening && ladder === 1 ? spokenText : null, locale);
  const evidence = evidenceOf(item, lines.passage);

  // ---------------------------------------------------------------- suara

  const quiet = () => {
    run.current += 1;
    voice.stop();
    setLine(null);
  };
  const read = async (list: { at: number; ja: string }[]) => {
    book.current?.querySelectorAll("audio").forEach((a) => a.pause());
    quiet();
    const mine = run.current;
    for (const x of list) {
      if (run.current !== mine) return;
      setLine(x.at);
      await voice.speak(noSpeaker(spoken(x.ja, covered)), "ja-JP", prefs.speed);
    }
    if (run.current === mine) setLine(null);
  };
  const numbered = (list: Line[], from: number) => list.map((x, i) => ({ at: from + i, ja: x.ja }));
  const readAll = () => void read([...(listening ? [] : numbered(lines.passage, 0)), ...numbered(lines.stem, STEM), ...(covered || listening ? [] : numbered(lines.options, OPTION))]);

  // ---------------------------------------------------------------- bantuan

  const openDesk = (tab: DeskTab, word = "") => {
    setMore(false);
    setDesk((d) => ({ tab, open: true, word: word || d.word }));
  };
  /** Alat di balik "Lainnya" menutup daftarnya lagi, supaya soalnya tidak tertutup di ponsel. */
  const fromMore = (change: Partial<Prefs>) => {
    setMore(false);
    onPrefs(change);
  };
  const toggleDesk = (tab: DeskTab) => (desk.open && desk.tab === tab ? setDesk({ ...desk, open: false }) : openDesk(tab));
  const pickWord = (w: string) => {
    help();
    openDesk("dict", w);
    void voice.speak(w);
  };
  const hint = async () => {
    setBusy(true);
    try {
      helped.current = true;
      setHints(await sessionApi(`${base}/study/hint`, studyHintsSchema, { method: "POST", body: { question_id: id, step: Math.min(3, (hints?.hints.length ?? 0) + 1), lang: prefs.lang } }));
    } catch {
      toast.error(T.hintFailed);
    } finally {
      setBusy(false);
    }
  };
  /** Kata kunci terbuka begitu audionya diputar (dan terbuka sendiri saat selesai satu kali), Naskah dan Arti sesudah dua kali. Sesudah dijawab semuanya terbuka. */
  const locked = (n: number) => !revealed && (n === 1 ? !started && heard < 1 : n === 3 ? !allow("translation") && heard < 2 : heard < Math.min(n, 2));
  /** Naskah baru boleh tampil sesudah dua kali dengar atau sesudah dijawab. Arti sebelum itu hanya menerjemahkan pertanyaan dan pilihannya. */
  const scriptOpen = revealed || heard >= 2;
  const climb = async (n: number) => {
    setLadder(n);
    if (n === 3 && !revealed) help();
    if (n === 0 || script || revealed || (n >= 2 && !scriptOpen)) return;
    await fetchScript();
  };
  const fetchScript = async () => {
    helped.current = true;
    try {
      setScript(await sessionApi(`${base}/study/script`, studyScriptSchema, { method: "POST", body: { question_id: id } }));
    } catch {
      setScript({ text: null });
    }
  };

  const choose = async (option: string) => {
    if (busy || revealed) return;
    setBusy(true);
    quiet();
    try {
      await helping.current;
      const [path, body] = retry ? ["study/retry", { question_id: id, option_id: option, helped: helped.current }] : ["answers", { question_id: id, option_id: option, time_spent_ms: since(opened), ...(listening && heard > 0 && { heard: Math.min(heard, 99) }) }];
      onSession(await sessionApi(`${base}/${path}`, sessionSchema, { method: "POST", body }));
      if (retry) p.onRetry({ ...retry, picked: option });
      setDesk((d) => ({ ...d, open: false }));
    } catch {
      toast.error(T.answerFailed);
    } finally {
      setBusy(false);
    }
  };
  const flag = async () => {
    try {
      onSession(await sessionApi(`${base}/mark`, sessionSchema, { method: "POST", body: { question_id: id, marked: !original.marked } }));
    } catch {
      toast.error(T.answerFailed);
    }
  };

  // ---------------------------------------------------------------- tampilan

  const named = prepOf(s)?.mondai[id];
  const kind = (named && named !== "その他" && named) || (item.question_type && TYPE_JA[item.question_type]) || CLASS_JA[item.category];
  const paper = room.exam === "jlpt" ? PAPERS[room.level].find((x) => x.cats.includes(item.category)) : null;
  // JFT-Basic: 60 menit untuk sekitar 50 soal
  const pace = listening ? null : paper ? Math.round((paper.minutes * 60) / countOf(paper)) : 72;
  const state = revealed ? stateOf(s, original) : null;
  const reading = (from: number) => (line !== null && line >= from && line < from + STEM ? line - from : null);
  const shared = { T, words: closed ? null : words, onWord: pickWord, redSheet: prefs.red && !closed };
  const outcome = !item.answer?.is_correct ? [T.wrong, T.wrongNote] : state === "alone" ? [T.rightAlone, T.rightAloneNote] : retry || !original.answer?.is_correct ? [T.rightAgain, T.rightAgainNote] : [T.rightHelped, T.rightHelpedNote];

  return (
    <div className="rb-grid" data-testid="study-question" data-question={id} data-closed={closed || undefined}>
      <div className="rb-main">
        <section ref={book} className={closed ? "rb-book is-bare" : "rb-book"} aria-label={fill(T.questionN, { n: index + 1, m: s.items.length })}>
          <header>
            <h2 lang="ja">{kind}</h2>
            <p data-testid="study-count">
              <span className="rb-long">{fill(T.questionN, { n: index + 1, m: s.items.length })}</span>
              <span className="rb-short" aria-hidden>
                {index + 1} / {s.items.length}
              </span>
            </p>
            <FullButton view={view} className="rb-btn is-full" />
          </header>

          {!closed && (
            <div className={more ? "rb-tools is-more" : "rb-tools"} role="group" aria-label={T.tools} data-testid="study-tools">
              {allow("furigana") && <Switch id="hiragana" on={prefs.furigana} label={T.hiragana} onClick={() => onPrefs({ furigana: !prefs.furigana })} />}
              {allow("reader") && (
                <button type="button" aria-pressed={line !== null} disabled={!voice.canSpeak} onClick={() => (line !== null ? quiet() : readAll())} data-testid="study-listen">
                  <SpeakerIcon size={24} />
                  {line !== null ? T.stop : T.listen}
                </button>
              )}
              {allow("dictionary") && <button
                type="button"
                aria-pressed={desk.open && desk.tab === "dict"}
                onClick={() => {
                  help();
                  toggleDesk("dict");
                }}
                data-testid="study-dict"
              >
                <DictionaryIcon size={22} />
                {T.dictionary}
              </button>}
              <button type="button" className="is-more-key" aria-expanded={more} aria-pressed={more} onClick={() => setMore(!more)} data-testid="study-more">
                <Ellipsis aria-hidden />
                {T.more}
              </button>
              <Switch extra id="red" on={prefs.red} label={T.redSheet} onClick={() => fromMore({ red: !prefs.red })} />
              <button type="button" className="is-extra" aria-pressed={prefs.size === "l"} onClick={() => fromMore({ size: SIZES[prefs.size === "m" ? 1 : 0] })} data-testid="study-font">
                <b className="rb-aa" lang="ja" aria-hidden>
                  あ<small>あ</small>
                </b>
                {T.font}
              </button>
              <button type="button" className="is-extra is-phone" onClick={() => openDesk("ask")} data-testid="study-ask">
                <MessageCircle aria-hidden />
                {T.ask}
              </button>
              <button type="button" className="is-extra is-phone" onClick={() => openDesk("notes")} data-testid="study-notes">
                <NotebookPen aria-hidden />
                {T.notes}
              </button>
              <div className="rb-set">
                {voice.voices.length > 0 && (
                  <button type="button" className="rb-lang rb-voice" title={`${T.voice}: ${voice.voice === "female" ? T.female : T.male}`} onClick={() => voice.pickVoice(voice.voice === "female" ? "male" : "female")} data-testid="study-voice">
                    <AudioLines aria-hidden />
                    <span lang="ja" translate="no" aria-hidden>
                      {voice.voice === "female" ? "女" : "男"}
                    </span>
                    <span className="sr-only">
                      {T.voice}: {voice.voice === "female" ? T.female : T.male}
                    </span>
                  </button>
                )}
                <label>
                  {T.speed}
                  <select value={prefs.speed} onChange={(e) => onPrefs({ speed: Number(e.target.value) })}>
                    {SPEEDS.map((x) => (
                      <option key={x} value={x}>
                        {x.toLocaleString(locale === "id" ? "id-ID" : "en")}x
                      </option>
                    ))}
                  </select>
                </label>
                <label className="rb-lang" title={T.translateTo}>
                  <Globe aria-hidden />
                  <span translate="no">{prefs.lang.toUpperCase()}</span>
                  <ChevronDown aria-hidden />
                  <select translate="no" aria-label={T.translateTo} value={prefs.lang} onChange={(e) => onPrefs({ lang: e.target.value })} data-testid="study-lang">
                    {TRANSLATE_LANGS.map((x) => (
                      <option key={x.code} value={x.code}>
                        {x.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {!listening && allow("translation") && (
                <div className="rb-ladder" role="group" aria-label={T.translation}>
                  <button
                    type="button"
                    aria-pressed={translate}
                    title={T.translation}
                    onClick={() => {
                      if (!translate) help();
                      setShown(!translate);
                      onPrefs({ translate: !translate });
                    }}
                    data-testid="study-translate"
                  >
                    <Languages aria-hidden />
                    <span className="sr-only">{T.translation}</span>
                  </button>
                </div>
              )}
              {listening && (
                <div className="rb-ladder" role="group" aria-label={T.ladder} data-testid="study-ladder">
                  {T.ladderSteps.map(([name, note], n) => {
                    const Icon = LADDER_ICONS[n];
                    return (
                      <button key={name} type="button" aria-pressed={ladder === n} aria-disabled={locked(n) || undefined} title={`${name} ${note}`} onClick={() => (locked(n) ? toast(T.ladderWait[Math.min(n, 2) - 1]) : void climb(n))} data-testid={`ladder-${n}`}>
                        <Icon aria-hidden />
                        <span className="sr-only">
                          {name} {note}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {closed && pace && <Pace T={ROOM_TEXT[locale]} seconds={pace} />}

          <CollectZone className="rb-body" source={{ module: item.category === "reading" ? "reading" : "practice", questionId: sampleRoom(s) ? undefined : id, label: p.label }}>
            <ReadSplit
              zoom
              passage={text}
              read={
                <>
                  {item.prompt_ja && (
                    <p className="rb-prompt" lang="ja">
                      {item.prompt_ja}
                    </p>
                  )}
                  {item.image_asset_id && <MediaImage assetId={item.image_asset_id} alt="" className="rb-image" />}
                  {listening && !item.audio_asset_id && <p role="alert">{T.audioFailed}</p>}
                  {item.audio_asset_id && <StudyAudio T={T} assetId={item.audio_asset_id} startMs={item.audio_start_ms ?? null} endMs={item.audio_end_ms ?? null} onStart={() => {
                        quiet();
                        setStarted(true);
                      }}
                      onListened={() => {
                        setHeard((n) => n + 1);
                        if (!revealed && heard === 0 && ladder === 0) void climb(1);
                        if (!revealed && heard === 1 && ladder === 3 && !script) void fetchScript();
                      }} />}
                  {ladder > 0 && (revealed ? listening && !spokenText : script && !script.text) && <p>{T.noScript}</p>}
                  {ladder === 1 && keys && (
                    <ul className="rb-keys" data-testid="study-keywords">
                      {keys.length ? (
                        keys.map((k) => (
                          <li key={k.word}>
                            <b className="rb-jp" lang="ja">
                              {k.word}
                            </b>
                            <Covered on={prefs.red} T={T}>
                              {k.meaning}
                            </Covered>
                          </li>
                        ))
                      ) : (
                        <li>{T.noWords}</li>
                      )}
                    </ul>
                  )}
                  {text && (
                    <StudyLines {...shared} small lines={lines.passage} reading={reading(0)} onSpeak={closed || !allow("reader") || !voice.canSpeak ? undefined : (i) => void read([{ at: i, ja: lines.passage[i].ja }])} translate={translate || ladder === 3} evidence={evidence} />
                  )}
                </>
              }
            >
              {lines.stem.length > 0 && (
                <StudyLines {...shared} lines={lines.stem} target={target} cover={!!covered} reading={reading(STEM)} onSpeak={closed || !allow("reader") || !voice.canSpeak ? undefined : (i) => void read([{ at: STEM + i, ja: lines.stem[i].ja }])} translate={translate} />
              )}
              {translate && translating && <p role="status">{T.translating}</p>}
              {translate && trError && <p role="alert">{trError === "off" ? T.aiOff : T.trFailed}</p>}
              <div className="rb-options" role="group" aria-label={T.how}>
                {item.options.map((o, i) => {
                  const mine = item.answer?.selected_option_id === o.id;
                  const key = revealed && item.answer?.correct_option_id === o.id;
                  const out = !revealed && hints?.hints.some((h) => h.option_id === o.id);
                  // Pilihan 聴解 yang hanya diucapkan ditulis nomornya saja
                  const bareNumber = o.text_ja.trim() === String(o.position);
                  const l = lines.options[i];
                  const why = revealed ? item.why_options?.[o.id] : null;
                  const meaning = translate && item.category !== "kanji" && !bareNumber ? l?.translation : null;
                  return (
                    <button key={o.id} type="button" className={[key && "is-key", mine && !key && revealed && "is-mine", out && "is-out", line === OPTION + i && "is-reading"].filter(Boolean).join(" ") || undefined} disabled={busy} aria-disabled={revealed || out || undefined} onClick={() => !out && void choose(o.id)} data-testid={`study-option-${i + 1}`}>
                      <i>{i + 1}</i>
                      <b lang="ja">{bareNumber ? "（音声）" : item.category === "kanji" && !revealed ? o.text_ja : <Ruby tokens={l?.tokens ?? [{ s: o.text_ja }]} />}</b>
                      {(key || (mine && revealed)) && <em>{key ? T.key : T.mine}</em>}
                      {(meaning || why) && (
                        <small>
                          {meaning && <span translate="no">{meaning}. </span>}
                          {why}
                        </small>
                      )}
                    </button>
                  );
                })}
              </div>
              {!closed && !revealed && (
                <div className="rb-hint" data-testid="study-hint">
                  <div>
                    <b>{fill(T.hintN, { n: hints?.hints.length ?? 0, m: hints?.total ?? 3 })}</b>
                    <button type="button" className="rb-btn is-yellow" disabled={busy || (!!hints && hints.hints.length >= hints.total)} onClick={() => void hint()} data-testid="study-hint-next">
                      {!hints ? T.hintGive : hints.hints.length >= hints.total ? T.hintAll : T.hintNext}
                    </button>
                  </div>
                  {hints && (
                    <ol aria-live="polite">
                      {hints.hints.map((h, i) => (
                        <li key={i}>
                          <b>{i + 1}</b>
                          <span>{h.kind === "look" ? T.look[item.category] : h.kind === "strike" ? fill(T.strike, { n: item.options.findIndex((o) => o.id === h.option_id) + 1 }) : (
                            <>
                              <b lang="ja">コツ</b> {h.text}
                            </>
                          )}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}
              {revealed && (
                <>
                  <div className={item.answer?.is_correct ? "rb-result" : "rb-result is-wrong"} role="status" data-testid="study-outcome" data-state={state ?? undefined}>
                    <p>
                      <b>{outcome[0]}</b>
                      {outcome[1]}
                    </p>
                    <button type="button" className="rb-btn" onClick={() => p.onRetry({ id, picked: null, queue: retry?.queue ?? [], turn: (retry?.turn ?? 0) + 1 })} data-testid="study-redo">
                      {T.redo}
                    </button>
                  </div>
                  {item.answer_origin === "ai_suggested" && <p>{T.aiKey}</p>}
                  {evidence.length > 0 && <p>{T.evidence}</p>}
                  {item.explanation ? (
                    <div className="rb-explain">
                      <h3>{T.explain}</h3>
                      <p>{item.explanation}</p>
                    </div>
                  ) : (
                    !Object.keys(item.why_options ?? {}).length && <p>{T.noWhy}</p>
                  )}
                  <Kotsu points={item.why_points} />
                  <AiNote lang={item.notes_lang} />
                </>
              )}
            </ReadSplit>
          </CollectZone>

          {revealed && (
            <CollectZone source={{ module: "practice", questionId: sampleRoom(s) ? undefined : id, label: p.label }}>
              <StudyBreak T={T} item={item} passage={lines.passage} stem={lines.stem} evidence={evidence} redSheet={prefs.red} />
            </CollectZone>
          )}

          <footer>
            <button type="button" className="rb-btn" disabled={index === 0 || !!retry} onClick={() => p.onOpen(index - 1)} data-testid="study-prev">
              <ArrowLeft aria-hidden /> <span>{T.prev}</span>
            </button>
            <button type="button" className={original.marked ? "rb-btn is-yellow" : "rb-btn"} aria-pressed={original.marked} onClick={() => void flag()} data-testid="study-flag">
              {original.marked ? T.flagged : T.flag}
            </button>
            <button type="button" className="rb-btn is-red" onClick={p.onNext} data-testid="study-next">
              <span>{p.nextLabel}</span> <ArrowRight aria-hidden />
            </button>
          </footer>
        </section>
        {!closed && <StudyMarked T={T} marked={p.marked} redSheet={prefs.red} voice={voice} />}
        <p className="rb-foot">
          <VoiceSources machine newTab />
        </p>
      </div>

      <aside className="rb-side">
        <StudyNumbers T={T} s={s} current={id} onOpen={p.onOpen} onRepeat={p.onRepeat} onResult={p.onResult} />
        {closed ? (
          <section className="rb-closed" data-testid="study-closed">
            <h2 className="jh-serif">{T.closedTitle}</h2>
            <p>{T.closedText}</p>
          </section>
        ) : (
          <>
            <StudyDesk T={T} {...desk} onTab={(tab) => setDesk({ ...desk, tab })} onClose={() => setDesk((d) => ({ ...d, open: false }))} item={item} sample={sampleRoom(s)} boardText={boardText} label={p.label} href={spotHref(room, s.id, id)} voice={voice} onHelp={help} />
            <StudyBoard T={T} room={room} sid={s.id} item={item} name={p.name} ja={p.ja} />
          </>
        )}
      </aside>
    </div>
  );
}
