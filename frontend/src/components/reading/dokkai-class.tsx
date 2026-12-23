"use client";

/**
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
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import {
  RoadmapSource,
  groupBySource,
} from "@/components/class/roadmap-source";
import { useAuth } from "@/components/auth/auth-provider";
import { examSetupHref } from "@/lib/exam-room";
import { ApiError, api } from "@/lib/api";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import {
  sessionSchema,
  type PracticeSession,
  type SessionItem,
} from "@/lib/practice-schemas";
import { catalogSessionSchema } from "@/lib/question-bank-schemas";
import {
  DOKKAI_LEVELS,
  isJftMaterial,
  readSavedLevel,
  saveLevel,
  useReadingMaterials,
  type DokkaiLevel,
  type ReadingMaterial,
} from "./dokkai-data";
import { DokkaiImg } from "./dokkai-images";

const k = (key: string) => key as I18nKey;
const LETTERS = ["A", "B", "C", "D", "E", "F"];

type Group = { index: number; passage: string | null; items: SessionItem[] };
type SessionState = {
  key: string;
  data: PracticeSession | null;
  error: "empty" | "failed" | null;
};

/** Soal berurutan yang memakai bacaan sama dijadikan satu kelompok (satu bacaan = satu pertemuan roadmap). */
function groupItems(items: SessionItem[]): Group[] {
  const out: Group[] = [];
  for (const it of items) {
    const last = out[out.length - 1];
    const p = it.passage_ja?.trim() || null;
    if (
      last &&
      p &&
      last.passage === p &&
      last.items[0].source_id === it.source_id
    )
      last.items.push(it);
    else out.push({ index: out.length + 1, passage: p, items: [it] });
  }
  return out;
}

export function DokkaiClass() {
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
  const urlLevel = Number(params.get("level"));
  const [saved, setSaved] = useState<DokkaiLevel | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- level tersimpan dibaca setelah hydration
    setSaved(readSavedLevel(false));
  }, []);
  const all = useReadingMaterials(0);
  // Kategori JFT (user 2026-12-20): materi 読解 nyata yang judul/foldernya memuat "JFT" (JFT-Basic setara A2).
  const isJft = params.get("level") === "jft";
  const jftMaterials = useMemo(
    () => (all?.items ?? []).filter(isJftMaterial),
    [all],
  );
  const level: number | null = isJft
    ? all
      ? (jftMaterials[0]?.level ?? 4)
      : null
    : urlLevel >= 1 && urlLevel <= 5
      ? urlLevel
      : saved
        ? saved
        : all
          ? (DOKKAI_LEVELS.find((l) => all.items.some((m) => m.level === l)) ??
            5)
          : null;
  const levelMaterials: ReadingMaterial[] = useMemo(
    () =>
      (isJft ? jftMaterials : (all?.items ?? [])).filter(
        (m) => m.level === level,
      ),
    [all, level, isJft, jftMaterials],
  );
  const material = levelMaterials.find((m) => m.id === materialId) ?? null;

  // Sesi latihan (dilanjutkan bila ada). Dibuat hanya bila level ini punya materi 読解.
  const sessKey = `${isJft ? "jft" : level}|${materialId ?? ""}`;
  const [sess, setSess] = useState<SessionState | null>(null);
  const [restartTick, setRestartTick] = useState(0);
  const hasMaterials = levelMaterials.length > 0;
  useEffect(() => {
    if (level === null || !all) return;
    if (!hasMaterials) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tidak ada materi: status kosong tanpa membuat sesi
      setSess({ key: sessKey, data: null, error: "empty" });
      return;
    }
    let alive = true;
    const body = {
      level,
      categories: ["reading"],
      mode: "learning",
      restart: restartTick > 0,
      material_ids: materialId
        ? [materialId]
        : isJft
          ? levelMaterials.map((m) => m.id)
          : [],
    };
    api("/learning-materials/session", catalogSessionSchema, {
      method: "POST",
      body,
    })
      .then((r) => api(`/practice/sessions/${r.session_id}`, sessionSchema))
      .then((data) => alive && setSess({ key: sessKey, data, error: null }))
      .catch(
        (e) =>
          alive &&
          setSess({
            key: sessKey,
            data: null,
            error:
              e instanceof ApiError && e.status === 422 ? "empty" : "failed",
          }),
      );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- levelMaterials sudah terwakili oleh sessKey + all
  }, [sessKey, level, materialId, all, hasMaterials, restartTick]);

  const session = sess?.key === sessKey ? sess.data : null;
  const loading = !sess || sess.key !== sessKey;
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

  const [busy, setBusy] = useState(false);
  /** Grup bacaan di roadmap yang dibuka/ditutup (default: hanya grup yang sedang aktif yang terbuka). */
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  /** Roadmap per sumber materi (user 2026-12-21): satu entri per sumber, default hanya sumber aktif terbuka. */
  const sources = useMemo(
    () =>
      groupBySource(groups, (g) => ({
        id: g.items[0]?.source_id,
        title: g.items[0]?.source_title,
      })),
    [groups],
  );
  const [srcOpen, setSrcOpen] = useState<Record<string, boolean>>({});
  const [answerError, setAnswerError] = useState<string | null>(null);
  async function answer(optionId: string) {
    if (!session || !item || busy || item.answer) return;
    setBusy(true);
    setAnswerError(null);
    try {
      const data = await api(
        `/practice/sessions/${session.id}/answers`,
        sessionSchema,
        {
          method: "POST",
          body: { question_id: item.question_id, option_id: optionId },
        },
      );
      setSess({ key: sessKey, data, error: null });
      // Tetap di soal ini agar umpan balik terlihat (tanpa ?q posisi akan lompat ke soal belum dijawab).
      if (!params.get("q")) setParam({ q: String(item.position) });
    } catch (e) {
      setAnswerError(
        e instanceof Error ? e.message : t(k("dokkai.answerFailed")),
      );
    } finally {
      setBusy(false);
    }
  }

  const pickLevel = (l: number | "jft") => {
    if (l !== "jft") saveLevel(l as DokkaiLevel);
    setParam({ level: String(l), material: null, q: null });
  };

  const answered =
    session?.items.filter((x) => x.answer?.selected_option_id).length ?? 0;
  const correct =
    session?.items.filter((x) => x.answer?.is_correct).length ?? 0;
  const total = session?.items.length ?? 0;
  const lvl = isJft ? "JFT" : level ? `N${level}` : "";

  const materialsList = (
    <div className="mcl-drawer-stack" data-testid="dokkai-materials">
      {!all ? (
        <div className="dk-skeleton h-16" />
      ) : levelMaterials.length === 0 ? (
        <p className="mcl-note">{t(k("dokkai.emptyLevel"), { level: lvl })}</p>
      ) : (
        <ul className="mcl-materials">
          {levelMaterials.map((m) => (
            <li key={m.id}>
              <Link
                href={`/practice/reading/library?level=${m.level}&material=${m.id}`}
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
    t(k("dokkai.ask1")),
    t(k("dokkai.ask2")),
    t(k("dokkai.ask4")),
    t(k("dokkai.ask5")),
  ];
  const chatContext = `Dokkai ${lvl}`;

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
    <div data-testid="dokkai-roadmap">
      <div className="mcl-foundation">
        <strong>Dokkai {lvl}</strong>
        <span>{material ? material.title : t(k("dokkai.allMaterials"))}</span>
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
              data-testid={`dokkai-class-level-${l}`}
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
            data-testid="dokkai-class-level-jft"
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
            meta={t(k("dokkai.sourceMeta"), {
              readings: src.items.length,
              done: doneQ,
              total: qs.length,
            })}
            done={doneQ === qs.length}
            current={isCurrentSrc}
            open={srcIsOpen}
            onToggle={() =>
              setSrcOpen((o) => ({ ...o, [src.key]: !srcIsOpen }))
            }
            testId={`dokkai-source-${si + 1}`}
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
                    onClick={() =>
                      setExpanded((e) => ({ ...e, [g.index]: !open }))
                    }
                    data-testid={`dokkai-group-${g.index}`}
                  >
                    <span className={`mcl-status${done ? " is-done" : ""}`}>
                      {done ? (
                        <CircleCheck className="size-3" />
                      ) : (
                        <ChevronRight className="size-3" />
                      )}
                    </span>
                    <div>
                      <b>{t(k("dokkai.passageN"), { n: g.index })}</b>
                      <small>
                        {g.passage
                          ? `${g.passage.slice(0, 22)}…`
                          : t(k("dokkai.noPassage"))}
                      </small>
                    </div>
                    <ChevronRight className="mcl-chev size-4" aria-hidden />
                  </button>
                  {open &&
                    g.items.map((x) => (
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
                        data-testid={`dokkai-q-${x.position}`}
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
        data-testid="dokkai-class-empty"
        role="status"
      >
        <DokkaiImg name="library" className="dk-class-empty__img" />
        <div>
          <b>
            {sess?.error === "failed"
              ? t("reading.errorTitle")
              : t(k("dokkai.classEmptyTitle"), { level: lvl })}
          </b>
          <p>
            {sess?.error === "failed"
              ? t("reading.errorBody")
              : t("reading.emptyBody")}
          </p>
          {isJft && sess?.error !== "failed" && (
            <p data-testid="dokkai-jft-empty">{t(k("dokkai.jftEmpty"))}</p>
          )}
          <div className="mcl-actions">
            <Link href="/practice/reading" className="mcl-outline-btn">
              <BookOpenText className="size-4" aria-hidden />{" "}
              {t(k("dokkai.backHub"))}
            </Link>
            {isJft && (
              <Link href="/course/jft/reading" className="mcl-outline-btn">
                <BookOpenText className="size-4" aria-hidden />{" "}
                {t(k("dokkai.jftClass"))}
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
        data-testid="dokkai-next"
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
              {t(k("dokkai.passageN"), { n: group?.index ?? 1 })}{" "}
              <span className="dk-tag">
                {isJft ? "JFT-Basic" : `JLPT ${lvl}`}
              </span>
            </h3>
            {nav}
          </div>
          {item.prompt_ja && (
            <p className="dk-instruction">
              <ClipboardList className="size-4" aria-hidden />
              <span lang="ja">{item.prompt_ja}</span>
            </p>
          )}
          {item.passage_ja ? (
            <article
              className="dk-passage"
              lang="ja"
              data-testid="dokkai-passage"
            >
              {item.passage_ja}
            </article>
          ) : (
            <p className="mcl-note">{t(k("dokkai.noPassageNote"))}</p>
          )}
          <QuestionBlock
            item={item}
            busy={busy}
            onAnswer={(id) => void answer(id)}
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
          <h3>{t(k("dokkai.passageN"), { n: group?.index ?? 1 })}</h3>
          <div className="dk-qnav">
            <button
              type="button"
              className="dk-icon-btn"
              disabled={(group?.index ?? 1) <= 1}
              onClick={() =>
                go(groups[(group?.index ?? 1) - 2].items[0].position)
              }
              aria-label={t(k("dokkai.prev"))}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <span>
              {group?.index ?? 1} / {groups.length}
            </span>
            <button
              type="button"
              className="dk-icon-btn"
              disabled={(group?.index ?? 1) >= groups.length}
              onClick={() => go(groups[group?.index ?? 1].items[0].position)}
              aria-label={t(k("dokkai.next"))}
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>
        <SlideReader
          text={group?.passage ?? item.stem_ja}
          questionId={item.question_id}
        />
      </div>
    );

  const practiceTab = (
    <div className="dk-summary" data-testid="dokkai-summary">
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
                <small>{t(k("dokkai.statPassages"))}</small>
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
                setRestartTick((n) => n + 1);
                setParam({ q: null, tab: "class" });
              }}
              data-testid="dokkai-restart"
            >
              <RotateCcw className="size-4" aria-hidden />{" "}
              {t(k("dokkai.restart"))}
            </button>
            <Link
              href={examSetupHref("class", { level, category: "reading" })}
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

  const { history, average, historyError } = useClassHistory(level ? "reading" : null, level);
  // Pembahasan bacaan membuka jawaban semua soalnya, jadi baru dipakai setelah semua soal bacaan ini dijawab
  const passageKey = item?.passage_id && (group?.items ?? [item]).every((x) => x.answer) ? `passage:${item.passage_id}` : null;
  const dashboard: ClassDashboardData = {
    level: lvl || null,
    jlpt: !isJft,
    module: group ? t(k("dokkai.passageN"), { n: group.index }) : null,
    meeting: item ? t(k("classDash.questionN"), { n: item.position }) : null,
    moduleCount: loading
      ? null
      : { done: group?.items.filter((x) => x.answer?.selected_option_id).length ?? 0, total: group?.items.length ?? 0, unit: "question" },
    summary: loading ? null : { done: answered, total, unit: "question" },
    history,
    historyError,
    average,
    planKinds: ["reading"],
  };

  return (
    <ClassShell
      dashboard={dashboard}
      explain={item ? { keys: [`question:${item.question_id}`, ...(passageKey ? [passageKey] : [])], locked: !item.answer } : null}
      backFallback="/practice/reading"
      crumbs={[
        { label: "Course", href: "/course" },
        { label: "Dokkai (読解)", href: "/practice/reading" },
        { label: `Class ${lvl}` },
      ]}
      eyebrow={
        isJft ? "MANABI DOKKAI · JFT-BASIC" : `MANABI DOKKAI · JLPT ${lvl}`
      }
      title={`Class: Dokkai Practice ${isJft ? "– JFT" : lvl ? `– JLPT ${lvl}` : ""}`}
      titleJa="読解"
      subtitle={
        <>
          {t(k("dokkai.classSub"))}
          {group && (
            <>
              <span className="mcl-sep">|</span>
              {t(k("dokkai.passageN"), { n: group.index })}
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
      addMaterialHref={addMaterialHref({
        program: "jlpt",
        course: "dokkai",
        cls: level ? `n${level}` : "n5",
      })}
      collectModule="reading"
    />
  );
}

export function firstOpen(s: PracticeSession | null): number {
  return s?.items.find((x) => !x.answer?.selected_option_id)?.position ?? 1;
}

export function QuestionBlock({
  item,
  busy,
  onAnswer,
  numbered = false,
}: {
  item: SessionItem;
  busy: boolean;
  onAnswer: (id: string) => void;
  /** Label pilihan 1-4 seperti lembar 聴解 JLPT (pilihan yang isinya hanya nomor tidak diulang). */
  numbered?: boolean;
}) {
  const { t } = useI18n();
  const a = item.answer;
  const done = !!a?.selected_option_id;
  return (
    <section className="dk-question" aria-labelledby={`dkq-${item.position}`}>
      <p id={`dkq-${item.position}`} className="dk-question__stem">
        <span className="dk-qbadge">問 {item.position}</span>
        <span lang="ja">{item.stem_ja}</span>
      </p>
      <div
        className="dk-options"
        role="radiogroup"
        aria-labelledby={`dkq-${item.position}`}
      >
        {[...item.options]
          .sort((x, y) => x.position - y.position)
          .map((o, i) => {
            const chosen = a?.selected_option_id === o.id;
            const right = done && a?.correct_option_id === o.id;
            const wrong = done && chosen && a?.is_correct === false;
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={chosen}
                disabled={done || busy}
                className={`dk-option${chosen ? " is-chosen" : ""}${right ? " is-right" : ""}${wrong ? " is-wrong" : ""}`}
                onClick={() => onAnswer(o.id)}
                data-testid="dokkai-option"
              >
                <span className="dk-option__radio" aria-hidden />
                <b>{numbered ? i + 1 : (LETTERS[i] ?? i + 1)}.</b>
                {!(numbered && o.text_ja.trim() === String(i + 1)) && <span lang="ja">{o.text_ja}</span>}
                {right && (
                  <CircleCheck className="ml-auto size-4" aria-hidden />
                )}
                {wrong && <CircleX className="ml-auto size-4" aria-hidden />}
              </button>
            );
          })}
      </div>
      {done && (
        <div
          className="dk-feedback"
          role="status"
          data-testid="dokkai-feedback"
        >
          <b>
            {a?.is_correct
              ? t(k("dokkai.correct"))
              : a?.is_correct === false
                ? t(k("dokkai.wrong"))
                : t(k("dokkai.saved"))}
          </b>
          {item.explanation && <p>{item.explanation}</p>}
          {item.translation_id && (
            <p>
              <span className="dk-muted">{t(k("dokkai.translation"))}:</span>{" "}
              {item.translation_id}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
