"use client";

/**
 * Kelas Reading Master Class (/practice/reading/class?level=N&lesson=ID&tab=…&drill=…&room=board|practice, docs/115), satu
 * format dengan kelas Kanji, Grammar, dan Vocabulary (ClassShell). Menggantikan Dokkai Practice.
 *
 * Roadmap = level, bacaan MANABI (satu bacaan satu pertemuan), lalu materi soal nyata per sumber dari Learning Materials.
 * Latihan = Soal JLPT dan JFT, Baca cepat, Kuis isi bacaan, dan Flashcard kata tersimpan.
 * Tautan lama ?level=jft dan ?material= diteruskan ke Ruang Belajar dan ke halaman bahannya.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BookOpenText, ChevronLeft, ChevronRight, CircleCheck, CircleDot, FileText, KeyRound, Languages, LayoutList, PlayCircle, Settings2, Volume2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import type { VirtualBoard, VirtualLesson } from "@/components/class/class-lesson";
import { useClassHistory, useRoomStart, useWatchable, type ClassDashboardData } from "@/components/class/class-dashboard";
import { RowLock, useGuest } from "@/components/class/guest-lessons";
import { TabColumns, TabTools } from "@/components/class/class-tabs";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { RowScore } from "@/components/class/material-practice/practice-sheet";
import { useMaterialScores } from "@/components/class/material-practice/practice-store";
import type { RunItem } from "@/components/class/material-practice/practice-run";
import { RoadmapSource } from "@/components/class/roadmap-source";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { fill } from "@/components/course/jlpt-text";
import { useBoardDone } from "@/components/kanji/kanji-live-board";
import { SenseiLessonStrip } from "@/components/lesson/sensei-lesson-strip";
import { PROGRAM_CRUMB, PROGRAMS_HREF } from "@/lib/course-labels";
import { MANABI_SENSEI, READING_MASTER_CLASS } from "@/lib/brand-assets";
import { readingLessonKey } from "@/lib/explainers";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { studyRoomHref } from "@/lib/exam-room";
import { materialHref } from "@/lib/practice-links";
import { addMaterialHref } from "@/lib/material-destinations";
import { speakJa } from "@/lib/ja-voice";
import { DOKKAI_LEVELS, saveLevel, useReadingMaterials, type DokkaiLevel } from "./dokkai-data";
import { BookLesson } from "@/components/about/book-lesson";
import { RubyLine } from "@/components/questions/ruby-line";
import { ReadingCenter } from "./reading-center";
import { useReadingBook } from "./reading-book";
import { isCleared, pad, readLevel, STEP_IDS, stepsDone, type StepId } from "./reading-class-data";
import { readingMaterial, ReadingPractice } from "./reading-practice";
import { lessonById, LESSONS, lessonsOf, plain, say, textOf, translate, type ReadingLesson } from "./reading-lessons";
import { LessonSource, ReadingLiveBoard } from "./reading-live-board";
import { READING_MASTER_TEXT } from "./reading-master-text";

const k = (key: string) => key as I18nKey;

export function ReadingLearnClass() {
  const { t, locale } = useI18n();
  const T = READING_MASTER_TEXT[locale];
  const { user } = useAuth();
  const { guest, open: isSample } = useGuest();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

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

  // Tautan lama ke soal ujian: JFT ada di Ruang Belajar, dan satu bahan Question Bank punya halamannya sendiri (docs/128)
  const urlLevel = params.get("level");
  const oldMaterial = params.get("material");
  const moved = oldMaterial ? materialHref(oldMaterial) : urlLevel === "jft" || params.get("exam") === "jft" ? studyRoomHref({ exam: "jft", category: "reading" }) : null;
  useEffect(() => {
    if (moved) router.replace(moved);
  }, [moved, router]);

  const [saved, setSaved] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- level tersimpan dibaca setelah hydration
    setSaved(readLevel());
  }, []);
  const { done, mark } = useBoardDone<StepId>("reading", user?.id ?? "guest");
  const wanted = params.get("lesson");
  const fixed = lessonById(wanted);
  const asked = Number(urlLevel);
  const level = fixed?.level ?? (asked >= 1 && asked <= 5 ? asked : (saved ?? 5));
  // Level yang punya buku 読解 (docs/161): pertemuan bukunya lebih dulu, bacaan MANABI yang lama tetap ada di bawahnya
  const book = useReadingBook(level);
  const list = [...book.lessons, ...lessonsOf(level)];
  const linked = fixed ?? book.lessons.find((l) => l.id === wanted) ?? null;
  const lesson = linked ?? (guest ? list.find((l) => isSample(readingLessonKey(l.id))) : null) ?? list.find((l) => !isCleared(done, l.id)) ?? list[0];
  const idx = list.indexOf(lesson);
  useRoomStart({
    lessons: moved ? null : list.map((l) => ({ key: readingLessonKey(l.id), params: { level: String(l.level), lesson: l.id }, open: !isCleared(done, l.id) })),
    at: idx,
    fixed: !!linked,
    watchable: useWatchable("lesson"),
  });
  const name = say(lesson.name, locale);
  const lessonName = fill(lesson.book ? T.meetingN : T.readingN, { s: pad(lesson.number) });
  const own = lessonsOf(level);
  const cleared = list.filter((l) => isCleared(done, l.id)).length;
  const ownCleared = own.filter((l) => isCleared(done, l.id)).length;
  const bookPage = lesson.book && book.edition && book.version ? <BookLesson version={book.version} id={lesson.id} label={`${book.edition.name}, ${name}`} /> : null;
  const finishBook = () => STEP_IDS.forEach((step) => mark(lesson.id, step));

  const go = (l: ReadingLesson) => {
    saveLevel(l.level as DokkaiLevel);
    setParam({ lesson: l.id, level: String(l.level) });
  };
  const pickLevel = (l: number) => {
    saveLevel(l as DokkaiLevel);
    setSaved(l);
    setParam({ level: String(l), lesson: null });
  };
  /** Bacaan yang langkahnya baru selesai ditulis di alamat, supaya yang tampil tidak berpindah sendiri setelah kelima langkahnya selesai. */
  const markStep = (step: StepId) => {
    mark(lesson.id, step);
    if (!linked) go(lesson);
  };

  const [showTr, setShowTr] = useState(true);
  const [examItem, setExamItem] = useState<RunItem | null>(null);
  const scoreOf = useMaterialScores("reading");

  const catalog = useReadingMaterials(level as DokkaiLevel);
  const materials = catalog?.items ?? [];
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const row = (l: ReadingLesson) => {
    const active = l === lesson;
    return (
      <button
        key={l.id}
      type="button"
      className={`mcl-lesson-row${active ? " is-active" : ""}`}
      aria-current={active ? "step" : undefined}
      onClick={() => {
        saveLevel(l.level as DokkaiLevel);
        setParam({ lesson: l.id, level: String(l.level), room: null });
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
        {l.title !== say(l.name, locale) && <small lang="ja">{l.title}</small>}
      </span>
      <RowScore score={scoreOf(readingMaterial(l.id))} />
      <RowLock lesson={readingLessonKey(l.id)} />
    </button>
    );
  };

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
      </div>
      {book.edition?.weeks.map((w) => {
        const rows = book.lessons.filter((l) => l.book!.week === w.n);
        const ok = rows.filter((l) => isCleared(done, l.id)).length;
        const here = lesson.book?.week === w.n;
        const isOpen = open[`w${w.n}`] ?? here;
        return (
          <RoadmapSource
            key={w.n}
            title={fill(T.bookWeek, { n: w.n, t: w.t })}
            meta={fill(T.bookDone, { a: ok, n: rows.length })}
            done={ok === rows.length}
            current={here}
            open={isOpen}
            onToggle={() => setOpen({ ...open, [`w${w.n}`]: !isOpen })}
            testId={`reading-book-week-${w.n}`}
          >
            {rows.map((l) => row(l))}
          </RoadmapSource>
        );
      })}
      <RoadmapSource
        title={T.lessonsSource}
        meta={fill(T.doneOf, { a: ownCleared, n: own.length })}
        done={ownCleared === own.length}
        current={!lesson.book}
        open={open.manabi ?? !lesson.book}
        onToggle={() => setOpen({ ...open, manabi: !(open.manabi ?? !lesson.book) })}
        testId="reading-source-manabi"
      >
        {own.map((l) => row(l))}
      </RoadmapSource>

      {materials.map((m, i) => {
        const isOpen = open[m.id] ?? false;
        return (
          <RoadmapSource
            key={m.id}
            title={m.title}
            meta={fill(T.materialMeta, { n: m.readingCount })}
            open={isOpen}
            onToggle={() => setOpen({ ...open, [m.id]: !isOpen })}
            testId={`reading-source-${i + 1}`}
          >
            <Link href={materialHref(m.id)} className="mcl-lesson-row" data-testid="reading-source-open">
              <PlayCircle className="size-4" aria-hidden />
              <span>
                <b>{T.materialOpen}</b>
              </span>
            </Link>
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
  const next = lesson.book ? (list[idx + 1] ?? null) : (LESSONS[LESSONS.indexOf(lesson) + 1] ?? null);

  const bookTab = lesson.book && (
    <div className="gr-lesson kj-lesson" data-testid="reading-book-lesson">
      <TabTools>
        <div className="gr-toolbar" role="toolbar" aria-label={t(k("kanjiEco.toolbar"))}>
          {lesson.lines.length > 0 && (
            <button
              type="button"
              className={`gr-tool${showTr ? " is-on" : ""}`}
              aria-pressed={showTr}
              onClick={() => setShowTr(!showTr)}
              data-testid="reading-translation"
              title={T.translation}
            >
              <Languages className="size-4" aria-hidden /> <span className="sr-only">{T.translation}</span>
            </button>
          )}
          {nav}
        </div>
      </TabTools>
      <TabColumns
        side={
          <>
            <div className="mcl-actions">
              <div className="ctb-dock">
                <button
                  type="button"
                  className="ctb-go"
                  onClick={() => setParam({ tab: "practice", drill: "quiz", lesson: lesson.id, level: String(level) })}
                  data-testid="reading-book-practice"
                >
                  <PlayCircle className="size-4" aria-hidden /> {T.toPractice}
                </button>
              </div>
              <button type="button" className="mcl-outline-btn" disabled={isCleared(done, lesson.id)} onClick={finishBook} data-testid="reading-book-done">
                <CircleCheck className="size-4" aria-hidden /> {isCleared(done, lesson.id) ? T.bookMarked : T.bookMark}
              </button>
              {next && (
                <button type="button" className="ctb-next" onClick={() => go(next)}>
                  {T.nextReading} <ChevronRight className="size-4" aria-hidden />
                </button>
              )}
            </div>
          </>
        }
      >
        <div className="dk-practice__head">
          <h3>
            {`${lessonName}: ${name}`} <span className="dk-tag">{`N${level}`}</span>
          </h3>
        </div>
        <p data-testid="reading-book-goal">{lesson.book.goal}</p>
        {bookPage}
        {lesson.lines.length > 0 && (
          <section className="gr-examples" aria-labelledby="rl-title">
            <h2 id="rl-title" className="rd-lesson-title" lang="ja" data-testid="reading-title">
              {lesson.title}
            </h2>
            <ol>
              {lesson.lines.map(([line, ...meaning], i) => (
                <li key={i} className="gr-example" data-testid="reading-line">
                  <FileText className="gr-example__icon size-4" aria-hidden />
                  <div>
                    <p lang="ja" className="gr-example__ja">
                      <RubyLine text={lesson.book!.ruby[i]} />
                    </p>
                    {showTr && (
                      <p className="gr-example__tr" data-collect-ignore>
                        {translate(meaning, locale)}
                      </p>
                    )}
                  </div>
                  <button type="button" className="gr-play" onClick={() => speakJa(line)} aria-label={T.listen}>
                    <Volume2 className="size-5" aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}
        <p className="avc-note" data-collect-ignore>
          {fill(T.bookNote, { l: level })}
        </p>
      </TabColumns>
    </div>
  );

  const classTab = bookTab || (
    <div className="gr-lesson kj-lesson" data-testid="reading-lesson">
      <TabTools>
        <div className="gr-toolbar" role="toolbar" aria-label={t(k("kanjiEco.toolbar"))}>
          <button
            type="button"
            className={`gr-tool${showTr ? " is-on" : ""}`}
            aria-pressed={showTr}
            onClick={() => setShowTr(!showTr)}
            data-testid="reading-translation"
            title={T.translation}
          >
            <Languages className="size-4" aria-hidden /> <span className="sr-only">{T.translation}</span>
          </button>
          {nav}
        </div>
      </TabTools>
      <TabColumns
        side={
          <>
            <p>{fill(T.stepsOf, { a: stepsDone(done, lesson.id) })}</p>
            <div className="mcl-actions">
              <div className="ctb-dock">
                <button
                  type="button"
                  className="ctb-go"
                  onClick={() => setParam({ room: null, lesson: lesson.id, level: String(level), tab: "board" })}
                  data-testid="reading-to-board"
                >
                  <PlayCircle className="size-4" aria-hidden /> {T.toBoard}
                </button>
              </div>
              <button
                type="button"
                className="mcl-outline-btn"
                onClick={() => setParam({ tab: "practice", drill: "quiz", lesson: lesson.id, level: String(level) })}
              >
                {T.toPractice}
              </button>
              {next && (
                <button type="button" className="ctb-next" onClick={() => go(next)}>
                  {T.nextReading} <ChevronRight className="size-4" aria-hidden />
                </button>
              )}
            </div>
          </>
        }
      >
        <div className="dk-practice__head">
          <h3>
            {`${lessonName}: ${name}`} <span className="dk-tag">{`N${level}`}</span>
          </h3>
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
        <section aria-labelledby="rl-words">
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
        <LessonSource lesson={lesson} />
      </TabColumns>
    </div>
  );

  const slideTab = (
    <div className="dk-slide">
      <div className="dk-practice__head">
        <h3 lang="ja">{lesson.title}</h3>
        <TabTools>{nav}</TabTools>
      </div>
      {lesson.lines.length ? <SlideReader key={lesson.id} text={textOf(lesson).join("\n")} /> : <p className="mcl-note">{T.bookNoText}</p>}
      {!lesson.book && <LessonSource lesson={lesson} />}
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
              <Link href={materialHref(m.id)}>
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
          <Link href="/course/add-material?section=all" className="mcl-outline-btn">
            <Settings2 className="size-4" aria-hidden /> {t(k("dokkai.manage"))}
          </Link>
        </div>
      )}
    </div>
  );

  const board: VirtualBoard = {
    heading: lesson.title,
    reading: null,
    meaning: name,
    examples: lesson.lines.map(([line, ...meaning]) => ({ ja: lesson.book ? line : plain(line), tr: translate(meaning, locale) })),
  };
  const addHref = addMaterialHref({ program: "jlpt", course: "dokkai", cls: `n${level}` });
  const practiceTab = (
    <div data-testid="reading-practice">
      <ReadingPractice lesson={lesson} board={board} mode={params.get("drill")} source={params.get("source")} onParams={setParam} onItem={setExamItem} addHref={user?.role === "admin" ? addHref : null} />
      {!lesson.book && <LessonSource lesson={lesson} />}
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
      content: <SenseiChat key={lesson.id} questionId={examItem?.id} context={context} suggestions={T.askSensei} />,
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
  const tabs = [
    { id: "class", label: "Class", content: classTab },
    { id: "slide", label: "Slide", content: slideTab },
    { id: "material", label: t(k("classShell.materials")), content: materialsList },
    { id: "practice", label: t(k("intro.practiceTab")), content: practiceTab },
  ];

  const { history, average, historyError } = useClassHistory("reading", level);
  const dashboard: ClassDashboardData = {
    course: "reading",
    level: `N${level}`,
    jlpt: true,
    module: lesson.book && book.edition ? book.edition.name : T.lessonsSource,
    next: { n: idx + 1, ja: lesson.title, goal: name },
    steps: lesson.book ? "めあて 形 場面 練習 まとめ" : "読む ことば 指示語 順番 要点",
    lessons: list.map((l, i) => ({ id: l.id, n: i + 1, ja: l.title, href: `${pathname}?view=class&tab=board&level=${l.level}&lesson=${l.id}`, done: isCleared(done, l.id), now: l === lesson })),
    moduleCount: { done: cleared, total: list.length, unit: "meeting" },
    history,
    historyError,
    average,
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
    board,
    objectives: lesson.book ? [lesson.book.goal] : T.goals,
    context,
    explainPrompt: T.explainPrompt,
    // Pertemuan buku tidak punya papan lima langkah: bukunya dibaca di tab Materi, dan "Simpan dan selesai" menandainya selesai
    ...(lesson.book
      ? { onFinish: finishBook }
      : {
          live: {
            label: T.boardTitle,
            node: <ReadingLiveBoard lesson={lesson} done={done} mark={markStep} onPick={go} onNext={next && (() => go(next))} />,
          },
        }),
  };

  return (
    <ClassShell
      dashboard={dashboard}
      virtualLesson={virtualLesson}
      // Pembahasan soal hanya ikut dicari setelah soalnya dijawab (docs/60), kalau belum ada tetap pembahasan bacaannya.
      explain={{
        keys: [...(examItem?.answered ? [`question:${examItem.id}`, ...(examItem.passage ? [`passage:${examItem.passage}`] : [])] : []), readingLessonKey(lesson.id)],
      }}
      backFallback={PROGRAMS_HREF}
      crumbs={[PROGRAM_CRUMB, { label: READING_MASTER_CLASS }, { label: `N${level} · ${lessonName}` }]}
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
      roadmap={roadmap}
      levels={{ current: level, available: DOKKAI_LEVELS.filter((l) => lessonsOf(l).length || (l === level && list.length)), onPick: pickLevel, testId: "reading-level", jft: studyRoomHref({ exam: "jft", category: "reading" }) }}
      tabs={tabs}
      onTab={(id) => setParam({ tab: id, room: null })}
      tools={tools}
      canAddMaterial={user?.role === "admin"}
      addMaterialHref={addHref}
      collectModule="reading"
    />
  );
}
