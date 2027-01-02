"use client";

/**
 * Papan Percakapan Interaktif di Smartboard Choukai (docs/116), pasangan papan Kanji dan Kosakata: 聞く (dengar tiga kali dan
 * tandai kalimat yang tertangkap), 答える, 読む, まねる. Catatannya di perangkat (choukai-log.ts). Suara hanya saat ditekan.
 */
import { useState } from "react";
import { ArrowRight, Check, Ear, Mic, Repeat2, ScrollText, SquareCheck } from "lucide-react";
import { VoiceSources } from "@/components/sources/voice-sources";
import { fill } from "@/components/course/jlpt-text";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { PlayError, PlayTalk, Shadow, SlowButton, TalkLines } from "./choukai-exercises";
import { PASSES } from "./choukai-log";
import { TALK_IDS, TALKS, type Talk, type TalkId } from "./choukai-master-data";
import { CHOUKAI_MASTER_TEXT, type ChoukaiMasterText } from "./choukai-master-text";
import { useVoicePlayer, type VoicePlayer } from "./choukai-play";
import { ChoukaiSpeak } from "./choukai-speak";
import { SPEAK_TALK } from "./speak-data";
import { SPEAK_TEXT } from "./speak-text";
import "./choukai-master.css";

const STEPS = [
  { id: "listen", ja: "聞く", icon: Ear },
  { id: "answer", ja: "答える", icon: SquareCheck },
  { id: "read", ja: "読む", icon: ScrollText },
  { id: "shadow", ja: "まねる", icon: Repeat2 },
] as const;
/** Latihan bicara 話す (docs/249): langkah kelima, hanya di percakapan yang punya kelas bicaranya. */
const SPEAK = { id: "speak", ja: "話す", icon: Mic } as const;
type Step = (typeof STEPS)[number]["id"] | "speak";

/** key komponen ini = percakapannya. */
export function ChoukaiLiveBoard({ talk, speak, passes, passesOf, onSave, onPick }: { talk: Talk; /** Langsung di latihan bicara, dari halaman programnya. */ speak?: boolean; passes: boolean[][]; passesOf: (id: TalkId) => number; onSave: (passes: boolean[][]) => void; onPick: (id: TalkId) => void }) {
  const { locale } = useI18n();
  const T = CHOUKAI_MASTER_TEXT[locale];
  const [step, setStep] = useState<Step>(speak && talk.id === SPEAK_TALK ? "speak" : "listen");
  const player = useVoicePlayer();
  const text = T.talk[talk.id];
  const steps = talk.id === SPEAK_TALK ? [...STEPS, SPEAK] : STEPS;
  const i = steps.findIndex((s) => s.id === step);
  const nextId = TALK_IDS[TALK_IDS.indexOf(talk.id) + 1];
  const go = (s: Step) => {
    player.stop();
    setStep(s);
  };
  return (
    <div className="kjb" data-testid="choukai-live-board" data-step={step}>
      <nav className="kjb-steps cm-steps" data-count={steps.length} aria-label={T.boardSteps}>
        {steps.map(({ id, ja, icon: Icon }) => (
          <button key={id} type="button" aria-current={step === id ? "step" : undefined} className={id === "listen" && passes.length >= PASSES ? "is-done" : undefined} onClick={() => go(id)} data-testid={`choukai-step-${id}`}>
            {id === "listen" && passes.length >= PASSES ? <Check className="size-4" aria-hidden /> : <Icon className="size-4" aria-hidden />}
            <b lang="ja">{ja}</b>
            <small>{id === "speak" ? SPEAK_TEXT[locale].step : T.steps[id]}</small>
          </button>
        ))}
      </nav>
      {step === "speak" ? (
        <ChoukaiSpeak next={nextId && { label: T.nextTalkBtn, go: () => onPick(nextId) }} />
      ) : (
      <div className="avr-chalk kjb-board cm-board">
        <div>
          <p className="kjb-lead">
            N{talk.level} · {text.place}
            {locale !== "ja" && (
              <>
                {" "}
                · <b lang="ja">{talk.ja}</b>
              </>
            )}
          </p>
          {step === "listen" ? (
            <ThreePasses key={passes.length} T={T} player={player} talk={talk} passes={passes} onSave={onSave} />
          ) : step === "answer" ? (
            <Answer T={T} player={player} talk={talk} />
          ) : step === "read" ? (
            <div className="cm-ex">
              <TalkLines T={T} player={player} talk={talk} translations={text.lines} text />
              <div className="cm-row">
                <PlayTalk T={T} player={player} talk={talk} />
                <SlowButton T={T} player={player} />
              </div>
              <PlayError T={T} player={player} />
            </div>
          ) : (
            <Shadow T={T} player={player} talk={talk} translations={text.lines} />
          )}
        </div>
        <div className="kjb-foot">
          {i < steps.length - 1 ? (
            <button type="button" className="kjb-btn is-main" onClick={() => go(steps[i + 1].id)} data-testid="choukai-board-next">
              {T.nextStep} <ArrowRight className="size-4" aria-hidden />
            </button>
          ) : (
            nextId && (
              <button type="button" className="kjb-btn is-main" onClick={() => onPick(nextId)} data-testid="choukai-board-next-talk">
                {T.nextTalkBtn} <ArrowRight className="size-4" aria-hidden />
              </button>
            )
          )}
        </div>
      </div>
      )}
      <nav className="cm-strip" hidden={step === "speak"} aria-label={T.talks}>
        {TALK_IDS.map((id) => (
          <button key={id} type="button" aria-current={id === talk.id ? "true" : undefined} onClick={() => onPick(id)} data-testid={`choukai-talk-${id}`}>
            <b>N{TALKS[id].level}</b>
            <span>{T.talk[id].place}</span>
            <small>
              {Math.min(passesOf(id), PASSES)}/{PASSES}
            </small>
          </button>
        ))}
      </nav>
      <p className="avc-note">
        <VoiceSources newTab />
      </p>
    </div>
  );
}

function ThreePasses({ T, player, talk, passes, onSave }: { T: ChoukaiMasterText; player: VoicePlayer; talk: Talk; passes: boolean[][]; onSave: (passes: boolean[][]) => void }) {
  const last = passes[passes.length - 1];
  const [marks, setMarks] = useState<boolean[]>(() => last ?? talk.lines.map(() => false));
  const n = passes.length;
  if (n >= PASSES)
    return (
      <div className="cm-ex" data-testid="choukai-passes-done">
        <p>
          <b>{fill(T.passesDone, { a: last.filter(Boolean).length, n: talk.lines.length })}</b>
        </p>
        <TalkLines T={T} player={player} talk={talk} translations={T.talk[talk.id].lines} text />
        <PlayError T={T} player={player} />
        <div className="cm-row">
          <button type="button" className="cm-btn" onClick={() => onSave([])}>
            {T.passRestart}
          </button>
        </div>
      </div>
    );
  return (
    <div className="cm-ex" data-testid="choukai-pass" data-pass={n + 1}>
      <p>
        <b>{fill(T.passTitle, { n: n + 1, k: T.passKind[n] })}.</b> {T.passAsk}
      </p>
      <div className="cm-row">
        <PlayTalk T={T} player={player} talk={talk} />
        <SlowButton T={T} player={player} />
      </div>
      <TalkLines T={T} player={player} talk={talk} translations={T.talk[talk.id].lines} text={n === 1} marks={marks} onMark={(i) => setMarks(marks.map((x, j) => (i === j ? !x : x)))} />
      <PlayError T={T} player={player} />
      <div className="cm-row">
        <button
          type="button"
          className="cm-btn is-main"
          onClick={() => {
            player.stop();
            onSave([...passes, marks]);
          }}
          data-testid="choukai-save-pass"
        >
          {T.savePass}
        </button>
      </div>
    </div>
  );
}

function Answer({ T, player, talk }: { T: ChoukaiMasterText; player: VoicePlayer; talk: Talk }) {
  const [picked, setPicked] = useState<number | null>(null);
  const text = T.talk[talk.id];
  return (
    <div className="cm-ex">
      <p className="cm-question">{text.ask}</p>
      <div className="cm-row">
        <PlayTalk T={T} player={player} talk={talk} />
      </div>
      <div className="cm-options">
        {talk.options.map((o, i) => (
          <button key={o} type="button" className={`cm-option${picked === i ? (i === talk.answer ? " is-right" : " is-wrong") : ""}`} aria-pressed={picked === i} onClick={() => setPicked(i)} data-testid={`choukai-board-option-${i}`}>
            <b>{i + 1}</b>
            <span lang="ja" translate="no">
              {o}
            </span>
          </button>
        ))}
      </div>
      <p className="cm-say" aria-live="polite" data-testid="choukai-board-why">
        {picked === null ? (
          T.listenFirst
        ) : (
          <>
            <b>{picked === talk.answer ? T.right : T.notYet}</b> {picked === talk.answer ? text.why : T.listenAgain}
          </>
        )}
      </p>
      <PlayError T={T} player={player} />
    </div>
  );
}
