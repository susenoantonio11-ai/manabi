"use client";

/**
 * Kelas Grammar Practice (/grammar/practice?level=N|jft&q=POS&tab=…). Mockup 03_Grammar_Practice_Class diseragamkan
 * dengan kelas Dokkai Practice (ClassShell standar, mesin sesi Learning Materials yang sama, kategori "grammar").
 * Roadmap = Latihan 1, 2, 3… (10 soal per latihan, urutan sumber), pilihan jawaban di bawah soal, kunci dan
 * pembahasan baru tampil setelah menjawab. Kategori JFT = materi 文法 yang judul/foldernya memuat "JFT".
 *
 * Asal (Dokkai):
 * Kelas Dokkai (/practice/reading/class). Mockup 02_Dokkai_Class_Practice di atas ClassShell standar:
 * Back, breadcrumb, progres, Roadmap Kelas hide/unhide, tab Class/Slide/Materi/Latihan, alat Peserta/Chat/Materi/Tugas,
 * Tambah Materi hanya admin. Soal dan bacaan nyata dari mesin sesi Learning Materials (kategori reading, mode
 * Learning, sesi dilanjutkan otomatis): POST /learning-materials/session, GET/POST /practice/sessions/{id}.
 * Chat マナビ先生 menempel di samping soal dengan konteks soal aktif (question_id).
 */
import { addMaterialHref } from "@/lib/material-destinations";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  ClipboardList,
  FileText,
  LayoutList,
  PlayCircle,
  RotateCcw,
  Settings2,
} from "lucide-react";
import { useClassHistory, type ClassDashboardData } from "@/components/class/class-dashboard";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { RoadmapSource, groupBySource } from "@/components/class/roadmap-source";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { useMaterialSession } from "@/components/class/use-material-session";
import { useAuth } from "@/components/auth/auth-provider";
import { examSetupHref } from "@/lib/exam-room";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import type { SessionItem } from "@/lib/practice-schemas";
import { DOKKAI_LEVELS, type DokkaiLevel } from "@/components/reading/dokkai-data";
import { DokkaiImg } from "@/components/reading/dokkai-images";
import { QuestionBlock, firstOpen } from "@/components/reading/dokkai-class";
import { readGrammarLevel as readSavedLevel, saveGrammarLevel as saveLevel } from "./grammar-eco-data";

const k = (key: string) => key as I18nKey;

type Group = { index: number; passage: string | null; items: SessionItem[] };

const SET_SIZE = 10;

/**
 * Latihan 1, 2, 3…: maksimal 10 soal per latihan, urutan sesi. Latihan tidak pernah melintasi dua sumber materi,
 * sehingga roadmap bisa dikelompokkan per sumber (CLAUDE.md rule 23): sumber -> Latihan N -> soal.
 */
function groupItems(items: SessionItem[]): Group[] {
  const out: Group[] = [];
  let prevSource: string | null | undefined;
  items.forEach((it, i) => {
    const last = out[out.length - 1];
    const src = it.source_id ?? null;
    if (!last || last.items.length >= SET_SIZE || (i > 0 && src !== prevSource))
      out.push({ index: out.length + 1, passage: null, items: [] });
    out[out.length - 1].items.push(it);
    prevSource = src;
  });
  return out;
}

const cfg = {
  category: "grammar",
  ns: "grammarEco",
  base: "/grammar",
  hubLabel: "Grammar (文法)",
  name: "Grammar",
  titleJa: "文法",
  jftHref: "/course/jft/grammar",
  testPrefix: "grammar",
} as const;

export function GrammarPracticeClass() {
  const { t } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = params.get("tab") ?? "class";
  const materialId = params.get("material");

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

  // Level kelas: ?level, lalu level tersimpan, lalu level pertama (N5 -> N1) yang punya materi 読解.
  const [saved, setSaved] = useState<DokkaiLevel | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- level tersimpan dibaca setelah hydration
    setSaved(readSavedLevel(false) as DokkaiLevel | null);
  }, []);
  const { ready, isJft, level, materials: levelMaterials, session, loading, error, busy, answer, answerError, restart } = useMaterialSession({
    category: cfg.category,
    levelParam: params.get("level"),
    savedLevel: saved,
    materialId,
  });
  const material = levelMaterials.find((m) => m.id === materialId) ?? null;
  const groups = useMemo(() => groupItems(session?.items ?? []), [session]);
  const pos = Math.max(
    1,
    Math.min(
      Number(params.get("q")) || firstOpen(session),
      session?.items.length ?? 1,
    ),
  );
  const item =
    session?.items.find((x) => x.position === pos) ?? session?.items[0] ?? null;
  const group =
    groups.find((g) => g.items.some((x) => x.position === item?.position)) ??
    null;

  /** Grup bacaan di roadmap yang dibuka/ditutup (default: hanya grup yang sedang aktif yang terbuka). */
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  /** Roadmap per sumber materi (CLAUDE.md rule 23): satu entri per sumber, default hanya sumber aktif terbuka. */
  const sources = useMemo(
    () => groupBySource(groups, (g) => ({ id: g.items[0]?.source_id, title: g.items[0]?.source_title })),
    [groups],
  );
  const [srcOpen, setSrcOpen] = useState<Record<string, boolean>>({});
  // Tetap di soal ini agar umpan balik terlihat (tanpa ?q posisi akan lompat ke soal belum dijawab).
  async function answerItem(optionId: string) {
    if (item && (await answer(item, optionId)) && !params.get("q")) setParam({ q: String(item.position) });
  }

  const pickLevel = (l: number | "jft") => {
    if (l !== "jft") saveLevel(l as never);
    setParam({ level: String(l), material: null, q: null });
  };

  const answered =
    session?.items.filter((x) => x.answer?.selected_option_id).length ?? 0;
  const correct =
    session?.items.filter((x) => x.answer?.is_correct).length ?? 0;
  const total = session?.items.length ?? 0;
  const lvl = isJft ? "JFT" : level ? `N${level}` : "";

  const materialsList = (
    <div className="mcl-drawer-stack" data-testid={`${cfg.testPrefix}-practice-materials`}>
      {!ready ? (
        <div className="dk-skeleton h-16" />
      ) : levelMaterials.length === 0 ? (
        <p className="mcl-note">{t(k(`${cfg.ns}.emptyLevel`), { level: lvl })}</p>
      ) : (
        <ul className="mcl-materials">
          {levelMaterials.map((m) => (
            <li key={m.id}>
              <Link
                href={`${cfg.base}/practice?level=${isJft ? "jft" : m.level}&material=${m.id}`}
              >
                <FileText className="size-4" aria-hidden />
                <span>{m.title}</span>
                <small>{t("reading.questions", { n: m.readingCount })}</small>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {user?.role === "admin" && (
        <div className="mcl-actions">
          <Link href="/resources/content-studio" className="mcl-outline-btn">
            {t(k("classShell.addMaterial"))}
          </Link>
          <Link href="/resources/question-bank" className="mcl-outline-btn">
            <Settings2 className="size-4" aria-hidden /> {t(k("dokkai.manage"))}
          </Link>
        </div>
      )}
    </div>
  );

  const suggestions = [
    t(k(`${cfg.ns}.pAsk1`)),
    t(k(`${cfg.ns}.pAsk2`)),
    t(k(`${cfg.ns}.pAsk3`)),
    t(k(`${cfg.ns}.pAsk4`)),
  ];
  const chatContext = `${cfg.name} Practice ${isJft ? "JFT" : `JLPT ${lvl}`}`;

  const tools: ClassTool[] = [
    {
      id: "participants",
      title: t(k("classShell.participants")),
      content: (
        <div className="mcl-drawer-stack">
          {user && (
            <div className="mcl-person">
              <span className="mcl-avatar">
                {user.display_name.slice(0, 2).toUpperCase()}
              </span>
              <div>
                <b>{user.display_name}</b>
                <small>
                  {t(
                    k(
                      user.role === "admin"
                        ? "intro.roleAdmin"
                        : "intro.roleStudent",
                    ),
                  )}
                </small>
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
        <img
          src={MANABI_SENSEI.icon}
          alt=""
          className="mcl-sensei"
          width={34}
          height={34}
        />
      ),
      content: (
        <SenseiChat
          questionId={item?.question_id}
          context={chatContext}
          suggestions={suggestions}
        />
      ),
    },
    {
      id: "materials",
      title: t(k("classShell.materials")),
      content: materialsList,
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
    <div data-testid={`${cfg.testPrefix}-practice-roadmap`}>
      <div className="mcl-foundation">
        <strong>{cfg.name} {lvl}</strong>
        <span>{material ? material.title : t(k(`${cfg.ns}.allMaterials`))}</span>
        <div
          className="dk-roadmap-levels"
          role="radiogroup"
          aria-label={t(k("dokkai.pickLevel"))}
        >
          {DOKKAI_LEVELS.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={!isJft && level === l}
              className={`dk-level is-sm${!isJft && level === l ? " is-on" : ""}`}
              onClick={() => pickLevel(l)}
              data-testid={`${cfg.testPrefix}-class-level-${l}`}
            >
              N{l}
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={isJft}
            className={`dk-level is-sm${isJft ? " is-on" : ""}`}
            onClick={() => pickLevel("jft")}
            data-testid={`${cfg.testPrefix}-class-level-jft`}
          >
            JFT
          </button>
        </div>
      </div>
      {sources.map((src, si) => {
        const qs = src.items.flatMap((g) => g.items);
        const doneQ = qs.filter((x) => x.answer?.selected_option_id).length;
        const isCurrentSrc = !!group && src.items.includes(group);
        const srcIsOpen = srcOpen[src.key] ?? isCurrentSrc;
        return (
          <RoadmapSource
            key={src.key}
            title={src.title ?? t(k("dokkai.otherSource"))}
            meta={t(k(`${cfg.ns}.sourceMeta`), { sets: src.items.length, done: doneQ, total: qs.length })}
            done={doneQ === qs.length}
            current={isCurrentSrc}
            open={srcIsOpen}
            onToggle={() => setSrcOpen((o) => ({ ...o, [src.key]: !srcIsOpen }))}
            testId={`${cfg.testPrefix}-source-${si + 1}`}
          >
            {src.items.map((g) => {
        const done = g.items.every((x) => x.answer?.selected_option_id);
        const current = g === group;
        const open = expanded[g.index] ?? current;
        return (
          <div key={g.index}>
            <button
              type="button"
              className={`mcl-module mcl-group-toggle is-nested${current ? " is-current" : ""}`}
              aria-expanded={open}
              onClick={() => setExpanded((e) => ({ ...e, [g.index]: !open }))}
              data-testid={`${cfg.testPrefix}-set-${g.index}`}
            >
              <span className={`mcl-status${done ? " is-done" : ""}`}>
                {done ? (
                  <CircleCheck className="size-3" />
                ) : (
                  <ChevronRight className="size-3" />
                )}
              </span>
              <div>
                <b>{t(k(`${cfg.ns}.setN`), { n: g.index })}</b>
                <small>{t(k(`${cfg.ns}.questionsInSet`), { n: g.items.length })}</small>
              </div>
              <ChevronRight className="mcl-chev size-4" aria-hidden />
            </button>
            {open && g.items.map((x) => (
              <button
                key={x.position}
                type="button"
                className={`mcl-lesson-row${x.position === item?.position ? " is-active" : ""}`}
                onClick={() =>
                  setParam({ q: String(x.position), tab: "class" })
                }
                aria-current={
                  x.position === item?.position ? "step" : undefined
                }
                data-testid={`${cfg.testPrefix}-q-${x.position}`}
              >
                {x.answer?.selected_option_id ? (
                  x.answer.is_correct === false ? (
                    <CircleX className="size-4" aria-hidden />
                  ) : (
                    <CircleCheck className="size-4" aria-hidden />
                  )
                ) : x.position === item?.position ? (
                  <PlayCircle className="size-4" aria-hidden />
                ) : (
                  <span className="mcl-dot" aria-hidden />
                )}
                <span>
                  <b>{t(k("dokkai.questionN"), { n: x.position })}</b>
                  <small lang="ja">{x.stem_ja.slice(0, 26)}</small>
                </span>
              </button>
            ))}
          </div>
        );
            })}
          </RoadmapSource>
        );
      })}
    </div>
  );

  const empty =
    loading || level === null ? (
      <div className="grid gap-3" aria-busy="true">
        <div className="dk-skeleton h-10" />
        <div className="dk-skeleton h-48" />
        <div className="dk-skeleton h-24" />
      </div>
    ) : (
      <div
        className="dk-class-empty"
        data-testid={`${cfg.testPrefix}-practice-empty`}
        role="status"
      >
        <DokkaiImg name="library" className="dk-class-empty__img" />
        <div>
          <b>
            {error === "failed"
              ? t("reading.errorTitle")
              : t(k(`${cfg.ns}.classEmptyTitle`), { level: lvl })}
          </b>
          <p>
            {error === "failed"
              ? t("reading.errorBody")
              : t(k(`${cfg.ns}.emptyLevel`), { level: lvl })}
          </p>
          {isJft && error !== "failed" && (
            <p data-testid={`${cfg.testPrefix}-jft-empty`}>{t(k(`${cfg.ns}.jftEmpty`))}</p>
          )}
          <div className="mcl-actions">
            <Link href={cfg.base} className="mcl-outline-btn">
              <BookOpenText className="size-4" aria-hidden />{" "}
              {t(k(`${cfg.ns}.backHub`))}
            </Link>
            {isJft && (
              <Link href={cfg.jftHref} className="mcl-outline-btn">
                <BookOpenText className="size-4" aria-hidden />{" "}
                {t(k(`${cfg.ns}.openJft`))}
              </Link>
            )}
          </div>
        </div>
      </div>
    );

  const go = (p: number) => setParam({ q: String(p) });
  const nav = item && session && (
    <div className="dk-qnav">
      <button
        type="button"
        className="dk-icon-btn"
        disabled={item.position <= 1}
        onClick={() => go(item.position - 1)}
        aria-label={t(k("dokkai.prev"))}
      >
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <span>{t(k("dokkai.questionOf"), { n: item.position, total })}</span>
      <button
        type="button"
        className="dk-icon-btn"
        disabled={item.position >= total}
        onClick={() => go(item.position + 1)}
        aria-label={t(k("dokkai.next"))}
        data-testid={`${cfg.testPrefix}-next`}
      >
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );

  const classTab =
    !session || !item ? (
      empty
    ) : (
      <div className="dk-practice">
        <div className="dk-practice__main">
          <div className="dk-practice__head">
            <h3>
              {t(k(`${cfg.ns}.setN`), { n: group?.index ?? 1 })}{" "}
              <span className="dk-tag">{isJft ? "JFT-Basic" : lvl}</span>
            </h3>
            {nav}
          </div>
          <div className="gr-question-head">
            <h3 className="gr-sec">
              <span className="gr-sec__icon" aria-hidden>
                <ClipboardList className="size-4" />
              </span>
              {t(k(`${cfg.ns}.question`))}
            </h3>
            {item.prompt_ja && (
              <p className="gr-question-head__prompt" lang="ja">
                {item.prompt_ja}
              </p>
            )}
          </div>
          {item.passage_ja ? (
            <article
              className="dk-passage"
              lang="ja"
              data-testid={`${cfg.testPrefix}-passage`}
            >
              {item.passage_ja}
            </article>
          ) : null}
          <QuestionBlock
            item={item}
            busy={busy}
            onAnswer={(id) => void answerItem(id)}
          />
          {answerError && (
            <p className="mcl-note" role="alert">
              {answerError}
            </p>
          )}
          {item.answer?.selected_option_id && item.position < total && (
            <div className="mcl-actions">
              <button
                type="button"
                className="dk-btn"
                onClick={() => go(item.position + 1)}
              >
                {t(k("dokkai.nextQuestion"))}{" "}
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
          )}
        </div>
      </div>
    );

  const slideTab =
    !session || !item ? (
      empty
    ) : (
      <div className="dk-slide">
        <div className="dk-practice__head">
          <h3>{t(k(`${cfg.ns}.setN`), { n: group?.index ?? 1 })}</h3>
          {nav}
        </div>
        <SlideReader
          text={item.passage_ja?.trim() ? `${item.passage_ja}\n${item.stem_ja}` : item.stem_ja}
          questionId={item.question_id}
        />
      </div>
    );

  const practiceTab = (
    <div className="dk-summary" data-testid={`${cfg.testPrefix}-summary`}>
      {!session ? (
        empty
      ) : (
        <>
          <div className="mcl-stats">
            <article>
              <span>
                <ClipboardList className="size-5" aria-hidden />
              </span>
              <div>
                <small>{t(k("dokkai.statTotal"))}</small>
                <b>{total}</b>
              </div>
            </article>
            <article>
              <span>
                <PlayCircle className="size-5" aria-hidden />
              </span>
              <div>
                <small>{t(k("dokkai.statAnswered"))}</small>
                <b>{answered}</b>
              </div>
            </article>
            <article>
              <span>
                <CircleCheck className="size-5" aria-hidden />
              </span>
              <div>
                <small>{t(k("dokkai.statCorrect"))}</small>
                <b>{correct}</b>
              </div>
            </article>
            <article>
              <span>
                <BookOpenText className="size-5" aria-hidden />
              </span>
              <div>
                <small>{t(k(`${cfg.ns}.statSets`))}</small>
                <b>{groups.length}</b>
              </div>
            </article>
          </div>
          <div className="mcl-actions">
            <button
              type="button"
              className="dk-btn"
              onClick={() =>
                setParam({ tab: "class", q: String(firstOpen(session)) })
              }
            >
              {t(k("dokkai.continue"))}{" "}
              <ChevronRight className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              className="mcl-outline-btn"
              onClick={() => {
                restart();
                setParam({ q: null, tab: "class" });
              }}
              data-testid={`${cfg.testPrefix}-restart`}
            >
              <RotateCcw className="size-4" aria-hidden />{" "}
              {t(k("dokkai.restart"))}
            </button>
            <Link
              href={examSetupHref("class", { level, category: cfg.category })}
              className="mcl-outline-btn"
            >
              {t(k("dokkai.examMode"))}
            </Link>
          </div>
        </>
      )}
    </div>
  );

  const tabs = [
    { id: "class", label: "Class", content: classTab },
    { id: "slide", label: "Slide", content: slideTab },
    {
      id: "material",
      label: t(k("classShell.materials")),
      content: materialsList,
    },
    { id: "practice", label: t(k("intro.practiceTab")), content: practiceTab },
  ];

  const { history, average, historyError } = useClassHistory(level ? cfg.category : null, level);
  const dashboard: ClassDashboardData = {
    level: lvl || null,
    jlpt: !isJft,
    module: group ? t(k(`${cfg.ns}.setN`), { n: group.index }) : null,
    meeting: item ? t(k("classDash.questionN"), { n: item.position }) : null,
    moduleCount: loading
      ? null
      : { done: group?.items.filter((x) => x.answer?.selected_option_id).length ?? 0, total: group?.items.length ?? 0, unit: "question" },
    summary: loading ? null : { done: answered, total, unit: "question" },
    history,
    historyError,
    average,
    planKinds: [cfg.category],
  };

  return (
    <ClassShell
      dashboard={dashboard}
      explain={item ? { keys: [`question:${item.question_id}`], locked: !item.answer } : null}
      backFallback={cfg.base}
      crumbs={[
        { label: "Course", href: "/course" },
        { label: cfg.hubLabel, href: cfg.base },
        { label: `${cfg.name} Practice` },
        { label: `Class ${lvl}` },
      ]}
      eyebrow={isJft ? `MANABI ${cfg.name.toUpperCase()} · JFT-BASIC` : `MANABI ${cfg.name.toUpperCase()} · JLPT ${lvl}`}
      title={`${t(k(`${cfg.ns}.practiceClassTitle`))} ${isJft ? "– JFT" : lvl ? `– JLPT ${lvl}` : ""}`}
      titleJa={cfg.titleJa}
      subtitle={
        <>
          {t(k(`${cfg.ns}.practiceSub`))}
          {group && (
            <>
              <span className="mcl-sep">|</span>
              {t(k(`${cfg.ns}.setN`), { n: group.index })}
            </>
          )}
        </>
      }
      progress={{ done: answered, total }}
      roadmap={roadmap}
      tabs={tabs}
      tab={tabs.some((x) => x.id === tab) ? tab : "class"}
      onTab={(id) => setParam({ tab: id })}
      tools={tools}
      canAddMaterial={user?.role === "admin"}
      addMaterialHref={addMaterialHref({ program: "jlpt", course: cfg.category, cls: level ? `n${level}` : "n5" })}
      collectModule="practice"
    />
  );
}

