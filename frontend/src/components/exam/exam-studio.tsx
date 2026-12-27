"use client";

/**
 * Contoh kuis dan ujian per kelas, lalu Studio Choukai (docs/120), di /exam?tab=samples sejak docs/156. Keduanya memakai satu pemutar suara halaman ini. "Seperti ujian"
 * hanya memutar sekali dan teksnya tertutup sampai siswa menjawab.
 */
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Play, Square } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { TALKS, type TalkId, secondsOf } from "@/components/choukai/choukai-master-data";
import { CHOUKAI_MASTER_TEXT } from "@/components/choukai/choukai-master-text";
import { useVoicePlayer, Wave, type VoicePlayer } from "@/components/choukai/choukai-play";
import { VoiceSources } from "@/components/sources/voice-sources";
import { DAILY_CONVERSATION_CLASS } from "@/lib/brand-assets";
import { examSetupHref } from "@/lib/exam-room";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { ExamCenterText } from "./exam-center-text";
import { CLASS_HREF, CLASS_JA, CLASS_MASTER, CLASS_SAMPLES, EXAM_CLASSES, LEVELS_ASC } from "./exam-format";

type Common = { T: ExamCenterText; player: VoicePlayer };

export function Section({ id, title, body, children }: { id: string; title: string; body: string; children: React.ReactNode }) {
  return (
    <section id={id} className="jh-sec" aria-labelledby={`ec-${id}`}>
      <div className="jh-head">
        <h2 id={`ec-${id}`} className="jh-serif jh-h2">
          {title}
        </h2>
        <p>{body}</p>
      </div>
      {children}
    </section>
  );
}

function PlayRound({ player, series, clips, label, T, disabled, locked, testId }: { player: VoicePlayer; series: string; clips: Parameters<VoicePlayer["toggle"]>[1]; label: string; T: ExamCenterText; disabled?: boolean; /** Sedang berjalan dan tidak boleh dihentikan. */ locked?: boolean; testId: string }) {
  const on = player.now?.series === series && !locked;
  const Icon = on ? Square : Play;
  return (
    <button type="button" className="ec-play" aria-label={`${on ? T.stop : T.play} ${label}`} data-playing={player.now?.series === series} disabled={disabled} onClick={() => player.toggle(series, clips)} data-testid={testId}>
      <Icon aria-hidden fill="currentColor" />
    </button>
  );
}

/** Pilihan jawaban bernomor. key = kunci, null = belum boleh dibuka. */
function Answers({ options, picked, answer, onPick, testId, two }: { options: string[]; picked: number | null; answer: number | null; onPick: (i: number) => void; testId: string; two?: boolean }) {
  return (
    <div className={two ? "ec-answers is-two" : "ec-answers"}>
      {options.map((o, i) => (
        <button
          key={o}
          type="button"
          aria-pressed={picked === i}
          className={picked === null ? undefined : answer === null ? (picked === i ? "is-picked" : undefined) : i === answer ? "is-right" : picked === i ? "is-wrong" : undefined}
          onClick={() => onPick(i)}
          data-testid={`${testId}-${i + 1}`}
        >
          <b>{i + 1}</b>
          <span lang="ja">{o}</span>
        </button>
      ))}
    </div>
  );
}

function ExamClasses({ T, player }: Common) {
  const [at, setAt] = useState(2);
  const [exam, setExam] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const cat = EXAM_CLASSES[at];
  const q = CLASS_SAMPLES[at];
  const [ask, why] = T.samples[at];
  const playing = player.now?.series === "class";
  const way = (x: boolean) => {
    setExam(x);
    setPicked(null);
  };
  return (
    <Section id="kelas" title={T.classTitle} body={T.classBody}>
      <div className="ec-desk">
        <div role="group" aria-label={T.pickClass} className="ec-class-list">
          {EXAM_CLASSES.map((c, i) => (
            <button
              key={c}
              type="button"
              aria-pressed={i === at}
              onClick={() => {
                player.stop();
                setAt(i);
                setPicked(null);
              }}
              data-testid={`class-${c}`}
            >
              {T.cls[c]} {T.cls[c] !== CLASS_JA[c] && <span lang="ja">{CLASS_JA[c]}</span>}
            </button>
          ))}
        </div>
        <div className="ec-paper" data-testid="class-sample">
          <div role="group" aria-label={T.way} className="ec-tabs is-short">
            <button type="button" aria-pressed={!exam} onClick={() => way(false)} data-testid="way-quiz">
              {T.quiz}
            </button>
            <button type="button" aria-pressed={exam} onClick={() => way(true)} data-testid="way-exam">
              {T.classExam}
            </button>
          </div>
          <div className="ec-paper-body">
            <p>{ask}</p>
            {q.clip ? (
              <div className="ec-player">
                <PlayRound player={player} series="class" clips={[{ clip: q.clip }]} label={T.speech} T={T} testId="class-play" />
                <span aria-live="polite">{player.failed === "class" ? T.soundError : playing ? T.playing : T.pressToHear}</span>
              </div>
            ) : (
              <p className="ec-question" lang="ja">
                {q.before}
                {q.mark && <u>{q.mark}</u>}
                {q.after}
              </p>
            )}
            <Answers two options={q.options} picked={picked} answer={exam ? null : q.answer} onPick={setPicked} testId="class-option" />
            <p className="ec-feedback" aria-live="polite" data-testid="class-feedback">
              {picked === null ? (exam ? T.chooseFree : T.chooseOne) : exam ? T.kept : `${picked === q.answer ? T.right : T.notYet} ${why}`}
            </p>
          </div>
          <div className="jh-row">
            <Link href={examSetupHref(exam ? "class" : "quiz", { category: cat })} className="jh-btn is-black" data-testid="class-prepare">
              {fill(exam ? T.prepareClass : T.prepareQuiz, { x: T.cls[cat] })}
            </Link>
            <Link href={CLASS_HREF[cat]} className="jh-btn is-line">
              {fill(T.open, { x: CLASS_MASTER[cat] })}
            </Link>
          </div>
        </div>
      </div>
    </Section>
  );
}

const TALK_OF: Record<number, TalkId> = { 5: "store", 4: "clinic", 3: "home", 2: "office", 1: "radio" };
const DARK = ["62%", "94%", "88%", "54%"];
const ONCE = "studio-once";

function ExamStudio({ T, player, heard, setHeard }: Common & { heard: boolean; setHeard: (x: boolean) => void }) {
  const { locale } = useI18n();
  const [level, setLevel] = useState(4);
  const [once, setOnce] = useState(true);
  const [picked, setPicked] = useState<number | null>(null);
  const talk = TALKS[TALK_OF[level]];
  const t = CHOUKAI_MASTER_TEXT[locale].talk[talk.id];
  const cut = { clip: talk.cuts[0].clip };
  const strict = once && picked === null;
  const series = strict ? ONCE : "studio";
  const playing = player.now?.series === ONCE || player.now?.series === "studio";
  const reset = () => {
    player.stop();
    setPicked(null);
    setHeard(false);
  };
  const status = player.failed === series ? T.soundError : strict ? (playing ? T.onceRunning : heard ? T.onceDone : fill(T.onceReady, { n: Math.round(secondsOf(cut)) })) : T.freely;
  return (
    <Section id="choukai" title={T.studioTitle} body={T.studioBody}>
      <div className="ec-studio" data-testid="exam-studio">
        <div>
          <div role="group" aria-label={T.studioLevel} className="ec-tabs is-5">
            {LEVELS_ASC.map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={l === level}
                onClick={() => {
                  reset();
                  setLevel(l);
                }}
                data-testid={`studio-level-${l}`}
              >
                N{l}
              </button>
            ))}
          </div>
          <div role="group" aria-label={T.studioWay} className="ec-tabs">
            {[true, false].map((x) => (
              <button
                key={String(x)}
                type="button"
                aria-pressed={x === once}
                onClick={() => {
                  reset();
                  setOnce(x);
                }}
                data-testid={x ? "studio-exam" : "studio-study"}
              >
                {x ? T.asExam : T.asStudy}
              </button>
            ))}
          </div>
          <div className="ec-player">
            <PlayRound player={player} series={player.now?.series === ONCE ? ONCE : series} clips={[cut]} label={T.conversation} T={T} disabled={strict && (heard || playing)} locked={strict} testId="studio-play" />
            <Wave player={player} cut={cut} bars={48} />
          </div>
          <p aria-live="polite" data-testid="studio-status">
            {status}
          </p>
          <p className="ec-ask">{t.ask}</p>
          <Answers options={talk.options} picked={picked} answer={talk.answer} onPick={setPicked} testId="studio-option" />
        </div>
        <div>
          <h3>{T.script}</h3>
          {strict ? (
            <div data-testid="studio-closed">
              <p>{T.scriptClosed}</p>
              <div className="ec-dark" aria-hidden>
                {DARK.map((w) => (
                  <span key={w} style={{ width: w }} />
                ))}
              </div>
            </div>
          ) : (
            <>
              <p>{T.scriptOpen}</p>
              {talk.lines.map((line, i) => {
                const on = player.now?.series === `line-${i}`;
                const Icon = on ? Square : Play;
                return (
                  <button key={line} type="button" className={on ? "ec-line is-on" : "ec-line"} aria-label={`${on ? T.stop : T.play} ${line}`} onClick={() => player.toggle(`line-${i}`, [talk.cuts[i]])} data-testid="studio-line">
                    <Icon aria-hidden fill="currentColor" />
                    <span>
                      <span lang="ja">{line}</span>
                      {locale !== "ja" && <small>{t.lines[i]}</small>}
                    </span>
                  </button>
                );
              })}
            </>
          )}
          {picked !== null && (
            <p className="ec-why" aria-live="polite" data-testid="studio-feedback">
              {picked === talk.answer ? T.right : T.notYet} {t.why}
            </p>
          )}
          <div className="jh-row">
            <Link href={examSetupHref("quiz", { category: "listening", level })} className="jh-btn is-black" data-testid="studio-prepare">
              {fill(T.trainChoukai, { x: `N${level}` })}
            </Link>
            <Link href={CLASS_HREF.listening} className="jh-btn is-line">
              {fill(T.open, { x: DAILY_CONVERSATION_CLASS })} <ArrowRight aria-hidden />
            </Link>
          </div>
        </div>
      </div>
      <p className="jh-source">
        {T.studioNote} <VoiceSources />
      </p>
    </Section>
  );
}

export function ExamSamples({ T }: { T: ExamCenterText }) {
  const [heard, setHeard] = useState(false);
  const player = useVoicePlayer((series) => series === ONCE && setHeard(true));
  return (
    <div className="jh ec exm-in">
      <ExamClasses T={T} player={player} />
      <ExamStudio T={T} player={player} heard={heard} setHeard={setHeard} />
    </div>
  );
}
