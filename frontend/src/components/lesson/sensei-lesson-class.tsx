"use client";

/**
 * Kelas materi tulisan guru (docs/81): kosakata, reading, listening, huruf dasar, dan percakapan yang dibuat di Add Material
 * dan pembahasannya sudah tayang. Memakai ClassShell dan dashboard yang sama dengan kelas lain. Semua isi dari data guru,
 * bagian yang kosong ditulis apa adanya.
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Check, ChevronRight, CircleCheck, FileText, LayoutList, PlayCircle } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import type { ClassDashboardData } from "@/components/class/class-dashboard";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import type { VirtualLesson } from "@/components/class/class-lesson";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { useJftProgress } from "@/components/course/jft-progress";
import { DAILY_CONVERSATION_CLASS, MANABI_SENSEI } from "@/lib/brand-assets";
import { COURSE_LABEL_JFT, PROGRAM_CRUMB } from "@/lib/course-labels";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { addMaterialHref } from "@/lib/material-destinations";
import { MATERIAL_CODES, MATERIAL_JA, type MaterialKind, type MaterialProgram } from "@/lib/material-types";
import { senseiLessonHref, useSenseiLessons, type SenseiLesson } from "@/lib/sensei-lessons";
import { useVoicePace } from "@/lib/sensei-voice";

type LessonKind = SenseiLesson["kind"];
const KINDS: LessonKind[] = ["vocabulary", "reading", "listening", "kana", "conversation"];
/** Halaman program tempat materi ini tampil. */
const HOME: Record<LessonKind, { label: string; href: string }> = {
  vocabulary: { label: "Vocabulary", href: "/kanji-vocabulary" },
  reading: { label: "Reading", href: "/practice/reading" },
  listening: { label: DAILY_CONVERSATION_CLASS, href: "/practice/choukai" },
  conversation: { label: DAILY_CONVERSATION_CLASS, href: "/practice/choukai" },
  kana: { label: "Introduce to Japanese", href: "/course/introduce-to-japanese" },
};
const COURSE: Record<LessonKind, string> = { vocabulary: "vocabulary", reading: "dokkai", listening: "choukai", conversation: "choukai", kana: "intro" };
const JFT_CLASS: Record<LessonKind, string> = { vocabulary: "vocabulary", reading: "reading", listening: "choukai", conversation: "choukai", kana: "grammar" };
const levelNumber = (l: SenseiLesson | null) => (l?.level ? (l.level.startsWith("JFT") ? (l.level.endsWith("A1") ? 5 : 4) : Number(l.level.slice(1))) : null);
const tr = (x: { id: string; en: string }, locale: string) => (locale === "id" ? x.id || x.en : x.en || x.id);
/** Teks Jepang materi ini: teks utamanya, atau daftar katanya. */
const japanese = (l: SenseiLesson) => l.source.text || [l.source.heading, ...l.source.examples.map((e) => e.ja)].filter(Boolean).join("\n");

export function SenseiLessonClass() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const program = (["jlpt", "jft", "foundation"].includes(params.get("program") ?? "") ? params.get("program") : "jlpt") as MaterialProgram;
  const kind = KINDS.includes(params.get("type") as LessonKind) ? (params.get("type") as LessonKind) : "reading";
  const data = useSenseiLessons(program, [kind as MaterialKind]);
  const items = useMemo(() => data?.items ?? [], [data]);
  const { p, toggleDone, saveQuiz } = useJftProgress(user?.id, "lesson");
  const wanted = params.get("lesson");
  // Alamat ke materi yang sudah tidak tayang tidak diganti diam-diam dengan materi lain
  const lesson = wanted ? (items.find((l) => l.key === wanted) ?? null) : (items.find((l) => !p.done.includes(l.key)) ?? items[0] ?? null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const done = items.filter((l) => p.done.includes(l.key)).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  const kindName = t(`senseiLesson.kinds.${kind}`);
  const groupOf = (l: SenseiLesson) => l.level ?? kindName;
  const groups = [...new Set(items.map(groupOf))].sort().reverse();
  const home = program === "jft" ? { label: COURSE_LABEL_JFT, href: "/course/jft" } : HOME[kind];

  const setParam = (patch: Record<string, string>) => {
    const q = new URLSearchParams(params.toString());
    for (const [a, b] of Object.entries(patch)) q.set(a, b);
    router.replace(`${pathname}?${q}`, { scroll: false });
  };

  const empty = (
    <div className="mcl-empty" data-testid="sensei-lesson-empty">
      <FileText className="size-6" aria-hidden />
      <b>{t(!data ? "intro.loading" : data.error ? "intro.materialsError" : wanted ? "senseiLesson.gone" : "senseiLesson.empty")}</b>
      {data && !data.error && <p>{t("senseiLesson.emptyNote")}</p>}
    </div>
  );
  const materials = lesson ? <LessonMaterial lesson={lesson} /> : empty;

  const roadmap = (
    <div>
      <div className="mcl-foundation">
        <strong>{[MATERIAL_CODES[kind], kindName].filter(Boolean).join(" · ")}</strong>
        <span lang="ja">{MATERIAL_JA[kind]}</span>
        <div className="mcl-progress-label">
          <b>{t("intro.classProgress")}</b>
          <b>{pct}%</b>
        </div>
        <div className="mcl-track">
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>
      {groups.map((g) => {
        const rows = items.filter((l) => groupOf(l) === g);
        const current = !!lesson && groupOf(lesson) === g;
        const allDone = rows.every((l) => p.done.includes(l.key));
        const open = expanded[g] ?? current;
        return (
          <div key={g}>
            <button type="button" className={`mcl-module mcl-group-toggle${current ? " is-current" : ""}`} aria-expanded={open} onClick={() => setExpanded((e) => ({ ...e, [g]: !open }))}>
              <span className={`mcl-status${allDone ? " is-done" : ""}`}>{allDone ? <Check className="size-3" /> : <ChevronRight className="size-3" />}</span>
              <div>
                <b>{g}</b>
                <small>{t("senseiLesson.count", { n: rows.length })}</small>
              </div>
              <ChevronRight className="mcl-chev size-4" aria-hidden />
            </button>
            {open &&
              rows.map((l) => (
                <button key={l.key} type="button" className={`mcl-lesson-row${l.key === lesson?.key ? " is-active" : ""}`} onClick={() => setParam({ lesson: l.key })} aria-current={l.key === lesson?.key ? "step" : undefined} data-testid="sensei-lesson-row">
                  {p.done.includes(l.key) ? <CircleCheck className="size-4" aria-hidden /> : l.key === lesson?.key ? <PlayCircle className="size-4" aria-hidden /> : <span className="mcl-dot" aria-hidden />}
                  <span>
                    <b lang="ja">{l.source.title}</b>
                    <small>{tr(l.source.meaning, locale)}</small>
                  </span>
                </button>
              ))}
          </div>
        );
      })}
    </div>
  );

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
      content: <SenseiChat context={`${kindName}${lesson ? ` · ${lesson.source.title}` : ""}`} suggestions={[t("sensei.sugExplain"), t("sensei.sugGrammar"), t("sensei.sugVocab")]} />,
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

  const quiz = lesson ? <LessonQuiz key={lesson.key} lesson={lesson} onFinish={(score, total) => saveQuiz(lesson.key, score, total)} /> : empty;
  const tabs = [
    { id: "class", label: "Class", content: lesson ? <LessonBody lesson={lesson} done={p.done.includes(lesson.key)} onDone={() => toggleDone(lesson.key)} /> : empty },
    { id: "slide", label: "Slide", content: lesson && japanese(lesson) ? <SlideReader key={lesson.key} text={japanese(lesson)} /> : empty },
    { id: "material", label: t("classShell.materials"), content: materials },
    { id: "practice", label: t("intro.practiceTab"), content: quiz },
  ];

  const groupRows = lesson ? items.filter((l) => groupOf(l) === groupOf(lesson)) : [];
  const dashboard: ClassDashboardData = {
    course: `sensei-${program}-${kind}`,
    level: lesson?.level ?? null,
    jlpt: program === "jlpt",
    module: lesson ? groupOf(lesson) : null,
    next: !data ? undefined : lesson ? { n: groupRows.indexOf(lesson) + 1, ja: lesson.source.heading, goal: tr(lesson.source.meaning, locale) || lesson.source.title } : null,
    lessons: groupRows.map((l, i) => ({ id: l.key, n: i + 1, ja: l.source.heading, href: `${senseiLessonHref(l)}&view=class`, done: p.done.includes(l.key), now: l === lesson })),
    moduleCount: data ? { done: groupRows.filter((l) => p.done.includes(l.key)).length, total: groupRows.length, unit: "meeting" } : null,
    history: data
      ? items
          .filter((l) => p.done.includes(l.key) || p.quiz[l.key])
          .map((l) => ({
            id: l.key,
            title: l.source.title,
            done: p.done.includes(l.key),
            at: Math.max(p.doneAt[l.key] ?? 0, p.quiz[l.key]?.at ?? 0) || null,
            minutes: null,
            score: p.quiz[l.key] ? Math.round((p.quiz[l.key].score / p.quiz[l.key].total) * 100) : null,
            href: `${senseiLessonHref(l)}&view=class`,
          }))
          .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
      : null,
    enterParams: lesson ? { lesson: lesson.key } : undefined,
  };
  const virtualLesson: VirtualLesson | null = lesson && {
    title: lesson.source.title,
    board: { heading: lesson.source.heading, reading: lesson.source.reading, meaning: tr(lesson.source.meaning, locale), examples: lesson.source.examples.map((e) => ({ ja: e.ja, tokens: e.tokens, tr: tr(e, locale) })) },
    objectives: [],
    context: `${kindName} · ${lesson.source.title}`,
    onFinish: () => {
      if (!params.get("lesson")) setParam({ lesson: lesson.key });
      if (!p.done.includes(lesson.key)) toggleDone(lesson.key);
    },
  };
  const lv = levelNumber(lesson);
  useVoicePace(lv);

  return (
    <ClassShell
      dashboard={dashboard}
      virtualLesson={virtualLesson}
      explain={lesson ? { keys: [lesson.key] } : null}
      backFallback={home.href}
      crumbs={[PROGRAM_CRUMB, home, { label: t("senseiLesson.stripTitle") }]}
      eyebrow={t("senseiLesson.stripTitle")}
      title={`Class: ${kindName}`}
      titleJa={MATERIAL_JA[kind]}
      subtitle={lesson ? <span lang="ja">{[lesson.level, lesson.source.title].filter(Boolean).join(" · ")}</span> : t("senseiLesson.emptyNote")}
      roadmap={roadmap}
      tabs={tabs}
      onTab={(id) => setParam({ tab: id })}
      tools={tools}
      canAddMaterial={user?.role === "admin"}
      addMaterialHref={`${addMaterialHref({ program, course: program === "jft" ? "jft" : COURSE[kind], cls: program === "jft" ? JFT_CLASS[kind] : kind === "kana" ? "hiragana" : `n${lv ?? 5}` })}&type=${kind}${lesson ? `&explain=${encodeURIComponent(lesson.key)}` : ""}`}
      collectModule={kind === "reading" ? "reading" : "other"}
    />
  );
}

function LessonBody({ lesson, done, onDone }: { lesson: SenseiLesson; done: boolean; onDone: () => void }) {
  const { t, locale } = useI18n();
  const s = lesson.source;
  const meaning = tr(s.meaning, locale);
  return (
    <div className="mcl-class" data-testid="sensei-lesson">
      <div className="mcl-banner">
        <div>
          <h2 lang="ja">
            {s.heading} {s.reading && <small>{s.reading}</small>}
          </h2>
          {meaning && <p>{meaning}</p>}
          {lesson.category && <p>{t(`explainer.material.cat.${lesson.category}` as Parameters<typeof t>[0])}</p>}
        </div>
      </div>
      {!s.text && !s.examples.length && <p className="mcl-note">{t("senseiLesson.inVideo")}</p>}
      {s.text &&
        (lesson.kind === "listening" ? (
          // Menyimak dulu, naskahnya dibuka sendiri oleh siswa
          <details className="jft-class-details">
            <summary>{t("senseiLesson.script")}</summary>
            <p lang="ja" className="exs-text">
              {s.text}
            </p>
          </details>
        ) : (
          <div className="jft-class-reading">
            {s.text.split("\n").map((line, i) => (
              <p key={i} lang="ja">
                {line}
              </p>
            ))}
          </div>
        ))}
      <Translation lesson={lesson} />
      {s.examples.length > 0 && (
        <>
          <h3 className="mcl-section">{t(`senseiLesson.items.${lesson.kind}`)}</h3>
          <ul className="jft-class-examples">
            {s.examples.map((e, i) => (
              <li key={i}>
                <b lang="ja">{e.ja}</b>
                <span>{tr(e, locale)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="mcl-actions">
        <button type="button" className={`mcl-outline-btn${done ? " is-on" : ""}`} onClick={onDone} data-testid="mark-done">
          <CircleCheck className="size-4" aria-hidden /> {t(done ? "intro.markedDone" : "intro.markDone")}
        </button>
        <p className="mcl-note">{t("intro.progressNote")}</p>
      </div>
    </div>
  );
}

function Translation({ lesson }: { lesson: SenseiLesson }) {
  const { t, locale } = useI18n();
  if (!lesson.key.startsWith("topic:")) return null;
  const { facts } = lesson.source;
  const text = (facts.find((f) => f.label === (locale === "id" ? "Terjemahan" : "Translation")) ?? facts[0])?.text;
  if (!text) return null;
  return (
    <details className="jft-class-details">
      <summary>{t("jft.translation")}</summary>
      <p className="exs-text">{text}</p>
    </details>
  );
}

/** Teks lengkap materi ini untuk dibaca ulang. */
function LessonMaterial({ lesson }: { lesson: SenseiLesson }) {
  const { t } = useI18n();
  const text = japanese(lesson);
  return (
    <div className="mcl-class">
      <h3 className="mcl-section" lang="ja">
        {lesson.source.title}
      </h3>
      {text ? (
        <p lang="ja" className="exs-text">
          {text}
        </p>
      ) : (
        <p className="mcl-note">{t("senseiLesson.inVideo")}</p>
      )}
      <Translation lesson={lesson} />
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

/** Latihan: soal Question Bank yang terhubung, atau mencocokkan arti dari daftar kata dan kalimat materi ini. */
function LessonQuiz({ lesson, onFinish }: { lesson: SenseiLesson; onFinish: (score: number, total: number) => void }) {
  const { t, locale } = useI18n();
  const [seed, setSeed] = useState(0);
  const order = useMemo(() => {
    const { questions, examples } = lesson.source;
    if (questions.length) return questions.map((q) => ({ prompt: q.stem, options: q.options.map((o) => o.text), answer: q.options[q.answer - 1]?.text ?? "" })).filter((q) => q.answer);
    const rows = examples.map((e) => ({ ja: e.ja, m: tr(e, locale) })).filter((r) => r.m);
    const all = [...new Set(rows.map((r) => r.m))];
    return all.length < 2 ? [] : shuffle(rows).map((r) => ({ prompt: r.ja, options: shuffle([r.m, ...shuffle(all.filter((m) => m !== r.m)).slice(0, 3)]), answer: r.m }));
  }, [lesson, locale, seed]); // eslint-disable-line react-hooks/exhaustive-deps -- seed = acak ulang
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  if (!order.length)
    return (
      <div className="mcl-empty">
        <FileText className="size-6" aria-hidden />
        <b>{t("jft.noQuiz")}</b>
      </div>
    );
  if (n >= order.length)
    return (
      <div className="mcl-empty" data-testid="quiz-result">
        <CircleCheck className="size-6" aria-hidden />
        <b>{t("intro.quizDone", { score, total: order.length })}</b>
        <button
          type="button"
          className="mcl-primary-btn"
          onClick={() => {
            setSeed((s) => s + 1);
            setN(0);
            setScore(0);
          }}
        >
          {t("intro.quizAgain")}
        </button>
      </div>
    );
  const q = order[n];
  return (
    <div className="mcl-quiz" data-testid="quiz">
      <p className="mcl-note">
        {t(lesson.source.questions.length ? "jft.quizPick" : "jft.quizMeaning")} · {n + 1} / {order.length}
      </p>
      <strong lang="ja" className="jft-class-quiz-q">
        {q.prompt}
      </strong>
      <div className="mcl-quiz-options">
        {q.options.map((o, i) => (
          <button
            key={i}
            type="button"
            className={`mcl-quiz-option${picked ? (o === q.answer ? " is-right" : o === picked ? " is-wrong" : "") : ""}`}
            disabled={!!picked}
            onClick={() => {
              setPicked(o);
              if (o === q.answer) setScore((s) => s + 1);
            }}
            data-testid="quiz-option"
          >
            {o}
          </button>
        ))}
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
          {t("intro.next")}
        </button>
      )}
    </div>
  );
}
