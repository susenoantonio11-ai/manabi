"use client";

/** Meja soal dan kuis (docs/131): AI menulis draf dari topik, teks, atau materi, lalu ditinjau di QuizRoom sebelum terbit. */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { studioListSchema, type StudioItem } from "@/lib/content-studio-schemas";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { QUIZ_URL, quizListSchema, quizSchema, quizSetupSchema, type QuizExam, type QuizSetup, type QuizSummary } from "@/lib/quizzes";
import { categorySchema, type Category } from "@/lib/schemas";
import { KIND_JA, KIND_NAME, type DeskText } from "./desk-text";
import { needsCheck, ofQuiz, type Row } from "./next-up";
import { Field, Head, Notice, Pick, Rule, message } from "./parts";
import { QuizRoom } from "./quiz-room";

const CATS: Category[] = ["kanji", "vocabulary", "grammar", "reading", "listening"];
const COUNTS = [5, 10, 15, 20] as const;
/** Materi yang sudah punya isi terbaca. */
const READ = new Set(["needs_review", "ready_to_publish", "published", "unpublished"]);

export function QuizDesk({ T, go, onNext }: { T: DeskText; go: (p: Record<string, string | null>) => void; onNext: (r: Row) => void }) {
  const params = useSearchParams();
  const id = params.get("quiz");
  const [setup, setSetup] = useState<QuizSetup | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    api(`${QUIZ_URL}/setup`, quizSetupSchema).then((d) => alive && setSetup(d), () => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);
  if (failed) return <Notice tone="warn" text={T.failed} />;
  if (!setup) return <p className="t-em">{T.loading}</p>;
  if (id) return <QuizRoom key={id} T={T} id={id} setup={setup} onBack={() => go({ quiz: null })} onNext={onNext} />;
  return <Composer T={T} setup={setup} onOpen={(quiz) => go({ quiz })} />;
}

function Composer({ T, setup, onOpen }: { T: DeskText; setup: QuizSetup; onOpen: (id: string) => void }) {
  const { locale } = useI18n();
  const params = useSearchParams();
  const names = KIND_NAME[locale];
  const [quizzes, setQuizzes] = useState<QuizSummary[] | null>(null);
  const [materials, setMaterials] = useState<StudioItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [exam, setExam] = useState<QuizExam>(params.get("exam") === "jft" ? "jft" : "jlpt");
  const [level, setLevel] = useState(Number(params.get("lv")) || (params.get("exam") === "jft" ? 4 : 5));
  const [cat, setCat] = useState<Category>(categorySchema.catch("grammar").parse(params.get("kelas")));
  const [kinds, setKinds] = useState<string[]>([]);
  const [base, setBase] = useState<"topic" | "text" | "material">(params.get("from") ? "material" : "topic");
  const [topic, setTopic] = useState("");
  const [text, setText] = useState("");
  const [from, setFrom] = useState(params.get("from") ?? "");
  const [count, setCount] = useState(10);
  const [own, setOwn] = useState(false);
  const [hard, setHard] = useState(3);
  const [wish, setWish] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api(QUIZ_URL, quizListSchema).then((d) => alive && setQuizzes(d), () => alive && setFailed(true));
    api("/content-studio/items", studioListSchema).then((d) => alive && setMaterials(d.items.filter((x) => READ.has(x.stage))), () => alive && setMaterials([]));
    return () => {
      alive = false;
    };
  }, []);

  const allowed = setup.kinds[exam]?.[cat] ?? [];
  const need = base === "topic" ? !topic.trim() && T.needTopic : base === "text" ? !text.trim() && T.needText : !from && T.needMaterial;
  const mute = cat === "listening" && !setup.voice;

  async function make(n: number) {
    setBusy(true);
    setError(null);
    try {
      const d = await api(QUIZ_URL, quizSchema, {
        method: "POST",
        body: {
          title: title.trim(),
          exam,
          jlpt_level: level,
          category: cat,
          kinds: kinds.length ? kinds : allowed,
          topic: topic.trim(),
          source_text: base === "text" ? text.trim() : "",
          source_material_id: base === "material" && from ? from : null,
          difficulty: hard,
          count: n,
          note: wish.trim(),
        },
      });
      onOpen(d.id);
    } catch (err) {
      setError(message(err, T.notSaved));
      setBusy(false);
    }
  }
  const write = (at: string) => (
    <button type="button" className="t-go" disabled={busy || !setup.ai || !!need} onClick={() => make(count)} data-testid={`${at}-write`}>
      {fill(T.write, { n: count })}
    </button>
  );
  return (
    <div className="t-gd" data-testid="quiz-desk">
      <div className="t-main">
        {failed ? (
          <Notice tone="warn" text={T.failed} />
        ) : (
          !!quizzes?.length && (
            <section className="t-sc">
              <Head title={T.quizList} />
              <ul className="t-rows t-quizzes mnb-scroll" data-testid="quiz-list">
                {[...quizzes].sort((a, b) => Number(needsCheck(ofQuiz(b))) - Number(needsCheck(ofQuiz(a)))).map((x) => (
                  <li key={x.id}>
                    <button type="button" onClick={() => onOpen(x.id)} data-testid={`quiz-open-${x.id}`}>
                      <b>{x.title}</b>
                      <span>
                        {x.exam.toUpperCase()} N{x.jlpt_level}, {T.cls[x.category]}, {x.status === "draft" ? fill(T.checkedOf, { a: x.checked, b: x.total }) : fill(T.nQuestions, { n: x.total })}
                      </span>
                    </button>
                    <em className={`t-stage is-${x.status}`}>{T.status[x.status]}</em>
                  </li>
                ))}
              </ul>
            </section>
          )
        )}
        <section className="t-sc">
          <Head title={T.quizNew} note={T.quizNewSub} />
          <Rule title={T.exam}>
            <Pick
              label={T.exam}
              options={["jlpt", "jft"] as const}
              value={exam}
              text={(x) => T.exams[x]}
              onPick={(x) => {
                setExam(x);
                setKinds([]);
                setLevel(x === "jft" ? 4 : level);
              }}
              testId="quiz-exam"
            />
          </Rule>
          <Rule title={T.level}>
            <Pick label={T.level} options={exam === "jft" ? [5, 4] : [5, 4, 3, 2, 1]} value={level} text={(n) => `N${n}`} onPick={setLevel} testId="quiz-level" />
          </Rule>
          <Rule title={T.klass}>
            <Pick
              label={T.klass}
              options={CATS.filter((c) => setup.kinds[exam]?.[c]?.length)}
              value={cat}
              text={(c) => T.cls[c]}
              onPick={(c) => {
                setCat(c);
                setKinds([]);
              }}
              className="is-5"
              testId="quiz-class"
            />
          </Rule>
          <Rule title={T.kinds}>
            <div className="t-mm" role="group" aria-label={T.kinds}>
              <button type="button" className="is-all" aria-pressed={!kinds.length} onClick={() => setKinds([])} data-testid="quiz-kind-all">
                {T.kindsAll}
              </button>
              {allowed.map((x) => (
                <button key={x} type="button" aria-pressed={kinds.includes(x)} onClick={() => setKinds((l) => (l.includes(x) ? l.filter((y) => y !== x) : allowed.filter((y) => y === x || l.includes(y))))} data-testid={`quiz-kind-${x}`}>
                  <i aria-hidden />
                  <span>
                    <span lang="ja">{KIND_JA[x] ?? x}</span>
                    {names[x] && <small>{names[x]}</small>}
                  </span>
                </button>
              ))}
            </div>
          </Rule>
        </section>
        <section className="t-sc">
          <Head title={T.about} />
          <Rule title={T.base}>
            <Pick label={T.base} options={["topic", "text", "material"] as const} value={base} text={(x) => T.bases[x]} onPick={setBase} testId="quiz-base" />
          </Rule>
          <div className="t-fs">
            {base === "text" && (
              <Field label={T.bases.text} wide beside>
                <textarea rows={8} lang="ja" maxLength={12000} placeholder={T.textPh} value={text} onChange={(e) => setText(e.target.value)} data-testid="quiz-text" />
              </Field>
            )}
            {base === "material" &&
              (materials && !materials.length ? (
                <p className="is-wide">{T.materialNone}</p>
              ) : (
                <Field label={T.materialPick} wide beside>
                  <select value={from} onChange={(e) => setFrom(e.target.value)} data-testid="quiz-from">
                    <option value="">{materials ? T.materialPick : T.loading}</option>
                    {materials?.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title}
                        {x.jlpt_level ? ` (N${x.jlpt_level})` : ""}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
            <Field label={T.topic} wide beside>
              <input value={topic} maxLength={200} placeholder={T.topicPh} onChange={(e) => setTopic(e.target.value)} data-testid="quiz-topic" />
            </Field>
            <Field label={T.wish} wide beside>
              <input value={wish} maxLength={500} placeholder={T.wishPh} onChange={(e) => setWish(e.target.value)} data-testid="quiz-wish" />
            </Field>
          </div>
          <Rule title={T.count}>
            <Pick label={T.count} options={[...COUNTS, 0]} value={own ? 0 : count} text={(n) => n || T.own} onPick={(n) => (n ? (setOwn(false), setCount(n)) : setOwn(true))} testId="quiz-count" />
            {own && (
              <div className="t-st">
                <button type="button" aria-label="-" disabled={count <= 1} onClick={() => setCount(count - 1)}>
                  −
                </button>
                <output>{fill(T.nQuestions, { n: count })}</output>
                <button type="button" aria-label="+" disabled={count >= 40} onClick={() => setCount(count + 1)}>
                  +
                </button>
              </div>
            )}
          </Rule>
          <Rule title={T.hard}>
            <Pick label={T.hard} options={[2, 3, 4]} value={hard} text={(n) => T.hards[n]} onPick={setHard} testId="quiz-hard" />
          </Rule>
        </section>
      </div>
      <aside className="t-side">
        <div className="t-tk">
          <div className="p1">
            <p className="k" lang="ja">
              {T.quizTicket}
            </p>
            <Field label={T.quizName}>
              <input value={title} maxLength={120} placeholder={T.quizNamePh} onChange={(e) => setTitle(e.target.value)} data-testid="quiz-title" />
            </Field>
            <dl>
              <div>
                <dt>{T.exam}</dt>
                <dd>
                  {T.exams[exam]}, N{level}
                </dd>
              </div>
              <div>
                <dt>{T.klass}</dt>
                <dd>{T.cls[cat]}</dd>
              </div>
              <div>
                <dt>{T.count}</dt>
                <dd>{fill(T.nQuestions, { n: count })}</dd>
              </div>
            </dl>
          </div>
          <div className="p2">
            <ol className="t-flow">
              {T.flow.map((x, i) => (
                <li key={x}>
                  <i>{i + 1}</i>
                  {x}
                </li>
              ))}
            </ol>
            {write("quiz")}
            {setup.ai && need && <p className="t-kt">{need}</p>}
            <button type="button" className="t-kc is-wide" disabled={busy} onClick={() => make(0)} data-testid="quiz-manual">
              {T.writeSelf}
            </button>
            {!setup.ai && (
              <>
                <Notice tone="warn" text={T.aiOff} testId="quiz-ai-off" />
                <Link href="/settings" className="t-ln">
                  {T.aiSettings}
                </Link>
              </>
            )}
            {cat === "listening" && <Notice tone={mute ? "warn" : "ok"} text={mute ? T.voiceOff : T.voiceNeed} testId="quiz-voice" />}
            {error && <Notice tone="warn" text={error} testId="quiz-error" />}
          </div>
        </div>
      </aside>
      <div className="t-br">
        <p>
          <b>
            {exam.toUpperCase()} N{level}, {T.cls[cat]}
          </b>
          {need || topic || fill(T.nQuestions, { n: count })}
        </p>
        {write("quiz-bar")}
      </div>
    </div>
  );
}
