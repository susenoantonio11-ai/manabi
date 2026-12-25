"use client";

/**
 * Persiapan & Simulasi Ujian JFT (/course/jft), docs/110. Desain disetujui user 2026-12-25, identitasnya sama dengan beranda
 * dan /course/jlpt: tiga target 着 慣 暮, satu hari di Jepang, empat bagian ujian dengan lima bekal, Smart Exam Room yang sama,
 * hasil simulasi yang memberi langkah belajar, lalu kalimat pertama di tempat kerja. Progres dari perangkat ini
 * (useJftProgress), hasil dari simulasi JFT terakhir milik siswa. Teks di jft-text.ts.
 */
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassBackButton } from "@/components/class/class-shell";
import { SenseiLessonStrip } from "@/components/lesson/sensei-lesson-strip";
import { COURSE_LABEL_JFT, PROGRAMS_HREF, PROGRAM_CRUMB } from "@/lib/course-labels";
import { examSetupHref, sessionHref, sessionScore, sessionType } from "@/lib/exam-room";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { classLessons, jftClass, type JftCategory } from "@/lib/jft-curriculum";
import { choukaiExamHref, classFrontHref, grammarExamHref, readingExamHref } from "@/lib/practice-links";
import type { PracticeSession, SessionBrief } from "@/lib/practice-schemas";
import { ExamRoom } from "@/components/landing/exam-room";
import { useJftProgress, type JftProgress } from "./jft-progress";
import { JFT_TEXT, type JftGoal, type JftPart, type JftText } from "./jft-text";
import { fill } from "./jlpt-text";
import { scoreOf, useLastSession } from "./use-last-session";
import "./course-hub.css";
import "./jft-hub.css";

/** plan = level materi JLPT di Study Planner yang paling dekat (A1 = N5, A2 = N4). */
const JFT_LEVELS = [
  { name: "A1", kanji: "着", from: 145, to: 174, plan: 5 },
  { name: "A2.1", kanji: "慣", from: 175, to: 199, plan: 4 },
  { name: "A2.2", kanji: "暮", from: 200, to: 250, plan: 4 },
];
const lessonHref = (cat: JftCategory, lesson?: string) => `/course/jft/${cat}${lesson ? `?lesson=${lesson}` : ""}`;

export function JftHub() {
  const { locale } = useI18n();
  const T = JFT_TEXT[locale];
  const { user } = useAuth();
  const { p } = useJftProgress(user?.id);
  const [level, setLevel] = useState(2);
  const recent = p.activity[0];
  const last = useLastSession(isJft);
  return (
    <div className="jh" data-testid="jft-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback={PROGRAMS_HREF} />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{COURSE_LABEL_JFT}</strong>
        </nav>
      </div>
      <section aria-labelledby="jh-title">
        <div className="jh-hero">
          <h1 id="jh-title" className="jh-serif">
            <span>{T.title[0]}</span> <span>{T.title[1]}</span>
          </h1>
          <div>
            <p>
              <b>{T.leadBold}</b> {T.lead}
            </p>
            <div className="jh-row">
              <Link href={classFrontHref(`/course/jft/${recent?.cat ?? "vocabulary"}`, recent?.lesson ? { lesson: recent.lesson } : {})} className="jh-btn is-red" data-testid="jft-start">
                {recent ? T.resume : T.start}
              </Link>
              <a href="#hari" className="jh-btn" data-testid="jft-try-day">
                {T.tryDay}
              </a>
            </div>
          </div>
        </div>
        <ol className="jh-levels jf-levels" aria-label={T.levels}>
          {JFT_LEVELS.map((x, i) => (
            <li key={x.name}>
              <button type="button" aria-pressed={i === level} onClick={() => setLevel(i)} data-testid={`jft-level-${x.name}`}>
                <span className="jf-lv-top">
                  <span className="jh-lv-n">{x.name}</span>
                  <span>{fill(T.score, { a: x.from, b: x.to })}</span>
                </span>
                <span className="jf-lv-mid">
                  <span className="jf-lv-k" lang="ja" aria-hidden>
                    {x.kanji}
                  </span>
                  <span>
                    <b>{T.level[i][0]}</b>
                    <span>{T.level[i][1]}</span>
                  </span>
                </span>
                <span className="jf-lv-use">
                  <b>{T.use}</b> {T.level[i][2]}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <p className="jh-source jf-source">
          {T.source[0]} <a href="https://www.jpf.go.jp/jft-basic/e/about/index.html">{T.source[1]}</a>
          {T.source[2]}
        </p>
      </section>
      <Day T={T} />
      <Parts T={T} progress={p} />
      <div className="jf-strip">
        <SenseiLessonStrip program="jft" kinds={["vocabulary", "reading", "listening", "conversation"]} />
      </div>
      <section className="jh-sec" aria-labelledby="jh-room">
        <ExamRoom slot="jft-demo" id="jh-room" body={
            <>
              <b>{T.roomBold}</b> {T.roomBody}
            </>
          } last={last} href={examSetupHref("jft")} />
      </section>
      <Result T={T} last={last} />
      <Goal T={T} level={level} pick={setLevel} />
    </div>
  );
}

/** Teksnya sama dengan pelajaran yang dituju. Urutannya sama dengan T.hour. */
const HOURS: { time: string; color: string; cat: JftCategory; lesson: string; scene: ReactNode }[] = [
  {
    time: "06.50",
    color: "#dfe9dc",
    cat: "reading",
    lesson: "r3",
    scene: (
      <div className="jf-board is-green">
        <b className="jf-board-t">ゴミの出し方</b>
        <dl>
          <dt>月・木</dt>
          <dd>燃えるゴミ</dd>
          <dt>水</dt>
          <dd>プラスチック</dd>
          <dt>金</dt>
          <dd>びん・かん</dd>
        </dl>
        <b>朝8時までに出してください。</b>
      </div>
    ),
  },
  {
    time: "07.40",
    color: "#cfd6dc",
    cat: "vocabulary",
    lesson: "v4",
    scene: (
      <div className="jf-signs">
        <b>
          <ArrowLeft aria-hidden /> 出口
        </b>
        <b>
          乗り換え <ArrowRight aria-hidden />
        </b>
      </div>
    ),
  },
  {
    time: "08.55",
    color: "#cfe0f1",
    cat: "reading",
    lesson: "r2",
    scene: (
      <div className="jf-chat">
        <b>田中</b>
        <p>
          アニさん、すみません。
          <br />
          今日は電車がおくれていますから、会議に10分ぐらいおくれます。
          <br />
          先に始めてください。
        </p>
      </div>
    ),
  },
  {
    time: "09.10",
    color: "#e4e1da",
    cat: "grammar",
    lesson: "g4",
    scene: (
      <div className="jf-board">
        <b className="jf-board-t">ここに名前を書いてください。</b>
        <div className="jf-field">
          <span>名前</span>
          <span />
        </div>
      </div>
    ),
  },
  {
    time: "12.30",
    color: "#fbe3c0",
    cat: "grammar",
    lesson: "g5",
    scene: (
      <div className="jf-talk jh-serif">
        <p>「窓を開けてもいいですか。」</p>
        <p>「はい、いいですよ。」</p>
      </div>
    ),
  },
  {
    time: "18.40",
    color: "#dcd6ea",
    cat: "reading",
    lesson: "r4",
    scene: (
      <div className="jf-shop">
        <span>営業時間</span>
        <b>10:00～20:00</b>
        <span>定休日　毎週火曜日</span>
      </div>
    ),
  },
];

function Day({ T }: { T: JftText }) {
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const h = HOURS[at];
  const [, ask, meaning] = T.hour[at];
  return (
    <section id="hari" className="jh-panel is-cream jf-daybox" aria-labelledby="jf-day" data-testid="jft-day">
      <div className="jh-head">
        <h2 id="jf-day" className="jh-serif jh-h2">
          {T.dayTitle}
        </h2>
        <p>{T.dayBody}</p>
      </div>
      <div className="jf-day">
        <div className="jf-hours" role="group" aria-label={T.hours}>
          {HOURS.map((x, i) => (
            <button
              key={x.time}
              type="button"
              aria-pressed={i === at}
              onClick={() => {
                setAt(i);
                setOpen(false);
              }}
              data-testid={`jft-hour-${i}`}
            >
              <b>{x.time}</b>
              <span>{T.hour[i][0]}</span>
            </button>
          ))}
        </div>
        <div className="jf-stage">
          <div className="jf-scene" lang="ja" style={{ background: h.color }} data-testid="jft-scene">
            {h.scene}
          </div>
          <div className="jf-mean" aria-live="polite" data-testid="jft-meaning">
            {open ? (
              <>
                <p>{meaning}</p>
                <Link href={lessonHref(h.cat, h.lesson)} className="jh-btn is-black is-small" data-testid="jft-day-study">
                  {fill(T.study, { name: T.mod[h.cat] })}
                </Link>
              </>
            ) : (
              <>
                <p className="is-ask">{ask}</p>
                <button type="button" className="jh-btn is-black is-small" onClick={() => setOpen(true)} data-testid="jft-reveal">
                  {T.reveal}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

const PARTS: { key: JftPart; kanji: string; mark: string; cats: string[]; mods: JftCategory[]; learn: string; drill: string }[] = [
  { key: "words", kanji: "字", mark: "覚", cats: ["vocabulary", "kanji"], mods: ["vocabulary", "kanji"], learn: lessonHref("vocabulary"), drill: lessonHref("kanji") },
  { key: "talk", kanji: "話", mark: "学", cats: ["grammar"], mods: ["grammar"], learn: lessonHref("grammar"), drill: grammarExamHref("jft") },
  { key: "listening", kanji: "聴", mark: "聞", cats: ["listening"], mods: ["choukai"], learn: "/practice/choukai/learning", drill: choukaiExamHref("jft") },
  { key: "reading", kanji: "読", mark: "読", cats: ["reading"], mods: ["reading"], learn: lessonHref("reading"), drill: readingExamHref("jft") },
];

function Parts({ T, progress }: { T: JftText; progress: JftProgress }) {
  return (
    <section className="jh-sec" aria-labelledby="jf-parts">
      <div className="jh-head">
        <h2 id="jf-parts" className="jh-serif jh-h2">
          {T.partsTitle}
        </h2>
        <p>{T.partsBody}</p>
      </div>
      <div className="jf-parts" data-testid="jft-modules">
        {PARTS.map((x) => (
          <div key={x.key} className="jf-part">
            <span className="jf-part-k" lang="ja" aria-hidden>
              {x.kanji}
            </span>
            <div>
              <h3>{T.part[x.key][0]}</h3>
              <p>{T.part[x.key][1]}</p>
            </div>
            <div className="jf-mods">
              {x.mods.map((cat) => {
                const lessons = classLessons(jftClass(cat)!);
                const done = lessons.filter((l) => progress.done.includes(l.id)).length;
                return (
                  <Link key={cat} href={lessonHref(cat)} data-testid={`jft-mod-${cat}`}>
                    <b>{T.mod[cat]}</b>
                    {lessons.length > 0 && (
                      <span className="jh-bar" aria-hidden>
                        <i style={{ width: `${(done / lessons.length) * 100}%` }} />
                      </span>
                    )}
                    <span className="jf-val">{lessons.length ? fill(T.done, { n: done, total: lessons.length }) : T.soon}</span>
                    <ChevronRight aria-hidden />
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="jh-source">{T.format}</p>
    </section>
  );
}

const isJft = (s: SessionBrief) => sessionType(s) === "jft";

function Result({ T, last }: { T: JftText; last: PracticeSession | null | undefined }) {
  const { locale } = useI18n();
  const [picked, setPicked] = useState<JftPart | null>(null);
  const score = last && sessionScore(last);
  const rows = PARTS.map((x) => ({ ...x, got: scoreOf(last, x.cats) }));
  // Bagian terlemah terbuka lebih dulu, tanpa hasil = bagian pertama
  const weakest = rows.filter((r) => r.got).sort((a, b) => a.got!.pct - b.got!.pct)[0] ?? rows[0];
  const cur = rows.find((r) => r.key === picked) ?? weakest;
  const tip = !cur.got ? T.tip.none : cur.got.pct >= 80 ? T.tip.strong : cur.got.pct >= 60 ? T.tip.good : T.tip.weak;
  const steps = [
    last && cur.got && cur.got.c < cur.got.n ? { mark: "見", text: T.review, href: sessionHref(last) } : { mark: cur.mark, text: T.learn[cur.key], href: cur.learn },
    { mark: cur.key === "words" ? "書" : "練", text: T.drill[cur.key], href: cur.drill },
    { mark: "試", text: last ? T.again : T.first, href: examSetupHref("jft") },
  ];
  return (
    <section className="jh-panel is-blue" aria-labelledby="jh-result" aria-busy={last === undefined} data-testid="jft-result">
      <div className="jh-head">
        <h2 id="jh-result" className="jh-serif jh-h2 is-small">
          {T.resultTitle}
        </h2>
        <p>{T.resultBody}</p>
      </div>
      <div className="jh-two">
        <div>
          {last && score ? (
            <p className="jf-score">
              <b>{fill(T.latest, { date: new Date(last.submitted_at ?? last.started_at).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" }) })}</b>
              <span className="jh-big" data-testid="jft-score">
                {score.value} <small>{fill(T.of, { n: score.max })}</small>
              </span>
            </p>
          ) : (
            <p className="jf-score" data-testid="jft-no-result">
              <b>{last === undefined ? "–" : T.noResult}</b>
              {last === null && <span>{T.noResultBody}</span>}
            </p>
          )}
          <div className="jh-parts" role="group" aria-label={T.partGroup}>
            {rows.map((r) => (
              <button key={r.key} type="button" aria-pressed={r.key === cur.key} onClick={() => setPicked(r.key)} data-testid={`jft-part-${r.key}`}>
                <span lang="ja">{r.kanji}</span>
                <b>{T.part[r.key][0]}</b>
                <b>{r.got ? `${r.got.pct}%` : "–"}</b>
                <span className={r.got && r.got.pct >= 70 ? "jh-bar is-ink" : "jh-bar"} aria-hidden>
                  <i style={{ width: `${r.got?.pct ?? 0}%` }} />
                </span>
              </button>
            ))}
          </div>
          <p className="jh-source">{T.scale}</p>
        </div>
        <div className="jh-card" aria-live="polite" data-testid="jft-steps">
          <h3 className="jh-serif">{fill(tip, { part: T.part[cur.key][0] })}</h3>
          <p>{cur.got ? fill(T.tipBody, cur.got) : T.tipNone[cur.key]}</p>
          {steps.map((s) => (
            <Link key={s.href} href={s.href}>
              <span lang="ja" aria-hidden>
                {s.mark}
              </span>
              <span>
                <b>{s.text[0]}</b>
                {s.text[1]}
              </span>
              <ChevronRight aria-hidden />
            </Link>
          ))}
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

/** Tempat tujuan disimpan di perangkat, level dan tanggalnya diteruskan ke Study Planner. */
function Goal({ T, level, pick }: { T: JftText; level: number; pick: (i: number) => void }) {
  const [goal, setGoal] = useState<JftGoal>("care");
  const [day, setDay] = useState("");
  const [today, setToday] = useState<string>();
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tanggal perangkat hanya tersedia di klien
    setToday(new Date().toLocaleDateString("sv-SE"));
    try {
      const saved = GOAL_LIST.find((g) => g === window.localStorage.getItem(GOAL_KEY));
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
  const lv = JFT_LEVELS[level];
  const plan = new URLSearchParams({ tab: "buat", level: String(lv.plan), ...(day && { exam: day }) });
  return (
    <section className="jh-panel is-red" aria-labelledby="jh-goal" data-testid="jft-goal">
      <div>
        <h2 id="jh-goal" className="jh-serif jh-h2 is-big">
          {T.goalTitle}
        </h2>
        <p>{T.goalBody}</p>
        <div className="jh-chips" role="group" aria-label={T.goalGroup}>
          {GOAL_LIST.map((g) => (
            <button key={g} type="button" aria-pressed={g === goal} onClick={() => choose(g)} data-testid={`jft-goal-${g}`}>
              {T.goal[g][0]}
            </button>
          ))}
        </div>
        <div className="jh-chips is-levels" role="group" aria-label={T.targetGroup}>
          {JFT_LEVELS.map((x, i) => (
            <button key={x.name} type="button" aria-pressed={i === level} onClick={() => pick(i)}>
              {x.name}
            </button>
          ))}
        </div>
      </div>
      <div className="jh-promise">
        <p className="jh-serif jf-first" lang="ja" data-testid="jft-sentence">
          「{GOALS[goal]}」
        </p>
        <p className="jf-first-mean">{T.goal[goal][1]}</p>
        <p className="jf-vow" data-testid="jft-promise">
          <b>{T.promise}</b> {fill(T.sentence, { goal: T.goal[goal][2], level: lv.name })}
        </p>
        <label htmlFor="jh-date">{T.date}</label>
        <input id="jh-date" type="date" min={today} value={day} onChange={(e) => setDay(e.target.value)} />
        <Link href={`/planner?${plan}`} className="jh-btn is-black" data-testid="jft-plan">
          {T.plan}
        </Link>
        <p className="jf-plan-note">{fill(T.planNote, { level: `N${lv.plan}` })}</p>
      </div>
    </section>
  );
}
