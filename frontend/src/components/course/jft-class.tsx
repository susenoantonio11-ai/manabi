"use client";

/**
 * Halaman kelas JFT per fokus (Grammar, Vocabulary, Reading, Choukai, Kanji), docs/45.
 * Memakai ClassShell (standar kelas permanen): Back, breadcrumb, progres, Roadmap Kelas hide/unhide,
 * tab Class/Slide/Materi/Latihan, alat Peserta/Chat/Materi/Tugas, Tambah Materi hanya admin
 * (endpoint Content Studio juga hanya untuk admin di backend).
 * - Pertemuan aktif di URL (?lesson=g3) agar Back dan reload tetap di pertemuan yang sama.
 * - Kanji: data dari Kanji Library dan urutan goresan dari pemutar StrokeOrder (KanjiVG). Data yang tidak ada
 *   tampil sebagai "belum tersedia".
 * - Choukai: belum ada audio JFT, kelas menampilkan status itu dan mengarah ke Choukai yang sudah ada.
 * - Materi: katalog Learning Materials level N4 dengan kategori soal yang sesuai.
 */
import { addMaterialHref } from "@/lib/material-destinations";
import Link from "next/link";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { Check, ChevronLeft, ChevronRight, CircleCheck, FileText, Headphones, LayoutList, Lock, PlayCircle, Target } from "lucide-react";
import { useClassView, type ClassDashboardData } from "@/components/class/class-dashboard";
import type { VirtualBoard, VirtualLesson } from "@/components/class/class-lesson";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { StrokeOrder } from "@/components/cards/stroke-order";
import { useAuth } from "@/components/auth/auth-provider";
import { api } from "@/lib/api";
import { jftLessonKey } from "@/lib/explainers";
import { grammarDetailSchema, grammarItemSchema, type GrammarDetail, type GrammarItem } from "@/lib/grammar-schemas";
import { useCurriculumInfo } from "@/components/about/curriculum-api";
import { useI18n, type AuthLocale, type I18nKey } from "@/lib/i18n/auth-i18n";
import { kanjiFullSchema, type KanjiFull } from "@/lib/kanji-library-schemas";
import { learningCatalogSchema, type LearningCatalog } from "@/lib/question-bank-schemas";
import {
  barePattern,
  classLessons,
  findJftLesson,
  jftLevelLabel,
  pick,
  type JftClassDef,
  type JftLesson,
  type JftQuestion,
  type KanjiLesson,
} from "@/lib/jft-curriculum";
import { useJftProgress } from "./jft-progress";
import { COURSE_LABEL_JFT, PROGRAM_CRUMB } from "@/lib/course-labels";
import { useVoicePace } from "@/lib/sensei-voice";

const k = (key: string) => key as I18nKey;
type Catalog = { data: LearningCatalog | null; error: boolean } | null;
type KanjiMap = Record<string, KanjiFull | null>;

/**
 * Pola kelas Grammar JLPT yang dipakai juga di kelas Grammar JFT (docs/70, docs/190). Polanya tetap satu, jadi video Sensei, papan,
 * subtitle, dan sulih suaranya sama di kedua kelas, sedangkan urutan dan progresnya milik kelas JFT.
 * - Pelajaran bawaan yang polanya sama (`same`) ikut memakai pembahasan pola itu selama belum punya pembahasan sendiri.
 * - Pola yang ditandai akun official di Tambah Materi menjadi modul terakhir. Isinya baru dimuat saat pelajarannya dibuka.
 */
function useSharedPatterns(base: JftClassDef, openId: string | null): { def: JftClassDef; loading: boolean } {
  const on = base.id === "grammar";
  const [items, setItems] = useState<GrammarItem[] | null>(null);
  const [detail, setDetail] = useState<GrammarDetail | null>(null);
  const { info: book } = useCurriculumInfo("bunpou-n4", on);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    const list = (query: string) => api(`/grammar?${query}`, z.array(grammarItemSchema));
    Promise.all([list("jft=true&sort=recent"), list("level=5&owned=false"), list("level=4&owned=false")])
      .then(([shared, n5, n4]) => {
        const seen = new Set<string>();
        // Yang ditandai JFT lebih dulu dan dari yang paling lama, supaya nomor pertemuannya tidak bergeser
        if (alive) setItems([...shared.reverse(), ...n5, ...n4].filter((g) => !g.owned && !seen.has(g.id) && seen.add(g.id)));
      })
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
  }, [on]);
  const wanted = on && openId && items?.some((g) => g.id === openId && g.in_jft) ? openId : null;
  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    api(`/grammar/${wanted}`, grammarDetailSchema)
      .then((d) => alive && setDetail(d))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [wanted]);
  const def = useMemo<JftClassDef>(() => {
    if (!on || !items?.length) return base;
    const linked = new Set<string>();
    const modules = base.modules.map((m) => ({
      ...m,
      lessons: m.lessons.map((l) => {
        const names = l.body.kind === "grammar" ? (l.body.same ?? []).map(barePattern) : [];
        const same = items.filter((g) => names.includes(barePattern(g.pattern)));
        if (!same.length) return l;
        for (const g of same) linked.add(g.id);
        return { ...l, also: same.map((g) => `grammar:${g.id}`), level: jftLevelLabel(Math.min(...same.map((g) => g.jlpt_level))) };
      }),
    }));
    // Urutan buku 文法 N4 untuk pola N4, pola N5 lebih dulu
    const order = new Map((book?.patterns ?? []).map((p) => [p.grammar_id, p.n]));
    const added = items
      .filter((g) => g.in_jft && !linked.has(g.id))
      .map((g, i) => ({ g, i }))
      .sort((a, b) => b.g.jlpt_level - a.g.jlpt_level || (order.get(a.g.id) ?? 1e6) - (order.get(b.g.id) ?? 1e6) || a.i - b.i)
      .map((x) => x.g);
    if (!added.length) return { ...base, modules };
    const start = classLessons(base).length + 1;
    return {
      ...base,
      modules: [
        ...modules,
        {
          id: "g-added",
          number: base.modules.length + 1,
          title: { id: "Pola Tambahan", en: "Added Patterns" },
          lessons: added.map((g, i) => {
            const d = detail?.id === g.id ? detail : null;
            return {
              id: g.id,
              number: start + i,
              explain: `grammar:${g.id}`,
              level: jftLevelLabel(g.jlpt_level),
              body: {
                kind: "grammar" as const,
                pattern: g.pattern,
                title: { id: g.meaning_id, en: g.meaning_en || g.meaning_id },
                explain: {
                  id: d ? [d.explanation_id, d.formation && `Rumus: ${d.formation}`].filter(Boolean).join(" ") : "",
                  en: d ? [d.explanation_en || d.explanation_id, d.formation && `Form: ${d.formation}`].filter(Boolean).join(" ") : "",
                },
                examples: (d?.examples ?? []).map((e) => ({ ja: e.ja, kana: e.reading ?? "", id: e.id, en: e.en || e.id })),
                quiz: [],
              },
            };
          }),
        },
      ],
    };
  }, [base, on, items, detail, book]);
  return { def, loading: on && items === null };
}

export function JftClass({ def: base }: { def: JftClassDef }) {
  useVoicePace("jft");
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { def, loading } = useSharedPatterns(base, params.get("lesson"));
  const found = findJftLesson(def, params.get("lesson"));
  const lesson = found?.lesson ?? null;
  const { p, toggleDone, visit, saveQuiz } = useJftProgress(user?.id);
  const lessonsAll = classLessons(def);
  const doneHere = lessonsAll.filter((l) => p.done.includes(l.id)).length;

  const setParam = useCallback(
    (patch: Record<string, string>) => {
      const q = new URLSearchParams(params.toString());
      for (const [a, b] of Object.entries(patch)) q.set(a, b);
      router.replace(`${pathname}?${q}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const lessonId = lesson?.id;
  const { view } = useClassView();
  useEffect(() => {
    // Tautan ke pola tambahan: tunggu daftarnya, supaya pertemuan lain tidak ikut tercatat
    if (user && lessonId && view === "class" && !loading) visit(def.id, lessonId);
  }, [user, lessonId, def.id, visit, view, loading]);

  // Materi dari katalog Learning Materials level N4 (setara JFT-Basic / A2), disaring sesuai kategori soal.
  const [catalog, setCatalog] = useState<Catalog>(null);
  useEffect(() => {
    let alive = true;
    api("/learning-materials/catalog?level=4", learningCatalogSchema)
      .then((data) => alive && setCatalog({ data, error: false }))
      .catch(() => alive && setCatalog({ data: null, error: true }));
    return () => {
      alive = false;
    };
  }, []);

  /** Modul roadmap yang dibuka/ditutup (default: hanya modul yang sedang dipelajari). */
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const materials = <MaterialsList catalog={catalog} category={def.catalogCategory} />;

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
          context={`JFT ${def.name}${lesson ? ` · ${pick(lesson.body.title, "id")}` : ""}`}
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
        <strong>MANABI JFT · {def.name.replace(" JFT", "")}</strong>
        <span>JFT-Basic · A2</span>
        <div className="mcl-progress-label">
          <b>{t(k("intro.classProgress"))}</b>
          <b>{lessonsAll.length ? Math.round((doneHere / lessonsAll.length) * 100) : 0}%</b>
        </div>
        <div className="mcl-track">
          <i style={{ width: `${lessonsAll.length ? Math.round((doneHere / lessonsAll.length) * 100) : 0}%` }} />
        </div>
      </div>
      {def.modules.map((m) => {
        const current = m.id === found?.module.id;
        const allDone = m.lessons.length > 0 && m.lessons.every((l) => p.done.includes(l.id));
        const open = expanded[m.id] ?? current;
        return (
          <div key={m.id}>
            <button
              type="button"
              className={`mcl-module mcl-group-toggle${current ? " is-current" : ""}`}
              aria-expanded={open}
              onClick={() => setExpanded((e) => ({ ...e, [m.id]: !open }))}
              data-testid={`roadmap-module-${m.id}`}
            >
              <span className={`mcl-status${allDone ? " is-done" : ""}`}>
                {allDone ? <Check className="size-3" /> : m.lessons.length ? <ChevronRight className="size-3" /> : <Lock className="size-3" />}
              </span>
              <div>
                <b>
                  {t(k("intro.module"), { n: String(m.number).padStart(2, "0") })}: {pick(m.title, locale)}
                </b>
                <small>{!m.lessons.length ? t(k("intro.soon")) : allDone ? t(k("intro.completed")) : current ? t(k("intro.studying")) : ""}</small>
              </div>
              {m.lessons.length > 0 && <ChevronRight className="mcl-chev size-4" aria-hidden />}
            </button>
            {open && m.lessons.map((l) => (
              <button
                key={l.id}
                type="button"
                className={`mcl-lesson-row${l.id === lesson?.id ? " is-active" : ""}`}
                onClick={() => setParam({ lesson: l.id })}
                aria-current={l.id === lesson?.id ? "step" : undefined}
                data-testid={`roadmap-lesson-${l.id}`}
              >
                {p.done.includes(l.id) ? <CircleCheck className="size-4" aria-hidden /> : l.id === lesson?.id ? <PlayCircle className="size-4" aria-hidden /> : <span className="mcl-dot" aria-hidden />}
                <span>
                  <b>{t(k("intro.meeting"), { n: l.number })}</b>
                  <small>{pick(l.body.title, locale)}</small>
                </span>
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );

  const kanjiChars = lesson?.body.kind === "kanji" ? lesson.body.chars : null;
  const kanji = useKanjiData(kanjiChars);

  const none = <ChoukaiEmpty />;
  const tabs = [
    {
      id: "class",
      label: "Class",
      content: lesson ? (
        <LessonClass def={def} lesson={lesson} kanji={kanji} done={p.done.includes(lesson.id)} onDone={() => toggleDone(lesson.id)} />
      ) : (
        none
      ),
    },
    { id: "slide", label: "Slide", content: lesson ? <LessonSlides key={lesson.id} lesson={lesson} kanji={kanji} /> : none },
    { id: "material", label: t(k("classShell.materials")), content: materials },
    { id: "practice", label: t(k("intro.practiceTab")), content: lesson ? <LessonQuiz key={lesson.id} lesson={lesson} kanji={kanji} onFinish={(score, total) => saveQuiz(lesson.id, score, total)} /> : none },
  ];

  // Dashboard: pertemuan di URL, atau pertemuan pertama yang belum selesai.
  const nextId = params.get("lesson") ? lesson?.id : (lessonsAll.find((l) => !p.done.includes(l.id))?.id ?? lesson?.id);
  const next = nextId ? findJftLesson(def, nextId) : null;
  const lessonHref = (id: string) => `${pathname}?view=class&tab=board&lesson=${id}`;
  const dashboard: ClassDashboardData = {
    course: `jft-${def.id}`,
    level: "A2",
    module: next ? `${t(k("intro.module"), { n: String(next.module.number).padStart(2, "0") })}: ${pick(next.module.title, locale)}` : null,
    next: next ? { n: next.lesson.number, ja: headingOf(next.lesson), goal: pick(next.lesson.body.title, locale) } : loading ? undefined : null,
    lessons: (next?.module.lessons ?? []).map((l) => ({ id: l.id, n: l.number, ja: headingOf(l), href: lessonHref(l.id), done: p.done.includes(l.id), now: l.id === nextId })),
    moduleCount: {
      done: next ? next.module.lessons.filter((l) => p.done.includes(l.id)).length : 0,
      total: next?.module.lessons.length ?? 0,
      unit: "meeting",
    },
    history: lessonsAll
      .filter((l) => p.done.includes(l.id) || p.quiz[l.id])
      .map((l) => ({
        id: l.id,
        title: `${t(k("intro.meeting"), { n: l.number })}: ${pick(l.body.title, locale)}`,
        done: p.done.includes(l.id),
        at: Math.max(p.doneAt[l.id] ?? 0, p.quiz[l.id]?.at ?? 0) || null,
        minutes: null,
        score: p.quiz[l.id] ? Math.round((p.quiz[l.id].score / p.quiz[l.id].total) * 100) : null,
        href: lessonHref(l.id),
      }))
      .sort((a, b) => (b.at ?? 0) - (a.at ?? 0)),
    enterParams: next ? { lesson: next.lesson.id } : undefined,
  };
  const board = lesson && boardOf(lesson, kanji, locale);
  const virtualLesson: VirtualLesson | null = board && {
    title: board.heading,
    board,
    objectives: [],
    context: `JFT ${def.name} · ${pick(lesson.body.title, "id")}`,
    onFinish: () => {
      if (!params.get("lesson")) setParam({ lesson: lesson.id });
      if (!p.done.includes(lesson.id)) toggleDone(lesson.id);
    },
  };

  return (
    <ClassShell
      dashboard={dashboard}
      virtualLesson={virtualLesson}
      explain={lesson ? { keys: explainKeys(def.id, lesson), level: lesson.level } : null}
      backFallback="/course/jft"
      crumbs={[PROGRAM_CRUMB, { label: COURSE_LABEL_JFT, href: "/course/jft" }, { label: def.name }]}
      eyebrow="MANABI JFT · JFT-BASIC COURSE"
      title={`Class: ${def.name}`}
      titleJa={def.ja}
      subtitle={
        found ? (
          <>
            {t(k("intro.module"), { n: String(found.module.number).padStart(2, "0") })}: {pick(found.module.title, locale)} <span className="mcl-sep">|</span>{" "}
            {t(k("intro.meeting"), { n: found.lesson.number })} – {pick(found.lesson.body.title, locale)}
          </>
        ) : (
          t(k("jft.choukaiSoonSub"))
        )
      }
      roadmap={roadmap}
      tabs={tabs}
      onTab={(id) => setParam({ tab: id })}
      tools={tools}
      canAddMaterial={user?.role === "admin"}
      addMaterialHref={addMaterialHref({ program: "jft", course: "jft", cls: def.id, module: found?.module.id, lesson: lesson?.id })}
      collectModule="practice"
    />
  );
}

/**
 * Kunci pembahasan satu pertemuan. Pembahasan milik pertemuan ini didahulukan, lalu pembahasan pola kelas JLPT yang sama (docs/190).
 * Kunci terakhir menyimpan catatan siswa, jadi catatan pertemuan ini tetap di kuncinya sendiri.
 */
function explainKeys(cls: string, lesson: JftLesson): string[] {
  const own = lesson.explain ?? jftLessonKey(cls, lesson.id);
  return lesson.also?.length ? [own, ...lesson.also, own] : [own];
}

/** Tulisan Jepang yang mewakili satu pertemuan di papan pembuka. */
function headingOf({ body }: JftLesson): string {
  if (body.kind === "grammar") return body.pattern;
  if (body.kind === "vocabulary") return body.words.slice(0, 3).map((w) => w.ja).join("、");
  return body.kind === "reading" ? body.label : body.chars.join("");
}

/** Papan pertemuan ini dari kurikulum yang sama dengan tab Materi. Kata contoh kanji dari Kanji Library. */
function boardOf(lesson: JftLesson, kanji: KanjiMap | null, locale: AuthLocale): VirtualBoard {
  const { body } = lesson;
  const base = { heading: headingOf(lesson), meaning: pick(body.title, locale) };
  if (body.kind === "grammar") return { ...base, note: pick(body.explain, locale), examples: body.examples.map((e) => ({ ja: e.ja, tr: pick(e, locale) })) };
  if (body.kind === "vocabulary") return { ...base, examples: body.words.map((w) => ({ ja: w.ja, tokens: [{ s: w.ja, r: w.kana === w.ja ? null : w.kana }], tr: pick(w, locale) })) };
  if (body.kind === "reading") return { ...base, note: pick(body.translation, locale), examples: body.text.map((ja) => ({ ja, tr: "" })) };
  return {
    ...base,
    examples: body.chars.flatMap((c) => {
      const w = kanji?.[c]?.words[0];
      return w ? [{ ja: w.ja, tokens: [{ s: w.ja, r: w.reading }], tr: (locale === "id" ? w.id : w.en) || w.en || "" }] : [];
    }),
  };
}

/** Data Kanji Library untuk huruf pertemuan ini. null = huruf tidak ada di Kanji Library. */
function useKanjiData(chars: string[] | null): KanjiMap | null {
  const sig = chars?.join("") ?? "";
  const [state, setState] = useState<{ sig: string; map: KanjiMap } | null>(null);
  useEffect(() => {
    if (!sig) return;
    let alive = true;
    Promise.all(
      Array.from(sig).map((c) =>
        api(`/kanji-library/kanji/${encodeURIComponent(c)}`, kanjiFullSchema)
          .then((d) => [c, d] as const)
          .catch(() => [c, null] as const),
      ),
    ).then((rows) => alive && setState({ sig, map: Object.fromEntries(rows) }));
    return () => {
      alive = false;
    };
  }, [sig]);
  return state && state.sig === sig ? state.map : null;
}

function kanjiMeaning(d: KanjiFull | null | undefined, locale: string) {
  if (!d) return null;
  return (locale === "id" && d.meaning_id) || d.meanings_en.slice(0, 3).join(", ") || d.meaning_id || null;
}

function ChoukaiEmpty() {
  const { t } = useI18n();
  return (
    <div className="mcl-empty" data-testid="jft-choukai-empty">
      <Headphones className="size-6" aria-hidden />
      <b>{t(k("jft.choukaiSoon"))}</b>
      <p>{t(k("jft.choukaiSoonNote"))}</p>
      <Link href="/practice/choukai" className="mcl-primary-btn" data-testid="jft-choukai-open">
        {t(k("jft.choukaiOpen"))}
      </Link>
    </div>
  );
}

function LessonClass({ def, lesson, kanji, done, onDone }: { def: JftClassDef; lesson: JftLesson; kanji: KanjiMap | null; done: boolean; onDone: () => void }) {
  const { t, locale } = useI18n();
  const b = lesson.body;
  return (
    <div className="mcl-class" data-testid="jft-lesson">
      <div className="mcl-banner">
        <div>
          <h2>
            {b.kind === "grammar" ? <span lang="ja">{b.pattern}</span> : b.kind === "vocabulary" ? <span lang="ja">{b.theme}</span> : b.kind === "reading" ? <span lang="ja">{b.label}</span> : def.name}
          </h2>
          <p>{pick(b.title, locale)}</p>
          {b.kind === "grammar" && <p>{pick(b.explain, locale)}</p>}
        </div>
        <div className="mcl-cando">
          <strong>
            <Target className="size-4" aria-hidden /> Can-do
          </strong>
          <p>✓ {t(k(`jft.cando.${b.kind}`))}</p>
          <p>✓ {t(k("jft.candoPractice"))}</p>
        </div>
      </div>

      {b.kind === "grammar" && (
        <>
          <h3 className="mcl-section">{t(k("jft.examples"))}</h3>
          <ul className="jft-class-examples" data-testid="jft-examples">
            {b.examples.map((e) => (
              <li key={e.ja}>
                <b lang="ja">{e.ja}</b>
                <small lang="ja">{e.kana}</small>
                <span>{pick(e, locale)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {b.kind === "vocabulary" && (
        <>
          <h3 className="mcl-section">{t(k("jft.wordList"))}</h3>
          <div className="jft-class-table" role="table" data-testid="jft-words">
            <div role="row" className="is-head">
              <span role="columnheader">{t(k("jft.colWord"))}</span>
              <span role="columnheader">{t(k("jft.colReading"))}</span>
              <span role="columnheader">{t(k("jft.colMeaning"))}</span>
            </div>
            {b.words.map((x) => (
              <div role="row" key={x.ja}>
                <b role="cell" lang="ja">
                  {x.ja}
                </b>
                <span role="cell" lang="ja">
                  {x.kana} <small>({x.romaji})</small>
                </span>
                <span role="cell">{pick(x, locale)}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {b.kind === "reading" && (
        <>
          <h3 className="mcl-section">{t(k("jft.text"))}</h3>
          <div className="jft-class-reading" data-testid="jft-reading">
            {b.text.map((line, i) => (
              <p key={i} lang="ja" className={i === 0 ? "is-title" : undefined}>
                {line}
              </p>
            ))}
          </div>
          <details className="jft-class-details">
            <summary>{t(k("jft.translation"))}</summary>
            <p>{pick(b.translation, locale)}</p>
          </details>
          <p className="mcl-note">{t(k("jft.readingHint"))}</p>
        </>
      )}

      {b.kind === "kanji" && <KanjiClass body={b} kanji={kanji} />}

      <div className="mcl-actions">
        <button type="button" className={`mcl-outline-btn${done ? " is-on" : ""}`} onClick={onDone} data-testid="mark-done">
          <CircleCheck className="size-4" aria-hidden />
          {t(k(done ? "intro.markedDone" : "intro.markDone"))}
        </button>
        <p className="mcl-note">{t(k("intro.progressNote"))}</p>
      </div>
    </div>
  );
}

function KanjiClass({ body, kanji }: { body: KanjiLesson; kanji: KanjiMap | null }) {
  const { t, locale } = useI18n();
  const [sel, setSel] = useState(body.chars[0]);
  const c = body.chars.includes(sel) ? sel : body.chars[0];
  const d = kanji?.[c];
  return (
    <>
      <h3 className="mcl-section">Kanji</h3>
      <div className="mcl-kana-row" style={{ gridTemplateColumns: `repeat(${body.chars.length}, minmax(0, 1fr))` }} data-testid="jft-kanji-row">
        {body.chars.map((x) => (
          <button key={x} type="button" className={`mcl-kana${x === c ? " is-selected" : ""}`} onClick={() => setSel(x)} aria-pressed={x === c} data-testid={`kanji-${x}`}>
            <strong lang="ja">{x}</strong>
            <small>{kanji ? (kanji[x] ? (kanji[x]?.meanings_en[0] ?? "") : "–") : "…"}</small>
          </button>
        ))}
      </div>
      <div className="mcl-learning" style={{ marginTop: "0.75rem" }}>
        <div className="jft-class-kanji" data-testid="jft-kanji-info">
          <strong lang="ja">{c}</strong>
          {!kanji ? (
            <p className="mcl-note">{t(k("intro.loading"))}</p>
          ) : !d ? (
            <p className="mcl-note" data-testid="jft-kanji-missing">
              {t(k("jft.kanjiMissing"))}
            </p>
          ) : (
            <dl>
              <dt>Onyomi</dt>
              <dd lang="ja">{d.onyomi.join("、") || "–"}</dd>
              <dt>Kunyomi</dt>
              <dd lang="ja">{d.kunyomi.join("、") || "–"}</dd>
              <dt>{t(k("jft.colMeaning"))}</dt>
              <dd>{kanjiMeaning(d, locale) ?? "–"}</dd>
              {d.stroke_count != null && (
                <>
                  <dt>{t(k("jft.strokes"))}</dt>
                  <dd>{d.stroke_count}</dd>
                </>
              )}
            </dl>
          )}
          <Link href={`/library/kanji/${encodeURIComponent(c)}`} className="mcl-text-btn">
            {t(k("jft.kanjiLibrary"))}
          </Link>
        </div>
        <div className="mcl-stroke" data-testid="stroke-card">
          <div className="mcl-stroke-head">
            <strong>
              {t(k("intro.strokeTitle"))} <span lang="ja">{c}</span>
            </strong>
          </div>
          <StrokeOrder key={c} char={c} />
        </div>
      </div>
    </>
  );
}

type Slide = { big: string; sub?: string; note?: string };

function slidesOf(lesson: JftLesson, kanji: KanjiMap | null, locale: string): Slide[] {
  const b = lesson.body;
  if (b.kind === "grammar") return [{ big: b.pattern, note: pick(b.explain, locale) }, ...b.examples.map((e) => ({ big: e.ja, sub: e.kana, note: pick(e, locale) }))];
  if (b.kind === "vocabulary") return b.words.map((x) => ({ big: x.ja, sub: `${x.kana} (${x.romaji})`, note: pick(x, locale) }));
  if (b.kind === "reading") return b.text.map((line) => ({ big: line }));
  return b.chars.map((c) => {
    const d = kanji?.[c];
    return { big: c, sub: d ? [...d.onyomi, ...d.kunyomi].slice(0, 4).join("・") : undefined, note: kanjiMeaning(d, locale) ?? undefined };
  });
}

function LessonSlides({ lesson, kanji }: { lesson: JftLesson; kanji: KanjiMap | null }) {
  const { t, locale } = useI18n();
  const all = slidesOf(lesson, kanji, locale);
  const [i, setI] = useState(0);
  const idx = Math.min(i, all.length - 1);
  const x = all[idx];
  // Alat baca Slide (furigana, audio, terjemahan, Comprehensive Explanation) untuk teks Jepang pertemuan ini.
  const readerText = lesson.body.kind === "reading" ? lesson.body.text.join("\n") : x.big;
  return (
    <div className="mcl-slides" data-testid="slides">
      <div className="mcl-slide jft-class-slide">
        <strong lang="ja">{x.big}</strong>
        {x.sub && <span lang="ja">{x.sub}</span>}
        {x.note && <p>{x.note}</p>}
      </div>
      <SlideReader text={readerText} />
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

type QuizItem = { prompt: string; promptJa: boolean; options: string[]; answer: string; explain?: string };

/** Soal latihan: dari kurikulum (Grammar, Reading) atau dibentuk dari daftar kata dan data kanji pertemuan ini. */
function buildQuiz(lesson: JftLesson, kanji: KanjiMap | null, locale: string): QuizItem[] {
  const b = lesson.body;
  const fromDef = (qs: JftQuestion[]) =>
    qs.map((x) => ({ prompt: x.q, promptJa: true, options: shuffle(x.options), answer: x.options[x.answer], explain: pick(x.explain, locale) }));
  if (b.kind === "grammar" || b.kind === "reading") return shuffle(fromDef(b.quiz));
  if (b.kind === "vocabulary") {
    const meanings = b.words.map((x) => pick(x, locale));
    return shuffle(
      b.words.map((x) => {
        const m = pick(x, locale);
        return { prompt: `${x.ja}（${x.kana}）`, promptJa: true, options: shuffle([m, ...shuffle(meanings.filter((y) => y !== m)).slice(0, 3)]), answer: m };
      }),
    );
  }
  const rows = b.chars.map((c) => ({ c, m: kanjiMeaning(kanji?.[c], locale) })).filter((r): r is { c: string; m: string } => !!r.m);
  const ms = Array.from(new Set(rows.map((r) => r.m)));
  return shuffle(rows.map((r) => ({ prompt: r.c, promptJa: true, options: shuffle([r.m, ...shuffle(ms.filter((y) => y !== r.m)).slice(0, 3)]), answer: r.m })));
}

function LessonQuiz({ lesson, kanji, onFinish }: { lesson: JftLesson; kanji: KanjiMap | null; onFinish: (score: number, total: number) => void }) {
  const { t, locale } = useI18n();
  const waiting = lesson.body.kind === "kanji" && !kanji;
  const [seed, setSeed] = useState(0);
  // Soal diacak sekali per putaran latihan (seed), bukan setiap render.
  const order = useMemo(() => (waiting ? [] : buildQuiz(lesson, kanji, locale)), [lesson, kanji, locale, waiting, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [n, setN] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  if (waiting) return <p className="mcl-note">{t(k("intro.loading"))}</p>;
  if (!order.length)
    return (
      <div className="mcl-empty">
        <FileText className="size-6" aria-hidden />
        <b>{t(k("jft.noQuiz"))}</b>
      </div>
    );
  if (n >= order.length)
    return (
      <div className="mcl-empty" data-testid="quiz-result">
        <CircleCheck className="size-6" aria-hidden />
        <b>{t(k("intro.quizDone"), { score, total: order.length })}</b>
        <button
          type="button"
          className="mcl-primary-btn"
          onClick={() => {
            setSeed((s) => s + 1);
            setN(0);
            setScore(0);
            setPicked(null);
          }}
        >
          {t(k("intro.quizAgain"))}
        </button>
      </div>
    );
  const q = order[n];
  return (
    <div className="mcl-quiz" data-testid="quiz">
      <p className="mcl-note">
        {t(k(lesson.body.kind === "vocabulary" || lesson.body.kind === "kanji" ? "jft.quizMeaning" : "jft.quizPick"))} · {n + 1} / {order.length}
      </p>
      <strong lang="ja" className={`jft-class-quiz-q${q.prompt.length <= 2 ? " is-big" : ""}`} data-testid="quiz-prompt">
        {q.prompt}
      </strong>
      <div className="mcl-quiz-options">
        {q.options.map((o) => {
          const state = picked ? (o === q.answer ? " is-right" : o === picked ? " is-wrong" : "") : "";
          return (
            <button
              key={o}
              type="button"
              className={`mcl-quiz-option${state}`}
              disabled={!!picked}
              onClick={() => {
                setPicked(o);
                if (o === q.answer) setScore((s) => s + 1);
              }}
              data-testid="quiz-option"
            >
              {o}
            </button>
          );
        })}
      </div>
      {picked && q.explain && (
        <p className="jft-class-explain" data-testid="quiz-explain">
          {q.explain}
        </p>
      )}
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

function MaterialsList({ catalog, category }: { catalog: Catalog; category: string }) {
  const { t } = useI18n();
  if (!catalog) return <p className="mcl-note">{t(k("intro.loading"))}</p>;
  if (catalog.error) return <p className="mcl-note">{t(k("intro.materialsError"))}</p>;
  const items = (catalog.data?.materials ?? []).filter((m) => (m.category_counts[category] ?? 0) > 0);
  if (!items.length)
    return (
      <div className="mcl-empty" data-testid="materials-empty">
        <FileText className="size-6" aria-hidden />
        <b>{t(k("intro.noMaterials"))}</b>
        <p>{t(k("jft.noMaterialsNote"))}</p>
      </div>
    );
  return (
    <ul className="mcl-materials" data-testid="materials-list">
      {items.map((m) => (
        <li key={m.id}>
          <Link href={`/practice/materials/${m.id}`}>
            <FileText className="size-4" aria-hidden />
            <span>{m.title}</span>
            <small>{t(k("intro.questions"), { n: m.category_counts[category] ?? m.question_total })}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}
