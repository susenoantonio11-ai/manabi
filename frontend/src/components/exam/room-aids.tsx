"use client";

/**
 * Aturan dari menu Atur ujianmu di dalam ruang ujian (docs/130): bantuan membaca yang dipilih, membuka jawaban per bagian, dan
 * tanda "dengan bantuan" di hasilnya. Sesi tanpa aturan tidak menampilkan apa pun dari sini.
 */
import { BookOpenCheck, Languages } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DictionaryIcon, ClassDictionary } from "@/components/class/class-dictionary";
import { useClassVoice } from "@/components/class/class-voice";
import { fill } from "@/components/course/jlpt-text";
import { coveredWord, spoken, useLines } from "@/components/study-room/study-data";
import { SpeakerIcon } from "@/components/study-room/study-lines";
import { usePrefs } from "@/components/study-room/use-prefs";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { isPreviewId } from "@/lib/exam-preview";
import { partOfItem, sessionRules, type SessionRules } from "@/lib/exam-setup";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import { SETUP_TEXT } from "./setup/setup-text";
import "@/components/class/classroom.css";
import { useVoicePace } from "@/lib/sensei-voice";

/** Furigana boleh dipakai di sesi ini. Sesi tanpa aturan tetap punya tombolnya. */
export const furiganaAllowed = (s: PracticeSession) => sessionRules(s)?.aids.includes("furigana") ?? true;

/** Terjemahan, kamus, dan pembaca suara untuk satu soal. Pasang dengan key soal supaya mulai tertutup lagi. */
export function RoomAids({ s, item }: { s: PracticeSession; item: SessionItem }) {
  const aids = sessionRules(s)?.aids.filter((x) => x !== "furigana") ?? [];
  return aids.length ? <Aids key={item.question_id} s={s} item={item} aids={aids} /> : null;
}

function Aids({ s, item, aids }: { s: PracticeSession; item: SessionItem; aids: SessionRules["aids"] }) {
  const { locale } = useI18n();
  const T = SETUP_TEXT[locale];
  const [prefs, setPrefs] = usePrefs();
  const [translate, setTranslate] = useState(false);
  const [dict, setDict] = useState(false);
  const [reading, setReading] = useState(false);
  const voice = useClassVoice();
  const jft = s.config.source === "jft" || sessionRules(s)?.kind === "jft";
  useVoicePace(jft ? "jft" : Number(s.config.level) || null);
  const run = useRef(0);
  const { stop } = voice;
  useEffect(() => () => stop(), [stop]);
  const listening = item.category === "listening";
  // Naskah audio dan bacaan kata yang diuji tetap rahasia sampai jawabannya dibuka
  const passage = listening && !item.revealed ? null : item.passage_ja;
  const covered = item.revealed ? null : coveredWord(item);
  const { lines, translating, trError } = useLines(item, passage, prefs.lang, translate);
  const text = [passage, item.stem_ja].filter(Boolean).join("\n");
  const bare = item.options.every((o) => o.text_ja.trim() === String(o.position));

  const read = async () => {
    const mine = ++run.current;
    voice.stop();
    if (reading) return setReading(false);
    setReading(true);
    const list = [...lines.passage, ...lines.stem, ...(covered || listening ? [] : lines.options)];
    for (const x of list) {
      if (run.current !== mine) return;
      await voice.speak(spoken(x.ja, covered), "ja-JP", prefs.speed);
    }
    if (run.current === mine) setReading(false);
  };

  return (
    <div className="rx-aids" data-testid="room-aids">
      <div role="group" aria-label={T.aids}>
        {aids.includes("translation") && (
          <button type="button" className="rx-btn" aria-pressed={translate} onClick={() => setTranslate(!translate)} data-testid="aid-translation">
            <Languages aria-hidden /> {T.aid.translation}
          </button>
        )}
        {aids.includes("dictionary") && (
          <button type="button" className="rx-btn" aria-pressed={dict} onClick={() => setDict(true)} data-testid="aid-dictionary">
            <DictionaryIcon size={20} /> {T.aid.dictionary}
          </button>
        )}
        {aids.includes("reader") && (
          <button type="button" className="rx-btn" aria-pressed={reading} disabled={!voice.canSpeak} onClick={() => void read()} data-testid="aid-reader">
            <SpeakerIcon /> {reading ? T.stop : T.listen}
          </button>
        )}
      </div>
      {translate && (
        <div className="rx-aid-tr" data-testid="aid-lines">
          <label>
            {T.toLang}
            <select translate="no" value={prefs.lang} onChange={(e) => setPrefs({ lang: e.target.value })}>
              {TRANSLATE_LANGS.map((x) => (
                <option key={x.code} value={x.code}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          {translating && <p role="status">{T.translating}</p>}
          {trError && <p role="alert">{trError === "off" ? T.trOff : T.trFailed}</p>}
          {!translating && !trError && (
            <ol>
              {[...lines.passage, ...lines.stem, ...(item.category === "kanji" || bare ? [] : lines.options)].map((x, i) => (
                <li key={i}>
                  <span lang="ja">{x.ja}</span>
                  {x.translation && <span translate="no">{x.translation}</span>}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      <Sheet open={dict} onOpenChange={setDict}>
        <SheetContent className="nx-panel overflow-y-auto" aria-describedby={undefined}>
          <SheetHeader>
            <SheetTitle>{T.aid.dictionary}</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-6">
            <ClassDictionary boardText={covered ? text.replaceAll(covered, "　") : text} voice={voice} source={{ questionId: isPreviewId(s.id) ? undefined : item.question_id, label: s.title }} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** Tombol membuka jawaban satu bagian. Simulasi JLPT membukanya sendiri saat kertasnya ditutup. */
export function OpenPart({ s, item, busy, onOpen }: { s: PracticeSession; item: SessionItem; busy: boolean; onOpen: (key: string) => void }) {
  const { locale } = useI18n();
  const T = SETUP_TEXT[locale];
  const [ask, setAsk] = useState(false);
  const rules = sessionRules(s);
  const part = rules?.reveal === "part" && !s.timer ? partOfItem(rules, item) : null;
  if (!part || rules!.opened.includes(part.key)) return null;
  const parts = <span lang="ja">{part.ja}</span>;
  const [before, after] = T.openPart.split("{x}");
  return (
    <>
      <button type="button" className="rx-btn is-wide" disabled={busy} onClick={() => setAsk(true)} data-testid="open-part">
        <BookOpenCheck aria-hidden />
        <span>
          {before}
          {parts}
          {after}
        </span>
      </button>
      <Dialog open={ask} onOpenChange={setAsk}>
        <DialogContent className="rx rx-ask" showCloseButton={false}>
          <DialogTitle className="jh-serif">{fill(T.openPart, { x: part.ja })}</DialogTitle>
          <div className="rx-ask-in">
            <DialogDescription>{T.openPartAsk}</DialogDescription>
          </div>
          <footer>
            <DialogClose className="rx-btn">{T.cancel}</DialogClose>
            <button
              type="button"
              className="rx-btn is-red"
              onClick={() => {
                setAsk(false);
                onOpen(part.key);
              }}
              data-testid="open-part-go"
            >
              {T.openPartGo}
            </button>
          </footer>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Tanda di hasil: dikerjakan dengan bantuan apa saja. */
export function AidedNote({ s }: { s: PracticeSession }) {
  const { locale } = useI18n();
  const T = SETUP_TEXT[locale];
  const aids = sessionRules(s)?.aids ?? [];
  if (!aids.length) return null;
  return (
    <p className="rx-aided" data-testid="aided-note">
      <b>{T.aided}</b> {fill(T.aidedNote, { x: aids.map((x) => T.aid[x]).join(", ") })}
    </p>
  );
}
