"use client";

/**
 * Halaman utama Introduce to Japanese (handoff MANABI_Introduce_to_Japanese_Handoff, docs/44).
 * Dibuka dari tombol panah kartu Introduce di /course. Memakai ClassShell (standar kelas permanen).
 * - Pertemuan aktif disimpan di URL (?lesson=h1) agar Back dan reload tetap di pertemuan yang sama.
 * - Progres (selesai, perlu review, bookmark) disimpan di perangkat ini per akun (localStorage), belum di server.
 * - Urutan goresan memakai pemutar StrokeOrder yang sama dengan Kanji Library (data KanjiVG, ada kontrol putar,
 *   jeda, ulang, dan kecepatan). Bila data huruf tidak ada, komponen itu menampilkan status "belum tersedia".
 */
import { SenseiLessonStrip } from "@/components/lesson/sensei-lesson-strip";
import { addMaterialHref } from "@/lib/material-destinations";
import Link from "next/link";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bookmark, BookmarkCheck, Check, ChevronLeft, ChevronRight, CircleCheck, Clock3, FileText, LayoutList, Lock, PlayCircle, RotateCcw, Target } from "lucide-react";
import type { ClassDashboardData } from "@/components/class/class-dashboard";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import type { VirtualLesson } from "@/components/class/ai-virtual-room";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { StrokeOrder } from "@/components/cards/stroke-order";
import { useAuth } from "@/components/auth/auth-provider";
import { api } from "@/lib/api";
import { introLessonKey } from "@/lib/explainers";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { learningCatalogSchema, type LearningCatalog } from "@/lib/question-bank-schemas";
import { HIRAGANA_LESSONS, INTRO_MODULES, INTRO_TOTAL_LESSONS, findLesson, type ClassLesson, type Kana } from "@/lib/intro-curriculum";

const k = (key: string) => key as I18nKey;
type Quiz = { score: number; total: number; at: number };
/** doneAt dan quiz (nilai latihan terakhir per pertemuan) mengisi Riwayat Belajar di dashboard kelas. */
type Progress = { done: string[]; review: string[]; bookmark: string[]; doneAt: Record<string, number>; quiz: Record<string, Quiz> };
type ProgressList = "done" | "review" | "bookmark";
const EMPTY: Progress = { done: [], review: [], bookmark: [], doneAt: {}, quiz: {} };

function useLocalProgress(userId: string | undefined) {
  const key = `manabi.intro.progress.${userId ?? "guest"}`;
  const [state, setState] = useState<{ key: string; p: Progress }>({ key, p: EMPTY });
  useEffect(() => {
    let p = EMPTY;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) p = { ...EMPTY, ...(JSON.parse(raw) as Partial<Progress>) };
    } catch {
      /* data rusak atau storage diblokir: mulai kosong */
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan progres dari localStorage setelah hydration
    setState({ key, p });
  }, [key]);
  const p = state.key === key ? state.p : EMPTY;
  const update = useCallback(
    (fn: (p: Progress) => Progress) => {
      setState((s) => {
        const next = fn(s.key === key ? s.p : EMPTY);
        try {
          window.localStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* abaikan */
        }
        return { key, p: next };
      });
    },
    [key],
  );
  const toggle = useCallback(
    (field: ProgressList, id: string) =>
      update((cur) => {
        const on = !cur[field].includes(id);
        const next = { ...cur, [field]: on ? [...cur[field], id] : cur[field].filter((x) => x !== id) };
        if (field === "done") {
          next.doneAt = { ...cur.doneAt };
          if (on) next.doneAt[id] = Date.now();
          else delete next.doneAt[id];
        }
        return next;
      }),
    [update],
  );
  const saveQuiz = useCallback(
    (id: string, score: number, total: number) => update((cur) => ({ ...cur, quiz: { ...cur.quiz, [id]: { score, total, at: Date.now() } } })),
    [update],
  );
  return { p, toggle, saveQuiz };
}

export function IntroduceJapanese() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { module, lesson } = findLesson(params.get("lesson"));
  const tab = params.get("tab") ?? "class";
  const { p, toggle, saveQuiz } = useLocalProgress(user?.id);
  /** Modul roadmap yang dibuka/ditutup (default: hanya modul yang sedang dipelajari). */
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const isAdmin = user?.role === "admin";

  const setParam = useCallback(
    (patch: Record<string, string>) => {
      const q = new URLSearchParams(params.toString());
      for (const [a, b] of Object.entries(patch)) q.set(a, b);
      router.replace(`${pathname}?${q}`, { scroll: false });
    },
    [params, pathname, router],
  );

  // Materi kelas dari katalog Learning Materials level N5 (yang sudah dipublikasikan dari Question Bank / Media).
  const [catalog, setCatalog] = useState<{ data: LearningCatalog | null; error: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    api("/learning-materials/catalog?level=5", learningCatalogSchema)
      .then((data) => alive && setCatalog({ data, error: false }))
      .catch(() => alive && setCatalog({ data: null, error: true }));
    return () => {
      alive = false;
    };
  }, []);

  const lessonTitle = t(k("intro.lessonTitle"), { range: lesson.range });
  const materials = <MaterialsList catalog={catalog} />;

  const tools: ClassTool[] = [
    {
      id: "participants",
      title: t(k("classShell.participants")),
      content: (
        <div className="mcl-drawer-stack">
          {user && (
            <div className="mcl-person">
              <span className="mcl-avatar">{user.display_name.slice(0, 2).toUpperCase()}</span>
              <div>
                <b>{user.display_name}</b>
                <small>{t(k(user.role === "admin" ? "intro.roleAdmin" : "intro.roleStudent"))}</small>
              </div>
            </div>
          )}
          <p className="mcl-note">{t(k("intro.participantsNote"))}</p>
        </div>
      ),
    },
    {
      id: "chat",
      title: t(k("classShell.chat")),
      // eslint-disable-next-line @next/next/no-img-element -- aset resmi MANABI Sensei dari /public
      icon: <img src={MANABI_SENSEI.icon} alt="" className="mcl-sensei" width={34} height={34} />,
      content: (
        <SenseiChat
          context={`Introduce to Japanese · Hiragana ${lesson.range}`}
          suggestions={[t(k("sensei.sugExplain")), t(k("sensei.sugGrammar")), t(k("sensei.sugVocab"))]}
        />
      ),
    },
    { id: "materials", title: t(k("classShell.materials")), content: materials },
    {
      id: "assignments",
      title: t(k("classShell.assignments")),
      content: (
        <div className="mcl-empty">
          <LayoutList className="size-6" aria-hidden />
          <b>{t(k("intro.noAssignments"))}</b>
          <p>{t(k("intro.noAssignmentsNote"))}</p>
        </div>
      ),
    },
  ];

  const roadmap = (
    <div>
      <div className="mcl-foundation">
        <strong>MANABI Foundation</strong>
        <span>{t(k("intro.level0"))}</span>
        <div className="mcl-progress-label">
          <b>{t(k("intro.classProgress"))}</b>
          <b>{Math.round((p.done.length / INTRO_TOTAL_LESSONS) * 100)}%</b>
        </div>
        <div className="mcl-track">
          <i style={{ width: `${Math.round((p.done.length / INTRO_TOTAL_LESSONS) * 100)}%` }} />
        </div>
      </div>
      {INTRO_MODULES.map((m) => {
        const current = m.id === module.id;
        const allDone = m.lessons.length > 0 && m.lessons.every((l) => p.done.includes(l.id));
        const open = m.lessons.length > 0 && (expanded[m.id] ?? current);
        return (
          <div key={m.id}>
            <button
              type="button"
              className={`mcl-module mcl-group-toggle${current ? " is-current" : ""}`}
              aria-expanded={open}
              disabled={!m.lessons.length}
              onClick={() => setExpanded((e) => ({ ...e, [m.id]: !open }))}
              data-testid={`roadmap-module-${m.id}`}
            >
              <span className={`mcl-status${allDone ? " is-done" : ""}`}>
                {allDone ? <Check className="size-3" /> : m.lessons.length ? <ChevronRight className="size-3" /> : <Lock className="size-3" />}
              </span>
              <div>
                <b>
                  {t(k("intro.module"), { n: String(m.number).padStart(2, "0") })}: {t(k(`intro.modules.${m.key}`))}
                </b>
                <small>{!m.lessons.length ? t(k("intro.soon")) : allDone ? t(k("intro.completed")) : current ? t(k("intro.studying")) : ""}</small>
              </div>
              {m.lessons.length > 0 && <ChevronRight className="mcl-chev size-4" aria-hidden />}
            </button>
            {open &&
              m.lessons.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className={`mcl-lesson-row${l.id === lesson.id ? " is-active" : ""}`}
                  onClick={() => setParam({ lesson: l.id })}
                  aria-current={l.id === lesson.id ? "step" : undefined}
                  data-testid={`roadmap-lesson-${l.id}`}
                >
                  {p.done.includes(l.id) ? <CircleCheck className="size-4" aria-hidden /> : l.id === lesson.id ? <PlayCircle className="size-4" aria-hidden /> : <span className="mcl-dot" aria-hidden />}
                  <span>
                    <b>{t(k("intro.meeting"), { n: l.number })}</b>
                    <small>{t(k("intro.lessonTitle"), { range: l.range })}</small>
                  </span>
                </button>
              ))}
          </div>
        );
      })}
    </div>
  );

  const tabs = [
    { id: "class", label: "Class", content: <LessonClass lesson={lesson} progress={p} toggle={toggle} locale={locale} /> },
    { id: "slide", label: "Slide", content: <LessonSlides lesson={lesson} locale={locale} /> },
    { id: "material", label: t(k("classShell.materials")), content: materials },
    { id: "practice", label: t(k("intro.practiceTab")), content: <LessonQuiz key={lesson.id} lesson={lesson} onFinish={(score, total) => saveQuiz(lesson.id, score, total)} /> },
  ];

  const stats = (
    <section className="mcl-stats" data-testid="class-stats">
      {[
        { icon: FileText, label: t(k("intro.statTotal")), v: INTRO_TOTAL_LESSONS },
        { icon: CircleCheck, label: t(k("intro.statDone")), v: p.done.length },
        { icon: Clock3, label: t(k("intro.statReview")), v: p.review.length },
        { icon: Bookmark, label: t(k("intro.statBookmark")), v: p.bookmark.length },
      ].map(({ icon: Icon, label, v }) => (
        <article key={label}>
          <span>
            <Icon className="size-5" aria-hidden />
          </span>
          <div>
            <small>{label}</small>
            <b>{v}</b>
          </div>
        </article>
      ))}
    </section>
  );

  // Dashboard: pertemuan di URL, atau pertemuan pertama yang belum selesai.
  const next = params.get("lesson") ? lesson : (HIRAGANA_LESSONS.find((l) => !p.done.includes(l.id)) ?? lesson);
  const dashModule = INTRO_MODULES.find((m) => m.lessons.includes(next)) ?? module;
  const allLessons = INTRO_MODULES.flatMap((m) => m.lessons);
  const dashboard: ClassDashboardData = {
    level: "0",
    module: `${t(k("intro.module"), { n: String(dashModule.number).padStart(2, "0") })}: ${t(k(`intro.modules.${dashModule.key}`))}`,
    meeting: `${t(k("intro.meeting"), { n: next.number })} (${next.range})`,
    moduleCount: { done: dashModule.lessons.filter((l) => p.done.includes(l.id)).length, total: dashModule.lessons.length, unit: "meeting" },
    summary: { done: allLessons.filter((l) => p.done.includes(l.id)).length, total: allLessons.length, unit: "meeting" },
    history: allLessons
      .filter((l) => p.done.includes(l.id) || p.quiz[l.id])
      .map((l) => ({
        id: l.id,
        title: `${t(k("intro.meeting"), { n: l.number })}: ${t(k("intro.lessonTitle"), { range: l.range })}`,
        done: p.done.includes(l.id),
        at: Math.max(p.doneAt[l.id] ?? 0, p.quiz[l.id]?.at ?? 0) || null,
        minutes: null,
        score: p.quiz[l.id] ? Math.round((p.quiz[l.id].score / p.quiz[l.id].total) * 100) : null,
        href: `${pathname}?view=class&lesson=${l.id}`,
      }))
      .sort((a, b) => (b.at ?? 0) - (a.at ?? 0)),
    enterParams: { lesson: next.id },
    extra: () => <SenseiLessonStrip program="foundation" kinds={["kana"]} />,
  };

  // Papan Smartboard: huruf pertemuan ini dan contoh katanya, dari kurikulum yang sama dengan tab Class.
  const virtualLesson: VirtualLesson = {
    title: `Hiragana ${lesson.range}`,
    board: {
      heading: lesson.range,
      meaning: lessonTitle,
      // Baris huruf dulu, lalu contoh katanya
      examples: [
        ...lesson.rows.map((r) => ({ ja: r.map((x) => x.kana).join("　"), tr: r.map((x) => x.romaji).join(" · ") })),
        ...lesson.examples.map((w) => ({ ja: w.word, tr: `${w.romaji}: ${meaning(w, locale)}` })),
      ],
    },
    objectives: [t(k("intro.cando1"), { range: lesson.range }), t(k("intro.cando2")), t(k("intro.cando3"))],
    materials: [],
    practice: <LessonQuiz key={lesson.id} lesson={lesson} onFinish={(score, total) => saveQuiz(lesson.id, score, total)} />,
    context: `Introduce to Japanese · Hiragana ${lesson.range}`,
  };

  return (
    <ClassShell
      dashboard={dashboard}
      virtualLesson={virtualLesson}
      explain={{ keys: [introLessonKey(lesson.id)] }}
      backFallback="/course"
      crumbs={[{ label: "Course", href: "/course" }, { label: "Introduce to Japanese" }]}
      eyebrow={t(k("intro.eyebrow"))}
      title="Class: Hiragana"
      titleJa="ひらがな"
      subtitle={
        <>
          {t(k("intro.module"), { n: String(module.number).padStart(2, "0") })}: {t(k(`intro.modules.${module.key}`))} <span className="mcl-sep">|</span>{" "}
          {t(k("intro.meeting"), { n: lesson.number })} – {lessonTitle}
        </>
      }
      progress={{ done: p.done.filter((id) => HIRAGANA_LESSONS.some((l) => l.id === id)).length, total: HIRAGANA_LESSONS.length }}
      roadmap={roadmap}
      tabs={tabs}
      tab={tabs.some((x) => x.id === tab) ? tab : "class"}
      onTab={(id) => setParam({ tab: id })}
      tools={tools}
      canAddMaterial={isAdmin}
      addMaterialHref={addMaterialHref({ program: "foundation", course: "intro", cls: "hiragana", module: module.id, lesson: lesson.id })}
      footer={stats}
    />
  );
}

function meaning(w: { id: string; en: string }, locale: string) {
  return locale === "id" ? w.id : w.en;
}

function LessonClass({ lesson, progress, toggle, locale }: { lesson: ClassLesson; progress: Progress; toggle: (f: ProgressList, id: string) => void; locale: string }) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<Kana>(lesson.rows[0][0]);
  const sel = lesson.rows.flat().some((x) => x.kana === selected.kana) ? selected : lesson.rows[0][0];
  const chars = Array.from(sel.kana);
  const done = progress.done.includes(lesson.id);
  const review = progress.review.includes(lesson.id);
  const marked = progress.bookmark.includes(lesson.id);

  return (
    <div className="mcl-class">
      <div className="mcl-banner">
        <div>
          <h2>
            Hiragana <span lang="ja">(ひらがな)</span>
          </h2>
          <p>{t(k("intro.hiraganaDesc"))}</p>
        </div>
        <div className="mcl-cando">
          <strong>
            <Target className="size-4" aria-hidden /> Can-do
          </strong>
          <p>✓ {t(k("intro.cando1"), { range: lesson.range })}</p>
          <p>✓ {t(k("intro.cando2"))}</p>
          <p>✓ {t(k("intro.cando3"))}</p>
        </div>
      </div>

      <h3 className="mcl-section">Hiragana: {lesson.range}</h3>
      <div className="mcl-learning">
        <div className="mcl-kana-rows" data-testid="kana-table">
          {lesson.rows.map((r, i) => (
            <div key={i} className="mcl-kana-row" style={{ gridTemplateColumns: `repeat(${r.length}, minmax(0, 1fr))` }}>
              {r.map((x) => (
                <button
                  key={x.kana}
                  type="button"
                  className={`mcl-kana${x.kana === sel.kana ? " is-selected" : ""}`}
                  onClick={() => setSelected(x)}
                  aria-pressed={x.kana === sel.kana}
                  data-testid={`kana-${x.romaji}`}
                >
                  <strong lang="ja">{x.kana}</strong>
                  <small>{x.romaji}</small>
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="mcl-stroke" data-testid="stroke-card">
          <div className="mcl-stroke-head">
            <strong>
              {t(k("intro.strokeTitle"))} <span lang="ja">{sel.kana}</span>
            </strong>
            <span className="mcl-tag">{sel.romaji}</span>
          </div>
          {chars.map((c) => (
            <StrokeOrder key={c} char={c} />
          ))}
        </div>
      </div>

      <h3 className="mcl-section">{t(k("intro.examples"))}</h3>
      <div className="mcl-examples" data-testid="examples">
        {lesson.examples.map((w) => (
          <div key={w.word}>
            <b lang="ja">
              {w.word} <span>({w.romaji})</span>
            </b>
            <small>{meaning(w, locale)}</small>
          </div>
        ))}
      </div>

      <div className="mcl-actions">
        <button type="button" className={`mcl-outline-btn${done ? " is-on" : ""}`} onClick={() => toggle("done", lesson.id)} data-testid="mark-done">
          <CircleCheck className="size-4" aria-hidden />
          {t(k(done ? "intro.markedDone" : "intro.markDone"))}
        </button>
        <button type="button" className={`mcl-outline-btn${review ? " is-on" : ""}`} onClick={() => toggle("review", lesson.id)} data-testid="mark-review">
          <RotateCcw className="size-4" aria-hidden />
          {t(k("intro.markReview"))}
        </button>
        <button type="button" className={`mcl-outline-btn${marked ? " is-on" : ""}`} onClick={() => toggle("bookmark", lesson.id)} data-testid="mark-bookmark">
          {marked ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
          Bookmark
        </button>
        <p className="mcl-note">{t(k("intro.progressNote"))}</p>
      </div>
    </div>
  );
}

function LessonSlides({ lesson, locale }: { lesson: ClassLesson; locale: string }) {
  const { t } = useI18n();
  const all = lesson.rows.flat();
  const [i, setI] = useState(0);
  const idx = Math.min(i, all.length - 1);
  const x = all[idx];
  const example = lesson.examples.find((w) => w.word.includes(x.kana));
  return (
    <div className="mcl-slides" data-testid="slides">
      <div className="mcl-slide">
        <strong lang="ja">{x.kana}</strong>
        <span>{x.romaji}</span>
        {example && (
          <p>
            <b lang="ja">{example.word}</b> ({example.romaji}) · {meaning(example, locale)}
          </p>
        )}
      </div>
      <SlideReader key={idx} text={example?.word ?? x.kana} />
      <div className="mcl-slide-nav">
        <button type="button" className="mcl-outline-btn" onClick={() => setI(Math.max(0, idx - 1))} disabled={idx === 0} data-testid="slide-prev">
          <ChevronLeft className="size-4" aria-hidden /> {t(k("intro.prev"))}
        </button>
        <span>
          {idx + 1} / {all.length}
        </span>
        <button type="button" className="mcl-outline-btn" onClick={() => setI(Math.min(all.length - 1, idx + 1))} disabled={idx === all.length - 1} data-testid="slide-next">
          {t(k("intro.next"))} <ChevronRight className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildQuiz(lesson: ClassLesson) {
  const all = lesson.rows.flat();
  // romaji unik (じ/ぢ = ji, ず/づ = zu) agar pilihan tidak kembar
  const pool = all.filter((x, i) => all.findIndex((y) => y.romaji === x.romaji) === i);
  return shuffle(all).map((q) => ({ q, options: shuffle([q, ...shuffle(pool.filter((x) => x.romaji !== q.romaji)).slice(0, 3)]) }));
}

/** Latihan cepat: kenali romaji dari huruf pertemuan ini (pilihan ganda, diacak di perangkat). */
function LessonQuiz({ lesson, onFinish }: { lesson: ClassLesson; onFinish: (score: number, total: number) => void }) {
  const { t } = useI18n();
  // Soal dan pilihan diacak sekali saat latihan dimulai (initializer state, bukan saat render)
  const [order, setOrder] = useState(() => buildQuiz(lesson));
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const options = n < order.length ? order[n].options : [];

  if (n >= order.length)
    return (
      <div className="mcl-empty" data-testid="quiz-result">
        <CircleCheck className="size-6" aria-hidden />
        <b>{t(k("intro.quizDone"), { score, total: order.length })}</b>
        <button
          type="button"
          className="mcl-primary-btn"
          onClick={() => {
            setOrder(buildQuiz(lesson));
            setN(0);
            setScore(0);
            setPicked(null);
          }}
        >
          {t(k("intro.quizAgain"))}
        </button>
      </div>
    );
  const q = order[n].q;
  return (
    <div className="mcl-quiz" data-testid="quiz">
      <p className="mcl-note">
        {t(k("intro.quizPrompt"))} · {n + 1} / {order.length}
      </p>
      <strong lang="ja" className="mcl-quiz-kana" data-testid="quiz-kana">
        {q.kana}
      </strong>
      <div className="mcl-quiz-options">
        {options.map((o) => {
          const state = picked ? (o.romaji === q.romaji ? " is-right" : o.romaji === picked ? " is-wrong" : "") : "";
          return (
            <button
              key={o.romaji}
              type="button"
              className={`mcl-quiz-option${state}`}
              disabled={!!picked}
              onClick={() => {
                setPicked(o.romaji);
                if (o.romaji === q.romaji) setScore((s) => s + 1);
              }}
              data-testid="quiz-option"
            >
              {o.romaji}
            </button>
          );
        })}
      </div>
      {picked && (
        <button
          type="button"
          className="mcl-primary-btn"
          onClick={() => {
            setPicked(null);
            if (n + 1 === order.length) onFinish(score, order.length);
            setN(n + 1);
          }}
          data-testid="quiz-next"
        >
          {t(k("intro.next"))}
        </button>
      )}
    </div>
  );
}

function MaterialsList({ catalog }: { catalog: { data: LearningCatalog | null; error: boolean } | null }) {
  const { t } = useI18n();
  if (!catalog) return <p className="mcl-note">{t(k("intro.loading"))}</p>;
  if (catalog.error) return <p className="mcl-note">{t(k("intro.materialsError"))}</p>;
  const items = catalog.data?.materials ?? [];
  if (!items.length)
    return (
      <div className="mcl-empty" data-testid="materials-empty">
        <FileText className="size-6" aria-hidden />
        <b>{t(k("intro.noMaterials"))}</b>
        <p>{t(k("intro.noMaterialsNote"))}</p>
      </div>
    );
  return (
    <ul className="mcl-materials" data-testid="materials-list">
      {items.map((m) => (
        <li key={m.id}>
          <Link href={`/practice/materials/${m.id}`}>
            <FileText className="size-4" aria-hidden />
            <span>{m.title}</span>
            <small>{t(k("intro.questions"), { n: m.question_total })}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}
