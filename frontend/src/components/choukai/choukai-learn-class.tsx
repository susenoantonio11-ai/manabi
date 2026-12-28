"use client";

/**
 * Kelas Daily Conversation Class (/practice/choukai/learning/class), docs/116. Dua macam pelajaran di atas ClassShell standar:
 * - ?talk=store|clinic|… = percakapan buatan MANABI (choukai-master-data.ts) dengan papan Percakapan Interaktif di Smartboard.
 *   Dibuka juga bila belum ada paket yang dipublikasikan. Catatannya di perangkat siswa (choukai-log.ts).
 * - ?material=ID&q=QID = paket listening dari Content Studio, isinya dijelaskan di bawah.
 * Tab Latihan (?drill=) sama untuk keduanya: hanya tentang percakapan atau paket yang sedang dibuka (docs/128).
 *
 * Kelas ini sama seperti kelas Dokkai dan Grammar:
 * Back, breadcrumb, progres, Roadmap Kelas per SUMBER (satu paket listening = satu entri, isinya Mondai -> soal),
 * tab Class/Slide/Materi/Latihan, alat Peserta/Chat (hanya saat diklik)/Materi/Tugas, Tambah Materi hanya admin,
 * Favorit lewat CollectZone.
 *
 * Data nyata: paket yang dipublish (GET /choukai/catalog), isi Learning Mode (GET /choukai/exams/{id}/learning: klip
 * per soal dari audio asli, segmen transkrip Whisper, topik, kunci, pembahasan), jawaban/posisi tersimpan di sesi
 * Learning Mode (/choukai/attempts). Audio diputar langsung dari file asli (range request lewat /api/media).
 * Kontrol: transkrip dan furigana ON/OFF terpisah, terjemahan di bawah tiap baris (bahasa pilihan learner),
 * Audio Reader (TTS browser), kecepatan 0.5x sampai 2x, ulangi klip. Tanpa transkrip = status jujur, tidak dikarang.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import {
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  ClipboardList,
  FileText,
  Headphones,
  Languages,
  LayoutList,
  PlayCircle,
  RotateCcw,
  ScrollText,
  Settings2,
  Square,
  Timer,
  Volume2,
} from "lucide-react";
import type { VirtualBoard, VirtualLesson } from "@/components/class/class-lesson";
import { useClassHistory, useRoomStart, useWatchable, type ClassDashboardData } from "@/components/class/class-dashboard";
import { RowLock, useGuest } from "@/components/class/guest-lessons";
import { TabTools } from "@/components/class/class-tabs";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { RowScore } from "@/components/class/material-practice/practice-sheet";
import { useMaterialScores } from "@/components/class/material-practice/practice-store";
import type { RunItem } from "@/components/class/material-practice/practice-run";
import { RoadmapSource } from "@/components/class/roadmap-source";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { TRANSLATE_LANGS } from "@/lib/translate-langs";
import { useAuth } from "@/components/auth/auth-provider";
import { ApiError, api } from "@/lib/api";
import { fill } from "@/components/course/jlpt-text";
import { SenseiLessonStrip } from "@/components/lesson/sensei-lesson-strip";
import { DAILY_CONVERSATION_CLASS, MANABI_SENSEI } from "@/lib/brand-assets";
import {
  attemptSummarySchema,
  CHOUKAI_ADMIN,
  choiceText,
  clock,
  kanjiNumber,
  learningViewSchema,
  OPTION_LABELS,
  questionLabel,
  type AttemptSummary,
  type LearningQuestion,
  type LearningView,
} from "@/lib/choukai-schemas";
import { choukaiTalkKey } from "@/lib/explainers";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { choukaiRoomHref } from "@/lib/practice-links";
import { addMaterialHref } from "@/lib/material-destinations";
import { readSentences, speechSupported } from "@/lib/speech";
import { readerSchema, type ReaderOut } from "@/lib/study-schemas";
import { ClipPlayerBar } from "./clip-player-bar";
import { categoryOf, isPractical } from "@/lib/choukai-categories";
import { COURSE_LABEL_JLPT, PROGRAM_CRUMB, PROGRAMS_HREF } from "@/lib/course-labels";
import { choukaiLearnClass, readChoukaiView, saveChoukaiView, DEFAULT_VIEW, minutesOf, useChoukaiCatalog, type ChoukaiView } from "./choukai-eco-data";
import { ChoukaiDrills, packageMaterial, talkMaterial } from "./choukai-drills";
import { PlayError, PlayTalk, SlowButton, TalkLines } from "./choukai-exercises";
import { ChoukaiLiveBoard } from "./choukai-live-board";
import { nextTalk, PASSES, useListenLog } from "./choukai-log";
import { isTalk, TALK_IDS, TALKS, type TalkId } from "./choukai-master-data";
import { CHOUKAI_MASTER_TEXT } from "./choukai-master-text";
import { useVoicePlayer } from "./choukai-play";
import { SaveIndicator } from "./save-indicator";
import { useChoukaiAttempt } from "./use-choukai-attempt";
import { useClipPlayer } from "./use-clip-player";

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
const SLIDE_PREF = "manabi.slide.reader";
const DEFAULT_PROMPT = "音声を聞いて、正しいものを選んでください。";

export function ChoukaiLearnClass() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { guest } = useGuest();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const T = CHOUKAI_MASTER_TEXT[locale];
  const [examItem, setExamItem] = useState<RunItem | null>(null);
  const scoreOf = useMaterialScores("listening");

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

  const catalog = useChoukaiCatalog();
  const asked = params.get("material");
  const talkParam = params.get("talk");
  // Tanpa ?material= kelas membuka percakapan MANABI, yang punya papan interaktif. Paket dibuka dari daftarnya masing-masing.
  const talkMode = isTalk(talkParam) || !asked;
  const { log, save: saveLog } = useListenLog(user?.id ?? null);
  // Percakapan tanpa ?talk= dikunci, supaya tidak berganti sendiri saat catatannya selesai.
  const [pinned, setPinned] = useState<TalkId | null>(null);
  if (!pinned && log) setPinned(nextTalk(log) ?? "store");
  const talk = TALKS[isTalk(talkParam) ? talkParam : (TALK_IDS.find((id) => `${TALKS[id].level}` === params.get("level")) ?? pinned ?? "store")];
  const passes = log?.[talk.id]?.passes ?? [];
  const pickTalk = (id: TalkId) => setParam({ talk: id, material: null, q: null, drill: null });
  const inLevel = params.get("level") ? TALK_IDS.filter((id) => TALKS[id].level === talk.level) : TALK_IDS;
  useRoomStart({
    lessons: log && inLevel.map((id) => ({ key: choukaiTalkKey(id), params: { talk: id }, open: (log[id]?.passes.length ?? 0) < PASSES })),
    at: inLevel.indexOf(talk.id),
    fixed: isTalk(talkParam),
    watchable: useWatchable("lesson"),
    // Tautan ke satu paket mendengar membuka soalnya, bukan percakapan
    to: talkMode ? null : "class",
  });
  const heard = TALK_IDS.filter((id) => (log?.[id]?.passes.length ?? 0) >= PASSES).length;

  const materialId = talkMode ? null : (asked);
  const meta = catalog?.items.find((x) => x.id === materialId) ?? null;
  const practical = meta ? isPractical(meta) : true;
  const areaItems = (catalog?.items ?? []).filter((m) => isPractical(m) === practical);

  const [view, setView] = useState<{ id: string; data: LearningView | null; error: string | null } | null>(null);
  useEffect(() => {
    if (!materialId || guest) return;
    let alive = true;
    api(`/choukai/exams/${materialId}/learning`, learningViewSchema)
      .then((data) => alive && setView({ id: materialId, data, error: null }))
      .catch((e) => alive && setView({ id: materialId, data: null, error: e instanceof ApiError ? e.message : t("choukai.loadFailed") }));
    return () => {
      alive = false;
    };
  }, [materialId, guest, t]);
  const data = view?.id === materialId ? view.data : null;
  const loadError = view?.id === materialId ? view.error : null;

  const session = useChoukaiAttempt(materialId ?? "", "learning", !!data);
  const questions = useMemo(() => data?.questions ?? [], [data]);
  const qParam = params.get("q");
  const found = questions.findIndex((x) => x.id === (qParam ?? session.currentId));
  const index = found < 0 ? 0 : found;
  const q: LearningQuestion | undefined = questions[index];
  const goTo = (i: number) => {
    const next = questions[Math.max(0, Math.min(i, questions.length - 1))];
    if (!next) return;
    session.moveTo(next.id);
    setParam({ q: next.id, tab: "class", talk: null, material: materialId });
  };

  // Preferensi tampilan (transkrip, furigana, terjemahan) + bahasa terjemahan bersama alat Slide.
  const [pref, setPref] = useState<ChoukaiView>(DEFAULT_VIEW);
  const [tLang, setTLang] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preferensi dibaca setelah hydration
    setPref(readChoukaiView());
    try {
      const raw = window.localStorage.getItem(SLIDE_PREF);
      if (raw) setTLang(JSON.parse(raw).tLang ?? null);
    } catch {
      /* abaikan */
    }
  }, []);
  const togglePref = (key: keyof ChoukaiView) =>
    setPref((p) => {
      const next = { ...p, [key]: !p[key] };
      saveChoukaiView(next);
      return next;
    });
  const lang = tLang && TRANSLATE_LANGS.some((x) => x.code === tLang) ? tLang : locale === "en" ? "en" : "id";
  const pickLang = (code: string) => {
    setTLang(code);
    try {
      const raw = window.localStorage.getItem(SLIDE_PREF);
      window.localStorage.setItem(SLIDE_PREF, JSON.stringify({ ...(raw ? JSON.parse(raw) : {}), tLang: code }));
    } catch {
      /* abaikan */
    }
  };

  // Audio: satu file asli, klip per soal.
  const audioRef = useRef<HTMLAudioElement>(null);
  const [loop, setLoop] = useState(false);
  const clip = useMemo(() => (q && q.audio_start != null && q.audio_end != null ? { start: q.audio_start, end: q.audio_end } : null), [q]);
  const loopRef = useRef(loop);
  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);
  const playerRef = useRef<ReturnType<typeof useClipPlayer> | null>(null);
  const onClipEnd = useCallback(() => {
    if (loopRef.current) window.setTimeout(() => void playerRef.current?.play(true), 400);
  }, []);
  const player = useClipPlayer(audioRef, clip, onClipEnd);
  useEffect(() => {
    playerRef.current = player;
  });
  useEffect(() => {
    const el = audioRef.current;
    if (el && clip) {
      el.pause();
      el.currentTime = clip.start;
    }
  }, [clip]);

  const segments = useMemo(() => q?.segments ?? [], [q]);
  const lines = useMemo(() => segments.map((s) => s.text.replace(/\s*\n\s*/g, " ").trim()), [segments]);
  const transcriptText = lines.join("\n");
  const activeSeg = segments.findIndex((s, i) => player.time >= s.start_time && (i === segments.length - 1 || player.time < segments[i + 1].start_time));
  const activeLine = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (player.playing) activeLine.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeSeg, player.playing]);

  // Furigana (tanpa AI) dan terjemahan (AI, di-cache) per baris transkrip: baris = paragraf POST /study/reader.
  const [reader, setReader] = useState<{ key: string; data: ReaderOut | null } | null>(null);
  const readerKey = `${lang}|${transcriptText}`;
  useEffect(() => {
    if (!transcriptText || !pref.furigana) return;
    let alive = true;
    api("/study/reader", readerSchema, { method: "POST", body: { text: transcriptText, lang } })
      .then((d) => alive && setReader({ key: readerKey, data: d }))
      .catch(() => alive && setReader({ key: readerKey, data: null }));
    return () => {
      alive = false;
    };
  }, [transcriptText, pref.furigana, lang, readerKey]);
  const [tr, setTr] = useState<{ key: string; data: ReaderOut | null; error: string | null } | null>(null);
  useEffect(() => {
    if (!transcriptText || !pref.translate || tr?.key === readerKey) return;
    let alive = true;
    api("/study/reader", readerSchema, { method: "POST", body: { text: transcriptText, lang, translate: true } })
      .then((d) => alive && setTr({ key: readerKey, data: d, error: null }))
      .catch(
        (e) =>
          alive &&
          setTr({
            key: readerKey,
            data: null,
            error: e instanceof ApiError && e.code === "ai_not_configured" ? t("slideReader.aiOff") : t("slideReader.failed"),
          }),
      );
    return () => {
      alive = false;
    };
  }, [transcriptText, pref.translate, lang, readerKey, tr?.key, t]);
  const byPara = (out: ReaderOut | null | undefined) => {
    const m = new Map<number, ReaderOut["sentences"]>();
    for (const s of out?.sentences ?? []) m.set(s.para, [...(m.get(s.para) ?? []), s]);
    return m;
  };
  const furiganaRows = byPara(reader?.key === readerKey ? reader.data : null);
  const translationRows = byPara(tr?.key === readerKey ? tr.data : null);
  const trError = tr?.key === readerKey ? tr.error : null;

  // Audio Reader (TTS browser): membacakan transkrip baris demi baris. Audio asli tetap sumber utama.
  const [ttsOn, setTtsOn] = useState(-1);
  const [ttsSupport, setTtsSupport] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dukungan Web Speech hanya bisa dicek di browser
    setTtsSupport(speechSupported());
  }, []);
  useEffect(() => {
    if (ttsSupport) window.speechSynthesis.cancel();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- soal berganti: hentikan pembacaan
    setTtsOn(-1);
  }, [q?.id, ttsSupport]);
  const toggleTts = () => {
    if (ttsOn >= 0) {
      window.speechSynthesis.cancel();
      setTtsOn(-1);
      return;
    }
    if (!lines.length) return;
    player.pause();
    readSentences(lines, { gender: "female", rate: 1, onIndex: setTtsOn });
    setTtsOn(0);
  };

  const answers = session.answers;
  const choice = q ? answers[q.id] : undefined;
  const revealed = choice != null;
  const answered = questions.filter((x) => answers[x.id] != null).length;
  const correct = questions.filter((x) => x.correct_option != null && answers[x.id] === x.correct_option).length;
  const total = questions.length;
  const lvl = meta?.jlpt_level ? `N${meta.jlpt_level}` : "";

  // Roadmap: satu entri per paket (sumber); paket aktif berisi Mondai -> soal.
  const [srcOpen, setSrcOpen] = useState<Record<string, boolean>>({});
  const [mondaiOpen, setMondaiOpen] = useState<Record<number, boolean>>({});
  // Isi roadmap mengikuti level yang terbuka di panel kategori. Paket tanpa level selalu tampil.
  const areaLevel = talkMode ? talk.level : (meta?.jlpt_level ?? null);
  const sameLevel = areaItems.filter((m) => !areaLevel || !m.jlpt_level || m.jlpt_level === areaLevel);
  const levelTalks = TALK_IDS.filter((id) => !areaLevel || TALKS[id].level === areaLevel);
  const levelHeard = levelTalks.filter((id) => (log?.[id]?.passes.length ?? 0) >= PASSES).length;
  const pickLevel = (l: number) => {
    const at = TALK_IDS.filter((id) => TALKS[id].level === l);
    const next = at.find((id) => (log?.[id]?.passes.length ?? 0) < PASSES) ?? at[0];
    const pack = areaItems.find((m) => m.jlpt_level === l);
    if (next) pickTalk(next);
    else if (pack) router.push(choukaiLearnClass(pack.id));
  };
  const talksOpen = srcOpen.talks ?? talkMode;
  const roadmap = (
    <div data-testid="choukai-learn-roadmap">
      <div className="mcl-foundation">
        <strong>{DAILY_CONVERSATION_CLASS}</strong>
        <span>{talkMode ? `N${talk.level} · ${T.talk[talk.id].place}` : [lvl, meta?.title ?? data?.title ?? "…"].filter(Boolean).join(" · ")}</span>
      </div>
      <RoadmapSource
        title={T.talks}
        meta={fill(T.talksDone, { a: levelHeard, n: levelTalks.length })}
        done={levelHeard === levelTalks.length}
        current={talkMode}
        open={talksOpen}
        onToggle={() => setSrcOpen((o) => ({ ...o, talks: !talksOpen }))}
        testId="choukai-source-talks"
      >
        {levelTalks.map((id) => {
          const on = talkMode && id === talk.id;
          const n = log?.[id]?.passes.length ?? 0;
          return (
            <button key={id} type="button" className={`mcl-lesson-row${on ? " is-active" : ""}`} aria-current={on ? "step" : undefined} onClick={() => pickTalk(id)} data-testid={`choukai-row-${id}`}>
              {n >= PASSES ? <CircleCheck className="size-4" aria-hidden /> : on ? <PlayCircle className="size-4" aria-hidden /> : <span className="mcl-dot" aria-hidden />}
              <span>
                <b>
                  N{TALKS[id].level} · {T.talk[id].place}
                </b>
                <small>{fill(T.passesOf, { a: Math.min(n, PASSES), n: PASSES })}</small>
              </span>
              <RowScore score={scoreOf(talkMaterial(id))} />
              <RowLock lesson={choukaiTalkKey(id)} />
            </button>
          );
        })}
      </RoadmapSource>
      {sameLevel.map((m, si) => {
        const current = m.id === materialId;
        const open = srcOpen[m.id] ?? current;
        return (
          <RoadmapSource
            key={m.id}
            title={m.title}
            meta={
              current && total
                ? t("choukaiEco.learnSourceMeta", { mondai: data?.sections.length ?? m.mondai_count, done: answered, total })
                : t("choukaiEco.sourceMetaShort", { mondai: m.mondai_count, total: m.question_count })
            }
            done={current && total > 0 && answered === total}
            current={current}
            open={open}
            onToggle={() => setSrcOpen((o) => ({ ...o, [m.id]: !open }))}
            testId={`choukai-source-${si + 1}`}
          >
            {!current ? (
              <Link href={choukaiLearnClass(m.id)} className="mcl-lesson-row" data-testid="choukai-open-source">
                <PlayCircle className="size-4" aria-hidden />
                <span>
                  <b>{t("choukaiEco.openThis")}</b>
                  <small>{minutesOf(m.total_duration) ? t("lst.minutes", { n: minutesOf(m.total_duration)! }) : ""}</small>
                </span>
                <RowScore score={scoreOf(packageMaterial(m.id))} />
              </Link>
            ) : (
              (data?.sections ?? []).map((s) => {
                const qs = questions.filter((x) => x.mondai_number === s.mondai_number);
                const isCur = q?.mondai_number === s.mondai_number;
                const mOpen = mondaiOpen[s.mondai_number] ?? isCur;
                const done = qs.length > 0 && qs.every((x) => answers[x.id] != null);
                return (
                  <div key={s.mondai_number}>
                    <button
                      type="button"
                      className={`mcl-module mcl-group-toggle is-nested${isCur ? " is-current" : ""}`}
                      aria-expanded={mOpen}
                      onClick={() => setMondaiOpen((o) => ({ ...o, [s.mondai_number]: !mOpen }))}
                      data-testid={`choukai-mondai-${s.mondai_number}`}
                    >
                      <span className={`mcl-status${done ? " is-done" : ""}`}>{done ? <CircleCheck className="size-3" /> : <ChevronRight className="size-3" />}</span>
                      <div>
                        <b>
                          Mondai {s.mondai_number} <span lang="ja">問題{kanjiNumber(s.mondai_number)}</span>
                        </b>
                        <small>{t("lst.questions", { n: qs.length })}</small>
                      </div>
                      <ChevronRight className="mcl-chev size-4" aria-hidden />
                    </button>
                    {mOpen &&
                      qs.map((x) => {
                        const on = x.id === q?.id;
                        const a = answers[x.id];
                        return (
                          <button
                            key={x.id}
                            type="button"
                            className={`mcl-lesson-row${on ? " is-active" : ""}`}
                            onClick={() => goTo(questions.indexOf(x))}
                            aria-current={on ? "step" : undefined}
                            data-testid="choukai-learn-q"
                          >
                            {a != null ? (
                              x.correct_option != null && a !== x.correct_option ? (
                                <CircleX className="size-4" aria-hidden />
                              ) : (
                                <CircleCheck className="size-4" aria-hidden />
                              )
                            ) : on ? (
                              <PlayCircle className="size-4" aria-hidden />
                            ) : (
                              <span className="mcl-dot" aria-hidden />
                            )}
                            <span>
                              <b lang="ja">{questionLabel(x)}</b>
                              <small>{x.audio_start != null && x.audio_end != null ? `${clock(x.audio_start)}–${clock(x.audio_end)}` : t("choukai.clipMissing")}</small>
                            </span>
                          </button>
                        );
                      })}
                  </div>
                );
              })
            )}
          </RoadmapSource>
        );
      })}
    </div>
  );

  const materialsList = (
    <div className="mcl-drawer-stack" data-testid="choukai-learn-materials">
      {!catalog ? (
        <div className="dk-skeleton h-16" />
      ) : areaItems.length === 0 ? (
        <p className="mcl-note">{t("lst.emptyBody")}</p>
      ) : (
        <ul className="mcl-materials">
          {areaItems.map((m) => (
            <li key={m.id}>
              <Link href={choukaiLearnClass(m.id)}>
                <FileText className="size-4" aria-hidden />
                <span>
                  {m.jlpt_level ? `N${m.jlpt_level} · ` : ""}
                  {m.title}
                </span>
                <small>{t("lst.questions", { n: m.question_count })}</small>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mcl-actions">
        <Link href={choukaiRoomHref({})} className="mcl-outline-btn">
          <Headphones className="size-4" aria-hidden /> {DAILY_CONVERSATION_CLASS}
        </Link>
        {user?.role === "admin" && (
          <Link href={CHOUKAI_ADMIN} className="mcl-outline-btn">
            <Settings2 className="size-4" aria-hidden /> {t("lst.manage")}
          </Link>
        )}
      </div>
    </div>
  );

  const talkContext = `${DAILY_CONVERSATION_CLASS} N${talk.level}, percakapan「${talk.ja}」buatan MANABI: ${talk.lines.join(" ")}`;
  const chatContext = talkMode
    ? talkContext
    : q
      ? `Choukai Learning ${lvl} · ${data?.title ?? ""} · Mondai ${q.mondai_number} ${questionLabel(q)}` +
        (q.question_text ? ` · 質問: ${q.question_text}` : "") +
        (transcriptText ? ` · Transkrip audio: ${transcriptText.slice(0, 1200)}` : "")
      : `Choukai Learning ${lvl}`;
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
      icon: (
        // eslint-disable-next-line @next/next/no-img-element -- aset resmi MANABI Sensei dari /public
        <img src={MANABI_SENSEI.icon} alt="" className="mcl-sensei" width={34} height={34} />
      ),
      content: (
        <SenseiChat
          key={talkMode ? talk.id : (q?.id ?? "none")}
          questionId={examItem?.id}
          context={chatContext}
          suggestions={[t("choukaiEco.ask1"), t("choukaiEco.ask2"), t("choukaiEco.ask3"), t("choukaiEco.ask4")]}
        />
      ),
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

  const empty =
    catalog && !meta && areaItems.length === 0 ? (
      <div className="dk-class-empty" role="status" data-testid="choukai-learn-empty">
        <span className="ck-empty-icon" aria-hidden>
          <Headphones className="size-8" />
        </span>
        <div>
          <b>{t("lst.emptyTitle")}</b>
          <p>{t("lst.emptyBody")}</p>
          <div className="mcl-actions">
            <Link href={PROGRAMS_HREF} className="mcl-outline-btn">
              <BookOpenText className="size-4" aria-hidden /> {PROGRAM_CRUMB.label}
            </Link>
          </div>
        </div>
      </div>
    ) : loadError || session.error ? (
      <p className="mcl-note" role="alert">
        {loadError ?? session.error?.message}
      </p>
    ) : (
      <div className="grid gap-3" aria-busy="true">
        <div className="dk-skeleton h-10" />
        <div className="dk-skeleton h-48" />
        <div className="dk-skeleton h-24" />
      </div>
    );

  const nav = q && (
    <div className="dk-qnav">
      <button type="button" className="dk-icon-btn" disabled={index <= 0} onClick={() => goTo(index - 1)} aria-label={t("dokkai.prev")}>
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <span>{t("dokkai.questionOf", { n: index + 1, total })}</span>
      <button type="button" className="dk-icon-btn" disabled={index >= total - 1} onClick={() => goTo(index + 1)} aria-label={t("dokkai.next")} data-testid="choukai-learn-next">
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );

  const transcriptLine = (i: number) => {
    const fr = furiganaRows.get(i);
    if (pref.furigana && fr?.length)
      return fr.map((s, j) => (
        <span key={j}>
          {s.tokens.map((tk, x) =>
            tk.r && tk.r !== tk.s ? (
              <ruby key={x}>
                {tk.s}
                <rp>(</rp>
                <rt>{tk.r}</rt>
                <rp>)</rp>
              </ruby>
            ) : (
              <span key={x}>{tk.s}</span>
            ),
          )}
        </span>
      ));
    return lines[i];
  };

  const toolbar = (
    <div className="ck-controls" role="toolbar" aria-label={t("choukaiEco.controls")}>
      <button type="button" className={`gr-tool${pref.transcript ? " is-on" : ""}`} aria-pressed={pref.transcript} onClick={() => togglePref("transcript")} data-testid="choukai-toggle-transcript">
        <ScrollText className="size-4" aria-hidden /> {t("choukaiEco.transcript")}
      </button>
      <button type="button" className={`gr-tool${pref.furigana ? " is-on" : ""}`} aria-pressed={pref.furigana} onClick={() => togglePref("furigana")} data-testid="choukai-toggle-furigana">
        <span lang="ja">あ</span> {t("choukaiEco.furigana")}
      </button>
      <button type="button" className={`gr-tool${pref.translate ? " is-on" : ""}`} aria-pressed={pref.translate} onClick={() => togglePref("translate")} data-testid="choukai-toggle-translate">
        <Languages className="size-4" aria-hidden /> {t("choukaiEco.translate")}
      </button>
      <select className="ck-select" value={lang} onChange={(e) => pickLang(e.target.value)} aria-label={t("choukaiEco.translateLang")} data-testid="choukai-lang">
        {TRANSLATE_LANGS.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
      {ttsSupport && (
        <button type="button" className={`gr-tool${ttsOn >= 0 ? " is-on" : ""}`} aria-pressed={ttsOn >= 0} onClick={toggleTts} disabled={!lines.length} data-testid="choukai-tts">
          {ttsOn >= 0 ? <Square className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />} {t("choukaiEco.tts")}
        </button>
      )}
    </div>
  );

  const classTab =
    !q || !data ? (
      empty
    ) : (
      <div className="ck-learn" data-testid="choukai-learn-lesson">
        <div className="dk-practice__head">
          <h3>
            Mondai {q.mondai_number} <span lang="ja">問題{kanjiNumber(q.mondai_number)}</span> <span className="dk-tag">{lvl || "JLPT"}</span>
          </h3>
          <TabTools>{nav}</TabTools>
        </div>
        <SaveIndicator state={session.saveState} />
        <div className="ck-instruction">
          <span className="gr-sec__icon" aria-hidden>
            <ClipboardList className="size-4" />
          </span>
          <div>
            <b>{t("choukaiEco.instruction")}</b>
            <p lang="ja">{q.instruction || DEFAULT_PROMPT}</p>
          </div>
        </div>
        {clip ? (
          <ClipPlayerBar
            audioRef={audioRef}
            mediaId={data.media_id}
            label={`Mondai ${q.mondai_number} · ${questionLabel(q)} · ${clock(clip.start)}–${clock(clip.end)}`}
            player={player}
            rateOptions={RATES}
            loop={loop}
            onToggleLoop={() => setLoop((v) => !v)}
          />
        ) : (
          <p className="mcl-note" role="status">
            {t("choukai.clipMissing")}
          </p>
        )}
        {toolbar}

        <section className="dk-question" aria-labelledby="ckq">
          <p id="ckq" className="dk-question__stem">
            <span className="dk-qbadge" lang="ja">
              {questionLabel(q)}
            </span>
            <span lang="ja">{q.question_text || t("choukaiEco.listenAndChoose")}</span>
          </p>
          <div className="dk-options" role="radiogroup" aria-labelledby="ckq">
            {Array.from({ length: q.option_count }, (_, x) => x + 1).map((opt) => {
              const chosen = choice === opt;
              const right = revealed && q.correct_option === opt;
              const wrong = revealed && chosen && q.correct_option != null && q.correct_option !== opt;
              return (
                <button
                  key={opt}
                  type="button"
                  role="radio"
                  aria-checked={chosen}
                  className={`dk-option${chosen ? " is-chosen" : ""}${right ? " is-right" : ""}${wrong ? " is-wrong" : ""}`}
                  onClick={() => session.choose(q.id, opt)}
                  data-testid="choukai-option"
                >
                  <span className="dk-option__radio" aria-hidden />
                  <b>{OPTION_LABELS[opt - 1]}.</b>
                  <span lang="ja">{choiceText(q.options, opt)}</span>
                  {right && <CircleCheck className="ml-auto size-4" aria-hidden />}
                  {wrong && <CircleX className="ml-auto size-4" aria-hidden />}
                </button>
              );
            })}
          </div>
          {revealed && (
            <div className="dk-feedback" role="status" data-testid="choukai-feedback">
              <b>
                {q.correct_option == null ? t("choukai.noKey") : choice === q.correct_option ? t("dokkai.correct") : `${t("dokkai.wrong")} ${t("choukai.correctAnswer", { opt: OPTION_LABELS[q.correct_option - 1] })}`}
              </b>
              {q.explanation ? <p>{q.explanation}</p> : <p>{t("choukai.noExplanation")}</p>}
            </div>
          )}
        </section>

        {pref.transcript ? (
          <section className="ck-transcript" aria-labelledby="ck-tr-title" data-testid="choukai-transcript">
            <h4 id="ck-tr-title">
              <ScrollText className="size-4" aria-hidden /> {t("choukaiEco.transcriptTitle")}
            </h4>
            {segments.length === 0 ? (
              <p className="mcl-note">{t("choukai.noTranscript")}</p>
            ) : (
              <ol>
                {segments.map((s, i) => (
                  <li key={`${s.start_time}-${i}`}>
                    <button
                      type="button"
                      ref={i === activeSeg ? activeLine : undefined}
                      className={`ck-cue${i === activeSeg ? " is-on" : ""}${ttsOn === i ? " is-reading" : ""}`}
                      onClick={() => {
                        player.seek(Math.max(s.start_time, q.audio_start ?? 0));
                        void player.play();
                      }}
                      data-testid="choukai-cue"
                    >
                      <span className="ck-cue__time">{clock(Math.max(0, s.start_time - (q.audio_start ?? 0)))}</span>
                      <span className="ck-cue__ja" lang="ja">
                        {transcriptLine(i)}
                      </span>
                    </button>
                    {pref.translate && translationRows.get(i)?.length ? (
                      <p className="ck-cue__tr" lang={lang} data-collect-ignore>
                        {translationRows
                          .get(i)!
                          .map((x) => x.translation)
                          .filter(Boolean)
                          .join(" ")}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
            {pref.translate && trError && <p className="mcl-note">{trError}</p>}
            {pref.translate && !tr && segments.length > 0 && <p className="mcl-note">{t("choukaiEco.translating")}</p>}
          </section>
        ) : (
          <p className="mcl-note" data-testid="choukai-transcript-hidden">
            {t("choukaiEco.transcriptHidden")}
          </p>
        )}

        {q.topics.length > 0 && (
          <ul className="gr-chips" aria-label={t("choukai.tabTopics")}>
            {q.topics.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
      </div>
    );

  const slideTab =
    !q || !data ? (
      empty
    ) : (
      <div className="dk-slide">
        <div className="dk-practice__head">
          <h3>
            Mondai {q.mondai_number} · <span lang="ja">{questionLabel(q)}</span>
          </h3>
          <TabTools>{nav}</TabTools>
        </div>
        {transcriptText || q.question_text ? <SlideReader text={[transcriptText, q.question_text].filter(Boolean).join("\n")} /> : <p className="mcl-note">{t("choukai.noTranscript")}</p>}
      </div>
    );

  const packageSummary = !data ? (
    empty
  ) : (
    <div className="dk-summary" data-testid="choukai-learn-summary">
      <div className="mcl-stats">
        <article>
          <span>
            <ClipboardList className="size-5" aria-hidden />
          </span>
          <div>
            <small>{t("dokkai.statTotal")}</small>
            <b>{total}</b>
          </div>
        </article>
        <article>
          <span>
            <PlayCircle className="size-5" aria-hidden />
          </span>
          <div>
            <small>{t("dokkai.statAnswered")}</small>
            <b>{answered}</b>
          </div>
        </article>
        <article>
          <span>
            <CircleCheck className="size-5" aria-hidden />
          </span>
          <div>
            <small>{t("dokkai.statCorrect")}</small>
            <b>{correct}</b>
          </div>
        </article>
        <article>
          <span>
            <Timer className="size-5" aria-hidden />
          </span>
          <div>
            <small>{t("choukaiEco.statExams")}</small>
            <b>{meta?.exam_attempts ?? 0}</b>
          </div>
        </article>
      </div>
      <div className="mcl-actions">
        <button
          type="button"
          className="dk-btn"
          onClick={() => {
            const open = questions.findIndex((x) => answers[x.id] == null);
            goTo(open < 0 ? 0 : open);
          }}
        >
          {t("dokkai.continue")} <ChevronRight className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          className="mcl-outline-btn"
          onClick={() => {
            void session.start(true);
            setParam({ q: null, tab: "class" });
          }}
          data-testid="choukai-learn-restart"
        >
          <RotateCcw className="size-4" aria-hidden /> {t("dokkai.restart")}
        </button>
        <Link href={`/practice/choukai/${materialId}/exam`} className="mcl-outline-btn" data-testid="choukai-learn-exam">
          <Timer className="size-4" aria-hidden /> Exam Mode
        </Link>
      </div>
      <p className="mcl-note">{t("lst.examDesc")}</p>
    </div>
  );

  const level = talkMode ? talk.level : (meta?.jlpt_level ?? 4);
  const board: VirtualBoard | null = talkMode ? { heading: talk.ja, reading: null, meaning: T.talk[talk.id].place, examples: talk.lines.map((ja, i) => ({ ja, tr: T.talk[talk.id].lines[i] ?? "" })) } : null;
  const addHref = addMaterialHref({ program: "jlpt", course: "choukai", cls: `n${talkMode ? talk.level : (meta?.jlpt_level ?? 5)}` });
  const practiceTab = (
    <div data-testid="choukai-practice">
      {!talkMode && !materialId ? null : (
        <ChoukaiDrills
          talk={talkMode ? talk : null}
          pack={talkMode ? null : { id: materialId!, title: meta?.title ?? data?.title ?? "", questions: questions.map((x) => x.id), summary: packageSummary }}
          level={level}
          board={board}
          mode={params.get("drill")}
          source={params.get("source")}
          onParams={setParam}
          onItem={setExamItem}
          addHref={user?.role === "admin" ? addHref : null}
        />
      )}
    </div>
  );
  const tabs = talkMode
    ? [
        { id: "class", label: "Class", content: <TalkLesson key={talk.id} id={talk.id} onRoom={() => setParam({ talk: talk.id, room: null, tab: "board" })} /> },
        {
          id: "slide",
          label: "Slide",
          content: (
            <div className="dk-slide">
              <SlideReader key={talk.id} text={talk.lines.join("\n")} />
            </div>
          ),
        },
        { id: "material", label: t("classShell.materials"), content: materialsList },
        { id: "practice", label: t("intro.practiceTab"), content: practiceTab },
      ]
    : [
        { id: "class", label: "Class", content: classTab },
        { id: "slide", label: "Slide", content: slideTab },
        { id: "material", label: t("classShell.materials"), content: materialsList },
        { id: "practice", label: t("intro.practiceTab"), content: practiceTab },
      ];

  const { history, average, historyError } = useClassHistory(talkMode ? "listening" : null, talk.level);
  const attempts = useExamAttempts(params.get("tab") === "notes" ? materialId : null);
  const inMondai = q ? questions.filter((x) => x.mondai_number === q.mondai_number) : [];
  const noData = !!loadError || (!!catalog && !materialId);
  const extra = () => <SenseiLessonStrip program="jlpt" kinds={["listening", "conversation"]} />;
  const dashboard: ClassDashboardData = talkMode
    ? {
        course: "choukai",
        level: `N${talk.level}`,
        jlpt: true,
        module: T.talks,
        next: { n: TALK_IDS.indexOf(talk.id) + 1, ja: talk.ja, goal: T.talk[talk.id].place },
        steps: "聞く 答える 読む まねる",
        lessons: TALK_IDS.map((id, i) => ({ id, n: i + 1, ja: TALKS[id].ja, href: `${pathname}?view=class&tab=board&talk=${id}`, done: (log?.[id]?.passes.length ?? 0) >= PASSES, now: id === talk.id })),
        moduleCount: log && { done: heard, total: TALK_IDS.length, unit: "meeting" },
        history,
        historyError,
        average,
        enterParams: { talk: talk.id },
        extra,
      }
    : {
        course: "choukai",
        level: lvl || null,
        jlpt: true,
        module: q ? `Mondai ${q.mondai_number}` : null,
        next: q ? { n: null, ja: `問題${kanjiNumber(q.mondai_number)} ${questionLabel(q)}`, goal: meta?.title ?? data?.title ?? "" } : data || noData ? null : undefined,
        lessons: inMondai.map((x, i) => ({ id: x.id, n: i + 1, ja: questionLabel(x), href: `${pathname}?view=class&tab=class&material=${materialId}&q=${x.id}`, done: answers[x.id] != null, now: x.id === q?.id })),
        minutes: meta?.total_duration ? minutesOf(meta.total_duration) : null,
        moduleCount: data || noData ? { done: inMondai.filter((x) => answers[x.id] != null).length, total: inMondai.length, unit: "question" } : null,
        history: noData
          ? []
          : (attempts?.items.map((a) => ({
              id: a.id,
              title: `${a.mode === "exam" ? "Exam Mode" : "Choukai Learning"} (${a.answered}/${a.total_questions})`,
              done: true,
              at: a.submitted_at,
              minutes: null,
              score: a.accuracy == null ? null : Math.round(a.accuracy * 100),
              href: a.mode === "exam" ? `/practice/choukai/${a.exam_id}/exam` : `${pathname}?view=class&material=${a.exam_id}`,
            })) ?? null),
        historyError: attempts?.error,
        enterParams: materialId ? { material: materialId } : undefined,
        extra,
      };

  const virtualLesson: VirtualLesson | null = talkMode
    ? log && {
        title: `N${talk.level} · ${T.talk[talk.id].place}`,
        board,
        objectives: T.goals.map((x) => fill(x, { p: T.talk[talk.id].place })),
        context: talkContext,
        explainPrompt: fill(T.explainPrompt, { l: talk.level }),
        live: {
          label: T.board,
          node: <ChoukaiLiveBoard key={talk.id} talk={talk} passes={passes} passesOf={(id) => log[id]?.passes.length ?? 0} onSave={(p) => saveLog(talk.id, p)} onPick={pickTalk} />,
        },
      }
    : data && { title: meta?.title ?? data.title, board: null, objectives: [], context: chatContext };

  return (
    <ClassShell
      dashboard={dashboard}
      virtualLesson={virtualLesson}
      // Pembahasan soal ujian hanya ikut dicari setelah soalnya dijawab (docs/60)
      explain={
        examItem?.answered
          ? { keys: [`question:${examItem.id}`, ...(talkMode ? [choukaiTalkKey(talk.id)] : [])] }
          : talkMode
            ? { keys: [choukaiTalkKey(talk.id)] }
            : guest
              ? { keys: [`choukai:${materialId}`] }
              : q
                ? { keys: [`choukai:${q.id}`], locked: session.answers[q.id] == null }
                : null
      }
      backFallback={PROGRAMS_HREF}
      crumbs={
        talkMode
          ? [PROGRAM_CRUMB, { label: DAILY_CONVERSATION_CLASS }, { label: `N${talk.level} · ${T.talk[talk.id].place}` }]
          : practical
            ? [
                PROGRAM_CRUMB,
                { label: DAILY_CONVERSATION_CLASS },
                { label: meta?.title ?? data?.title ?? "…" },
              ]
            : [PROGRAM_CRUMB, { label: COURSE_LABEL_JLPT, href: "/course/jlpt" }, { label: meta?.title ?? data?.title ?? "…" }]
      }
      eyebrow={`MANABI CHOUKAI · ${talkMode ? `N${talk.level}` : practical ? (meta ? (categoryOf(meta)?.name ?? "LISTENING").toUpperCase() : "LISTENING") : lvl ? `JLPT ${lvl}` : "LISTENING"}`}
      title={talkMode ? `${DAILY_CONVERSATION_CLASS} – ${T.talk[talk.id].place}` : (meta?.title ?? data?.title ?? t("choukaiEco.learnTitle"))}
      titleJa={talkMode ? "聴解" : (meta?.title ?? data?.title ?? "").includes("聴解") ? undefined : "聴解"}
      subtitle={
        talkMode ? (
          fill(T.levelGuess, { l: talk.level })
        ) : (
          <>
            {meta?.source_label ?? t("choukaiEco.learnTitle")}
            {meta?.total_duration ? (
              <>
                <span className="mcl-sep">|</span>
                {t("lst.minutes", { n: minutesOf(meta.total_duration)! })}
              </>
            ) : null}
            {q && (
              <>
                <span className="mcl-sep">|</span>
                Mondai {q.mondai_number} · <span lang="ja">{questionLabel(q)}</span>
              </>
            )}
          </>
        )
      }
      roadmap={roadmap}
      levels={{ current: areaLevel, available: [...TALK_IDS.map((id) => TALKS[id].level), ...areaItems.flatMap((m) => m.jlpt_level ?? [])], onPick: pickLevel, testId: "choukai-level" }}
      tabs={tabs}
      onTab={(id) => setParam({ tab: id, room: null })}
      tools={tools}
      canAddMaterial={user?.role === "admin"}
      addMaterialHref={addHref}
      collectModule="practice"
    />
  );
}

/** Tab Class untuk percakapan MANABI: dengar dulu, teks dan artinya dibuka sendiri oleh siswa. */
function TalkLesson({ id, onRoom }: { id: TalkId; onRoom: () => void }) {
  const { locale } = useI18n();
  const T = CHOUKAI_MASTER_TEXT[locale];
  const player = useVoicePlayer();
  const [text, setText] = useState(false);
  const talk = TALKS[id];
  return (
    <div className="cm-ex" data-testid="choukai-talk-lesson">
      <h3>
        {T.talk[id].place} <span className="dk-tag">N{talk.level}</span>
      </h3>
      <p>{T.listenAsk}</p>
      <div className="cm-row">
        <PlayTalk T={T} player={player} talk={talk} />
        <SlowButton T={T} player={player} />
        <button type="button" className="cm-btn" aria-pressed={text} onClick={() => setText(!text)} data-testid="choukai-talk-text">
          {text ? T.textOff : T.textOn}
        </button>
      </div>
      <TalkLines T={T} player={player} talk={talk} translations={T.talk[id].lines} text={text} />
      <PlayError T={T} player={player} />
      <div className="cm-row">
        <button type="button" className="cm-btn is-main" onClick={onRoom} data-testid="choukai-talk-room">
          {T.toBoard}
        </button>
      </div>
    </div>
  );
}

/** Sesi Learning/Exam Mode paket ini yang sudah selesai, untuk Riwayat Belajar di dashboard. null = memuat. */
function useExamAttempts(examId: string | null) {
  const [state, setState] = useState<{ id: string; items: AttemptSummary[]; error: boolean } | null>(null);
  useEffect(() => {
    if (!examId) return;
    let alive = true;
    api(`/choukai/exams/${examId}/attempts`, z.array(attemptSummarySchema))
      .then((items) => alive && setState({ id: examId, items, error: false }))
      .catch(() => alive && setState({ id: examId, items: [], error: true }));
    return () => {
      alive = false;
    };
  }, [examId]);
  return state?.id === examId ? state : null;
}
