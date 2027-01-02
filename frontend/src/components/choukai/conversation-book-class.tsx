"use client";

/**
 * Pertemuan buku 会話 di Daily Conversation Class (docs/248): /practice/choukai/learning/class?book=w5-1.
 * Layar Materi = percakapannya sebagai adegan bergambar dan bersuara (dengarkan saja atau main peran), Daftar materi = halaman bukunya,
 * tab Latihan = soal mendengarnya. Isi buku tidak ada di repo, jadi tanpa paket yang diunggah kelasnya ditulis kosong apa adanya.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CircleCheck, LayoutList, PlayCircle } from "lucide-react";
import { bookClip } from "@/components/about/book-clip";
import { BookLesson } from "@/components/about/book-lesson";
import { CONVERSATION_BOOKS, conversationBookOf, CURRICULUM_PATH, type GrammarBook } from "@/components/about/curriculum-data";
import { useAuth } from "@/components/auth/auth-provider";
import { useClassView, type ClassDashboardData } from "@/components/class/class-dashboard";
import type { VirtualLesson } from "@/components/class/class-lesson";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { RowLock, useGuest } from "@/components/class/guest-lessons";
import { MaterialPractice } from "@/components/class/material-practice/material-practice";
import type { ExamMode, LocalItem, PracticeMode } from "@/components/class/material-practice/practice-model";
import { examForms, PRACTICE_TEXT } from "@/components/class/material-practice/practice-text";
import { RoadmapSource } from "@/components/class/roadmap-source";
import { SenseiChat } from "@/components/class/sensei-chat";
import { fill } from "@/components/course/jlpt-text";
import { useJftProgress } from "@/components/course/jft-progress";
import { RubyLine } from "@/components/questions/ruby-line";
import { VoiceSources } from "@/components/sources/voice-sources";
import { DAILY_CONVERSATION_CLASS, MANABI_SENSEI } from "@/lib/brand-assets";
import { PROGRAM_CRUMB } from "@/lib/course-labels";
import { useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import { addMaterialHref } from "@/lib/material-destinations";
import { bookTalkHref, choukaiRoomHref } from "@/lib/practice-links";
import { plain, rubyTokens } from "@/lib/ruby-text";
import { useBookTalks, type BookPictures, type BookTalkLesson, type BookTalkState } from "./conversation-book";
import { ConversationBookBoard } from "./conversation-book-board";
import { TALK_IDS, TALKS } from "./choukai-master-data";
import { CHOUKAI_MASTER_TEXT } from "./choukai-master-text";

const LEVELS = [...new Set([...CONVERSATION_BOOKS.map((b) => b.level), ...TALK_IDS.map((id) => TALKS[id].level)])];

const TEXT: Record<AuthLocale, { book: string; meeting: string; done: string; undo: string; counted: string; device: string; page: string; board: string; goal: string; quiz: string; quizNote: string; forms: [string, string][]; asks: string[]; heardOnly: string; options: string; script: string; pictures: string; state: Record<Exclude<BookTalkState, "ready">, string>; open: string; login: string; level: string; note: string }> = {
  id: {
    book: "Buku percakapan", meeting: "Pertemuan {n}", done: "Tandai selesai", undo: "Sudah selesai", counted: "{a} dari {n} pertemuan selesai", device: "Tanda selesai disimpan di perangkat ini.", page: "Halaman buku", board: "Percakapan", goal: "Tujuan hari ini",
    quiz: "Soal mendengar", quizNote: "Soal pertemuan ini, sama dengan yang tercetak di buku",
    forms: [["Apa yang dilakukan", "Mendengar tugasnya"], ["Inti percakapan", "Mendengar satu hal yang ditanyakan"], ["Apa yang kamu katakan", "Melihat gambar, lalu memilih ucapannya"], ["Jawaban yang cocok", "Mendengar satu kalimat dan tiga jawabannya"]],
    asks: ["Dengarkan percakapannya. Apa yang akan dilakukan orangnya?", "Dengarkan percakapannya, lalu jawab yang ditanyakan di awal.", "Lihat gambarnya. Apa yang kamu katakan?", "Dengarkan kalimatnya. Mana jawaban yang cocok?"],
    heardOnly: "Pilihannya hanya terdengar di suaranya, jadi pilih nomornya.", options: "Pilihannya", script: "Naskah suaranya", pictures: "Gambar pilihan",
    state: { loading: "Memuat percakapannya.", none: "Paket buku ini belum diunggah, jadi percakapan dan soalnya belum bisa ditampilkan.", blocked: "Percakapan dari buku ini untuk siswa MANABI. Masuk dengan ID Siswa dan program yang aktif untuk membukanya.", failed: "Percakapannya belum bisa dimuat. Muat ulang halaman ini." },
    open: "Lihat penjelasan bukunya", login: "Masuk", level: "N{l}, level adalah perkiraan.", note: "Soalnya buatan MANABI, bukan soal resmi JLPT. Jumlah benar hanya ukuran latihan, bukan perkiraan nilai JLPT.",
  },
  en: {
    book: "Conversation book", meeting: "Session {n}", done: "Mark as done", undo: "Done", counted: "{a} of {n} sessions done", device: "The done mark is stored on this device.", page: "Book pages", board: "Conversation", goal: "Today's goal",
    quiz: "Listening questions", quizNote: "The questions of this session, the same as printed in the book",
    forms: [["What to do", "Listening for the task"], ["The point", "Listening for the one thing asked"], ["What you say", "Looking at a picture and choosing the words"], ["The reply that fits", "Hearing one sentence and three replies"]],
    asks: ["Listen to the conversation. What will the person do?", "Listen to the conversation, then answer what was asked at the start.", "Look at the picture. What do you say?", "Listen to the sentence. Which reply fits?"],
    heardOnly: "The choices are only in the sound, so choose the number.", options: "The choices", script: "Audio script", pictures: "Picture choices",
    state: { loading: "Loading the conversation.", none: "The package for this book has not been uploaded yet, so its conversations and questions cannot be shown.", blocked: "The conversations in this book are for MANABI students. Sign in with your Student ID and an active program to open them.", failed: "The conversation could not be loaded. Reload this page." },
    open: "See the book overview", login: "Sign in", level: "N{l}, the level is an estimate.", note: "The questions are written by MANABI and are not official JLPT questions. The number of correct answers is only a practice measure, not a prediction of a JLPT score.",
  },
  ja: {
    book: "会話の教科書", meeting: "第{n}回", done: "完了にする", undo: "完了しました", counted: "{n}回中{a}回完了", device: "完了の印はこの端末に保存されます。", page: "教科書のページ", board: "会話", goal: "今日の目標",
    quiz: "聴解問題", quizNote: "この回の問題です。教科書に印刷されているものと同じです",
    forms: [["課題理解", "これから何をするかを聞く"], ["ポイント理解", "聞かれたことだけを聞く"], ["発話表現", "絵を見て、言うことを選ぶ"], ["即時応答", "一つの文と三つの返事を聞く"]],
    asks: ["会話を聞いてください。この人は何をしますか。", "会話を聞いて、はじめに聞かれたことに答えてください。", "絵を見てください。何と言いますか。", "文を聞いてください。どの返事が合いますか。"],
    heardOnly: "選択肢は音声だけです。番号を選んでください。", options: "選択肢", script: "音声のスクリプト", pictures: "絵の選択肢",
    state: { loading: "会話を読み込んでいます。", none: "この教科書のパッケージはまだアップロードされていないため、会話と問題は表示できません。", blocked: "この教科書の会話はMANABIの学生用です。学生IDと有効なプログラムでログインしてください。", failed: "会話を読み込めませんでした。ページを再読み込みしてください。" },
    open: "教科書の説明を見る", login: "ログイン", level: "N{l}（レベルは目安です）", note: "問題はMANABIが作成したもので、JLPTの公式問題ではありません。正答数は練習の目安で、JLPTの得点の予測ではありません。",
  },
};
type Text = (typeof TEXT)[AuthLocale];

/** Entri buku di roadmap kelas percakapan. current = pertemuan yang sedang dibuka. Level tanpa buku = tidak tampil. */
export function ConversationBookRows({ level, current }: { level: number | null; current: string | null }) {
  const { locale } = useI18n();
  const { user } = useAuth();
  const T = TEXT[locale];
  const { p } = useJftProgress(user?.id, "kaiwa");
  const [open, setOpen] = useState(true);
  const book = level ? conversationBookOf(level) : undefined;
  if (!book) return null;
  const done = book.lessons.filter((l) => p.done.includes(`${book.prefix}-${l.n}`)).length;
  return (
    <RoadmapSource title={`${T.book} ${book.name}`} meta={fill(T.counted, { a: done, n: book.lessons.length })} done={done === book.lessons.length} current={!!current} open={open} onToggle={() => setOpen(!open)} testId="kaiwa-book-source">
      {book.lessons.map((l) => {
        const id = `${book.prefix}-${l.n}`;
        const on = id === current;
        return (
          <Link key={id} href={bookTalkHref(id)} className={`mcl-lesson-row${on ? " is-active" : ""}`} aria-current={on ? "step" : undefined} data-testid={`kaiwa-row-${id}`}>
            {p.done.includes(id) ? <CircleCheck className="size-4" aria-hidden /> : on ? <PlayCircle className="size-4" aria-hidden /> : <span className="mcl-dot" aria-hidden />}
            <span>
              <b>{fill(T.meeting, { n: l.n })}</b>
              <small>{l.p}</small>
            </span>
            <RowLock lesson={null} />
          </Link>
        );
      })}
    </RoadmapSource>
  );
}

export function ConversationBookClass({ book, n }: { book: GrammarBook; n: number }) {
  const { t, locale } = useI18n();
  const T = TEXT[locale];
  const M = CHOUKAI_MASTER_TEXT[locale];
  const { user } = useAuth();
  const { guest } = useGuest();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { view } = useClassView();
  const { p, toggleDone, saveQuiz } = useJftProgress(user?.id, "kaiwa");
  const { state, version, lesson, pictures } = useBookTalks(book, n);
  const [talksOpen, setTalksOpen] = useState(false);
  const id = `${book.prefix}-${n}`;
  const name = book.lessons.find((l) => l.n === n)!.p;
  const done = p.done.includes(id);
  const title = `${book.name} ${fill(T.meeting, { n })}`;

  const setParam = useCallback(
    (patch: Record<string, string | null>) => {
      const q = new URLSearchParams(params.toString());
      for (const [a, b] of Object.entries(patch)) if (b === null) q.delete(a);
      else q.set(a, b);
      router.replace(`${pathname}?${q}`, { scroll: false });
    },
    [params, pathname, router],
  );
  // Kelas ini tanpa halaman depan: alamat tanpa tab dibuka di layar Materi
  useEffect(() => {
    if (view !== "class") setParam({ view: "class", tab: "board" });
  }, [view, setParam]);

  const missing =
    state === "ready" ? null : (
      <div className="mcl-empty" role={state === "loading" ? "status" : undefined} data-testid={`kaiwa-book-${state}`}>
        <LayoutList className="size-6" aria-hidden />
        <b>{name}</b>
        <p>{T.state[state]}</p>
        {state !== "loading" && (
          <p>
            <Link className="mcl-primary-btn" href={`${CURRICULUM_PATH}${book.home}`}>
              {T.open}
            </Link>{" "}
            {state === "blocked" && !user && (
              <Link className="mcl-primary-btn" href="/login">
                {T.login}
              </Link>
            )}
          </p>
        )}
      </div>
    );

  const levelTalks = TALK_IDS.filter((x) => TALKS[x].level === book.level);
  const roadmap = (
    <div data-testid="kaiwa-roadmap">
      <div className="mcl-foundation">
        <strong>{DAILY_CONVERSATION_CLASS}</strong>
        <span>{title}</span>
      </div>
      <ConversationBookRows level={book.level} current={id} />
      <RoadmapSource title={M.talks} meta={`${levelTalks.length}`} open={talksOpen} onToggle={() => setTalksOpen(!talksOpen)} testId="kaiwa-other-talks">
        {levelTalks.map((x) => (
          <Link key={x} href={choukaiRoomHref({ talk: x })} className="mcl-lesson-row">
            <span className="mcl-dot" aria-hidden />
            <span>
              <b>{M.talk[x].place}</b>
            </span>
          </Link>
        ))}
      </RoadmapSource>
    </div>
  );

  const tabs = [
    {
      id: "class",
      label: T.page,
      content: missing ?? (
        <div data-testid="kaiwa-book-lesson">
          <p className="mcl-note">
            <b>{T.goal}.</b> {lesson!.goal}
          </p>
          <BookLesson key={id} version={version!} id={id} label={title} />
          <p>
            <button type="button" className="mcl-outline-btn" aria-pressed={done} onClick={() => toggleDone(id)} data-testid="kaiwa-book-done">
              {done ? T.undo : T.done}
            </button>{" "}
            <small>{T.device}</small>
          </p>
        </div>
      ),
    },
    {
      id: "practice",
      label: t("intro.practiceTab"),
      content: missing ?? <BookQuiz key={id} T={T} id={id} level={book.level} title={name} label={title} lesson={lesson!} pictures={pictures} version={version!} mode={params.get("drill")} onMode={(drill) => setParam({ drill })} onFinish={(right, total) => saveQuiz(id, right, total)} admin={user?.role === "admin"} />,
    },
  ];

  const context = `${DAILY_CONVERSATION_CLASS} N${book.level} · ${book.name} ${fill(TEXT.id.meeting, { n })}: ${name}. ${(lesson?.talks ?? []).map((x) => x.lines.map((l) => `${l.name}: ${plain(l.ja)}`).join(" ")).join(" / ").slice(0, 1500)}`;
  const tools: ClassTool[] = [
    {
      id: "participants",
      title: t("classShell.participants"),
      content: (
        <div className="mcl-drawer-stack">
          {user && (
            <div className="mcl-person">
              <span className="mcl-avatar">{user.display_name.slice(0, 2).toUpperCase()}</span>
              <div>
                <b>{user.display_name}</b>
                <small>{t(user.role === "admin" ? "intro.roleAdmin" : "intro.roleStudent")}</small>
              </div>
            </div>
          )}
          <p className="mcl-note">{t("intro.participantsNote")}</p>
        </div>
      ),
    },
    {
      id: "chat",
      title: t("classShell.chat"),
      // eslint-disable-next-line @next/next/no-img-element -- aset resmi MANABI Sensei dari /public
      icon: <img src={MANABI_SENSEI.icon} alt="" className="mcl-sensei" width={34} height={34} />,
      content: <SenseiChat key={id} context={context} suggestions={[t("choukaiEco.ask1"), t("choukaiEco.ask2"), t("choukaiEco.ask3"), t("choukaiEco.ask4")]} />,
    },
    {
      id: "assignments",
      title: t("classShell.assignments"),
      content: (
        <div className="mcl-empty">
          <LayoutList className="size-6" aria-hidden />
          <b>{t("intro.noAssignments")}</b>
          <p>{t("intro.noAssignmentsNote")}</p>
        </div>
      ),
    },
  ];

  const quiz = p.quiz[id];
  const dashboard: ClassDashboardData = {
    course: "choukai",
    level: `N${book.level}`,
    jlpt: true,
    module: T.book,
    next: { n, ja: book.name, goal: name },
    lessons: book.lessons.map((l) => ({ id: `${book.prefix}-${l.n}`, n: l.n, ja: fill(T.meeting, { n: l.n }), href: bookTalkHref(`${book.prefix}-${l.n}`), done: p.done.includes(`${book.prefix}-${l.n}`), now: l.n === n })),
    moduleCount: { done: book.lessons.filter((l) => p.done.includes(`${book.prefix}-${l.n}`)).length, total: book.lessons.length, unit: "meeting" },
    history: done || quiz ? [{ id, title: `${title}: ${name}`, done, at: Math.max(p.doneAt[id] ?? 0, quiz?.at ?? 0) || null, minutes: null, score: quiz ? Math.round((quiz.score / quiz.total) * 100) : null, href: bookTalkHref(id) }] : [],
    enterParams: { book: id },
  };
  const first = lesson?.talks[0];
  const virtualLesson: VirtualLesson = {
    title: `${book.name}: ${name}`,
    board: {
      heading: lesson ? plain(lesson.phrase[0]) : book.name,
      meaning: lesson ? lesson.phrase[1] : name,
      examples: (first?.lines ?? []).map((l) => ({ ja: plain(l.ja), tokens: rubyTokens(l.ja), tr: l.tr })),
    },
    objectives: lesson ? [lesson.goal] : [],
    context,
    live: { label: T.board, node: missing ? <div className="kws">{missing}</div> : <ConversationBookBoard key={id} version={version!} lesson={lesson!} pictures={pictures} speak={params.get("do") === "speak"} /> },
    onFinish: () => {
      if (!done) toggleDone(id);
    },
  };

  return (
    <ClassShell
      dashboard={dashboard}
      virtualLesson={virtualLesson}
      explain={guest ? { keys: [`lesson:kaiwa-${id}`] } : null}
      backFallback={`${CURRICULUM_PATH}${book.home}`}
      crumbs={[PROGRAM_CRUMB, { label: DAILY_CONVERSATION_CLASS, href: choukaiRoomHref({}) }, { label: title }]}
      eyebrow={`MANABI KAIWA · N${book.level}`}
      title={`${title}: ${name}`}
      titleJa="会話"
      subtitle={fill(T.level, { l: book.level })}
      roadmap={roadmap}
      levels={{ current: book.level, available: LEVELS, onPick: (level) => router.push(`${pathname}?${new URLSearchParams({ view: "class", tab: "board", level: `${level}`, ...(TALK_IDS.some((x) => TALKS[x].level === level) ? { talk: TALK_IDS.find((x) => TALKS[x].level === level)! } : {}) })}`), testId: "choukai-level" }}
      tabs={tabs}
      onTab={(tab) => setParam({ tab, room: null })}
      tools={tools}
      canAddMaterial={user?.role === "admin"}
      addMaterialHref={addMaterialHref({ program: "jlpt", course: "choukai", cls: `n${book.level}` })}
      footer={
        <p className="mcl-note">
          {T.note} <VoiceSources machine />
        </p>
      }
      collectModule="practice"
    />
  );
}

type QuizProps = { T: Text; id: string; level: number; title: string; label: string; lesson: BookTalkLesson; pictures: BookPictures; version: string; mode: string | null; onMode: (id: string) => void; onFinish: (right: number, total: number) => void; admin: boolean };

/** Soal mendengar satu pertemuan (docs/128). Kuncinya tercetak di buku, jadi soalnya tidak masuk Question Bank. */
function BookQuiz({ T, id, level, title, label, lesson, pictures, version, mode, onMode, onFinish, admin }: QuizProps) {
  const { locale } = useI18n();
  const items = useMemo(
    () =>
      lesson.quiz.map((q, i): LocalItem => {
        const art = q.pictures.filter((x) => pictures[x]);
        return {
          id: `book:${id}:${i + 1}`,
          form: `k${q.kind}`,
          ask: `${T.asks[q.kind - 1]}${q.shown || q.kind <= 2 ? "" : ` ${T.heardOnly}`}`,
          listen: bookClip(version, q.sound, q.at),
          picture: art.length ? (
            <div className={`kws-pics${art.length === 1 ? " is-one" : ""}`} role={art.length > 1 ? "group" : undefined} aria-label={art.length > 1 ? T.pictures : undefined} data-testid="kaiwa-pictures">
              {art.map((x, j) => (
                <div key={x}>
                  {art.length > 1 && <b>{j + 1}</b>}
                  {/* SVG dari paket buku yang hanya bisa diunggah akun official */}
                  <span dangerouslySetInnerHTML={{ __html: pictures[x] }} />
                </div>
              ))}
            </div>
          ) : undefined,
          options: q.shown ? q.options : q.options.map((_, j) => `${j + 1}`),
          optionsJa: q.shown,
          fixed: true,
          answer: q.answer - 1,
          why: q.why,
          meaning: (
            <span lang="ja" translate="no" data-testid="kaiwa-script">
              {!q.shown && (
                <>
                  <b lang={locale}>{T.options}</b>
                  <span style={{ display: "block" }}>
                    {q.options.map((o, j) => (
                      <span key={j} style={{ display: "block" }}>
                        {j + 1}. <RubyLine text={o} />
                      </span>
                    ))}
                  </span>
                </>
              )}
              <b lang={locale}>{T.script}</b>
              {q.script.split("\n").map((line, j) => (
                <span key={j} style={{ display: "block" }}>
                  <RubyLine text={line} />
                </span>
              ))}
            </span>
          ),
        };
      }),
    [lesson, pictures, id, version, T, locale],
  );
  const lines = [...new Set(lesson.talks.flatMap((x) => x.lines.map((l) => plain(l.ja).replace(/\s/g, ""))))].slice(0, 40);
  const forms = T.forms.map(([name, note], i) => ({ key: `k${i + 1}`, name, note })).filter((f) => items.some((x) => x.form === f.key));
  const modes: (PracticeMode | ExamMode)[] = [
    { id: "quiz", testId: "kaiwa-book-quiz", kind: "local", name: T.quiz, seconds: 60, note: T.quizNote, forms, items, onFinish },
    { kind: "exam", testId: "kaiwa-book-exam", seconds: 60, scope: { kind: "listening", lines, keys: [] }, forms: examForms(PRACTICE_TEXT[locale], "listening") },
  ];
  return <MaterialPractice material={`kaiwa:${id}`} title={title} label={`${label}: ${title}`} level={level} modes={modes} mode={mode ?? "quiz"} onMode={onMode} addHref={admin ? addMaterialHref({ program: "jlpt", course: "choukai", cls: `n${level}` }) : null} voices />;
}
