"use client";

/**
 * Kelas Introduce to Japanese (/course/introduce-to-japanese/class, docs/44 dan docs/117). Halaman penjelasannya
 * (components/intro/intro-explain.tsx) langsung membuka ruang ini di pelajaran berikutnya (docs/163). Memakai ClassShell.
 * - Pertemuan aktif disimpan di URL (?lesson=h1, k1 = Katakana) agar Back dan reload tetap di pertemuan yang sama.
 * - ?room=board membuka papan Huruf Interaktif, ?room=practice atau ?tab=practice membuka latihan (?drill=, ?cards=).
 * - 101 pelajaran seperti di buku kurikulum (docs/142): 65 hari dan 36 pertemuan huruf. Isi hari dan suaranya dari paket buku.
 * - Progres disimpan di perangkat ini per akun (components/intro/intro-progress.ts), belum di server.
 * - Urutan goresan memakai pemutar StrokeOrder yang sama dengan Kanji Library (data KanjiVG, ada kontrol putar,
 *   jeda, ulang, dan kecepatan). Bila data huruf tidak ada, komponen itu menampilkan status "belum tersedia".
 */
import { SenseiLessonStrip } from "@/components/lesson/sensei-lesson-strip";
import { PROGRAM_CRUMB } from "@/lib/course-labels";
import { addMaterialHref } from "@/lib/material-destinations";
import Link from "next/link";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Bookmark, BookmarkCheck, Check, ChevronLeft, ChevronRight, CircleCheck, Clock3, FileText, LayoutList, Lock, PlayCircle, RotateCcw, Target } from "lucide-react";
import { useRoomStart, useWatchable, type ClassDashboardData } from "@/components/class/class-dashboard";
import { RowLock, useGuest } from "@/components/class/guest-lessons";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import type { VirtualBoard, VirtualLesson } from "@/components/class/class-lesson";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { StrokeOrder } from "@/components/cards/stroke-order";
import { useAuth } from "@/components/auth/auth-provider";
import { IntroExtras } from "@/components/intro/intro-extras";
import { api } from "@/lib/api";
import { INTRO_PAGE as INTRO_HREF } from "@/lib/class-doors";
import { introExplainKeys } from "@/lib/explainers";
import { useI18n, type AuthLocale, type I18nKey } from "@/lib/i18n/auth-i18n";
import { learningCatalogSchema, type LearningCatalog } from "@/lib/question-bank-schemas";
import { meaningOf } from "@/components/intro/intro-exercises";
import { RowScore } from "@/components/class/material-practice/practice-sheet";
import { useMaterialScores } from "@/components/class/material-practice/practice-store";
import { IntroDrills, introMaterial } from "@/components/intro/intro-drills";
import { IntroLiveBoard, LessonStrip } from "@/components/intro/intro-live-board";
import { useClassPack, withPack, type PackLetters } from "@/components/intro/class-pack";
import { DayDrills } from "@/components/intro/day-drills";
import { DayLiveBoard, DayMaterial, dayBoard, dayText, LetterNotes, PackNotice, stepsOf } from "@/components/intro/day-lesson";
import { DAY_STEP_JA, DAY_TEXT } from "@/components/intro/day-text";
import { resumeAt, useIntroProgress, type Progress, type ProgressList } from "@/components/intro/intro-progress";
import { INTRO_TEXT } from "@/components/intro/intro-text";
import { plain } from "@/lib/ruby-text";
import { INTRO_MODULES, INTRO_TOTAL_LESSONS, findLesson, type ClassLesson, type IntroLesson, type Kana, type Script } from "@/lib/intro-curriculum";
import { useVoicePace } from "@/lib/sensei-voice";

const k = (key: string) => key as I18nKey;
const SCRIPT_JA: Record<Script, string> = { hiragana: "ひらがな", katakana: "カタカナ" };

export function IntroduceJapanese() {
  useVoicePace(5);
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { guest } = useGuest();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const pack = useClassPack();
  const asked = params.get("lesson");
  const book = pack.pack;
  const { module, lesson } = useMemo(() => {
    const { module, lesson } = findLesson(asked);
    return { module, lesson: lesson.kind === "letters" ? withPack(lesson, book) : lesson };
  }, [asked, book]);
  const day = lesson.kind === "day" ? (pack.pack?.days[lesson.day - 1] ?? null) : null;
  const part = lesson.kind === "letters" ? (pack.pack?.letters[lesson.book] ?? null) : null;
  const { p, now, ready, toggle, saveQuiz, grade, answer } = useIntroProgress(user?.id);
  const T = INTRO_TEXT[locale];
  const scoreOf = useMaterialScores("intro");
  const D = DAY_TEXT[locale];
  const nameOf = (l: IntroLesson) => t(k(l.kind === "day" ? "intro.day" : "intro.meeting"), { n: l.number });
  const titleOf = (l: IntroLesson) => (l.kind === "day" ? l.title : t(k("intro.lessonTitle"), { range: l.range }));
  const className = lesson.kind === "day" ? nameOf(lesson) : lesson.script === "katakana" ? "Katakana" : "Hiragana";
  /** Modul roadmap yang dibuka/ditutup (default: hanya modul yang sedang dipelajari). */
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const isAdmin = user?.role === "admin";

  const setParam = useCallback(
    (patch: Record<string, string | null>) => {
      const q = new URLSearchParams(params.toString());
      for (const [a, b] of Object.entries(patch)) {
        if (b === null) q.delete(a);
        else q.set(a, b);
      }
      router.replace(`${pathname}?${q}`, { scroll: false });
    },
    [params, pathname, router],
  );

  // Materi kelas dari katalog Learning Materials level N5 (yang sudah dipublikasikan dari Question Bank / Media).
  const [catalog, setCatalog] = useState<{ data: LearningCatalog | null; error: boolean } | null>(null);
  useEffect(() => {
    if (guest) return;
    let alive = true;
    api("/learning-materials/catalog?level=5", learningCatalogSchema)
      .then((data) => alive && setCatalog({ data, error: false }))
      .catch(() => alive && setCatalog({ data: null, error: true }));
    return () => {
      alive = false;
    };
  }, [guest]);

  const lessonTitle = titleOf(lesson);
  const about = `Introduce to Japanese · ${className} ${lesson.kind === "day" ? lesson.title : lesson.range}`;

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
          context={about}
          suggestions={[t(k("sensei.sugExplain")), t(k("sensei.sugGrammar")), t(k("sensei.sugVocab"))]}
        />
      ),
    },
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
                  className={`mcl-lesson-row${l.id === lesson.id ? " is-active" : ""}${l.kind === "day" ? " is-day" : ""}`}
                  onClick={() => setParam({ lesson: l.id })}
                  aria-current={l.id === lesson.id ? "step" : undefined}
                  data-testid={`roadmap-lesson-${l.id}`}
                >
                  {p.done.includes(l.id) ? <CircleCheck className="size-4" aria-hidden /> : l.id === lesson.id ? <PlayCircle className="size-4" aria-hidden /> : <span className="mcl-dot" aria-hidden />}
                  <span>
                    <b>{nameOf(l)}</b>
                    <small>{titleOf(l)}</small>
                  </span>
                  <RowScore score={scoreOf(introMaterial(l.id)) ?? (l.kind === "letters" && l.was ? scoreOf(introMaterial(l.was)) : undefined)} />
                  <RowLock lesson={introExplainKeys(l)[0]} />
                </button>
              ))}
          </div>
        );
      })}
    </div>
  );

  const done = p.done.includes(lesson.id);
  const board: VirtualBoard =
    lesson.kind === "day"
      ? dayBoard(lesson, day)
      : {
          heading: lesson.range,
          meaning: lessonTitle,
          note: part?.twins || null,
          // Baris huruf dulu, lalu contoh katanya
          examples: [
            ...lesson.rows.map((r) => ({ ja: r.map((x) => x.kana).join("　"), tr: r.map((x) => x.romaji).join(" · ") })),
            ...lesson.examples.map((w) => ({ ja: w.word, tr: `${w.romaji}: ${meaningOf(w, locale)}` })),
          ],
        };
  const notice = pack.state !== "ready" && <PackNotice pack={pack} admin={isAdmin} />;
  const drill = params.get("drill");
  const saveScore = (score: number, total: number) => saveQuiz(lesson.id, score, total);
  const practice =
    lesson.kind === "letters" ? (
      <IntroDrills lesson={lesson} part={part} board={board} drill={drill} cards={params.get("cards")} onChange={setParam} progress={p} now={now} ready={ready} onAnswer={answer} onGrade={grade} onFinish={saveScore} />
    ) : day ? (
      <DayDrills lesson={lesson} day={day} pack={pack.pack!} board={board} drill={drill} onChange={setParam} onFinish={saveScore} />
    ) : (
      notice
    );
  const marks = <LessonMarks id={lesson.id} progress={p} toggle={toggle} />;
  const lessonTab =
    lesson.kind === "letters" ? (
      <LessonClass key={lesson.id} lesson={lesson} part={part} marks={marks} locale={locale} />
    ) : day ? (
      <DayMaterial key={lesson.id} day={day} onPractice={() => setParam({ tab: "practice", room: null })} actions={marks} />
    ) : (
      notice
    );
  const slides = lesson.kind === "letters" ? <LessonSlides lesson={lesson} locale={locale} /> : day ? <SlideReader key={lesson.id} text={dayText(day)} /> : notice;
  const tabs = [
    { id: "class", label: "Class", content: lessonTab },
    { id: "slide", label: "Slide", content: slides },
    { id: "material", label: t(k("classShell.materials")), content: <MaterialsList catalog={catalog} /> },
    { id: "practice", label: t(k("intro.practiceTab")), content: practice },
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

  const allLessons = INTRO_MODULES.flatMap((m) => m.lessons);
  // Pelajaran di URL, atau sesudah yang terakhir selesai. Hari hanya ditawarkan bila isinya ada.
  const next = asked || guest ? lesson : (resumeAt(p, pack.state === "ready") ?? lesson);
  // Urutannya tidak pernah dilompati walau pelajaran lain punya video: huruf dipelajari dari yang pertama
  const watchable = useWatchable("lesson");
  const keys = introExplainKeys(next);
  useRoomStart({
    lessons: ready && pack.state !== "loading" ? [{ key: keys.find((x) => watchable?.videos.includes(x) || watchable?.boards.includes(x)) ?? keys[0], params: { lesson: next.id }, open: true }] : null,
    at: 0,
    fixed: true,
    watchable,
  });
  const nextDay = next.kind === "day" ? pack.pack?.days[next.day - 1] : null;
  const dashModule = INTRO_MODULES.find((m) => m.lessons.some((l) => l.id === next.id)) ?? module;
  const lessonHref = (id: string) => `${pathname}?view=class&tab=board&lesson=${id}`;
  const signOf = (l: IntroLesson) => (l.kind === "day" ? l.sign : l.range);
  const dashboard: ClassDashboardData = {
    course: "intro",
    level: "0",
    module: `${t(k("intro.module"), { n: String(dashModule.number).padStart(2, "0") })}: ${t(k(`intro.modules.${dashModule.key}`))}`,
    next: { n: next.kind === "day" ? null : next.number, ja: signOf(next), goal: next.kind === "day" ? `${nameOf(next)}: ${next.title}` : titleOf(next) },
    steps: next.kind === "day" ? nextDay && stepsOf(nextDay).map((s) => DAY_STEP_JA[s]).join(" ") || undefined : "書く 聞く ことば 拍 あいさつ",
    lessons: dashModule.lessons.map((l) => ({ id: l.id, n: l.kind === "day" ? nameOf(l) : l.number, ja: signOf(l), href: lessonHref(l.id), done: p.done.includes(l.id), now: l.id === next.id })),
    moduleCount: { done: dashModule.lessons.filter((l) => p.done.includes(l.id)).length, total: dashModule.lessons.length, unit: "meeting" },
    history: allLessons
      .filter((l) => p.done.includes(l.id) || p.quiz[l.id])
      .map((l) => ({
        id: l.id,
        title: `${nameOf(l)}: ${titleOf(l)}`,
        done: p.done.includes(l.id),
        at: Math.max(p.doneAt[l.id] ?? 0, p.quiz[l.id]?.at ?? 0) || null,
        minutes: null,
        score: p.quiz[l.id] ? Math.round((p.quiz[l.id].score / p.quiz[l.id].total) * 100) : null,
        href: lessonHref(l.id),
      }))
      .sort((a, b) => (b.at ?? 0) - (a.at ?? 0)),
    enterParams: { lesson: next.id },
    extra: () => (
      <>
        <IntroExtras first={user?.display_name.trim().split(/\s+/)[0] ?? ""} p={p} now={now} />
        <SenseiLessonStrip program="foundation" kinds={["kana"]} />
      </>
    ),
  };

  // Papan Smartboard: isi yang sama dengan tab Materi dan bukunya.
  const doneLabel = t(k(done ? "intro.markedDone" : "intro.markDone"));
  const pick = (id: string) => setParam({ lesson: id });
  const after = module.lessons[module.lessons.findIndex((l) => l.id === lesson.id) + 1];
  const live = {
    label: lesson.kind === "day" ? D.board : T.boardTitle,
    node:
      lesson.kind === "letters" ? (
        <IntroLiveBoard key={lesson.id} module={module} lesson={lesson} part={part} done={p.done} doneLabel={doneLabel} onDone={() => toggle("done", lesson.id)} onPick={pick} />
      ) : day ? (
        <DayLiveBoard key={lesson.id} day={day} done={done} doneLabel={doneLabel} onDone={() => toggle("done", lesson.id)} onNext={after ? () => pick(after.id) : null} strip={<LessonStrip module={module} current={lesson.id} done={p.done} onPick={pick} />} />
      ) : (
        notice
      ),
  };
  const virtualLesson: VirtualLesson = {
    title: lesson.kind === "day" ? `${className}: ${lesson.title}` : `${className} ${lesson.range}`,
    words: lesson.kind === "letters" ? Object.fromEntries(lesson.examples.slice(0, 12).map((w) => [w.word, w.en])) : Object.fromEntries((day?.words ?? []).map(([ja, id]) => [plain(ja), id])),
    board,
    objectives: lesson.kind === "day" ? (day && day.goal !== lesson.title ? [day.goal] : []) : [t(k("intro.cando1"), { range: lesson.range }), t(k("intro.cando2")), t(k("intro.cando3"))],
    live,
    context: about,
    onFinish: () => {
      if (!params.get("lesson")) setParam({ lesson: lesson.id });
      if (!done) toggle("done", lesson.id);
    },
  };

  return (
    <ClassShell
      dashboard={dashboard}
      virtualLesson={virtualLesson}
      explain={{ keys: introExplainKeys(lesson) }}
      backFallback={INTRO_HREF}
      crumbs={[PROGRAM_CRUMB, { label: "Introduce to Japanese", href: INTRO_HREF }, { label: "Class" }]}
      eyebrow={t(k("intro.eyebrow"))}
      title={`Class: ${className}`}
      titleJa={lesson.kind === "day" ? undefined : SCRIPT_JA[lesson.script]}
      subtitle={
        <>
          {t(k("intro.module"), { n: String(module.number).padStart(2, "0") })}: {t(k(`intro.modules.${module.key}`))} <span className="mcl-sep">|</span>{" "}
          {nameOf(lesson)} – {lessonTitle}
        </>
      }
      roadmap={roadmap}
      tabs={tabs}
      onTab={(id) => setParam({ tab: id, room: null })}
      tools={tools}
      canAddMaterial={isAdmin}
      addMaterialHref={addMaterialHref({ program: "foundation", course: "intro", cls: "hiragana", module: module.id, lesson: lesson.id })}
      footer={stats}
    />
  );
}

function LessonClass({ lesson, part, marks, locale }: { lesson: ClassLesson; part: PackLetters | null; marks: ReactNode; locale: AuthLocale }) {
  const { t } = useI18n();
  const { script } = lesson;
  const name = script === "katakana" ? "Katakana" : "Hiragana";
  const [selected, setSelected] = useState<Kana>(lesson.rows[0][0]);
  const sel = lesson.rows.flat().some((x) => x.kana === selected.kana) ? selected : lesson.rows[0][0];
  const chars = Array.from(sel.kana);

  return (
    <div className="mcl-class">
      <div className="mcl-banner">
        <div>
          <h2>
            {name} <span lang="ja">({SCRIPT_JA[script]})</span>
          </h2>
          <p>{INTRO_TEXT[locale].kanaDesc[script]}</p>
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

      <h3 className="mcl-section">{name}: {lesson.range}</h3>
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
            <small>{meaningOf(w, locale)}</small>
          </div>
        ))}
      </div>

      {part && <LetterNotes part={part} book={lesson.book} />}
      {marks}
    </div>
  );
}

function LessonMarks({ id, progress, toggle }: { id: string; progress: Progress; toggle: (f: ProgressList, id: string) => void }) {
  const { t } = useI18n();
  const done = progress.done.includes(id);
  const review = progress.review.includes(id);
  const marked = progress.bookmark.includes(id);
  return (
    <div className="mcl-actions">
      <button type="button" className={`mcl-outline-btn${done ? " is-on" : ""}`} onClick={() => toggle("done", id)} data-testid="mark-done">
        <CircleCheck className="size-4" aria-hidden />
        {t(k(done ? "intro.markedDone" : "intro.markDone"))}
      </button>
      <button type="button" className={`mcl-outline-btn${review ? " is-on" : ""}`} onClick={() => toggle("review", id)} data-testid="mark-review">
        <RotateCcw className="size-4" aria-hidden />
        {t(k("intro.markReview"))}
      </button>
      <button type="button" className={`mcl-outline-btn${marked ? " is-on" : ""}`} onClick={() => toggle("bookmark", id)} data-testid="mark-bookmark">
        {marked ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
        Bookmark
      </button>
      <p className="mcl-note">{t(k("intro.progressNote"))}</p>
    </div>
  );
}

function LessonSlides({ lesson, locale }: { lesson: ClassLesson; locale: AuthLocale }) {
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
            <b lang="ja">{example.word}</b> ({example.romaji}) · {meaningOf(example, locale)}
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
