"use client";

/**
 * Kelas Reading Master Class (/practice/reading/class?level=N&lesson=ID&tab=…&drill=…&room=board|practice, docs/115), satu
 * format dengan kelas Kanji, Grammar, dan Vocabulary (ClassShell). Menggantikan Dokkai Practice.
 *
 * Roadmap = level, bacaan MANABI (satu bacaan satu pertemuan), lalu materi soal nyata per sumber dari Learning Materials.
 * Latihan = Soal JLPT dan JFT, Baca cepat, Kuis isi bacaan, dan Flashcard kata tersimpan.
 * Tautan lama tetap jalan: ?level=jft, ?material=, dan ?q= langsung membuka Soal JLPT dan JFT.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BookOpenText, ChevronLeft, ChevronRight, CircleCheck, CircleDot, FileText, KeyRound, Languages, LayoutList, PlayCircle, Settings2, Volume2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import type { VirtualLesson } from "@/components/class/ai-virtual-room";
import { useClassHistory, type ClassDashboardData } from "@/components/class/class-dashboard";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { MaterialExamDrill, type ExamItem } from "@/components/class/material-exam-drill";
import { RoadmapSource } from "@/components/class/roadmap-source";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { fill } from "@/components/course/jlpt-text";
import { useBoardDone } from "@/components/kanji/kanji-live-board";
import { SenseiLessonStrip } from "@/components/lesson/sensei-lesson-strip";
import { VocabCards } from "@/components/vocab/vocab-drills";
import { PROGRAM_CRUMB } from "@/lib/course-labels";
import { MANABI_SENSEI, READING_MASTER_CLASS } from "@/lib/brand-assets";
import { readingLessonKey } from "@/lib/explainers";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { addMaterialHref } from "@/lib/material-destinations";
import { speakJa } from "@/lib/speech";
import { DOKKAI_LEVELS, saveLevel, useReadingMaterials, type DokkaiLevel } from "./dokkai-data";
import { ReadingCenter } from "./reading-center";
import { isCleared, pad, readLevel, STEP_IDS, stepsDone, type StepId } from "./reading-class-data";
import { ReadingQuiz, SpeedDrill } from "./reading-drills";
import { lessonById, LESSONS, lessonsOf, plain, say, textOf, translate, type ReadingLesson } from "./reading-lessons";
import { LessonSource, ReadingLiveBoard } from "./reading-live-board";
import { READING_MASTER_TEXT } from "./reading-master-text";

const k = (key: string) => key as I18nKey;
const DRILLS = ["exam", "speed", "quiz", "flashcard"] as const;
const DRILL_NAME = { exam: "exam", speed: "speed", quiz: "quiz", flashcard: "card" } as const;
const CARDS = ["mine", "review", "favorite"] as const;
const NO_EXAM = { exam: null, material: null, q: null, source: null };

export function ReadingLearnClass() {
  const { t, locale } = useI18n();
  const T = READING_MASTER_TEXT[locale];
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const wantsRoom = params.get("room");
  const tab = params.get("tab") ?? (wantsRoom === "practice" ? "practice" : "class");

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

  // Tautan Dokkai Practice lama: levelnya pindah ke ?exam=, supaya level bacaan yang sedang dipelajari tidak ikut berubah.
  const urlLevel = params.get("level");
  const oldLink = urlLevel === "jft" || ((params.has("material") || params.has("q")) && tab !== "practice");
  useEffect(() => {
    if (oldLink) setParam({ tab: "practice", drill: "exam", exam: params.get("exam") ?? urlLevel, ...(urlLevel === "jft" ? { level: null } : {}) });
  }, [oldLink, urlLevel, params, setParam]);

  const [saved, setSaved] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- level tersimpan dibaca setelah hydration
    setSaved(readLevel());
  }, []);
  const { done, mark } = useBoardDone<StepId>("reading", user?.id ?? "guest");
  const linked = lessonById(params.get("lesson"));
  const asked = Number(urlLevel);
  const level = linked?.level ?? (asked >= 1 && asked <= 5 ? asked : (saved ?? 5));
  const list = lessonsOf(level);
  const lesson = linked ?? list.find((l) => !isCleared(done, l.id)) ?? list[0];
  const at = LESSONS.indexOf(lesson);
  const idx = list.indexOf(lesson);
  const name = say(lesson.name, locale);
  const lessonName = fill(T.readingN, { s: pad(lesson.number) });
  const cleared = list.filter((l) => isCleared(done, l.id)).length;

  const go = (l: ReadingLesson) => {
    saveLevel(l.level as DokkaiLevel);
    setParam({ lesson: l.id, level: String(l.level) });
  };
  const pickLevel = (l: number) => {
    saveLevel(l as DokkaiLevel);
    setSaved(l);
    setParam({ level: String(l), lesson: null, ...NO_EXAM });
  };
  /** Bacaan yang langkahnya baru selesai ditulis di alamat, supaya yang tampil tidak berpindah sendiri setelah kelima langkahnya selesai. */
  const markStep = (step: StepId) => {
    mark(lesson.id, step);
    if (!linked) go(lesson);
  };

  const [showTr, setShowTr] = useState(true);
  const [examItem, setExamItem] = useState<ExamItem | null>(null);
  const drill = DRILLS.find((x) => x === params.get("drill")) ?? "quiz";
  const inPractice = tab === "practice" || !!wantsRoom;
  const inExam = drill === "exam" && inPractice;
  const examLevel = params.get("exam") ?? String(level);
  const openExam = (exam: string, material: string | null) => setParam({ tab: "practice", drill: "exam", exam, material, q: null, room: null });

  const catalog = useReadingMaterials(level as DokkaiLevel);
  const materials = catalog?.items ?? [];
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const roadmap = (
    <div data-testid="reading-roadmap">
      <div className="mcl-foundation">
        <strong>{`N${level} · ${lessonName}`}</strong>
        <span>{READING_MASTER_CLASS}</span>
        <div className="gr-classprog" data-testid="reading-class-progress">
          <span>
            {fill(T.classProgress, { l: level })} <b>{`${cleared}/${list.length}`}</b>
          </span>
          <span className="dk-meter dk-meter--sm" aria-hidden>
            <i style={{ width: `${(100 * cleared) / list.length}%` }} />
          </span>
        </div>
        <div className="dk-roadmap-levels" role="group" aria-label={t(k("dokkai.pickLevel"))}>
          {DOKKAI_LEVELS.map((l) => (
            <button key={l} type="button" aria-pressed={level === l} className={`dk-level is-sm${level === l ? " is-on" : ""}`} onClick={() => pickLevel(l)} data-testid={`reading-level-${l}`}>
              {`N${l}`}
            </button>
          ))}
          <button type="button" aria-pressed={inExam && examLevel === "jft"} className={`dk-level is-sm${inExam && examLevel === "jft" ? " is-on" : ""}`} onClick={() => openExam("jft", null)} data-testid="reading-level-jft">
            JFT
          </button>
        </div>
      </div>
      <RoadmapSource
        title={T.lessonsSource}
        meta={fill(T.doneOf, { a: cleared, n: list.length })}
        done={cleared === list.length}
        current={!inExam}
        open={open.manabi ?? true}
        onToggle={() => setOpen({ ...open, manabi: !(open.manabi ?? true) })}
        testId="reading-source-manabi"
      >
        {list.map((l) => {
          const active = l === lesson && !inExam;
          return (
            <button
              key={l.id}
              type="button"
              className={`mcl-lesson-row${active ? " is-active" : ""}`}
              aria-current={active ? "step" : undefined}
              onClick={() => {
                saveLevel(l.level as DokkaiLevel);
                setParam({ lesson: l.id, level: String(l.level), tab: "class", room: null, ...NO_EXAM });
              }}
              data-testid="reading-row"
            >
              {isCleared(done, l.id) ? (
                <CircleCheck className="size-4" aria-hidden />
              ) : active ? (
                <PlayCircle className="size-4" aria-hidden />
              ) : stepsDone(done, l.id) ? (
                <CircleDot className="size-4" aria-hidden />
              ) : (
                <span className="mcl-dot" aria-hidden />
              )}
              <span>
                <b>{`${pad(l.number)}. ${say(l.name, locale)}`}</b>
                <small lang="ja">{l.title}</small>
              </span>
            </button>
          );
        })}
      </RoadmapSource>
      {materials.map((m, i) => {
        const current = inExam && params.get("material") === m.id;
        const isOpen = open[m.id] ?? current;
        return (
          <RoadmapSource
            key={m.id}
            title={m.title}
            meta={fill(T.materialMeta, { n: m.readingCount })}
            current={current}
            open={isOpen}
            onToggle={() => setOpen({ ...open, [m.id]: !isOpen })}
            testId={`reading-source-${i + 1}`}
          >
            <button type="button" className={`mcl-lesson-row${current ? " is-active" : ""}`} onClick={() => openExam(String(level), m.id)} data-testid="reading-source-open">
              <PlayCircle className="size-4" aria-hidden />
              <span>
                <b>{T.materialOpen}</b>
              </span>
            </button>
          </RoadmapSource>
        );
      })}
    </div>
  );

  const nav = (
    <div className="dk-qnav">
      <button type="button" className="dk-icon-btn" disabled={idx <= 0} onClick={() => go(list[idx - 1])} aria-label={t(k("dokkai.prev"))}>
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <span>
        {idx + 1} / {list.length}
      </span>
      <button type="button" className="dk-icon-btn" disabled={idx >= list.length - 1} onClick={() => go(list[idx + 1])} aria-label={t(k("dokkai.next"))} data-testid="reading-next">
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );
  const next = LESSONS[at + 1] ?? null;

  const classTab = (
    <div className="gr-lesson kj-lesson" data-testid="reading-lesson">
      <div className="dk-practice__head">
        <h3>
          {`${lessonName}: ${name}`} <span className="dk-tag">{`N${level}`}</span>
        </h3>
        {nav}
      </div>
      <section className="gr-examples" aria-labelledby="rl-title">
        <h2 id="rl-title" className="rd-lesson-title" lang="ja" data-testid="reading-title">
          {lesson.title}
        </h2>
        <ol>
          {lesson.lines.map(([line, ...meaning]) => (
            <li key={line} className="gr-example" data-testid="reading-line">
              <FileText className="gr-example__icon size-4" aria-hidden />
              <div>
                <p lang="ja" className="gr-example__ja">
                  {plain(line)}
                </p>
                {showTr && (
                  <p className="gr-example__tr" data-collect-ignore>
                    {translate(meaning, locale)}
                  </p>
                )}
              </div>
              <button type="button" className="gr-play" onClick={() => speakJa(plain(line))} aria-label={T.listen}>
                <Volume2 className="size-5" aria-hidden />
              </button>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="rl-words" className="grid gap-3">
        <h3 className="gr-sec" id="rl-words">
          <span className="gr-sec__icon" aria-hidden>
            <KeyRound className="size-4" />
          </span>
          {T.keywords}
        </h3>
        <ul className="dk-rec-grid" data-testid="reading-words">
          {lesson.words.map(([word, reading, ...meaning]) => (
            <li key={word} className="dk-rec gr-rec">
              <span className="gr-rec__pattern" lang="ja">
                {word}
              </span>
              <span className="dk-rec__body">
                <b>{translate(meaning, locale)}</b>
                <small lang="ja">{reading}</small>
              </span>
            </li>
          ))}
        </ul>
        <p className="dk-muted">{T.wordsHelp}</p>
      </section>
      <div className="gr-toolbar" role="toolbar" aria-label={t(k("kanjiEco.toolbar"))}>
        <button type="button" className={`gr-tool${showTr ? " is-on" : ""}`} aria-pressed={showTr} onClick={() => setShowTr(!showTr)} data-testid="reading-translation">
          <Languages className="size-4" aria-hidden /> {T.translation}
        </button>
        <span className="dk-muted">{fill(T.stepsOf, { a: stepsDone(done, lesson.id) })}</span>
        <span className="gr-toolbar__spacer" />
        {nav}
      </div>
      <div className="mcl-actions">
        <button type="button" className="dk-btn" onClick={() => setParam({ room: "board", lesson: lesson.id, level: String(level), tab: null })} data-testid="reading-to-board">
          <PlayCircle className="size-4" aria-hidden /> {T.toBoard}
        </button>
        <button type="button" className="mcl-outline-btn" onClick={() => setParam({ tab: "practice", drill: "quiz", lesson: lesson.id, level: String(level) })}>
          {T.toPractice}
        </button>
        {next && (
          <button type="button" className="mcl-outline-btn" onClick={() => go(next)}>
            {T.nextReading} <ChevronRight className="size-4" aria-hidden />
          </button>
        )}
      </div>
      <LessonSource lesson={lesson} />
    </div>
  );

  const slideTab = (
    <div className="dk-slide">
      <div className="dk-practice__head">
        <h3 lang="ja">{lesson.title}</h3>
        {nav}
      </div>
      <SlideReader key={lesson.id} text={textOf(lesson).join("\n")} />
      <LessonSource lesson={lesson} />
    </div>
  );

  const materialsList = (
    <div className="mcl-drawer-stack" data-testid="reading-materials">
      <b>{fill(T.materialsTitle, { l: level })}</b>
      <ul className="mcl-materials">
        {list.map((l) => (
          <li key={l.id}>
            <Link href={`/practice/reading/class?level=${l.level}&lesson=${l.id}`} aria-current={l === lesson ? "true" : undefined}>
              <BookOpenText className="size-4" aria-hidden />
              <span>{say(l.name, locale)}</span>
              <small lang="ja">{l.title}</small>
            </Link>
          </li>
        ))}
      </ul>
      <b>{fill(T.examMaterials, { l: level })}</b>
      {!catalog ? (
        <div className="dk-skeleton h-16" />
      ) : materials.length === 0 ? (
        <p className="mcl-note">{catalog.error ? t("reading.errorTitle") : t(k("dokkai.emptyLevel"), { level: `N${level}` })}</p>
      ) : (
        <ul className="mcl-materials">
          {materials.map((m) => (
            <li key={m.id}>
              <Link href={`/practice/reading/class?tab=practice&drill=exam&level=${level}&exam=${level}&material=${m.id}`}>
                <FileText className="size-4" aria-hidden />
                <span>{m.title}</span>
                <small>{fill(T.materialMeta, { n: m.readingCount })}</small>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {user?.role === "admin" && (
        <div className="mcl-actions">
          <Link href="/resources/question-bank" className="mcl-outline-btn">
            <Settings2 className="size-4" aria-hidden /> {t(k("dokkai.manage"))}
          </Link>
        </div>
      )}
    </div>
  );

  const practiceTab = (
    <div className="kj-drill" data-testid="reading-practice">
      <div className="gd-modes" role="group" aria-label={T.drillModes}>
        {DRILLS.map((x) => (
          <button key={x} type="button" aria-pressed={drill === x} onClick={() => setParam({ drill: x, ...NO_EXAM })} data-testid={`reading-drill-${x}`}>
            <b>{T.act[DRILL_NAME[x]]}</b>
            <span>{T.drills[x]}</span>
          </button>
        ))}
      </div>
      {drill === "exam" ? (
        <MaterialExamDrill
          category="reading"
          levelParam={examLevel}
          defaultLevel={level}
          materialId={params.get("material")}
          position={Number(params.get("q")) || null}
          onParams={({ level: l, ...rest }) => setParam({ ...rest, ...(l ? { exam: l } : {}) })}
          onItem={setExamItem}
          manage={user?.role === "admin"}
        />
      ) : drill === "flashcard" ? (
        <VocabCards setId={null} level={level} source={params.get("source")} sources={CARDS} />
      ) : (
        <>
          {drill === "speed" ? <SpeedDrill key={lesson.id} lesson={lesson} /> : <ReadingQuiz key={lesson.id} lesson={lesson} />}
          <div className="mcl-actions" data-testid="reading-drill-lessons">
            {list.map((l) => (
              <button key={l.id} type="button" className={`mcl-outline-btn${l === lesson ? " is-on" : ""}`} aria-pressed={l === lesson} onClick={() => go(l)}>
                {say(l.name, locale)}
              </button>
            ))}
          </div>
          <LessonSource lesson={lesson} />
        </>
      )}
    </div>
  );

  const context = `Bacaan ${READING_MASTER_CLASS} N${level}「${lesson.title}」: ${textOf(lesson).join(" ")}`;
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
      icon: (
        // eslint-disable-next-line @next/next/no-img-element -- aset resmi MANABI Sensei dari /public
        <img src={MANABI_SENSEI.icon} alt="" className="mcl-sensei" width={34} height={34} />
      ),
      content: <SenseiChat key={lesson.id} questionId={inExam ? examItem?.id : undefined} context={context} suggestions={T.askSensei} />,
    },
    { id: "materials", title: t(k("classShell.materials")), content: materialsList },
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
  const tabs = [
    { id: "class", label: "Class", content: classTab },
    { id: "slide", label: "Slide", content: slideTab },
    { id: "material", label: t(k("classShell.materials")), content: materialsList },
    { id: "practice", label: t(k("intro.practiceTab")), content: practiceTab },
  ];

  const { history, average, historyError } = useClassHistory("reading", level);
  const dashboard: ClassDashboardData = {
    level: `N${level}`,
    jlpt: true,
    module: T.lessonsSource,
    meeting: `${lessonName}: ${name}`,
    moduleCount: { done: cleared, total: list.length, unit: "meeting" },
    summary: { done: LESSONS.filter((l) => isCleared(done, l.id)).length, total: LESSONS.length, unit: "meeting" },
    history,
    historyError,
    average,
    planKinds: ["reading"],
    enterParams: { level: String(level), lesson: lesson.id },
    extra: () => (
      <>
        <SenseiLessonStrip program="jlpt" kinds={["reading"]} />
        <ReadingCenter level={level} onLevel={pickLevel} done={done} current={lesson.id} />
      </>
    ),
  };

  const virtualLesson: VirtualLesson = {
    title: `N${level} · ${lessonName}: ${name}`,
    board: {
      heading: lesson.title,
      reading: null,
      meaning: name,
      examples: lesson.lines.map(([line, ...meaning]) => ({ ja: plain(line), tr: translate(meaning, locale) })),
    },
    objectives: T.goals,
    materials: [],
    practice: practiceTab,
    counts: { done: stepsDone(done, lesson.id), learning: 0, todo: STEP_IDS.length - stepsDone(done, lesson.id) },
    context,
    explainPrompt: T.explainPrompt,
    live: {
      label: T.boardTitle,
      node: <ReadingLiveBoard lesson={lesson} done={done} mark={markStep} onPick={go} onNext={next && (() => go(next))} />,
    },
  };

  return (
    <ClassShell
      dashboard={dashboard}
      virtualLesson={virtualLesson}
      // Pembahasan soal hanya ikut dicari setelah soalnya dijawab (docs/60), kalau belum ada tetap pembahasan bacaannya.
      explain={{
        keys: [...(inExam && examItem?.answered ? [`question:${examItem.id}`, ...(examItem.passage ? [`passage:${examItem.passage}`] : [])] : []), readingLessonKey(lesson.id)],
      }}
      room={wantsRoom ? (wantsRoom === "practice" ? "practice" : "board") : null}
      onRoomClose={() => setParam({ room: null })}
      backFallback="/practice/reading"
      crumbs={[PROGRAM_CRUMB, { label: READING_MASTER_CLASS, href: "/practice/reading" }, { label: `N${level} · ${lessonName}` }]}
      eyebrow={`MANABI READING · N${level}`}
      title={`${READING_MASTER_CLASS} – ${lessonName}`}
      titleJa="読解"
      subtitle={
        <>
          {`JLPT N${level}`}
          <span className="mcl-sep">|</span>
          {name}
        </>
      }
      progress={{ done: cleared, total: list.length }}
      roadmap={roadmap}
      tabs={tabs}
      tab={tabs.some((x) => x.id === tab) ? tab : "class"}
      onTab={(id) => setParam({ tab: id, room: null, ...(id === "practice" ? {} : NO_EXAM) })}
      tools={tools}
      canAddMaterial={user?.role === "admin"}
      addMaterialHref={addMaterialHref({ program: "jlpt", course: "dokkai", cls: `n${level}` })}
      collectModule="reading"
    />
  );
}
