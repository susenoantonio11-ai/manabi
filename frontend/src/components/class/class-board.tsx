"use client";

/**
 * Smartboard dengan lima langkah tetap めあて, 形, 場面, 練習, まとめ (docs/121). Isinya hanya dari data pelajaran dan
 * Pembahasan yang sudah disetujui. Langkah tanpa data menulisnya apa adanya. Papan TANPA avatar dan tanpa suara otomatis.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useDock } from "@/components/class/room-dock";
import { PenLine } from "lucide-react";
import { BoardSoundContext, STEP_JA, STEPS, formulaRows, noteLines, wordType, type Step, type VirtualBoard, type VirtualExample, type VirtualLesson, type VirtualToken } from "@/components/class/class-lesson";
import { BoardTip } from "@/components/class/board-tip";
import { BoardFit, BoardZoom, useBoardZoom } from "@/components/class/board-zoom";
import { boardNote, Stamp, type LessonNote } from "@/components/class/class-notes";
import { ringBell, type ClassVoice } from "@/components/class/class-voice";
import { GUEST_TEXT } from "@/components/class/guest-text";
import { CLASSROOM_TEXT, type ClassroomText } from "@/components/class/classroom-text";
import { Ruby } from "@/components/class/explainer-board";
import { SlideReader } from "@/components/class/slide-reader";
import { SmartBoard, boardPages, savedPage } from "@/components/class/smart-board";
import { fill } from "@/components/course/jlpt-text";
import { verbForm, type VerbForm } from "@/components/grammar/grammar-forms";
import { VERBS } from "@/components/grammar/grammar-master-data";
import { GRAMMAR_MASTER_TEXT } from "@/components/grammar/grammar-master-text";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { readerSchema } from "@/lib/study-schemas";
import { pickView, readPref, type Explained, type LessonBoard } from "@/lib/use-explainers";

/** Panah tombol lanjut di baris langkah (docs/175). */
const GO_ARROW = (
  <svg width="20" height="14" viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden>
    <path d="M0 7h18M12 1l6 6-6 6" />
  </svg>
);

/** Pinggir papan: tanggal dan nama siswa sebagai 日直. */
export function BoardEdge({ date, name }: { date: string; name: string }) {
  return (
    <p className="scr-edge" lang="ja" data-testid="board-edge">
      <span>{date}</span>
      {name && <span className="is-duty">日直 {name}</span>}
    </p>
  );
}

/** Kalimat dengan furigana. Contoh tanpa data furigana dibaca server (SudachiPy, tanpa AI). */
function useTokens(ex: VirtualExample | undefined): VirtualToken[] {
  const [got, setGot] = useState<Record<string, VirtualToken[]>>({});
  const ja = ex && !ex.tokens?.length && /[一-鿿]/.test(ex.ja) ? ex.ja : null;
  const have = !ja || ja in got;
  useEffect(() => {
    if (!ja || have) return;
    let alive = true;
    api("/study/reader", readerSchema, { method: "POST", body: { text: ja } })
      .then((r) => alive && setGot((g) => ({ ...g, [ja]: r.sentences.flatMap((s) => s.tokens) })))
      .catch(() => alive && setGot((g) => ({ ...g, [ja]: [{ s: ja }] })));
    return () => {
      alive = false;
    };
  }, [ja, have]);
  if (!ex) return [];
  return ex.tokens?.length ? ex.tokens : (got[ex.ja] ?? [{ s: ex.ja }]);
}

/** Bentuk kata kerja di kotak pertama rumus yang bisa dicoba dengan kata kerja lain. */
function verbSlot(rows: string[][], notes: string[]): { form: VerbForm; stem: boolean } | null {
  if (rows.length !== 1 || rows[0].length < 2) return null;
  const [first, second] = rows[0];
  // ずに dan なければ menempel ke batang ない, jadi hasilnya bukan sekadar disambung
  if (/^(ず|なけ|なく|ざる|ぬ)/.test(second)) return null;
  const m = /^(?:V|動詞)(て|た|ない|ます)形$/.exec(first);
  if (!m) return null;
  return { form: ({ て: "te", た: "ta", ない: "nai", ます: "masu" } as const)[m[1] as "て"], stem: m[1] === "ます" && notes.some((x) => x.includes("ます")) };
}

function FormBoard({ board, T, onSay }: { board: VirtualBoard; T: ClassroomText; /** Kalimat yang sedang dibuka, untuk Kamus dan Chat. */ onSay: (text: string) => void }) {
  const { locale } = useI18n();
  const [verb, setVerb] = useState(0);
  const formula = board.formation ? formulaRows(board.formation) : null;
  const slot = formula && verbSlot(formula.rows, formula.notes);
  const v = VERBS[verb];
  const form = slot && verbForm(v.dict, slot.form);
  const first = form ? (slot.stem ? form.right.replace(/ます$/, "") : form.right) : null;
  // Kalimat jadinya tanpa bagian yang boleh dilepas, mis. （は）
  const rest = (formula?.rows[0].slice(1) ?? []).map((x) => x.replace(/（[^）]*）/g, ""));
  const spoken = first ? `${v.object}${first}${rest.join("")}` : board.reading && !board.reading.includes("・") ? board.reading : board.heading;
  useEffect(() => onSay(spoken.replace(/[〜～]/g, "")), [spoken, onSay]);
  const uses = formula && board.note ? noteLines(board.note) : [];
  const samples = formula ? board.examples.slice(0, 3) : [];
  const main = (
    <>
      {formula && (
        <>
          <p className={`scr-big scr-jp${board.heading.length > 14 ? " is-long" : ""}`} lang="ja">
            {/^[〜～]/.test(board.heading) ? (
              <>
                <span className="whitespace-nowrap">{board.heading.slice(0, 2)}</span>
                {board.heading.slice(2)}
              </>
            ) : (
              board.heading
            )}
          </p>
          <p className="scr-mean">{board.meaning}</p>
        </>
      )}
      {slot && (
        <>
          <p className="scr-note">{T.pickVerb}</p>
          <div className="scr-verbs" role="group" aria-label={T.verbs}>
            {VERBS.map((x, i) => (
              <button key={x.dict} type="button" className="scr-chalkpick" lang="ja" aria-pressed={i === verb} onClick={() => setVerb(i)} data-testid={`board-verb-${i + 1}`}>
                {x.dict}
              </button>
            ))}
          </div>
        </>
      )}
      {formula ? (
        formula.rows.map((row, r) => {
          // Beberapa jenis kata: namanya kecil di depan, bentuknya di dalam kotak
          const { type, text } = wordType(row[0]);
          return (
            <p key={r} className={`scr-formula${formula.rows.length > 1 ? " is-row" : ""}`} lang="ja" data-testid="board-formula">
              {type && text && <small>{type}</small>}
              {row.map((part, i) => (
                <span key={i} className="scr-part">
                  {i > 0 && <i>+</i>}
                  <span className={i === 0 ? "is-blue" : part.length <= 8 ? "whitespace-nowrap" : undefined}>{i > 0 ? part : (first ?? (text || part))}</span>
                </span>
              ))}
            </p>
          );
        })
      ) : (
        <>
          <p className="scr-big scr-jp" lang="ja">
            {board.heading}
          </p>
          {board.reading && (
            <p className="scr-yellow scr-reading" lang="ja">
              {board.reading}
            </p>
          )}
          <p className="scr-mean">{board.meaning}</p>
        </>
      )}
      {!slot && formula && formula.notes.length > 0 && <p lang="ja">{formula.notes.join("、")}</p>}
      {!formula && board.note && noteLines(board.note).map((x) => <p key={x} className="scr-note">{x}</p>)}
    </>
  );
  const tip = <BoardTip tip={board.tip} lang={locale} />;
  if (!uses.length && !samples.length && !first)
    return (
      <>
        {main}
        {tip}
      </>
    );
  // Dua kolom di papan lebar: pola dan rumusnya di kiri, kegunaan dan contohnya di kanan (docs/148)
  return (
    <div className="scr-form">
      <div>{main}</div>
      <div className="scr-form-side">
        {first && (
          <p className="scr-yellow scr-reading" lang="ja" aria-live="polite">
            {v.object}
            {first}
            {rest.join("")}
          </p>
        )}
        {form && <p aria-live="polite">{GRAMMAR_MASTER_TEXT[locale].rules[form.rule]}</p>}
        {uses.length > 0 && (
          <>
            <h3 lang="ja">使い方</h3>
            <ul className="scr-uses" data-testid="board-uses">
              {uses.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </>
        )}
        {samples.length > 0 && (
          <>
            <h3 lang="ja">例文</h3>
            <ul>
              {samples.map((x) => (
                <li key={x.ja}>
                  <span className="scr-jp" lang="ja">
                    {x.ja}
                  </span>
                  {x.tr}
                </li>
              ))}
            </ul>
          </>
        )}
        {tip}
      </div>
    </div>
  );
}

function SceneBoard({ board, T, onSay }: { board: VirtualBoard | null; T: ClassroomText; onSay: (text: string) => void }) {
  const list = (board?.examples ?? []).slice(0, 8);
  const [at, setAt] = useState(0);
  const ex = list[Math.min(at, list.length - 1)];
  const tokens = useTokens(ex);
  const said = ex?.ja ?? "";
  useEffect(() => onSay(said), [said, onSay]);
  if (!ex) return <p data-testid="board-scene-none">{T.sceneNone}</p>;
  return (
    <>
      <p>{T.sceneAsk}</p>
      <div className="scr-verbs" role="group" aria-label={T.steps.scene}>
        {list.map((x, i) => (
          <button key={i} type="button" className="scr-chalkpick" aria-pressed={x === ex} onClick={() => setAt(i)} aria-label={`${T.example} ${i + 1}`} data-testid={`board-example-${i + 1}`}>
            {x.ja.length <= 7 ? <span lang="ja">{x.ja}</span> : `${T.example} ${i + 1}`}
          </button>
        ))}
      </div>
      <p className="scr-sentence" lang="ja" data-testid="board-sentence">
        <Ruby tokens={tokens} mark={board?.formation ? board.heading : undefined} />
      </p>
      <p className="scr-mean">{ex.tr}</p>
    </>
  );
}

type Ask = { ex: VirtualExample; options: string[] };
const key = (s: string) => [...s].reduce((n, c) => (n * 31 + c.codePointAt(0)!) % 9973, 7);
/** Soal dari contoh pelajaran ini: pilih arti yang benar di antara arti contoh lainnya. Urutannya tetap, tidak acak. */
function questions(board: VirtualBoard | null, first: string[]): Ask[] {
  const list = (board?.examples ?? []).filter((e) => e.tr.trim());
  const trs = [...new Set(list.map((e) => e.tr))];
  return [...list]
    .sort((a, b) => Number(first.includes(b.ja)) - Number(first.includes(a.ja)))
    .slice(0, 5)
    .map((ex) => {
      const others = trs.filter((x) => x !== ex.tr).sort((a, b) => key(a + ex.ja) - key(b + ex.ja)).slice(0, 3);
      return { ex, options: [ex.tr, ...others].sort((a, b) => key(a + ex.tr) - key(b + ex.tr)) };
    });
}

function TryBoard({ board, T, note, onSay, onPractice }: { board: VirtualBoard | null; T: ClassroomText; note: LessonNote; onSay: (text: string) => void; onPractice: () => void }) {
  // Yang masih salah di catatan ditanyakan lebih dulu, daftarnya tidak berubah selama dikerjakan
  const [round, setRound] = useState(() => questions(board, note.page.wrong.map((w) => w.q)));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [missed, setMissed] = useState<Ask[]>([]);
  const q = round[at];
  const tokens = useTokens(q?.ex);
  const said = q?.ex.ja ?? "";
  useEffect(() => onSay(said), [said, onSay]);
  if (!round.length)
    return (
      <>
        <p>{T.sceneNone}</p>
        <button type="button" className="scr-chalkbtn" onClick={onPractice}>
          {T.toPractice}
        </button>
      </>
    );
  if (!q)
    return (
      <div data-testid="board-try-end">
        <p className="scr-mean">{missed.length ? fill(T.tryEnd, { a: round.length - missed.length, n: round.length }) : fill(T.tryAllRight, { n: round.length })}</p>
        <div className="scr-verbs">
          {missed.length > 0 && (
            <button
              type="button"
              className="scr-chalkbtn"
              onClick={() => {
                setRound(missed);
                setMissed([]);
                setAt(0);
                setPicked(null);
              }}
            >
              {T.tryAgain}
            </button>
          )}
          <button type="button" className="scr-chalkbtn" onClick={onPractice}>
            {T.toPractice}
          </button>
        </div>
      </div>
    );
  const right = picked === q.ex.tr;
  const answer = (x: string) => {
    if (picked) return;
    setPicked(x);
    if (q.options.length < 2) return;
    if (x === q.ex.tr) note.patch((p) => ({ wrong: p.wrong.filter((w) => w.q !== q.ex.ja) }));
    else {
      setMissed((m) => [...m, q]);
      note.patch((p) => ({ wrong: [...p.wrong.filter((w) => w.q !== q.ex.ja), { q: q.ex.ja.slice(0, 300), a: q.ex.tr.slice(0, 300) }].slice(-20) }));
    }
  };
  return (
    <div data-testid="board-try">
      <p>
        {fill(T.tryOf, { a: at + 1, n: round.length })}. {q.options.length < 2 ? T.tryRecall : T.tryAsk}
      </p>
      <p className="scr-sentence" lang="ja">
        <Ruby tokens={tokens} />
      </p>
      {q.options.length < 2 ? (
        !picked && (
          <button type="button" className="scr-chalkbtn" onClick={() => answer(q.ex.tr)}>
            {T.tryShow}
          </button>
        )
      ) : (
        <div className="scr-options">
          {q.options.map((o) => (
            <button key={o} type="button" className={`scr-chalkpick${picked && o === q.ex.tr ? " is-right" : picked === o ? " is-wrong" : ""}`} onClick={() => answer(o)} aria-disabled={!!picked} data-right={o === q.ex.tr} data-testid="board-option">
              {o}
            </button>
          ))}
        </div>
      )}
      <div className="scr-answer" aria-live="polite">
        {picked && (
          <>
            <p>{q.options.length < 2 ? q.ex.tr : right ? T.tryRight : fill(T.tryWrong, { a: q.ex.tr })}</p>
            <button
              type="button"
              className="scr-chalkbtn"
              onClick={() => {
                setAt(at + 1);
                setPicked(null);
              }}
              data-testid="board-try-next"
            >
              {T.tryNext}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function ClassBoard({
  lesson,
  lessonKey,
  loading,
  text,
  explained,
  saved,
  onEdit,
  voice,
  note,
  written,
  date,
  name,
  initial,
  onStep,
  onText,
  onTab,
  onFinish,
}: {
  lesson: VirtualLesson | null;
  lessonKey: string;
  loading: boolean;
  /** Teks pelajaran untuk papan bila tidak ada data lain. */
  text?: string;
  explained: Explained;
  /** Papan pelajaran yang disusun akun official (docs/149). */
  saved: LessonBoard | null;
  /** Edit papan, hanya untuk akun official. videoId = papan video yang sedang tampil, null = papan pelajaran. */
  onEdit?: (videoId: string | null) => void;
  voice: ClassVoice;
  note: LessonNote;
  /** Jawaban Sensei yang ditulis ke papan lewat Chat. */
  written: string | null;
  date: string;
  name: string;
  initial: Step;
  onStep: (step: Step) => void;
  /** Tulisan di papan yang sedang tampil, untuk Kamus. */
  onText: (text: string) => void;
  onTab: (tab: "practice" | "material" | "notes" | "explain") => void;
  onFinish: () => void;
}) {
  const { locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const board = lesson?.board ?? null;
  const [step, setStep] = useState<Step>(initial);
  const [mode, setMode] = useState<"live" | "lesson" | null>(null);
  const [page, setPage] = useState(0);
  const [say, setSay] = useState("");
  const [done, setDone] = useState<"no" | "busy" | "yes">("no");
  const shell = useRef<HTMLDivElement>(null);
  // Pelajaran berganti: mulai lagi dari tujuan. Di papan interaktif (mis. kanji berikutnya) langkahnya tetap.
  const [seen, setSeen] = useState(lessonKey);
  if (seen !== lessonKey) {
    setSeen(lessonKey);
    setPage(0);
    setSay("");
    setDone("no");
    if (!(step === "form" && lesson?.live)) setStep("goal");
  }

  const ready = explained.state === "ready";
  const shown = mode ?? (lesson?.live ? "live" : "lesson");
  // Video Sensei selalu didahulukan, lalu papan yang disusun akun official, lalu naskah papan bersuara
  const picked = explained.state === "ready" ? pickView(explained, readPref()) : null;
  const video = picked?.view === "video" ? picked.video : undefined;
  const mine = !video && saved && board ? savedPage(board, saved.captions, locale) : null;
  const pages = step !== "form" || shown !== "lesson" ? [] : mine ? [mine] : ready ? boardPages(explained, readPref(), null, locale) : [];
  const { zoom } = useBoardZoom();
  const at = Math.min(page, Math.max(0, pages.length - 1));

  const examples = board?.examples ?? [];
  const forDictionary =
    step === "goal" || step === "close"
      ? [board?.heading, board?.formation]
      : step === "form"
        ? [board?.heading, board?.formation, pages[at]?.text, say, ...(lesson?.live || !board?.formation ? examples.map((e) => e.ja) : [])]
        : [step === "scene" || step === "try" ? say : ""];
  const words = forDictionary.filter(Boolean).join("\n") || examples.map((e) => e.ja).join("\n") || text || "";
  useEffect(() => onText(words), [words, onText]);

  const dock = useDock();
  const go = (s: Step) => {
    voice.stop();
    note.addStep(step);
    setSay("");
    setStep(s);
    onStep(s);
    const el = shell.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
  };
  const next = STEPS[STEPS.indexOf(step) + 1] as Exclude<Step, "goal"> | undefined;

  const finish = async () => {
    setDone("busy");
    note.patch((p) => ({
      ...boardNote(board),
      steps: [...new Set([...p.steps, "close" as const])],
    }));
    if (!(await note.finish())) return setDone("no");
    setDone("yes");
    ringBell();
    onFinish();
  };

  const nextButton = next ? (
    <button type="button" className="scr-go" onClick={() => go(next)} data-testid="board-next">
      {T.next[next]}
      {GO_ARROW}
    </button>
  ) : done === "yes" ? (
    <button type="button" className="scr-go" onClick={() => onTab(note.local ? "explain" : "notes")} data-testid="board-to-notes">
      {note.local ? T.tabs.explain : T.toNotes}
      {GO_ARROW}
    </button>
  ) : (
    <button type="button" className="scr-go" onClick={() => void finish()} disabled={done === "busy" || note.state === "loading"} data-testid="board-finish">
      {done === "busy" ? T.saving : note.local ? GUEST_TEXT[locale].finish : T.save}
    </button>
  );

  /** Ukuran tulisan, dan tombol edit di papan yang memang bisa diubah di sini. */
  const boardTools = (
    <>
      <BoardZoom />
      {onEdit && step === "form" && shown === "lesson" && (video || board) && (
        <button type="button" className="scr-edit" onClick={() => onEdit(video?.id ?? null)} data-testid="board-edit">
          <PenLine aria-hidden /> <span>{T.editBoard}</span>
        </button>
      )}
    </>
  );

  const own = (children: ReactNode) => (
    <section className={`avr-chalk scr-board is-${step}`} aria-label={`Smartboard ${STEP_JA[step]}`} data-testid="virtual-chalkboard">
      <BoardFit key={step}>
        {children}
        {written && (
          <p className="scr-written" data-testid="board-written">
            <b>{T.sensei}:</b> {written}
          </p>
        )}
      </BoardFit>
      <div className="scr-boardbar">
        {boardTools}
      </div>
      <BoardEdge date={date} name={name} />
    </section>
  );

  /** Papan yang punya susunannya sendiri: papan interaktif dan papan Sensei. */
  const framed = (children: ReactNode) => (
    <section className={`scr-framed is-${shown}`} data-testid="virtual-chalkboard">
      {children}
      {written && (
        <p className="scr-written is-paper" data-testid="board-written">
          <b>{T.sensei}:</b> {written}
        </p>
      )}
      <div className="scr-boardbar is-paper">
        {boardTools}
      </div>
    </section>
  );

  // Hanya kelas yang punya papan interaktif yang perlu memilih papan. Coret bebas ada di tab Catatan (docs/155).
  const modes = step === "form" && lesson?.live && (
    <div className="scr-modes" role="tablist" aria-label="Smartboard">
      {(
        [
          ["live", lesson.live.label],
          ["lesson", ready ? T.explained : T.steps.form],
        ] as const
      ).map(([id, label]) => (
        <button key={id} type="button" role="tab" aria-selected={shown === id} onClick={() => setMode(id)} data-testid={`virtual-board-${id}`}>
          {label}
        </button>
      ))}
    </div>
  );

  let body: ReactNode;
  if (!lesson || (!board && !lesson.live && !ready)) {
    body = loading ? (
      own(<p>{T.loading}</p>)
    ) : text ? (
      <div className="avc-chalk">
        <SlideReader text={text} />
      </div>
    ) : (
      <div className="avr-empty">
        <p>{T.boardEmpty}</p>
        <button type="button" className="scr-btn is-line" onClick={() => onTab("material")}>
          {T.toMaterial}
        </button>
      </div>
    );
  } else if (step === "goal") {
    body = own(
      <>
        <p>
          <span className="scr-goal" lang="ja">
            今日のめあて
          </span>
        </p>
        <p className={`scr-big scr-jp${(board?.heading ?? lesson.title).length > 14 ? " is-long" : ""}`} lang="ja" data-testid="board-heading">
          {board?.heading ?? lesson.title}
        </p>
        {board && <p className="scr-mean">{board.meaning}</p>}
        {lesson.objectives.length > 0 && (
          <ol className="scr-goals">
            {lesson.objectives.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
        )}
      </>,
    );
  } else if (step === "form") {
    body =
      shown === "live" && lesson.live
        ? framed(
            <BoardFit min={0.72}>
              <BoardSoundContext.Provider value={{ canSpeak: voice.canSpeak, speak: (x) => void voice.speak(x) }}>{lesson.live.node}</BoardSoundContext.Provider>
            </BoardFit>,
          )
        : pages.length
          ? framed(<SmartBoard pages={pages} index={at} onPick={setPage} />)
          : explained.state === "loading"
            ? own(<p>{T.loading}</p>)
            : board
              ? own(<FormBoard key={lessonKey} board={board} T={T} onSay={setSay} />)
              : own(<p>{T.loading}</p>);
  } else if (step === "scene") {
    body = own(<SceneBoard key={lessonKey} board={board} T={T} onSay={setSay} />);
  } else if (step === "try") {
    body = own(note.state === "loading" ? <p>{T.loading}</p> : <TryBoard key={lessonKey} board={board} T={T} note={note} onSay={setSay} onPractice={() => onTab("practice")} />);
  } else {
    body = own(
      <>
        <p>
          <span className="scr-goal" lang="ja">
            まとめ
          </span>
        </p>
        <div className="scr-close">
          <div>
            <p className="scr-closing scr-jp" lang="ja">
              {board?.formation ?? board?.heading ?? lesson.title}
            </p>
            {board && <p className="scr-mean">{board.meaning}</p>}
          </div>
          {done === "yes" && <Stamp fresh />}
        </div>
        <label htmlFor="scr-sentence">{board && board.heading.length <= 14 ? fill(T.write, { p: board.heading }) : T.writePlain}</label>
        <textarea
          id="scr-sentence"
          className="scr-write"
          lang="ja"
          rows={2}
          maxLength={300}
          placeholder={T.writeHint}
          value={note.page.sentence}
          onChange={(e) => {
            note.patch({ sentence: e.target.value });
            if (done === "yes") setDone("no");
          }}
          disabled={note.state === "loading"}
          data-testid="board-sentence-input"
        />
        <p className="scr-status" role="status" aria-live="polite">
          {note.state === "failed" ? T.saveFailed : done === "yes" ? (note.local ? GUEST_TEXT[locale].finished : T.saved) : ""}
        </p>
      </>,
    );
  }

  const stepAt = STEPS.indexOf(step);
  const stepButtons = STEPS.map((s) => {
    const ok = s !== step && note.page.steps.includes(s);
    return (
      <button key={s} type="button" aria-pressed={s === step} aria-label={`${STEP_JA[s]} ${T.steps[s]}`} title={T.steps[s]} onClick={() => go(s)} data-testid={`board-step-${s}`}>
        <span className="scr-jp" lang="ja">
          {STEP_JA[s]}
        </span>
        {ok && (
          <svg width="18" height="15" viewBox="0 0 18 15" role="img" aria-label={T.done}>
            <path d="M1.5 8l5 5L16 2" fill="none" stroke="#1f6b45" strokeWidth="3.4" />
          </svg>
        )}
      </button>
    );
  });
  const listButton = (
    <button type="button" className="scr-list" onClick={() => onTab("material")} data-testid="board-material-list">
      {T.tabs.material}
    </button>
  );

  return (
    <div ref={shell} className="scr-boards" style={{ "--zoom": zoom / 100 } as CSSProperties} data-testid="class-board" data-step={step}>
      {modes}
      {/* Layar TV di dinding studio (docs/220): isi papan tampil di dalamnya */}
      <div className="scr-tv">{body}</div>
      {dock?.left ? (
        <>
          {createPortal(
            <div className="scr-steps is-col" role="group" aria-label={T.stepsLabel}>
              {stepButtons}
            </div>,
            dock.left,
          )}
          {createPortal(
            <>
              <button type="button" className="scr-turn" disabled={stepAt === 0} aria-label={T.steps[STEPS[Math.max(0, stepAt - 1)]]} onClick={() => go(STEPS[stepAt - 1])} data-testid="board-prev">
                ‹
              </button>
              <span className="scr-count">
                {stepAt + 1} / {STEPS.length} <b lang="ja">{STEP_JA[step]}</b>
              </span>
              <button type="button" className="scr-turn" disabled={stepAt === STEPS.length - 1} aria-label={T.steps[STEPS[Math.min(STEPS.length - 1, stepAt + 1)]]} onClick={() => go(STEPS[stepAt + 1])} data-testid="board-forward">
                ›
              </button>
              {listButton}
              {nextButton}
            </>,
            dock.own,
          )}
        </>
      ) : (
        <div className="scr-steps" role="group" aria-label={T.stepsLabel}>
          {stepButtons}
          {listButton}
          {nextButton}
        </div>
      )}
    </div>
  );
}
