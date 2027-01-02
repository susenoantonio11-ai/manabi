"use client";

/**
 * Mengerjakan latihan per materi (docs/128): satu soal satu layar, nomor di atas, papan pelajaran di samping bila diminta. Soal
 * Question Bank dan soal yang dibuat di perangkat memakai layar yang sama. Kunci soal Question Bank baru datang dari server
 * setelah dijawab, atau di akhir bila siswa memilih begitu.
 */
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { PracticeAudio } from "@/components/choukai/practice-audio";
import { ClassPracticeContext, formulaRows, type VirtualBoard } from "@/components/class/class-lesson";
import { SlideReader } from "@/components/class/slide-reader";
import { fill } from "@/components/course/jlpt-text";
import { FullButton, ReadSplit, useFullView } from "@/components/exam/full-view";
import { StemText } from "@/components/questions/japanese-text";
import { RubyLine } from "@/components/questions/ruby-line";
import { ScriptText } from "@/components/study-room/script-text";
import { SpeakerIcon } from "@/components/study-room/study-lines";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { sessionSchema, type PracticeSession, type SessionItem } from "@/lib/practice-schemas";
import { plain } from "@/lib/ruby-text";
import { speakJa } from "@/lib/ja-voice";
import type { FormInfo, LocalItem, LocalMode, PracticeScope } from "./practice-model";
import { PracticeResult } from "./practice-result";
import { announceScore, usePracticeNotes } from "./practice-store";
import { useSounds, type Sounds } from "./practice-sound";
import type { PracticeText } from "./practice-text";

type Common = { key: string; feedback: "each" | "end"; forms: FormInfo[]; /** Mengulang yang salah: nilainya tidak menggantikan nilai latihan. */ redo: boolean };
export type Run = Common & ({ kind: "server"; session: PracticeSession; scope: PracticeScope } | { kind: "local"; mode: LocalMode; items: LocalItem[] });
/** Soal Question Bank yang sedang dibuka. passage = bacaannya, bila semua soalnya sudah dijawab. */
export type RunItem = { id: string; answered: boolean; passage: string | null };
/** right null = belum dibuka, undefined = belum dijawab. */
export type Mark = boolean | null | undefined;

export function PracticeRun({ T, run, title, material, board, onItem, onClose, onRedo }: { T: PracticeText; run: Run; title: string; material: string; board: VirtualBoard | null; onItem?: (item: RunItem | null) => void; onClose: () => void; onRedo: (ids: string[]) => void | Promise<void> }) {
  const { note, score } = usePracticeNotes();
  const [session, setSession] = useState(run.kind === "server" ? run.session : null);
  const [answers, setAnswers] = useState<Record<string, { option: number | null; right: boolean }>>({});
  const local = run.kind === "local" ? run.items : null;
  const ids = session ? session.items.map((x) => x.question_id) : local!.map((x) => x.id);
  const card = run.kind === "local" && !!run.mode.unit;
  const startAt = session ? Math.max(0, session.items.findIndex((x) => !x.answer?.selected_option_id)) : 0;
  const [at, setAt] = useState(startAt);
  const [done, setDone] = useState(false);
  const [review, setReview] = useState(false);
  const [showBoard, setShowBoard] = useState(false);
  const [state, setState] = useState<"busy" | "failed" | null>(null);
  const view = useFullView();
  const sounds = useSounds();
  const stopSounds = sounds.stop;
  const top = useRef<HTMLDivElement>(null);

  const open = run.feedback === "each" || done; // hasil tiap soal sudah boleh terlihat
  const item = session?.items[at] ?? null;
  const own = local?.[at] ?? null;
  const answered = (i: number) => (session ? !!session.items[i].answer?.selected_option_id : ids[i] in answers);
  const mark = (i: number): Mark => (!answered(i) ? undefined : !open ? null : session ? (session.items[i].answer?.is_correct ?? null) : answers[ids[i]].right);
  const count = ids.filter((_, i) => answered(i)).length;
  const right = ids.filter((_, i) => mark(i) === true).length;

  // Soal yang sedang dibuka dikirim ke Chat dan video pembahasan. Pembahasan bacaan baru setelah semua soalnya dijawab
  const id = !done || review ? (item?.question_id ?? null) : null;
  const seen = !!item && answered(at) && open;
  const passage = item?.passage_id && open && session!.items.every((x) => x.passage_id !== item.passage_id || x.answer?.selected_option_id) ? item.passage_id : null;
  useEffect(() => {
    onItem?.(id ? { id, answered: seen, passage } : null);
  }, [id, seen, passage, onItem]);
  useEffect(() => () => onItem?.(null), [onItem]);

  const go = (i: number) => {
    stopSounds();
    setState(null);
    setAt(i);
    // Di ponsel pembahasannya panjang, jadi soal berikutnya dimulai dari atas lagi
    requestAnimationFrame(() => {
      const el = top.current;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
    });
  };
  const finish = async () => {
    stopSounds();
    if (!count) return onClose();
    if (view.on) view.toggle();
    if (run.kind === "server") {
      setState("busy");
      try {
        const s = session!.status === "in_progress" ? await api(`/practice/sessions/${session!.id}/submit`, sessionSchema, { method: "POST" }) : session!;
        setSession(s);
        announceScore();
      } catch {
        return setState("failed");
      }
    } else {
      const got = ids.filter((x) => answers[x]?.right).length;
      if (!run.redo && !card) score(material, got, ids.length);
      run.mode.onFinish?.(got, ids.length);
    }
    setState(null);
    setDone(true);
    setReview(false);
    setShowBoard(false);
  };
  const forward = () => {
    if (review) {
      setReview(false);
      return stopSounds();
    }
    const rest = ids.map((_, i) => i).filter((i) => i !== at && !answered(i));
    const next = rest.find((i) => i > at) ?? rest[0];
    if (next === undefined) void finish();
    else go(next);
  };

  const answerServer = async (option: string) => {
    if (!session || !item || state === "busy" || done || (run.feedback === "each" && item.answer?.selected_option_id)) return;
    setState("busy");
    try {
      setSession(await api(`/practice/sessions/${session.id}/answers`, sessionSchema, { method: "POST", body: { question_id: item.question_id, option_id: option } }));
      setState(null);
    } catch {
      setState("failed");
    }
  };
  const answerLocal = (x: LocalItem, ok: boolean, option: number | null) => {
    if (run.kind !== "local" || done || (x.id in answers && run.feedback === "each")) return;
    setAnswers((a) => ({ ...a, [x.id]: { option, right: ok } }));
    note(x.id, ok);
    run.mode.onAnswer?.(x, ok);
    if (x.after && run.feedback === "each") sounds.play(`after-${x.id}`, x.after);
  };

  if (done && !review)
    return (
      <PracticeResult
        T={T}
        title={title}
        card={card}
        rows={ids.map((x, i) => {
          const s = session?.items[i];
          return { id: x, color: colorOf(run, i), mark: mark(i), ...(s ? { ja: sentenceOf(s), note: reasonOf(s) } : { ja: rubyOf(local![i].full ?? local![i].stem) ?? local![i].front ?? local![i].ask, note: local![i].why ?? local![i].meaning ?? local![i].back }) };
        })}
        right={right}
        left={ids.length - count}
        onOpen={card ? null : (i) => {
          setReview(true);
          go(i);
        }}
        onRedo={onRedo}
        onFresh={onClose}
      />
    );

  const last = ids.every((_, i) => i === at || answered(i));
  const isDone = answered(at);
  return (
    <div ref={top} className={`mpr-run fv${view.on ? " is-fullview" : ""}`} data-testid="practice-run">
      <div className="mpr-head">
        <b className="mpr-jp" lang="ja">
          {title}
        </b>
        <span data-testid="practice-position">{fill(T.numberOf, { n: at + 1, t: ids.length })}</span>
        <span className="mpr-head-end">
          {board && (
            <button type="button" className="scr-small" aria-pressed={showBoard} onClick={() => setShowBoard(!showBoard)} data-testid="practice-board">
              {showBoard ? T.boardClose : T.board}
            </button>
          )}
          <FullButton view={view} className="scr-small" />
          <button type="button" className="scr-small" disabled={state === "busy"} onClick={() => (review ? forward() : void finish())} data-testid="practice-end">
            {review ? T.back : T.finish}
          </button>
        </span>
      </div>
      <ol className="mpr-nav" aria-label={T.numbers}>
        {ids.map((x, i) => {
          const m = mark(i);
          const word = m === undefined ? "" : `, ${m === null ? T.isAnswered : m ? T.isRight : T.isWrong}`;
          return (
            <li key={x}>
              <button type="button" className={m === undefined ? undefined : m === null ? "is-answered" : m ? "is-right" : "is-wrong"} aria-label={`${fill(T.number, { n: i + 1 })}${word}`} aria-current={i === at ? "step" : undefined} onClick={() => go(i)} data-testid="practice-number">
                {i + 1}
              </button>
            </li>
          );
        })}
      </ol>
      <div className={`mpr-body${showBoard && board ? " has-board" : ""}`}>
        <div className="mpr-work" key={ids[at]}>
          {item ? (
            <ServerQuestion T={T} item={item} open={open && isDone} busy={state === "busy"} locked={done || (run.feedback === "each" && isDone)} onAnswer={(o) => void answerServer(o)} />
          ) : own!.front !== undefined ? (
            <Card
              T={T}
              item={own!}
              sounds={sounds}
              answered={isDone}
              onGrade={(ok) => {
                answerLocal(own!, ok, null);
                // Kartu terakhir: hasilnya tampil lewat tombol, supaya nilainya sudah tersimpan
                const rest = ids.map((_, i) => i).filter((i) => i !== at && !answered(i));
                if (rest.length) go(rest.find((i) => i > at) ?? rest[0]);
              }}
            />
          ) : (
            <LocalQuestion T={T} item={own!} sounds={sounds} answer={answers[own!.id]} open={open && isDone} locked={done || (run.feedback === "each" && isDone)} onAnswer={(ok, option) => answerLocal(own!, ok, option)} />
          )}
          {state === "failed" && (
            <p className="mpr-small" role="alert">
              {T.saveFailed}
            </p>
          )}
          {(!card || isDone) && (
            <div className="mpr-actions">
              <button type="button" className="mpr-btn" disabled={(!isDone && !review) || state === "busy"} onClick={forward} data-testid="practice-next">
                {review ? T.back : !isDone ? (own?.custom ? T.doIt : T.pick) : last ? T.result : T.next}
              </button>
              {open && isDone && !card && <AskSensei T={T} />}
            </div>
          )}
        </div>
        {showBoard && board && <SideBoard T={T} board={board} />}
      </div>
    </div>
  );
}

const rubyOf = (text?: string) => (text === undefined ? undefined : <RubyLine text={text} />);

/** Warna kotak di kertas: urutan bentuk soalnya, sama dengan saat menyusun. */
const colorOf = (run: Run, i: number) => {
  const form = run.kind === "local" ? run.items[i].form : (run.session.config.forms as string[] | undefined)?.[i];
  return Math.max(0, run.forms.findIndex((f) => f.key === form));
};

function AskSensei({ T }: { T: PracticeText }) {
  const { askSensei } = useContext(ClassPracticeContext);
  return askSensei ? (
    <button type="button" className="mpr-btn is-line" onClick={askSensei} data-testid="practice-ask">
      {T.ask}
    </button>
  ) : null;
}

const BLANK = /[＿_]{2,}|[（(][\s　]*[)）]/;
const rightOf = (x: SessionItem) => x.options.find((o) => o.id === x.answer?.correct_option_id)?.text_ja ?? "";
/** （　）に入る最もよいものはどれですか: bagian kosongnya ada di bacaan, jadi kalimat utuhnya juga dari bacaan. */
const ASKS_PASSAGE = /^[\s　]*(?:[（(][\s　]*[)）]|[＿_]{2,})[\s　]*に(?:は)?[\s　]*(?:何が)?(?:入る|入れる)/;
function fromPassage(x: SessionItem) {
  const same = /^[\s　]*[（(]/.test(x.stem_ja) ? /[（(][\s　]*[)）]/ : /[＿_]{2,}/;
  const line = plain(x.passage_ja ?? "").match(/[^。！？!?\n]+[。！？!?]?[」』]?/g)?.filter((s) => same.test(s)) ?? [];
  return line.length === 1 ? line[0].trim().replace(same, rightOf(x)) : rightOf(x);
}
/** Kalimat utuh: bagian kosongnya diisi jawaban. Soal ★ tampil apa adanya. */
const sentenceOf = (x: SessionItem) => (ASKS_PASSAGE.test(x.stem_ja) ? fromPassage(x) : x.stem_ja.includes("★") || !BLANK.test(x.stem_ja) ? x.stem_ja : x.stem_ja.replace(BLANK, rightOf(x)));
const reasonOf = (x: SessionItem) => x.why_key || x.explanation || x.translation_id || null;

function Options({ list, ja, busy, locked, picked, right, onPick }: { list: { id: string; text: string; sub?: string }[]; ja: boolean; busy?: boolean; locked: boolean; picked: string | null; /** Kunci, hanya bila sudah boleh terlihat. */ right: string | null; onPick: (id: string) => void }) {
  return (
    <div className="mpr-options" data-long={list.some((o) => plain(o.text).length > 16 || (o.sub?.length ?? 0) > 22) || undefined}>
      {list.map((o, i) => (
        <button
          key={o.id}
          type="button"
          className={right === null ? (picked === o.id ? "is-picked" : undefined) : o.id === right ? "is-right" : o.id === picked ? "is-wrong" : undefined}
          aria-pressed={picked === o.id}
          disabled={busy || locked}
          onClick={() => onPick(o.id)}
          data-testid="practice-option"
        >
          <b>{i + 1}</b>
          {/* Pilihan yang hanya didengar tidak punya tulisan sebelum dijawab */}
          <span lang={ja ? "ja" : undefined}>
            {o.text === `${i + 1}` ? "" : <RubyLine text={o.text} />}
            {o.sub && <small>{o.sub}</small>}
          </span>
        </button>
      ))}
    </div>
  );
}

function Reader({ T, text, questionId }: { T: PracticeText; text: string; questionId?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="mpr-reader" onToggle={(e) => setOpen(e.currentTarget.open)} data-testid="practice-reader">
      <summary>{T.reader}</summary>
      {open && <SlideReader text={text} questionId={questionId} explain={!!questionId} />}
    </details>
  );
}

function ServerQuestion({ T, item, open, busy, locked, onAnswer }: { T: PracticeText; item: SessionItem; open: boolean; busy: boolean; locked: boolean; onAnswer: (id: string) => void }) {
  const listening = item.category === "listening";
  // Naskah suara membuka jawabannya, jadi server baru mengirimnya setelah soalnya dijawab
  const script = listening ? item.transcript_ja?.trim() || item.passage_ja?.trim() || null : null;
  const passage = listening ? null : item.passage_ja?.trim() || null;
  const options = [...item.options].sort((a, b) => a.position - b.position);
  const right = open ? (item.answer?.correct_option_id ?? null) : null;
  const notes = options.filter((o) => o.id !== right && item.why_options?.[o.id]);
  const sentence = sentenceOf(item);
  const why = reasonOf(item);
  return (
    <>
      <ReadSplit
        passage={passage}
        read={
          <>
            {item.prompt_ja && (
              <p className="mpr-ask" lang="ja">
                {item.prompt_ja}
              </p>
            )}
            {listening &&
              (item.audio_asset_id ? (
                <PracticeAudio key={item.question_id} assetId={item.audio_asset_id} startMs={item.audio_start_ms ?? null} endMs={item.audio_end_ms ?? null} label={fill(T.number, { n: item.position })} />
              ) : (
                <p role="status">{T.noAudio}</p>
              ))}
            {passage && (
              <p className="mpr-passage fv-passage" lang="ja" data-testid="practice-passage">
                {passage}
              </p>
            )}
          </>
        }
      >
        <div className="mpr-stem" data-testid="practice-stem">
          <StemText text={item.stem_ja} target={item.target_text} />
        </div>
        <Options list={options.map((o) => ({ id: o.id, text: o.text_ja }))} ja busy={busy} locked={locked} picked={item.answer?.selected_option_id ?? null} right={right} onPick={onAnswer} />
        {listening && !open && <p className="mpr-small">{T.scriptLater}</p>}
      </ReadSplit>
      {open && (
        <div className="mpr-why" aria-live="polite" data-testid="practice-why">
          <h3>
            {item.answer?.is_correct ? T.right : <Wrong T={T} answer={rightOf(item)} />}
          </h3>
          <p>{why ?? T.noWhy}</p>
          {item.why_points?.map((x) => <p key={x}>{x}</p>)}
          <Heard T={T} text={sentence} meaning={why === item.translation_id ? null : item.translation_id} />
          {script && (
            <details className="mpr-reader">
              <summary>{T.script}</summary>
              <p className="mpr-script" lang="ja" data-testid="practice-script">
                <ScriptText text={script} />
              </p>
            </details>
          )}
          {notes.length > 0 && (
            <ul className="mpr-notes">
              {notes.map((o) => (
                <li key={o.id}>
                  <b lang="ja">{o.text_ja}</b>
                  <span>{item.why_options![o.id]}</span>
                </li>
              ))}
            </ul>
          )}
          <Reader T={T} text={[script ?? passage, item.stem_ja].filter(Boolean).join("\n")} questionId={item.question_id} />
        </div>
      )}
    </>
  );
}

const Wrong = ({ T, answer, ja = true }: { T: PracticeText; answer: string; ja?: boolean }) => {
  const [before, after] = T.wrong.split("{a}");
  return (
    <>
      {before}
      <span lang={ja ? "ja" : undefined}>
        <RubyLine text={answer} />
      </span>
      {after}
    </>
  );
};

/** Kalimat utuh yang bisa didengar, bacaannya, dan artinya. */
function Heard({ T, text, reading, meaning, play }: { T: PracticeText; text: string; reading?: string; meaning?: ReactNode; play?: { on: boolean; toggle: () => void } }) {
  return (
    <div className="mpr-heard">
      <button type="button" className="mpr-sound" aria-label={play?.on ? T.stop : T.listen} aria-pressed={play?.on} onClick={() => (play ? play.toggle() : speakJa(plain(text).replace(/[★＿_]/g, "")))} data-testid="practice-listen">
        <SpeakerIcon size={24} />
      </button>
      <span>
        <span className="mpr-jp" lang="ja">
          <RubyLine text={text} />
        </span>
        {reading && reading !== text && (
          <span className="mpr-reading" lang="ja">
            {reading}
          </span>
        )}
        {meaning}
      </span>
    </div>
  );
}

function LocalQuestion({ T, item, sounds, answer, open, locked, onAnswer }: { T: PracticeText; item: LocalItem; sounds: Sounds; answer?: { option: number | null; right: boolean }; open: boolean; locked: boolean; onAnswer: (right: boolean, option: number | null) => void }) {
  const play = item.listen && { on: sounds.now === `listen-${item.id}`, toggle: () => sounds.play(`listen-${item.id}`, item.listen!) };
  const after = item.after && { on: sounds.now === `after-${item.id}`, toggle: () => sounds.play(`after-${item.id}`, item.after!) };
  const notes = (item.notes ?? []).flatMap((note, i) => (note && i !== item.answer ? [{ o: item.options![i], note }] : []));
  return (
    <>
      <ReadSplit
        passage={item.passage ?? null}
        read={
          item.passage && (
            <p className="mpr-passage fv-passage" lang="ja" data-testid="practice-passage">
              <RubyLine text={item.passage} />
            </p>
          )
        }
      >
        <p className="mpr-ask">{item.ask}</p>
        {play && (
          <button type="button" className="mpr-btn is-line" aria-pressed={play.on} onClick={play.toggle} data-testid="practice-play">
            <SpeakerIcon /> {play.on ? T.stop : answer ? T.playAgain : T.playFirst}
          </button>
        )}
        {item.stem && (
          <div className={item.big ? "mpr-stem is-big" : "mpr-stem"} data-testid="practice-stem">
            <p lang="ja" translate="no">
              <RubyLine text={item.stem} />
            </p>
            {item.stemSub && <small>{item.stemSub}</small>}
          </div>
        )}
        {item.picture}
        {item.options && <Options list={item.options.map((text, i) => ({ id: `${i}`, text, sub: item.optionSub?.[i] }))} ja={!!item.optionsJa} locked={locked} picked={answer ? `${answer.option}` : null} right={open ? `${item.answer}` : null} onPick={(o) => onAnswer(Number(o) === item.answer, Number(o))} />}
        {item.custom?.({ done: (ok) => onAnswer(ok, null), answered: !!answer })}
        {sounds.failed && (
          <p className="mpr-small" role="alert">
            {T.noAudio}
          </p>
        )}
      </ReadSplit>
      {open && (
        <div className="mpr-why" aria-live="polite" data-testid="practice-why">
          <h3>{answer!.right ? T.right : item.options ? <Wrong T={T} answer={item.options[item.answer!]} ja={!!item.optionsJa} /> : T.wrongCustom}</h3>
          {item.why && <p>{item.why}</p>}
          {item.full ? <Heard T={T} text={item.full} reading={item.reading} meaning={item.meaning} play={after || undefined} /> : item.meaning && <p>{item.meaning}</p>}
          {notes.length > 0 && (
            <ul className="mpr-notes">
              {notes.map((n) => (
                <li key={n.o}>
                  <b lang={item.optionsJa ? "ja" : undefined}>
                    <RubyLine text={n.o} />
                  </b>
                  <span>{n.note}</span>
                </li>
              ))}
            </ul>
          )}
          {item.full && /[。？！]$/.test(item.full) && <Reader T={T} text={[item.passage, item.passage?.includes(item.full) ? null : item.full].flatMap((x) => (x ? [plain(x)] : [])).join("\n")} />}
        </div>
      )}
    </>
  );
}

function Card({ T, item, sounds, answered, onGrade }: { T: PracticeText; item: LocalItem; sounds: Sounds; answered: boolean; onGrade: (remembered: boolean) => void }) {
  const [flipped, setFlipped] = useState(answered);
  const play = `card-${item.id}`;
  return (
    <>
      <p className="mpr-ask">{item.listen ? T.cardListen : T.cardAsk}</p>
      {item.listen && (
        <button type="button" className="mpr-btn is-line" onClick={() => sounds.play(play, item.listen!)} data-testid="practice-play">
          <SpeakerIcon /> {sounds.now === play ? T.stop : T.playFirst}
        </button>
      )}
      <button
        type="button"
        className="mpr-card"
        aria-pressed={flipped}
        onClick={() => {
          setFlipped(!flipped);
          if (!flipped && item.after) sounds.play(play, item.after);
        }}
        data-testid="practice-card"
      >
        {(flipped || !item.listen) && <span className="mpr-card-front">{item.front}</span>}
        <span className="mpr-card-back">{flipped ? item.back : T.flip}</span>
      </button>
      {sounds.failed && (
        <p className="mpr-small" role="alert">
          {T.noAudio}
        </p>
      )}
      {!answered && (
        <div className="mpr-actions">
          <button type="button" className="mpr-btn is-line" onClick={() => onGrade(false)} data-testid="practice-forgot">
            {T.forgot}
          </button>
          <button type="button" className="mpr-btn" onClick={() => onGrade(true)} data-testid="practice-remembered">
            {T.remembered}
          </button>
        </div>
      )}
    </>
  );
}

/** Isi papan pelajaran di samping soal, di papan hijau yang sama dengan Smartboard. */
function SideBoard({ T, board }: { T: PracticeText; board: VirtualBoard }) {
  const { locale } = useI18n();
  const formula = board.formation ? formulaRows(board.formation) : null;
  return (
    <aside className="avr-chalk mpr-board" aria-label={T.boardLabel} data-testid="practice-side-board">
      <p className="mpr-jp" lang="ja">
        {board.heading}
      </p>
      {board.reading && <p lang="ja">{board.reading}</p>}
      <p>{board.meaning}</p>
      {formula?.rows.map((row, i) => (
        <p key={i} className="mpr-formula" lang="ja">
          {row.map((x, j) => (
            <span key={j}>
              {j > 0 && <i>+</i>}
              <b className={j === 0 && row.length > 1 ? "is-blue" : undefined}>{x}</b>
            </span>
          ))}
        </p>
      ))}
      {board.examples.slice(0, 2).map((x) => (
        <div key={x.ja}>
          <p className="mpr-chalk-ja" lang="ja">
            {x.ja}
          </p>
          <p lang={locale}>{x.tr}</p>
        </div>
      ))}
    </aside>
  );
}
