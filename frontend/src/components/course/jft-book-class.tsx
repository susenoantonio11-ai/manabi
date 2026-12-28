"use client";

/**
 * Kelas buku Persiapan JFT-Basic A2 di Smart Classroom (docs/192): /course/jft/book.
 * Roadmap = enam bagian buku dan 60 pertemuannya. Tab Materi memuat halaman bukunya (sama dengan halaman QR, dengan suara),
 * tab Latihan memuat soal pertemuan itu. Isi buku tidak ada di repo, jadi tanpa paket yang diunggah kelasnya ditulis kosong apa adanya.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, CircleCheck, LayoutList, PlayCircle } from "lucide-react";
import { bookClip } from "@/components/about/book-clip";
import { BookLesson } from "@/components/about/book-lesson";
import { CURRICULUM_PATH, JFT_BOOK, JFT_PARTS } from "@/components/about/curriculum-data";
import { useAuth } from "@/components/auth/auth-provider";
import { useClassView, type ClassDashboardData } from "@/components/class/class-dashboard";
import type { VirtualLesson } from "@/components/class/class-lesson";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { MaterialPractice } from "@/components/class/material-practice/material-practice";
import type { ExamMode, LocalItem, PracticeMode } from "@/components/class/material-practice/practice-model";
import { examForms, PRACTICE_TEXT } from "@/components/class/material-practice/practice-text";
import { SenseiChat } from "@/components/class/sensei-chat";
import { RubyLine } from "@/components/questions/ruby-line";
import { VoiceSources } from "@/components/sources/voice-sources";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { COURSE_LABEL_JFT, PROGRAM_CRUMB } from "@/lib/course-labels";
import { useI18n, type AuthLocale, type I18nKey } from "@/lib/i18n/auth-i18n";
import { JFT_BOOK_CLASS } from "@/lib/jft-book";
import { addMaterialHref } from "@/lib/material-destinations";
import { plain } from "@/lib/ruby-text";
import { useVoicePace } from "@/lib/sensei-voice";
import { fill } from "./jlpt-text";
import { useJftBook, useLessonClips, type JftBookLesson, type JftBookState } from "./jft-book";
import { useJftProgress } from "./jft-progress";

const k = (key: string) => key as I18nKey;
const LESSONS = JFT_BOOK.lessons;
const idOf = (n: number) => `${JFT_BOOK.prefix}-${n}`;
const KIND = ["reading", "vocabulary", "grammar", "listening", "reading", "reading"] as const;

const TEXT: Record<AuthLocale, { part: string; meeting: string; gate: string; mock: string; page: string; goal: string; done: string; undo: string; qr: string; ask: string; listen: string; quiz: string; quizNote: string; form: [string, string]; formListen: [string, string]; script: string; state: Record<Exclude<JftBookState, "ready">, string>; open: string; login: string; sub: string; note: string }> = {
  id: {
    part: "Bagian {n}", meeting: "Pertemuan {n}", gate: "Gerbang", mock: "Simulasi", page: "Halaman buku", goal: "Tujuan hari ini", done: "Tandai selesai", undo: "Sudah selesai", qr: "Buka di halaman Kurikulum",
    ask: "Baca, lalu pilih jawabannya.", listen: "Dengarkan, lalu pilih jawabannya.", quiz: "Soal buku", quizNote: "Soal pertemuan ini, sama dengan yang tercetak di buku",
    form: ["Soal tertulis", "Kata, kalimat, dan bacaan"], formListen: ["Soal mendengar", "Dengan suara dari buku"], script: "Naskah suaranya",
    state: { loading: "Memuat isi buku.", none: "Paket buku ini belum diunggah, jadi halaman buku dan soalnya belum bisa ditampilkan. Judul pertemuannya sudah bisa dilihat di daftar.", blocked: "Isi buku ini untuk siswa MANABI. Masuk dengan ID Siswa dan program yang aktif untuk membukanya.", failed: "Isi buku belum bisa dimuat. Muat ulang halaman ini." },
    open: "Lihat penjelasan bukunya", login: "Masuk", sub: "Buku kurikulum MANABI, 60 pertemuan",
    note: "Soalnya buatan MANABI, bukan soal resmi JFT-Basic. Jumlah benar hanya ukuran latihan, bukan perkiraan nilai JFT-Basic.",
  },
  en: {
    part: "Part {n}", meeting: "Session {n}", gate: "Gate", mock: "Mock test", page: "Book pages", goal: "Today's goal", done: "Mark as done", undo: "Done", qr: "Open on the Curriculum page",
    ask: "Read, then choose the answer.", listen: "Listen, then choose the answer.", quiz: "Book questions", quizNote: "The questions of this session, the same as printed in the book",
    form: ["Written questions", "Words, sentences, and texts"], formListen: ["Listening questions", "With the audio from the book"], script: "Audio script",
    state: { loading: "Loading the book.", none: "The package for this book has not been uploaded yet, so its pages and questions cannot be shown. The session titles are already in the list.", blocked: "This book is for MANABI students. Sign in with your Student ID and an active program to open it.", failed: "The book could not be loaded. Reload this page." },
    open: "See the book overview", login: "Sign in", sub: "MANABI curriculum book, 60 sessions",
    note: "The questions are written by MANABI and are not official JFT-Basic questions. The number of correct answers is only a practice measure, not a prediction of a JFT-Basic score.",
  },
  ja: {
    part: "第{n}部", meeting: "第{n}回", gate: "ゲート", mock: "模擬試験", page: "本のページ", goal: "今日の目標", done: "完了にする", undo: "完了しました", qr: "カリキュラムのページで開く",
    ask: "読んで、答えを選んでください。", listen: "聞いて、答えを選んでください。", quiz: "本の問題", quizNote: "この回の問題です。本に印刷されているものと同じです",
    form: ["読む問題", "ことば、文、文章"], formListen: ["聞く問題", "本の音声つき"], script: "音声のスクリプト",
    state: { loading: "本を読み込んでいます。", none: "この本のパッケージはまだアップロードされていないため、ページと問題は表示できません。各回のタイトルは一覧で見られます。", blocked: "この本はMANABIの学生用です。学生IDと有効なプログラムでログインしてください。", failed: "本を読み込めませんでした。ページを再読み込みしてください。" },
    open: "本の説明を見る", login: "ログイン", sub: "MANABIのカリキュラム教科書、全60回",
    note: "問題はMANABIが作成したもので、JFT-Basicの公式問題ではありません。正答数は練習の目安で、JFT-Basicの得点の予測ではありません。",
  },
};

export function JftBookClass() {
  useVoicePace("jft");
  const { t, locale } = useI18n();
  const T = TEXT[locale];
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const book = useJftBook();
  const { p, toggleDone, saveQuiz } = useJftProgress(user?.id);
  const { view } = useClassView();

  const asked = LESSONS.find((l) => idOf(l.n) === params.get("lesson"));
  const lesson = asked ?? LESSONS.find((l) => !p.done.includes(idOf(l.n))) ?? LESSONS[0];
  const id = idOf(lesson.n);
  const part = JFT_PARTS.find((x) => x.n === lesson.w)!;
  const data = book.lessons.find((x) => x.n === lesson.n) ?? null;
  const done = LESSONS.filter((l) => p.done.includes(idOf(l.n))).length;
  const pct = Math.round((done / LESSONS.length) * 100);
  const label = (l: (typeof LESSONS)[number]) => (l.k === "g" ? T.gate : l.k === "b" ? T.mock : fill(T.meeting, { n: l.n }));

  const setParam = useCallback(
    (patch: Record<string, string | null>) => {
      const q = new URLSearchParams(params.toString());
      for (const [a, b] of Object.entries(patch)) if (b === null) q.delete(a);
      else q.set(a, b);
      router.replace(`${pathname}?${q}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const roadmap = (
    <div>
      <div className="mcl-foundation">
        <strong>{JFT_BOOK.name}</strong>
        <span>{T.sub}</span>
        <div className="mcl-progress-label">
          <b>{t(k("intro.classProgress"))}</b>
          <b>{pct}%</b>
        </div>
        <div className="mcl-track">
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>
      {JFT_PARTS.map((m) => {
        const own = LESSONS.filter((l) => l.w === m.n);
        const current = m.n === part.n;
        const allDone = own.every((l) => p.done.includes(idOf(l.n)));
        const open = expanded[m.n] ?? current;
        return (
          <div key={m.n}>
            <button type="button" className={`mcl-module mcl-group-toggle${current ? " is-current" : ""}`} aria-expanded={open} onClick={() => setExpanded((e) => ({ ...e, [m.n]: !open }))} data-testid={`roadmap-module-${m.n}`}>
              <span className={`mcl-status${allDone ? " is-done" : ""}`}>{allDone ? <Check className="size-3" /> : <ChevronRight className="size-3" />}</span>
              <div>
                <b>
                  {fill(T.part, { n: m.n })}: {m.t}
                </b>
                <small lang="ja">{m.ja}</small>
              </div>
              <ChevronRight className="mcl-chev size-4" aria-hidden />
            </button>
            {open &&
              own.map((l) => (
                <button key={l.n} type="button" className={`mcl-lesson-row${l.n === lesson.n ? " is-active" : ""}`} onClick={() => setParam({ lesson: idOf(l.n), drill: null })} aria-current={l.n === lesson.n ? "step" : undefined} data-testid={`roadmap-lesson-${idOf(l.n)}`}>
                  {p.done.includes(idOf(l.n)) ? <CircleCheck className="size-4" aria-hidden /> : l.n === lesson.n ? <PlayCircle className="size-4" aria-hidden /> : <span className="mcl-dot" aria-hidden />}
                  <span>
                    <b>{fill(T.meeting, { n: l.n })}</b>
                    <small>{l.p}</small>
                  </span>
                </button>
              ))}
          </div>
        );
      })}
    </div>
  );

  const missing =
    book.state === "ready" ? null : (
      <div className="mcl-empty" role={book.state === "loading" ? "status" : undefined} data-testid={`jft-book-${book.state}`}>
        <LayoutList className="size-6" aria-hidden />
        <b>{lesson.p}</b>
        <p>{T.state[book.state]}</p>
        {book.state !== "loading" && (
          <p>
            <Link className="mcl-outline-btn" href={`${CURRICULUM_PATH}${JFT_BOOK.home}`}>
              {T.open}
            </Link>{" "}
            {book.state === "blocked" && !user && (
              <Link className="mcl-outline-btn" href="/login">
                {T.login}
              </Link>
            )}
          </p>
        )}
      </div>
    );

  const tabs = [
    {
      id: "class",
      label: T.page,
      content: missing ?? (
        <div data-testid="jft-book-lesson">
          {data?.goal && (
            <p className="mcl-note">
              <b>{T.goal}.</b> {data.goal}
            </p>
          )}
          <BookLesson key={id} version={book.version!} id={id} label={`${JFT_BOOK.name}, ${fill(T.meeting, { n: lesson.n })}`} />
          <p>
            <button type="button" className="mcl-outline-btn" aria-pressed={p.done.includes(id)} onClick={() => toggleDone(id)} data-testid="jft-book-done">
              {p.done.includes(id) ? T.undo : T.done}
            </button>
          </p>
        </div>
      ),
    },
    {
      id: "practice",
      label: t(k("intro.practiceTab")),
      content: missing ?? (data ? <BookPractice key={id} T={T} id={id} n={lesson.n} title={lesson.p} kind={KIND[lesson.w] ?? "reading"} data={data} version={book.version!} mode={params.get("drill")} onMode={(drill) => setParam({ drill })} onFinish={(score, total) => saveQuiz(id, score, total)} admin={user?.role === "admin"} /> : null),
    },
  ];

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
      content: <SenseiChat context={`${JFT_BOOK.name} · ${fill(TEXT.id.meeting, { n: lesson.n })}: ${lesson.p}`} suggestions={[t(k("sensei.sugExplain")), t(k("sensei.sugGrammar")), t(k("sensei.sugVocab"))]} />,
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

  const href = (n: number) => `${JFT_BOOK_CLASS}?view=class&tab=class&lesson=${idOf(n)}`;
  const own = LESSONS.filter((l) => l.w === part.n);
  const dashboard: ClassDashboardData = {
    course: "jft-book",
    level: "A2",
    module: `${fill(T.part, { n: part.n })}: ${part.t}`,
    next: { n: lesson.n, ja: part.ja, goal: lesson.p },
    lessons: own.map((l) => ({ id: idOf(l.n), n: l.n, ja: label(l), href: href(l.n), done: p.done.includes(idOf(l.n)), now: l.n === lesson.n })),
    moduleCount: { done: own.filter((l) => p.done.includes(idOf(l.n))).length, total: own.length, unit: "meeting" },
    history: LESSONS.filter((l) => p.done.includes(idOf(l.n)) || p.quiz[idOf(l.n)])
      .map((l) => {
        const q = p.quiz[idOf(l.n)];
        return { id: idOf(l.n), title: `${fill(T.meeting, { n: l.n })}: ${l.p}`, done: p.done.includes(idOf(l.n)), at: Math.max(p.doneAt[idOf(l.n)] ?? 0, q?.at ?? 0) || null, minutes: null, score: q ? Math.round((q.score / q.total) * 100) : null, href: href(l.n) };
      })
      .sort((a, b) => (b.at ?? 0) - (a.at ?? 0)),
    enterParams: { lesson: id },
  };
  const virtualLesson: VirtualLesson = {
    title: `${JFT_BOOK.name}: ${lesson.p}`,
    board: { heading: part.ja, meaning: lesson.p, note: data?.goal ?? null, examples: [] },
    objectives: data?.goal ? [data.goal] : [],
    context: `${JFT_BOOK.name} · ${fill(TEXT.id.meeting, { n: lesson.n })}: ${lesson.p}`,
    onFinish: () => {
      if (!params.get("lesson")) setParam({ lesson: id });
      if (!p.done.includes(id)) toggleDone(id);
    },
  };
  // Alamat tanpa pertemuan di dalam ruang kelas: tulis pertemuannya, supaya tautan dan tombol Kembali menunjuk tempat yang sama
  useEffect(() => {
    if (view === "class" && !asked) setParam({ lesson: id });
  }, [view, asked, id, setParam]);

  return (
    <ClassShell
      dashboard={dashboard}
      virtualLesson={virtualLesson}
      backFallback="/course/jft"
      crumbs={[PROGRAM_CRUMB, { label: COURSE_LABEL_JFT, href: "/course/jft" }, { label: JFT_BOOK.name }]}
      eyebrow="MANABI JFT · JFT-BASIC COURSE"
      title={`Class: ${JFT_BOOK.name}`}
      titleJa="JFT 試験対策"
      subtitle={
        <>
          {fill(T.part, { n: part.n })}: {part.t} <span className="mcl-sep">|</span> {fill(T.meeting, { n: lesson.n })} – {lesson.p}
        </>
      }
      roadmap={roadmap}
      tabs={tabs}
      onTab={(tab) => setParam({ tab })}
      tools={tools}
      canAddMaterial={user?.role === "admin"}
      addMaterialHref={addMaterialHref({ program: "jft", course: "jft", cls: "grammar" })}
      footer={
        <p className="mcl-note">
          {T.note} <VoiceSources />
        </p>
      }
      collectModule="practice"
    />
  );
}

type PracticeProps = { T: (typeof TEXT)[AuthLocale]; id: string; n: number; title: string; kind: (typeof KIND)[number]; data: JftBookLesson; version: string; mode: string | null; onMode: (id: string) => void; onFinish: (right: number, total: number) => void; admin: boolean };

/** Soal satu pertemuan buku di tab Latihan (docs/128). Kuncinya tercetak di buku, jadi soalnya tidak masuk Question Bank. */
function BookPractice({ T, id, n, title, kind, data, version, mode, onMode, onFinish, admin }: PracticeProps) {
  const { locale } = useI18n();
  const heard = data.quiz.some((q) => q.clip);
  const clips = useLessonClips(version, n, heard);
  const items = useMemo((): LocalItem[] | null => {
    if (heard && !clips) return null;
    return data.quiz.map((q, i): LocalItem => {
      const at = q.clip ? clips?.[q.clip] : undefined;
      const ja = q.options.some((o) => /[ぁ-ゖァ-ヺ一-龯]/.test(o));
      return {
        id: `book:${id}:${i + 1}`,
        form: q.clip ? "listen" : "written",
        ask: q.clip ? T.listen : T.ask,
        passage: q.passage || undefined,
        stem: q.ask,
        options: q.options,
        answer: q.answer - 1,
        optionsJa: ja,
        fixed: true,
        why: q.why,
        listen: at ? bookClip(version, `j${n}`, at) : undefined,
        meaning: q.script ? (
          <span lang="ja" translate="no" data-testid="jft-book-script">
            <b lang={locale}>{T.script}</b>
            {q.script.split("\n").map((line, j) => (
              <span key={j} style={{ display: "block" }}>
                <RubyLine text={line} />
              </span>
            ))}
          </span>
        ) : undefined,
      };
    });
  }, [data, clips, heard, id, n, version, T, locale]);
  const lines = [...new Set(data.quiz.flatMap((q) => (q.passage ? plain(q.passage).split("\n") : [])))].slice(0, 40);
  const forms = [
    { key: "written", name: T.form[0], note: T.form[1] },
    { key: "listen", name: T.formListen[0], note: T.formListen[1] },
  ].filter((f) => data.quiz.some((q) => (q.clip ? "listen" : "written") === f.key));
  const modes: (PracticeMode | ExamMode)[] = [
    { id: "quiz", testId: "jft-book-quiz", kind: "local", name: T.quiz, seconds: 60, note: T.quizNote, forms, items, onFinish },
    { kind: "exam", testId: "jft-book-exam", seconds: 60, scope: { kind, lines, keys: [] }, forms: examForms(PRACTICE_TEXT[locale], kind) },
  ];
  return <MaterialPractice material={`jftbook:${id}`} title={title} label={`${JFT_BOOK.name}: ${title}`} level={4} modes={modes} mode={mode ?? "quiz"} onMode={onMode} addHref={admin ? addMaterialHref({ program: "jft", course: "jft", cls: "grammar" }) : null} voices={heard} />;
}
