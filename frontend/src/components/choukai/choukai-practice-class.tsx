"use client";

/**
 * Kelas Choukai Practice (/practice/choukai/practice?level=N|jft&material=&q=POS&tab=…). Mockup 03_Choukai_Practice_
 * Classroom diseragamkan dengan kelas Dokkai/Grammar Practice: ClassShell standar, mesin sesi Learning Materials yang
 * sama (kategori "listening", mode Learning, sesi dilanjutkan otomatis). Roadmap per sumber materi -> Latihan 1, 2, 3
 * (10 soal per latihan) -> soal. Audio dan perintah di atas, pilihan jawaban di bawah audio. Transkrip, kunci, dan
 * pembahasan baru tampil setelah menjawab (tidak bocor sebelum menjawab). Kategori JFT = materi 聴解 yang judul/
 * foldernya memuat "JFT"; tidak ada = status kosong jujur + tautan kelas JFT Choukai.
 * Tab Pembahasan, toolbar anotasi, dan panel chat permanen di mockup tidak dibuat (aturan proyek: pembahasan tampil
 * setelah menjawab, chat hanya lewat alat Chat).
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
  Headphones,
  LayoutList,
  PlayCircle,
  RotateCcw,
  ScrollText,
  Settings2,
} from "lucide-react";
import { useClassHistory, type ClassDashboardData } from "@/components/class/class-dashboard";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { RoadmapSource, groupBySource } from "@/components/class/roadmap-source";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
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
  useCategoryMaterials,
  type DokkaiLevel,
  type ReadingMaterial,
} from "@/components/reading/dokkai-data";
import { QuestionBlock, firstOpen } from "@/components/reading/question-block";
import { PracticeAudio } from "./practice-audio";
import { readChoukaiLevel as readSavedLevel, saveChoukaiLevel as saveLevel } from "./choukai-eco-data";

const k = (key: string) => key as I18nKey;

type Group = { index: number; passage: string | null; items: SessionItem[] };
type SessionState = {
  key: string;
  data: PracticeSession | null;
  error: "empty" | "failed" | null;
};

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

export function ChoukaiPracticeClass() {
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

  // Level kelas: ?level, lalu level tersimpan, lalu level pertama (N5 -> N1) yang punya materi 聴解.
  const urlLevel = Number(params.get("level"));
  const [saved, setSaved] = useState<DokkaiLevel | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- level tersimpan dibaca setelah hydration
    setSaved(readSavedLevel(false));
  }, []);
  const all = useCategoryMaterials(0, "listening");
  // Kategori JFT (user 2026-12-20): materi 聴解 nyata yang judul/foldernya memuat "JFT" (JFT-Basic setara A2).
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

  // Sesi latihan (dilanjutkan bila ada). Dibuat hanya bila level ini punya materi 聴解.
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
      categories: ["listening"],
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
  const [showScript, setShowScript] = useState(true);
  /** Grup bacaan di roadmap yang dibuka/ditutup (default: hanya grup yang sedang aktif yang terbuka). */
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  /** Roadmap per sumber materi (CLAUDE.md rule 23): satu entri per sumber, default hanya sumber aktif terbuka. */
  const sources = useMemo(
    () => groupBySource(groups, (g) => ({ id: g.items[0]?.source_id, title: g.items[0]?.source_title })),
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
    <div className="mcl-drawer-stack" data-testid="choukai-practice-materials">
      {!all ? (
        <div className="dk-skeleton h-16" />
      ) : levelMaterials.length === 0 ? (
        <p className="mcl-note">{t(k("choukaiEco.emptyLevel"), { level: lvl })}</p>
      ) : (
        <ul className="mcl-materials">
          {levelMaterials.map((m) => (
            <li key={m.id}>
              <Link
                href={`/practice/choukai/practice?level=${isJft ? "jft" : m.level}&material=${m.id}`}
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
    t(k("choukaiEco.pAsk1")),
    t(k("choukaiEco.pAsk2")),
    t(k("choukaiEco.pAsk3")),
    t(k("choukaiEco.pAsk4")),
  ];
  const chatContext = `Choukai Practice ${isJft ? "JFT" : `JLPT ${lvl}`}`;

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
    <div data-testid="choukai-practice-roadmap">
      <div className="mcl-foundation">
        <strong>Choukai {lvl}</strong>
        <span>{material ? material.title : t(k("choukaiEco.allMaterials"))}</span>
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
              data-testid={`choukai-practice-class-level-${l}`}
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
            data-testid="choukai-practice-class-level-jft"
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
            meta={t(k("choukaiEco.sourceMeta"), { sets: src.items.length, done: doneQ, total: qs.length })}
            done={doneQ === qs.length}
            current={isCurrentSrc}
            open={srcIsOpen}
            onToggle={() => setSrcOpen((o) => ({ ...o, [src.key]: !srcIsOpen }))}
            testId={`choukai-practice-source-${si + 1}`}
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
              data-testid={`choukai-practice-set-${g.index}`}
            >
              <span className={`mcl-status${done ? " is-done" : ""}`}>
                {done ? (
                  <CircleCheck className="size-3" />
                ) : (
                  <ChevronRight className="size-3" />
                )}
              </span>
              <div>
                <b>{t(k("choukaiEco.setN"), { n: g.index })}</b>
                <small>{t(k("choukaiEco.questionsInSet"), { n: g.items.length })}</small>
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
                data-testid={`choukai-practice-q-${x.position}`}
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
        data-testid="choukai-practice-empty"
        role="status"
      >
        <span className="ck-empty-icon" aria-hidden>
          <Headphones className="size-8" />
        </span>
        <div>
          <b>
            {sess?.error === "failed"
              ? t("lst.loadFailed")
              : t(k("choukaiEco.classEmptyTitle"), { level: lvl })}
          </b>
          <p>
            {sess?.error === "failed"
              ? t("reading.errorBody")
              : t("choukaiEco.emptyLevel", { level: lvl })}
          </p>
          {isJft && sess?.error !== "failed" && (
            <p data-testid="choukai-practice-jft-empty">{t(k("choukaiEco.jftEmpty"))}</p>
          )}
          <div className="mcl-actions">
            <Link href="/practice/choukai" className="mcl-outline-btn">
              <BookOpenText className="size-4" aria-hidden />{" "}
              {t(k("choukaiEco.backHub"))}
            </Link>
            {isJft && (
              <Link href="/course/jft/choukai" className="mcl-outline-btn">
                <BookOpenText className="size-4" aria-hidden />{" "}
                {t(k("choukaiEco.openJft"))}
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
        data-testid="choukai-practice-next"
      >
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );

  const done = !!item?.answer?.selected_option_id;
  const transcript = (item?.transcript_ja || item?.passage_ja || "").trim();
  const classTab =
    !session || !item ? (
      empty
    ) : (
      <div className="dk-practice">
        <div className="dk-practice__main">
          <div className="dk-practice__head">
            <h3>
              {t("choukaiEco.setN", { n: group?.index ?? 1 })}{" "}
              <span className="dk-tag">{isJft ? "JFT-Basic" : lvl}</span>
            </h3>
            {nav}
          </div>
          <div className="ck-instruction">
            <span className="gr-sec__icon" aria-hidden>
              <ClipboardList className="size-4" />
            </span>
            <div>
              <b>{t("choukaiEco.instruction")}</b>
              <p lang="ja">{item.prompt_ja || t("choukaiEco.practiceInstruction")}</p>
            </div>
            <button
              type="button"
              className={`gr-tool${showScript && done ? " is-on" : ""}`}
              aria-pressed={showScript && done}
              disabled={!done || !transcript}
              onClick={() => setShowScript((v) => !v)}
              title={done ? undefined : t("choukaiEco.scriptAfter")}
              data-testid="choukai-practice-script-toggle"
            >
              <ScrollText className="size-4" aria-hidden /> {t("choukaiEco.transcript")}
            </button>
          </div>
          {item.audio_asset_id ? (
            <PracticeAudio
              key={`${item.question_id}-${item.audio_asset_id}`}
              assetId={item.audio_asset_id}
              startMs={item.audio_start_ms ?? null}
              endMs={item.audio_end_ms ?? null}
              label={t("dokkai.questionN", { n: item.position })}
            />
          ) : (
            <p className="mcl-note" role="status" data-testid="choukai-practice-noaudio">
              {t("choukaiEco.noAudio")}
            </p>
          )}
          <QuestionBlock item={item} busy={busy} onAnswer={(id) => void answer(id)} numbered />
          {answerError && (
            <p className="mcl-note" role="alert">
              {answerError}
            </p>
          )}
          {done && showScript && transcript && (
            <section className="ck-transcript" data-testid="choukai-practice-script">
              <h4>
                <ScrollText className="size-4" aria-hidden /> {t("choukaiEco.transcriptTitle")}
              </h4>
              <p className="ck-script" lang="ja">
                {transcript}
              </p>
            </section>
          )}
          {!done && <p className="mcl-note">{t("choukaiEco.scriptAfter")}</p>}
          {done && item.position < total && (
            <div className="mcl-actions">
              <button type="button" className="dk-btn" onClick={() => go(item.position + 1)}>
                {t("dokkai.nextQuestion")} <ChevronRight className="size-4" aria-hidden />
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
          <h3>{t("choukaiEco.setN", { n: group?.index ?? 1 })}</h3>
          {nav}
        </div>
        {!done && <p className="mcl-note">{t("choukaiEco.slideBefore")}</p>}
        <SlideReader
          text={[done ? transcript : "", item.stem_ja, ...[...item.options].sort((x, y) => x.position - y.position).map((o) => o.text_ja)]
            .filter((x) => x && x.trim())
            .join("\n")}
          questionId={item.question_id}
          explain={done}
        />
      </div>
    );

  const practiceTab = (
    <div className="dk-summary" data-testid="choukai-practice-summary">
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
                <small>{t(k("choukaiEco.statSets"))}</small>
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
              data-testid="choukai-practice-restart"
            >
              <RotateCcw className="size-4" aria-hidden />{" "}
              {t(k("dokkai.restart"))}
            </button>
            <Link
              href={examSetupHref("class", { level, category: "listening" })}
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

  const { history, average, historyError } = useClassHistory(level ? "listening" : null, level);
  const dashboard: ClassDashboardData = {
    level: lvl || null,
    jlpt: !isJft,
    module: group ? t(k("choukaiEco.setN"), { n: group.index }) : null,
    meeting: item ? t(k("classDash.questionN"), { n: item.position }) : null,
    moduleCount: loading
      ? null
      : { done: group?.items.filter((x) => x.answer?.selected_option_id).length ?? 0, total: group?.items.length ?? 0, unit: "question" },
    summary: loading ? null : { done: answered, total, unit: "question" },
    history,
    historyError,
    average,
    planKinds: ["listening"],
  };

  return (
    <ClassShell
      dashboard={dashboard}
      explain={item ? { keys: [`question:${item.question_id}`], locked: !item.answer } : null}
      backFallback="/practice/choukai"
      crumbs={[
        { label: "Course", href: "/course" },
        { label: "Choukai (聴解)", href: "/practice/choukai" },
        { label: "Choukai Practice" },
        { label: `Class ${lvl}` },
      ]}
      eyebrow={isJft ? "MANABI CHOUKAI · JFT-BASIC" : `MANABI CHOUKAI · JLPT ${lvl}`}
      title={`${t(k("choukaiEco.practiceClassTitle"))} ${isJft ? "– JFT" : lvl ? `– JLPT ${lvl}` : ""}`}
      titleJa="聴解"
      subtitle={
        <>
          {t(k("choukaiEco.practiceSub"))}
          {group && (
            <>
              <span className="mcl-sep">|</span>
              {t(k("choukaiEco.setN"), { n: group.index })}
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
      addMaterialHref={addMaterialHref({ program: "jlpt", course: "choukai", cls: level ? `n${level}` : "n5" })}
      collectModule="practice"
    />
  );
}

