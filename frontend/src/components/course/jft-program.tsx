"use client";

/**
 * Persiapan & Simulasi Ujian JFT (/course/jft), docs/197, desain dipilih user 2026-12-29: buku ujian di bagian atas, garis nilai tiga
 * level, satu soal per bagian ujian, peta 60 pertemuan dari buku JFT, aturan simulasi dengan hasil simulasi terakhir milik siswa, lalu
 * kalimat pertama di tempat kerja. Progres pelajaran dari perangkat ini (useJftProgress), judul pertemuan dari curriculum-data.ts.
 */
import { Volume2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CURRICULUM_PATH, JFT_BOOK, JFT_PARTS } from "@/components/about/curriculum-data";
import { useAuth } from "@/components/auth/auth-provider";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import "@/components/intro/intro-explain.css";
import "@/components/grammar/grammar-explain.css";
import { ClassBackButton } from "@/components/layout/page-back";
import { SenseiLessonStrip } from "@/components/lesson/sensei-lesson-strip";
import { VoiceSources } from "@/components/sources/voice-sources";
import { COURSE_LABEL_JFT, PROGRAM_CRUMB, PROGRAMS_HREF } from "@/lib/course-labels";
import { examSetupHref, sessionHref, sessionScore, sessionType } from "@/lib/exam-room";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { speakJa, stopJa } from "@/lib/ja-voice";
import { JFT_BOOK_CLASS, jftBookLessonHref } from "@/lib/jft-book";
import { classLessons, jftClass } from "@/lib/jft-curriculum";
import { classFrontHref } from "@/lib/practice-links";
import type { SessionBrief } from "@/lib/practice-schemas";
import { prepStartHref } from "@/lib/prep-links";
import { useVoicePace } from "@/lib/sensei-voice";
import { JftExamBook } from "./jft-exam-book";
import { useJftProgress } from "./jft-progress";
import { PARTS } from "./jft-samples";
import { JFT_TEXT, type JftGoal, type JftText } from "./jft-text";
import { fill } from "./jlpt-text";
import { scoreOf, useLastSession } from "./use-last-session";
import "./jft-program.css";

const LEVELS = [
  { name: "A1", from: 145, to: 174 },
  { name: "A2.1", from: 175, to: 199 },
  { name: "A2.2", from: 200, to: 250 },
];
const BOOK_PAGE = `${CURRICULUM_PATH}${JFT_BOOK.home}`;
const PREP = prepStartHref({ exam: "jft", level: 4, cat: null });

export function JftProgram() {
  const { locale } = useI18n();
  const T = JFT_TEXT[locale];
  useWidePage();
  useVoicePace("jft");
  const { user } = useAuth();
  const { p } = useJftProgress(user?.id);
  const recent = p.activity[0];
  return (
    <div className="ix gx jp" data-testid="jft-hub">
      <section className="gx-hero" aria-labelledby="jp-title">
        <div className="mcl-crumbs">
          <ClassBackButton fallback={PROGRAMS_HREF} />
          <nav aria-label="Breadcrumb" className="mcl-crumb-list">
            <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
            <span aria-hidden>›</span>
            <strong aria-current="page">{COURSE_LABEL_JFT}</strong>
          </nav>
        </div>
        <div className="lp-wrap gx-row">
          <div className="gx-say">
            <p className="ix-name">{COURSE_LABEL_JFT} <span lang="ja">試験対策</span></p>
            <h1 id="jp-title"><span>{T.title[0]} </span><span>{T.title[1]}</span></h1>
            <p className="ix-lead">{T.lead}</p>
            <div className="ix-go">
              <Link href={recent ? classFrontHref(`/course/jft/${recent.cat}`, { lesson: recent.lesson }) : JFT_BOOK_CLASS} className="ix-cta" data-testid="jft-start">{recent ? T.resume : T.start}</Link>
              <a href="#simulasi">{T.see}</a>
            </div>
          </div>
          <JftExamBook T={T} />
        </div>
      </section>
      <Target T={T} />
      <Parts T={T} done={p.done} />
      <Plan T={T} />
      <div className="lp-wrap jp-strip"><SenseiLessonStrip program="jft" kinds={["vocabulary", "reading", "listening", "conversation"]} /></div>
      <Simulation T={T} />
      <Work T={T} />
    </div>
  );
}

function Target({ T }: { T: JftText }) {
  const [level, setLevel] = useState(2);
  return (
    <section id="target" className="jp-target" aria-labelledby="jp-target">
      <div className="lp-wrap">
        <div>
          <h2 id="jp-target">{T.targetTitle}</h2>
          <p className="ix-lead">{T.targetLead}</p>
        </div>
        <div>
          <div className="jp-scale" role="group" aria-label={T.scaleGroup}>
            <span className="jp-below"><small>10</small></span>
            {LEVELS.map((l, i) => (
              <button key={l.name} type="button" style={{ flexGrow: l.to - l.from + 1 }} aria-pressed={i === level} onClick={() => setLevel(i)} data-testid={`jft-level-${l.name}`}>
                <b>{l.name}</b><small>{l.from}</small>
              </button>
            ))}
            <small className="jp-end">250</small>
          </div>
          <dl aria-live="polite" data-testid="jft-level-use">
            <div><dt>{T.can}</dt><dd>{T.level[level][0]}</dd></div>
            <div><dt>{T.use}</dt><dd>{T.level[level][1]}</dd></div>
          </dl>
          <p className="ix-note">{T.source[0]} <a href="https://www.jpf.go.jp/jft-basic/e/about/index.html">{T.source[1]}</a>{T.source[2]}</p>
        </div>
      </div>
    </section>
  );
}

function Parts({ T, done }: { T: JftText; done: string[] }) {
  const [part, setPart] = useState(0);
  const cur = PARTS[part];
  const choose = (i: number) => {
    stopJa();
    setPart(i);
  };
  useEffect(() => stopJa, []);
  return (
    <section id="bagian" className="jp-four" aria-labelledby="jp-four">
      <div className="lp-wrap">
        <h2 id="jp-four">{T.partsTitle}</h2>
        <div className="jp-tabs" role="group" aria-label={T.partGroup}>
          {PARTS.map((x, i) => (
            <button key={x.key} type="button" className={`is-p${i}`} aria-pressed={i === part} onClick={() => choose(i)} data-testid={`jft-part-${x.key}`}>
              <small>{i + 1}</small><b lang="ja">{x.ja}</b><span>{T.part[x.key].name}</span>
            </button>
          ))}
        </div>
        <div className={`jp-try is-p${part}`}>
          <Question key={cur.key} T={T} at={part} />
          <div className="jp-learn">
            <h3>{T.part[cur.key].name}</h3>
            <p>{T.part[cur.key].tests}</p>
            <p className="jp-links" data-testid="jft-modules">
              {cur.mods.map((cat) => {
                const lessons = classLessons(jftClass(cat)!);
                return (
                  <span key={cat}>
                    <Link href={`/course/jft/${cat}`} data-testid={`jft-mod-${cat}`}>{fill(T.study, { name: T.mod[cat] })}</Link>
                    {lessons.length > 0 && <small>{fill(T.done, { n: lessons.filter((l) => done.includes(l.id)).length, total: lessons.length })}</small>}
                  </span>
                );
              })}
              <Link href={cur.drill}>{T.drill}</Link>
            </p>
          </div>
        </div>
        <p className="ix-note">{T.sampleNote} {cur.sample.say && <VoiceSources />}</p>
      </div>
    </section>
  );
}

function Question({ T, at }: { T: JftText; at: number }) {
  const { locale } = useI18n();
  const { key, sample: s } = PARTS[at];
  const [picked, setPicked] = useState(-1);
  return (
    <div className="jp-q" data-testid="jft-question">
      <div className="jp-q-ask" lang="ja" translate="no">
        {s.say && <button type="button" className="jp-audio" onClick={() => speakJa(s.say!)} data-testid="jft-listen"><Volume2 aria-hidden /> <span lang={locale}>{T.listen}</span></button>}
        {s.line && <p>{s.line}</p>}
        {s.sign && <p className="jp-sign">{s.sign}</p>}
        <p><b>{s.ask}</b></p>
      </div>
      <div className="jp-opts" role="group" aria-label={T.answers} lang="ja" translate="no">
        {s.options.map((o, i) => (
          <button key={o} type="button" aria-pressed={picked === i} className={picked !== i ? "" : i === s.right ? "is-right" : "is-wrong"} onClick={() => setPicked(i)}>
            <i>{i + 1}</i>{o}
          </button>
        ))}
      </div>
      <p className="jp-why" aria-live="polite" data-testid="jft-why">{picked < 0 ? T.pick : picked === s.right ? <><b>{T.right}</b> {T.part[key].why}</> : T.wrong}</p>
    </div>
  );
}

function Plan({ T }: { T: JftText }) {
  const [stage, setStage] = useState(1);
  return (
    <section id="persiapan" className="jp-plan" aria-labelledby="jp-plan">
      <div className="lp-wrap">
        <Link href={BOOK_PAGE} className="jp-cover">
          {/* eslint-disable-next-line @next/next/no-img-element -- gambar statis dari /public */}
          <img src="/about/kurikulum-sampul-jft-532.webp" srcSet="/about/kurikulum-sampul-jft-532.webp 532w, /about/kurikulum-sampul-jft.webp 1064w" sizes="240px" width={532} height={756} alt={T.cover} loading="lazy" />
        </Link>
        <div>
          <h2 id="jp-plan">{T.planTitle}</h2>
          <p className="ix-lead">{T.planLead}</p>
          <div className="jp-map">
            {JFT_PARTS.map((x) => (
              <button key={x.n} type="button" className={`is-s${x.n}`} aria-pressed={x.n === stage} onClick={() => setStage(x.n)} data-testid={`jft-stage-${x.n}`}>
                <span className="jp-map-n">{T.stage[x.n]}</span>
                <span className="jp-cells" aria-hidden>
                  {JFT_BOOK.lessons.filter((l) => l.w === x.n).map((l) => <i key={l.n} className={l.k === "g" ? "is-gate" : ""}>{l.n}</i>)}
                </span>
              </button>
            ))}
          </div>
          <div className="jp-list" aria-live="polite" data-testid="jft-sessions">
            <h3>{T.stage[stage]} {T.stage[stage] !== JFT_PARTS[stage].ja && <span lang="ja">{JFT_PARTS[stage].ja}</span>}</h3>
            <ol className="mnb-scroll">
              {JFT_BOOK.lessons.filter((l) => l.w === stage).map((l) => <li key={l.n}><i>{l.n}</i><Link href={jftBookLessonHref(l.n)} lang="id">{l.p}</Link></li>)}
            </ol>
          </div>
          <div className="ix-go">
            <Link href={JFT_BOOK_CLASS} className="ix-cta" data-testid="jft-book">{T.openClass}</Link>
            <Link href={BOOK_PAGE}>{T.openBook}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

const isJft = (s: SessionBrief) => sessionType(s) === "jft";
/** Persentase contoh, hanya tampil bila siswa belum punya simulasi JFT dan selalu ditandai "Contoh hasil". */
const EXAMPLE = [75, 58, 42, 67];

function Simulation({ T }: { T: JftText }) {
  const { locale } = useI18n();
  const last = useLastSession(isJft);
  const score = last && sessionScore(last);
  const mine = Boolean(last && score);
  const rows = PARTS.map((x, i) => ({ ...x, i, pct: mine ? (scoreOf(last, x.cats)?.pct ?? null) : EXAMPLE[i] }));
  const weak = rows.filter((r) => r.pct !== null).sort((a, b) => a.pct! - b.pct!)[0] ?? rows[0];
  const perfect = weak.pct === 100;
  const lesson = JFT_BOOK.lessons.find((l) => l.w === weak.stage)!;
  const name = T.part[weak.key].name;
  const steps = [
    last && score && !perfect ? { text: T.review, href: sessionHref(last) } : { text: fill(T.drillPart, { part: name }), href: weak.drill },
    { text: fill(T.session, { n: lesson.n, title: lesson.p }), href: jftBookLessonHref(lesson.n) },
    { text: mine ? T.again : T.first, href: examSetupHref("jft") },
  ];
  return (
    <section id="simulasi" className="jp-sim" aria-labelledby="jp-sim">
      <div className="lp-wrap">
        <div>
          <h2 id="jp-sim">{T.simTitle}</h2>
          <p className="ix-lead">{T.simLead}</p>
          <ol className="jp-rules">{T.rules.map(([rule, tip]) => <li key={rule}><b>{rule}</b> {tip}</li>)}</ol>
          <div className="ix-go">
            <Link href={examSetupHref("jft")} className="ix-cta" data-testid="jft-exam">{T.simGo}</Link>
            <Link href={PREP}>{T.simPrep}</Link>
          </div>
        </div>
        <div className="jp-result" aria-busy={last === undefined} data-testid="jft-result">
          {last === undefined ? null : (
            <>
              {last && score ? (
                <p className="jp-latest" data-testid="jft-score">
                  <b>{fill(T.latest, { date: new Date(last.submitted_at ?? last.started_at).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" }) })}</b> {fill(T.score, { c: score.value, n: score.max })}
                </p>
              ) : (
                <p className="jp-tag" data-testid="jft-example">{T.example}</p>
              )}
              <h3>{T.resultTitle}</h3>
              <div className="jp-bars">
                {rows.map((r) => (
                  <div key={r.key} className={`is-p${r.i}`} data-testid={`jft-bar-${r.key}`}>
                    <span><b lang="ja">{r.ja}</b><small>{r.pct === null ? T.untested : T.part[r.key].name}</small></span>
                    <span className="jp-bar" aria-hidden><i style={{ width: `${r.pct ?? 0}%` }} /></span>
                    <b>{r.pct === null ? "–" : `${r.pct}%`}</b>
                  </div>
                ))}
              </div>
              <div className="jp-next" data-testid="jft-steps">
                <p>{perfect ? <><b>{T.perfect}</b> {T.keep}</> : <><b>{fill(T.weakest, { part: name })}</b> {T.from}</>}</p>
                <ol>{steps.map((s, i) => <li key={s.href}><i>{i + 1}</i><Link href={s.href}>{s.text}</Link></li>)}</ol>
              </div>
              <p className="ix-note">{T.scaleNote}</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** Kalimat pertama di tiap tempat kerja, ditulis MANABI. */
const GOALS: Record<JftGoal, string> = {
  care: "お手伝いしましょうか。",
  food: "ご注文はお決まりですか。",
  factory: "機械が止まりました。",
  farm: "この野菜はどこに置きますか。",
  build: "足元に気をつけてください。",
  hotel: "お部屋にご案内します。",
  school: "質問してもいいですか。",
};
const GOAL_LIST = Object.keys(GOALS) as JftGoal[];
const GOAL_KEY = "manabi.jft.goal";

/** Tempat tujuan disimpan di perangkat. */
function Work({ T }: { T: JftText }) {
  const [goal, setGoal] = useState<JftGoal>("care");
  useEffect(() => {
    try {
      const saved = GOAL_LIST.find((g) => g === window.localStorage.getItem(GOAL_KEY));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- penyimpanan perangkat baru bisa dibaca setelah tampil
      if (saved) setGoal(saved);
    } catch {
      // penyimpanan diblokir: pilihan berlaku sampai halaman ditutup
    }
  }, []);
  const choose = (g: JftGoal) => {
    setGoal(g);
    try {
      window.localStorage.setItem(GOAL_KEY, g);
    } catch {
      // abaikan
    }
  };
  return (
    <section id="kerja" className="gx-in jp-in" aria-labelledby="jp-in" data-testid="jft-goal">
      <div className="lp-wrap">
        <div>
          <h2 id="jp-in">{T.goalTitle}</h2>
          <p className="ix-lead">{T.goalBody}</p>
          <div className="jp-work" role="group" aria-label={T.goalGroup}>
            {GOAL_LIST.map((g) => <button key={g} type="button" aria-pressed={g === goal} onClick={() => choose(g)} data-testid={`jft-goal-${g}`}>{T.goal[g][0]}</button>)}
          </div>
        </div>
        <div className="jp-say" aria-live="polite">
          <p lang="ja" translate="no" data-testid="jft-sentence">「{GOALS[goal]}」</p>
          <p>{T.goal[goal][1]}</p>
          <div className="ix-go"><Link href={JFT_BOOK_CLASS} className="ix-cta">{T.start}</Link></div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- foto Sensei dari /public */}
        <img src="/home/sensei-welcome.webp" width={1126} height={1080} alt="Manabi Sensei" loading="lazy" />
      </div>
    </section>
  );
}
