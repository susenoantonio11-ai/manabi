"use client";

/** Meja tinjau satu kuis (docs/131): baca, ubah, ganti, tandai, buat audio, terbitkan. Hanya soal yang ditandai guru yang terbit. */
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { VoiceSources } from "@/components/sources/voice-sources";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { mediaUrl } from "@/lib/media-schemas";
import { prepStartHref } from "@/lib/prep-links";
import { adminQuestionPath } from "@/lib/question-links";
import { QUIZ_URL, hasError, isGood, isReady, quizSchema, type Quiz, type QuizItem, type QuizSetup } from "@/lib/quizzes";
import { KIND_JA, KIND_NAME, type DeskText } from "./desk-text";
import { NextButton, NextUp, useQueue, type Row } from "./next-up";
import { PackNumbers } from "./pack-parts";
import { Head, Notice, Pick, Sure, Tick, message } from "./parts";
import { QuestionCard } from "./question-card";

const SHOWS = ["all", "todo", "look"] as const;
const needsLook = (x: QuizItem) => !x.question_id && (hasError(x) || x.key_check.state === "differ" || x.issues.some((i) => i.code === "already_exists"));

export function QuizRoom({ T, id, setup, onBack, onNext }: { T: DeskText; id: string; setup: QuizSetup; onBack: () => void; onNext: (r: Row) => void }) {
  const { locale } = useI18n();
  const url = `${QUIZ_URL}/${id}`;
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState<(typeof SHOWS)[number]>("all");
  const [swap, setSwap] = useState<{ id: string; note: string } | null>(null);
  const [kind, setKind] = useState("");
  const [more, setMore] = useState(5);

  const load = useCallback(() => api(url, quizSchema).then(setQuiz), [url]);
  useEffect(() => {
    load().catch((err) => setError(message(err, T.failed)));
  }, [load, T]);
  /** Tidak ada lagi yang siap diterbitkan di kuis ini: yang berikutnya langsung ditawarkan. */
  const done = !!quiz && quiz.status === "published" && !quiz.items.some(isReady);
  const others = useQueue(T, id, done);
  const working = !!quiz && (quiz.status === "writing" || quiz.voicing);
  useEffect(() => {
    if (!working) return;
    const t = window.setInterval(() => load().catch(() => undefined), 2500);
    return () => window.clearInterval(t);
  }, [working, load]);

  /** Setiap tindakan memulangkan kuis terbaru dari server, jadi layar tidak pernah menebak hasilnya. */
  async function act(name: string, path: string, method: "POST" | "PUT" | "PATCH" | "DELETE", body?: unknown) {
    setBusy(name);
    setError(null);
    try {
      setQuiz(await api(url + path, quizSchema, { method, body }));
      return true;
    } catch (err) {
      setError(message(err, T.notSaved));
      return false;
    } finally {
      setBusy(null);
    }
  }
  async function removeQuiz() {
    setBusy("delete");
    try {
      await api(url, null, { method: "DELETE" });
      onBack();
    } catch (err) {
      setError(message(err, T.notSaved));
      setBusy(null);
    }
  }

  if (!quiz) return error ? <Notice tone="warn" text={error} /> : <p className="t-em">{T.loading}</p>;
  const writing = quiz.status === "writing";
  const off = !!busy || working;
  const ready = quiz.items.filter(isReady);
  const good = quiz.items.filter(isGood);
  const open = quiz.items.filter((x) => !x.question_id);
  const markable = open.filter((x) => !hasError(x));
  const allChecked = !!markable.length && markable.every((x) => x.checked);
  const doubtful = markable.filter((x) => x.key_check.state === "differ").length;
  const mute = quiz.category === "listening" ? quiz.items.filter((x) => !x.audio && !x.question_id && x.passage_ja.trim()) : [];
  const unsure = setup.ai ? quiz.items.filter((x) => !x.question_id && x.key_check.state === "none" && !hasError(x)) : [];
  const live = quiz.items.filter((x) => x.question_id).length;
  const rows = quiz.items.map((x, i) => ({ x, no: i + 1 })).filter(({ x }) => show === "all" || (show === "todo" ? !x.checked && !x.question_id : needsLook(x)));
  const numbers = (l: number[]) => l.join(", ");
  const publish = (at: string) => (
    <button type="button" className="t-go" disabled={off || !ready.length} onClick={() => act("publish", "/publish", "POST")} data-testid={`${at}-publish`}>
      {busy === "publish" ? T.publishing : fill(T.publishN, { n: ready.length })}
    </button>
  );

  /** Satu klik menandai (atau membatalkan) semua soal yang belum terbit. Soal yang isinya masih salah tidak bisa ditandai, sama seperti di server. */
  const checkAll = (at: string) =>
    !!open.length &&
    !writing && (
      <div className={`t-all is-${at}`}>
        <Tick
          checked={allChecked}
          disabled={off || !markable.length}
          onChange={(v) => act("all", "/check", "POST", { ids: markable.filter((x) => x.checked !== v).map((x) => x.id), checked: v })}
          testId={`${at}-check-all`}
        >
          {fill(T.checkAll, { n: markable.length })}
        </Tick>
        {!!doubtful && <p className="t-kt">{fill(T.checkAllDoubt, { n: doubtful })}</p>}
        {open.length > markable.length && <p className="t-kt">{fill(T.checkAllWrong, { n: open.length - markable.length })}</p>}
      </div>
    );

  return (
    <div className="t-gd" data-testid="quiz-room" data-status={quiz.status}>
      <div className="t-main">
        <button type="button" className="t-ln" onClick={onBack} data-testid="quiz-back">
          {T.back}
        </button>
        <section className="t-sc">
          <Head title={quiz.title} note={[`${quiz.exam.toUpperCase()} N${quiz.jlpt_level}`, T.cls[quiz.category], quiz.topic, quiz.source_title].filter(Boolean).join(", ")}>
            <em className={`t-stage is-${quiz.status}`} data-testid="quiz-status">
              {T.status[quiz.status]}
            </em>
          </Head>
          {writing && (
            <div className="t-write" role="status" data-testid="quiz-writing">
              <b>{fill(T.writingN, { a: quiz.total, b: quiz.wanted })}</b>
              <span className="t-meter">
                <i style={{ width: `${Math.max(3, (quiz.total / Math.max(1, quiz.wanted)) * 100)}%` }} />
              </span>
              <span>{T.writingNote}</span>
            </div>
          )}
          {quiz.error && <Notice tone="warn" text={quiz.error} testId="quiz-failed" />}
          {quiz.items.length > 5 && (
            <div className="t-pad">
              <Pick label={T.show} options={SHOWS} value={show} text={(s) => T.shows[s]} onPick={setShow} testId="quiz-show" />
            </div>
          )}
          {checkAll("list")}
          {!rows.length && !writing && <p className="t-em">{T.nothingHere}</p>}
          {rows.map(({ x, no }) => {
            const look = x.issues.filter((i) => T.issue[i.code] !== "" && !(i.code === "no_audio" && !x.passage_ja.trim()));
            const k = x.key_check;
            const locked = !!x.question_id;
            return (
              <QuestionCard
                key={x.id}
                T={T}
                no={no}
                testId={`quiz-q-${no}`}
                tone={locked || x.checked ? "ok" : needsLook(x) ? "look" : undefined}
                kind={
                  <>
                    <span lang="ja">{KIND_JA[x.kind] ?? x.kind}</span> {KIND_NAME[locale][x.kind]}
                  </>
                }
                tags={
                  <>
                    <span>{x.by_ai ? T.byAi : T.byYou}</span>
                    {x.edited && x.by_ai && <span>{T.edited}</span>}
                    {locked ? <span className="is-ok">{T.live}</span> : setup.ai && <span className={k.state === "match" ? "is-ok" : k.state === "differ" ? "is-look" : ""}>{T.key[k.state]}</span>}
                  </>
                }
                q={{ passage: x.passage_ja, stem: x.stem_ja, target: x.target_text, options: x.options, answer: x.answer, explanation: x.explanation_id, translation: x.translation_id, notes: x.option_notes, point: x.key_point }}
                hasPassage={!!x.passage_ja || x.issues.some((i) => i.code === "no_passage" || i.code === "no_script")}
                listening={quiz.category === "listening"}
                wholeSentence={x.full_ja}
                locked={locked || writing}
                busy={off}
                onAnswer={(n) => act(x.id, `/items/${x.id}`, "PUT", { ...body(x), answer: n })}
                onSave={(q) =>
                  act(x.id, `/items/${x.id}`, "PUT", { kind: x.kind, passage_ja: q.passage, stem_ja: q.stem, target_text: q.target, options: q.options, answer: q.answer || 1, translation_id: q.translation ?? "", explanation_id: q.explanation, option_notes: q.notes ?? [], key_point: q.point ?? "" })
                }
                checks={
                  <>
                    {x.question_id && (
                      <Link href={adminQuestionPath(x.question_id)} className="t-ln" data-testid={`quiz-q-${no}-edit-live`}>
                        {T.editLive}
                      </Link>
                    )}
                    {x.audio && (
                      <div className="t-audio">
                        <audio controls preload="none" src={mediaUrl(x.audio.asset_id)} data-testid={`quiz-q-${no}-audio`} />
                      </div>
                    )}
                    {k.state === "differ" && !locked && (
                      <p className="t-look">
                        {k.problem || (k.answer && k.answer !== x.answer ? fill(T.keyDiffer, { x: k.answer }) : k.others.length ? fill(T.keyOthers, { x: numbers(k.others) }) : T.keyNone)}
                      </p>
                    )}
                    {look.map((i) => (
                      <p key={i.code} className={i.level === "error" ? "t-look" : "t-kt"}>
                        {T.issue[i.code] ?? i.code}
                      </p>
                    ))}
                    {busy === `swap-${x.id}` ? (
                      <p className="t-kt" role="status">
                        {T.rewriting}
                      </p>
                    ) : (
                      swap?.id === x.id && (
                        <form
                          className="t-swap"
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (await act(`swap-${x.id}`, `/items/${x.id}/rewrite`, "POST", { note: swap.note })) setSwap(null);
                          }}
                        >
                          <input aria-label={T.rewritePh} placeholder={T.rewritePh} maxLength={500} value={swap.note} onChange={(e) => setSwap({ id: x.id, note: e.target.value })} />
                          <button type="submit" className="t-kc is-hi" disabled={off} data-testid={`quiz-q-${no}-rewrite-go`}>
                            {T.rewriteGo}
                          </button>
                          <button type="button" className="t-kc" onClick={() => setSwap(null)}>
                            {T.cancel}
                          </button>
                        </form>
                      )
                    )}
                  </>
                }
                actions={
                  <>
                    <Tick checked={x.checked} disabled={off} onChange={(v) => act(x.id, "/check", "POST", { ids: [x.id], checked: v })} testId={`quiz-q-${no}-checked`}>
                      {T.checked}
                    </Tick>
                    {setup.ai && swap?.id !== x.id && (
                      <button type="button" className="t-kc" disabled={off} onClick={() => setSwap({ id: x.id, note: "" })} data-testid={`quiz-q-${no}-rewrite`}>
                        {T.rewrite}
                      </button>
                    )}
                    <Sure T={T} label={T.remove} ask={T.removeAsk} disabled={off} onYes={() => act(x.id, `/items/${x.id}`, "DELETE")} testId={`quiz-q-${no}-remove`} />
                  </>
                }
              />
            );
          })}
        </section>
        {!writing && quiz.total < 40 && (
          <section className="t-sc t-add">
            {setup.ai && (
              <div className="t-row">
                <Pick label={T.count} options={[1, 5, 10]} value={more} text={(n) => n} onPick={setMore} testId="quiz-more-n" />
                <button type="button" className="t-kc is-hi" disabled={off || quiz.total + more > 40} onClick={() => act("more", "/more", "POST", { count: more, note: "" })} data-testid="quiz-more">
                  {fill(T.addAi, { n: more })}
                </button>
              </div>
            )}
            <div className="t-row">
              <select aria-label={T.form} value={kind || quiz.kinds[0]} onChange={(e) => setKind(e.target.value)} data-testid="quiz-add-kind">
                {(setup.kinds[quiz.exam]?.[quiz.category] ?? quiz.kinds).map((x) => (
                  <option key={x} value={x}>
                    {KIND_JA[x] ?? x} {KIND_NAME[locale][x] ?? ""}
                  </option>
                ))}
              </select>
              <button type="button" className="t-kc" disabled={off} onClick={() => act("add", `/items?kind=${encodeURIComponent(kind || quiz.kinds[0])}`, "POST")} data-testid="quiz-add">
                {T.addSelf}
              </button>
            </div>
          </section>
        )}
      </div>
      <aside className="t-side">
        {done && <NextUp T={T} rows={others} done onOpen={onNext} />}
        <div className="t-tk" data-testid="quiz-ticket">
          <div className="p1">
            <p className="k" lang="ja">
              {T.quizTicket}
            </p>
            <p className="t-big">
              <b>{quiz.items.filter((x) => x.checked || x.question_id).length}</b> / {quiz.total}
            </p>
            <p>{T.checked}</p>
            {checkAll("ticket")}
            {!!quiz.items.length && (
              <div className={`t-dots mnb-scroll${done ? " is-short" : ""}`} aria-hidden>
                {quiz.items.map((x, i) => (
                  <i key={x.id} className={x.question_id ? "is-live" : x.checked ? "is-ok" : needsLook(x) ? "is-look" : ""}>
                    {i + 1}
                  </i>
                ))}
              </div>
            )}
          </div>
          <div className="p2">
            {!!good.length && (
              <>
                <button type="button" className="t-kc is-wide" disabled={off} onClick={() => act("mark", "/check", "POST", { ids: good.map((x) => x.id), checked: true })} data-testid="quiz-mark-good">
                  {fill(T.markGood, { n: good.length })}
                </button>
                <p className="t-kt">{T.markGoodNote}</p>
              </>
            )}
            {!!unsure.length && !writing && (
              <button type="button" className="t-kc is-wide" disabled={off} onClick={() => act("recheck", "/recheck", "POST")} data-testid="quiz-recheck">
                {busy === "recheck" ? T.rechecking : fill(T.recheck, { n: unsure.length })}
              </button>
            )}
            {(!!mute.length || quiz.voicing) && !writing && (
              <button type="button" className="t-kc is-wide" disabled={off || !setup.voice} onClick={() => act("audio", "/audio", "POST")} data-testid="quiz-audio">
                {quiz.voicing ? T.makingAudio : fill(T.makeAudio, { n: mute.length })}
              </button>
            )}
            {quiz.category === "listening" && <p className="t-kt">{setup.voice ? <VoiceSources /> : T.voiceOff}</p>}
            {(!done || live < quiz.total) && publish("quiz")}
            {!ready.length && live < quiz.total && !writing && <p className="t-kt">{T.publishNone}</p>}
            {error && <Notice tone="warn" text={error} testId="quiz-error" />}
            {!!live && (
              <div className="t-live" data-testid="quiz-live">
                <p>{fill(T.liveQuiz, { n: live })}</p>
                <PackNumbers T={T} id={quiz.record_id} live={quiz.status === "published" ? String(live) : ""} />
                <Link href={prepStartHref({ exam: quiz.exam, level: quiz.jlpt_level, cat: quiz.category })} className="t-ln">
                  {T.tryIt}
                </Link>
                <Sure T={T} label={T.withdraw} ask={T.withdrawAsk} disabled={off} onYes={() => act("withdraw", "/withdraw", "POST")} testId="quiz-withdraw" />
              </div>
            )}
            {!live && !working && <Sure T={T} label={T.deleteQuiz} ask={T.deleteAsk} disabled={off} onYes={removeQuiz} testId="quiz-delete" />}
          </div>
        </div>
        {!done && <NextUp T={T} rows={others} done={false} onOpen={onNext} />}
      </aside>
      <div className="t-br">
        <p>
          <b>{fill(T.checkedOf, { a: quiz.items.filter((x) => x.checked || x.question_id).length, b: quiz.total })}</b>
          {T.status[quiz.status]}
        </p>
        {done && others?.length ? <NextButton T={T} next={others[0]} onOpen={onNext} testId="next-bar" /> : publish("quiz-bar")}
      </div>
    </div>
  );
}

const body = (x: QuizItem) => ({ kind: x.kind, passage_ja: x.passage_ja, stem_ja: x.stem_ja, target_text: x.target_text, options: x.options, answer: x.answer, translation_id: x.translation_id, explanation_id: x.explanation_id, option_notes: x.option_notes, key_point: x.key_point });
