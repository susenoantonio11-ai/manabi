"use client";

/**
 * Kelas Grammar Master Class (/grammar/learn?level=N&point=ID&tab=…&drill=…&room=board|practice, docs/113). Mockup 02_Grammar_Learning_Class diseragamkan
 * dengan ClassShell standar (sama seperti Dokkai): Back, breadcrumb, progres, Roadmap Kelas hide/unhide (scroll di
 * dalam kartu, modul bisa dibuka/tutup), tab Class/Slide/Materi/Latihan, alat Peserta/Chat/Materi/Tugas, Tambah Materi
 * hanya admin, Favorit lewat CollectZone, Chat マナビ先生 hanya saat ikon Chat diklik.
 * Tab "Pembahasan" di mockup tidak dibuat terpisah: pembahasan muncul setelah menjawab di tab Latihan (format kelas tetap).
 *
 * Data nyata: pola Grammar Library per level (modul = kategori pola), detail pola (arti, rumus, penjelasan, nuansa,
 * contoh, pola mirip, kesalahan umum, tips), status belajar learner (PUT /grammar/{id}/state), latihan = Soal JLPT
 * dan JFT (Learning Materials), Kuis bentuk, Drill pola (soal Question Bank yang terhubung ke pola, POST
 * /practice/sessions filters.grammar_id), dan Flashcard.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleDot,
  FileUp,
  GitCompareArrows,
  Languages,
  ListTree,
  MessageSquareText,
  LayoutList,
  PlayCircle,
  RotateCcw,
  Star,
  Volume2,
} from "lucide-react";
import { useClassHistory, useClassView, type ClassDashboardData } from "@/components/class/class-dashboard";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import type { VirtualLesson } from "@/components/class/ai-virtual-room";
import { MaterialExamDrill } from "@/components/class/material-exam-drill";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { useAuth } from "@/components/auth/auth-provider";
import { FuriganaText } from "@/components/questions/japanese-text";
import { QuestionBlock } from "@/components/reading/question-block";
import { PROGRAM_CRUMB } from "@/lib/course-labels";
import { ApiError, api } from "@/lib/api";
import { GRAMMAR_MASTER_CLASS, MANABI_SENSEI } from "@/lib/brand-assets";
import { grammarStateSchema, STATUS_LABEL, type GrammarDetail, type GrammarItem, type GrammarStatus } from "@/lib/grammar-schemas";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { addMaterialHref } from "@/lib/material-destinations";
import { sessionSchema, type PracticeSession } from "@/lib/practice-schemas";
import { speakJa } from "@/lib/speech";
import {
  emitGrammarChanged,
  FURIGANA_KEY,
  groupByCategory,
  isUnderstood,
  readGrammarLevel,
  saveGrammarLevel,
  useGrammarDetail,
  useGrammarPoints,
  type GrammarLevel,
} from "./grammar-eco-data";
import { FormQuiz, PatternCards } from "./grammar-drills";
import { GRAMMAR_MASTER_TEXT } from "./grammar-master-text";
import { GrammarPatternCenter } from "./grammar-pattern-center";

const k = (key: string) => key as I18nKey;
/** Jenis latihan di tab Latihan (docs/113). */
const DRILLS = ["exam", "form", "pattern", "flashcard"] as const;
const LEVELS = [5, 4, 3, 2, 1] as const;
const STATUSES: GrammarStatus[] = ["new", "learning", "familiar", "mastered"];

export function GrammarLearnClass() {
  const { t, locale } = useI18n();
  const T = GRAMMAR_MASTER_TEXT[locale];
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const wantsRoom = params.get("room");
  const tab = params.get("tab") ?? (wantsRoom === "practice" ? "practice" : "class");
  /** Soal JLPT dan JFT yang sedang dibuka di tab Latihan, untuk Chat dan video pembahasannya. */
  const [examItem, setExamItem] = useState<{ id: string; answered: boolean } | null>(null);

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

  // Level: ?level, lalu level tersimpan, lalu N5.
  const urlLevel = Number(params.get("level"));
  const [saved, setSaved] = useState<GrammarLevel | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- level tersimpan dibaca setelah hydration
    setSaved(readGrammarLevel(false));
  }, []);
  const level = urlLevel >= 1 && urlLevel <= 5 ? urlLevel : saved || 5;
  const lvl = `N${level}`;

  // Tautan ke satu pola tanpa ?level (tautan lama, Analitik): level diambil dari data pola itu.
  const pointId = params.get("point");
  const lookup = pointId && !params.get("level") ? pointId : null;
  const { detail: linked } = useGrammarDetail(lookup);
  const linkedLevel = linked?.data?.jlpt_level ?? null;
  const linkedFailed = !!linked?.error;
  useEffect(() => {
    if (linkedLevel) setParam({ level: String(linkedLevel) });
    else if (linkedFailed) setParam({ point: null });
  }, [linkedLevel, linkedFailed, setParam]);

  // Selama level tautan belum diketahui, daftar belum dimuat supaya pola lain tidak ikut tercatat dipelajari.
  const points = useGrammarPoints(lookup ? null : `level=${level}`);
  const items = useMemo(() => points?.items ?? [], [points]);
  const groups = useMemo(() => groupByCategory(items), [items]);
  const ordered = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const current: GrammarItem | null =
    ordered.find((g) => g.id === pointId) ?? ordered.find((g) => !isUnderstood(g)) ?? ordered[0] ?? null;
  const idx = current ? ordered.indexOf(current) : -1;
  const group = groups.find((g) => g.items.some((x) => x.id === current?.id)) ?? null;
  const { detail, patch } = useGrammarDetail(current?.id ?? null);
  const d = detail?.data ?? null;

  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [showTr, setShowTr] = useState(true);
  /** Audio Reader (TTS) bawaan browser: membaca semua contoh kalimat berurutan, gratis, tanpa server. */
  const [speaking, setSpeaking] = useState<number | null>(null);
  const stopAll = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(null);
  }, []);
  const readAll = (lines: string[]) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !lines.length) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("ja"));
    lines.forEach((line, i) => {
      const u = new SpeechSynthesisUtterance(line);
      u.lang = "ja-JP";
      if (voice) u.voice = voice;
      u.onstart = () => setSpeaking(i);
      u.onend = () => i === lines.length - 1 && setSpeaking(null);
      u.onerror = () => setSpeaking(null);
      synth.speak(u);
    });
    setSpeaking(0);
  };
  useEffect(() => stopAll, [current?.id, stopAll]);
  const [furigana, setFurigana] = useState(true);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preferensi furigana dibaca setelah hydration
      setFurigana(window.localStorage.getItem(FURIGANA_KEY) !== "0");
    } catch {
      /* localStorage diblokir */
    }
  }, []);
  const toggleFurigana = () => {
    setFurigana((v) => {
      try {
        window.localStorage.setItem(FURIGANA_KEY, v ? "0" : "1");
      } catch {
        /* localStorage diblokir */
      }
      return !v;
    });
  };

  // Membuka pola = sedang dipelajari: catat waktu belajar (Riwayat Belajar) dan ubah "Baru" menjadi "Sedang dipelajari".
  const { view } = useClassView();
  const marked = useRef<string | null>(null);
  useEffect(() => {
    // Dashboard kelas hanya menampilkan ringkasan: pola baru tercatat dipelajari setelah kelasnya dibuka.
    if (!d || view !== "class" || marked.current === d.id) return;
    marked.current = d.id;
    const body = d.state.status === "new" ? { status: "learning", studied: true } : { studied: true };
    api(`/grammar/${d.id}/state`, grammarStateSchema, { method: "PUT", body })
      .then((st) => {
        patch({ ...d, state: st });
        if (body.status) emitGrammarChanged();
      })
      .catch(() => {
        /* tidak fatal: status tetap seperti sebelumnya */
      });
  }, [d, patch, view]);

  const [stateMsg, setStateMsg] = useState<string | null>(null);
  async function saveState(body: { status?: GrammarStatus; favorite?: boolean }) {
    if (!d) return;
    setStateMsg(null);
    try {
      const st = await api(`/grammar/${d.id}/state`, grammarStateSchema, { method: "PUT", body: { ...body, studied: true } });
      patch({ ...d, state: st });
      emitGrammarChanged();
      setStateMsg(t(k("grammarEco.statusSaved")));
    } catch {
      setStateMsg(t(k("grammarEco.statusFailed")));
    }
  }

  const pickLevel = (l: number) => {
    saveGrammarLevel(l as GrammarLevel);
    setParam({ level: String(l), point: null, exam: null });
  };
  const go = (g: GrammarItem | undefined) => g && setParam({ point: g.id });
  const meaning = (g: { meaning_id: string; meaning_en: string | null }) => (locale === "id" ? g.meaning_id : g.meaning_en || g.meaning_id);
  const explanation = d ? (locale === "id" ? d.explanation_id : d.explanation_en) || d.explanation_id || d.explanation_en : null;
  const understood = items.filter(isUnderstood).length;
  const groupLabel = (g: { index: number; name: string }) => g.name || t(k("grammarEco.otherModule"));

  const roadmap = (
    <div data-testid="grammar-roadmap">
      <div className="mcl-foundation">
        <strong>{t(k("grammarEco.programTitle"), { level: lvl })}</strong>
        <span>{GRAMMAR_MASTER_CLASS}</span>
        <div className="gr-classprog" data-testid="grammar-class-progress">
          <span>
            {t(k("grammarEco.classProgress"))} <b>{items.length ? Math.round((understood / items.length) * 100) : 0}%</b>
          </span>
          <span className="dk-meter dk-meter--sm" aria-hidden>
            <i style={{ width: `${items.length ? Math.round((understood / items.length) * 100) : 0}%` }} />
          </span>
        </div>
        <div className="dk-roadmap-levels" role="radiogroup" aria-label={t(k("grammarEco.pickLevel"))}>
          {LEVELS.map((l) => (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={level === l}
              className={`dk-level is-sm${level === l ? " is-on" : ""}`}
              onClick={() => pickLevel(l)}
              data-testid={`grammar-level-${l}`}
            >
              N{l}
            </button>
          ))}
          <Link href="/course/jft/grammar" className="dk-level is-sm" data-testid="grammar-level-jft" title={t(k("grammarEco.jftNote"))}>
            JFT
          </Link>
        </div>
      </div>
      {groups.map((g) => {
        const done = g.items.every(isUnderstood);
        const isCur = g === group;
        const open = expanded[g.index] ?? isCur;
        return (
          <div key={g.index}>
            <button
              type="button"
              className={`mcl-module mcl-group-toggle${isCur ? " is-current" : ""}`}
              aria-expanded={open}
              onClick={() => setExpanded((e) => ({ ...e, [g.index]: !open }))}
              data-testid={`grammar-group-${g.index}`}
            >
              <span className={`mcl-status${done ? " is-done" : ""}`}>
                {done ? <CircleCheck className="size-3" /> : <ChevronRight className="size-3" />}
              </span>
              <div>
                <b>
                  {t(k("grammarEco.moduleN"), { n: String(g.index).padStart(2, "0") })}: {groupLabel(g)}
                </b>
                <small>{t(k("grammarEco.patternsN"), { n: g.items.length })}</small>
              </div>
              <ChevronRight className="mcl-chev size-4" aria-hidden />
            </button>
            {open &&
              g.items.map((x) => {
                const active = x.id === current?.id;
                return (
                  <button
                    key={x.id}
                    type="button"
                    className={`mcl-lesson-row${active ? " is-active" : ""}`}
                    onClick={() => setParam({ point: x.id, tab: "class" })}
                    aria-current={active ? "step" : undefined}
                    data-testid="grammar-point-row"
                  >
                    {isUnderstood(x) ? (
                      <CircleCheck className="size-4" aria-hidden />
                    ) : active ? (
                      <PlayCircle className="size-4" aria-hidden />
                    ) : x.state.status === "learning" ? (
                      <CircleDot className="size-4" aria-hidden />
                    ) : (
                      <span className="mcl-dot" aria-hidden />
                    )}
                    <span>
                      <b>{t(k("grammarEco.meetingN"), { n: g.items.indexOf(x) + 1 })}</b>
                      <small>
                        <span lang="ja">{x.pattern}</span> · {meaning(x).slice(0, 24)}
                      </small>
                    </span>
                  </button>
                );
              })}
          </div>
        );
      })}
    </div>
  );

  const loadingView = (
    <div className="grid gap-3" aria-busy="true">
      <div className="dk-skeleton h-10" />
      <div className="dk-skeleton h-48" />
      <div className="dk-skeleton h-24" />
    </div>
  );
  const emptyView = (
    <div className="dk-class-empty" role="status" data-testid="grammar-learn-empty">
      <div>
        <b>{points?.error ? t("reading.errorTitle") : t(k("grammarEco.levelEmpty"), { level: lvl })}</b>
        {points?.error && <p>{t(k("grammarEco.loadFailed"))}</p>}
        <div className="mcl-actions">
          <Link href="/grammar" className="mcl-outline-btn">
            <BookOpenText className="size-4" aria-hidden /> {t(k("grammarEco.backHub"))}
          </Link>
        </div>
      </div>
    </div>
  );
  const notReady = !points ? loadingView : !current ? emptyView : !d ? (detail?.error ? emptyView : loadingView) : null;

  const nav = (
    <div className="dk-qnav">
      <button type="button" className="dk-icon-btn" disabled={idx <= 0} onClick={() => go(ordered[idx - 1])} aria-label={t(k("dokkai.prev"))}>
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <span>{t(k("grammarEco.patternOf"), { n: idx + 1, total: ordered.length })}</span>
      <button
        type="button"
        className="dk-icon-btn"
        disabled={idx >= ordered.length - 1}
        onClick={() => go(ordered[idx + 1])}
        aria-label={t(k("dokkai.next"))}
        data-testid="grammar-next-point"
      >
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );

  const field = (label: string, value: string | null | undefined, ja = false) =>
    value ? (
      <div className="gr-field">
        <h4>{label}</h4>
        <p lang={ja ? "ja" : undefined}>{value}</p>
      </div>
    ) : null;

  const tr = (ex: { id: string; en: string }) => (locale === "id" ? ex.id || ex.en : ex.en || ex.id);
  const target = d ? d.pattern.replace(/^[～〜~]+/, "").split(/[／/（(・]/)[0].trim() || null : null;
  const sec = (icon: ReactNode, title: string, id?: string) => (
    <h3 className="gr-sec" id={id}>
      <span className="gr-sec__icon" aria-hidden>
        {icon}
      </span>
      {title}
    </h3>
  );

  const classTab =
    notReady ??
    (d && (
      <div className="gr-lesson" data-testid="grammar-lesson">
        <div className="dk-practice__head">
          <h3>
            {t(k("grammarEco.meetingN"), { n: (group?.items.indexOf(current!) ?? 0) + 1 })} ·{" "}
            {groupLabel(group ?? { index: 1, name: "" })} <span className="dk-tag">{lvl}</span>
          </h3>
          {nav}
        </div>

        <section className="gr-pattern">
          <div className="gr-pattern__main">
            <span className="gr-pill">
              <BookOpenText className="size-3.5" aria-hidden /> {t(k("grammarEco.patternTag"))}
            </span>
            <h2 lang="ja" data-testid="grammar-pattern">
              {d.pattern}
              {d.romaji && <span className="gr-pattern__romaji"> ({d.romaji})</span>}
            </h2>
            <p className="gr-pattern__meaning" data-testid="grammar-meaning">
              {meaning(d)}
            </p>
            {explanation && <p className="gr-pattern__explain">{explanation}</p>}
            <div className="gr-pattern__actions">
              <button type="button" className="mcl-outline-btn" onClick={() => speakJa(d.reading || d.pattern)}>
                <Volume2 className="size-4" aria-hidden /> {t(k("grammarEco.listen"))}
              </button>
              <button
                type="button"
                className={`mcl-outline-btn${d.state.favorite ? " is-on" : ""}`}
                aria-pressed={d.state.favorite}
                onClick={() => void saveState({ favorite: !d.state.favorite })}
                data-testid="grammar-favorite"
              >
                <Star className="size-4" aria-hidden /> {t(k(d.state.favorite ? "grammarEco.favorited" : "grammarEco.favorite"))}
              </button>
            </div>
          </div>
          <aside className="gr-info" aria-label={t(k("grammarEco.info"))}>
            <h4>{t(k("grammarEco.info"))}</h4>
            <dl>
              <div>
                <dt>{t(k("grammarEco.levelLabel"))}</dt>
                <dd>{lvl}</dd>
              </div>
              {d.category && (
                <div>
                  <dt>{t(k("grammarEco.categoryLabel"))}</dt>
                  <dd>{d.category}</dd>
                </div>
              )}
              {d.formality && (
                <div>
                  <dt>{t(k("grammarEco.formality"))}</dt>
                  <dd>{d.formality}</dd>
                </div>
              )}
              <div>
                <dt>{t(k("grammarEco.status"))}</dt>
                <dd>{STATUS_LABEL[d.state.status]}</dd>
              </div>
            </dl>
          </aside>
        </section>

        <section aria-labelledby="gr-formula-title">
          {sec(<ListTree className="size-4" />, t(k("grammarEco.formation")), "gr-formula-title")}
          <div className="gr-formula">
            <div className="gr-formula__box">
              <p lang="ja" data-testid="grammar-formation">
                {d.formation || "—"}
              </p>
              {d.connections && (
                <p className="gr-formula__conn">
                  <b>{t(k("grammarEco.connections"))}:</b> <span lang="ja">{d.connections}</span>
                </p>
              )}
            </div>
            <dl className="gr-formula__side">
              <div>
                <dt>{t(k("grammarEco.meaning"))}:</dt>
                <dd>{meaning(d)}</dd>
              </div>
              {d.category && (
                <div>
                  <dt>{t(k("grammarEco.kind"))}:</dt>
                  <dd>{d.category}</dd>
                </div>
              )}
            </dl>
          </div>
        </section>

        <section className="gr-examples" aria-labelledby="gr-ex-title">
          {sec(<MessageSquareText className="size-4" />, t(k("grammarEco.examples")), "gr-ex-title")}
          {d.examples.length === 0 ? (
            <p className="mcl-note">{t(k("grammarEco.noExamples"))}</p>
          ) : (
            <ol>
              {d.examples.map((ex, i) => (
                <li key={i} className={`gr-example${speaking === i ? " is-speaking" : ""}`} data-testid="grammar-example">
                  <Volume2 className="gr-example__icon size-4" aria-hidden />
                  <div>
                    {furigana && ex.tokens.length ? (
                      <FuriganaText tokens={ex.tokens} target={target} overlap className="gr-example__ja" />
                    ) : (
                      <p lang="ja" className="gr-example__ja">
                        {ex.ja}
                      </p>
                    )}
                    {showTr && tr(ex) && (
                      <p className="gr-example__tr" data-collect-ignore>
                        {tr(ex)}
                      </p>
                    )}
                  </div>
                  <button type="button" className="gr-play" onClick={() => speakJa(ex.ja)} aria-label={t(k("grammarEco.listen"))}>
                    <PlayCircle className="size-5" aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>

        <div className="gr-fields">
          {field(t(k("grammarEco.nuance")), d.nuance)}
          {field(t(k("grammarEco.usage")), d.usage_notes)}
        </div>

        {d.similar.length > 0 && (
          <section>
            {sec(<GitCompareArrows className="size-4" />, t(k("grammarEco.similar")))}
            <ul className="gr-similar">
              {d.similar.map((x) => (
                <li key={x.pattern}>
                  <b lang="ja">{x.pattern}</b>
                  <span>{x.difference_id}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="gr-fields">
          {field(t(k("grammarEco.mistakes")), d.common_mistakes)}
          {field(t(k("grammarEco.examTips")), d.exam_tips)}
        </div>
        {d.related.length > 0 && (
          <section className="gr-field">
            <h4>{t(k("grammarEco.related"))}</h4>
            <ul className="gr-chips">
              {d.related.map((r) => (
                <li key={`${r.pattern}-${r.relation_type}`}>
                  {r.id && r.jlpt_level ? (
                    <Link href={`/grammar/learn?level=${r.jlpt_level}&point=${r.id}`} lang="ja">
                      {r.pattern} · N{r.jlpt_level}
                    </Link>
                  ) : (
                    <span lang="ja">{r.pattern}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="gr-status" aria-label={t(k("grammarEco.status"))}>
          <h4>{t(k("grammarEco.status"))}</h4>
          <div className="dk-roadmap-levels" role="radiogroup" aria-label={t(k("grammarEco.status"))}>
            {STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                role="radio"
                aria-checked={d.state.status === st}
                className={`dk-level${d.state.status === st ? " is-on" : ""}`}
                onClick={() => void saveState({ status: st })}
                data-testid={`grammar-status-${st}`}
              >
                {STATUS_LABEL[st]}
              </button>
            ))}
          </div>
          {stateMsg && (
            <p className="dk-muted" role="status">
              {stateMsg}
            </p>
          )}
          <p className="dk-muted">{t(k("grammarEco.levelEstimate"))}</p>
          {d.sources.length > 0 && (
            <p className="dk-muted">
              {t(k("grammarEco.source"))}: {d.sources.map((x) => `${x.filename}${x.page ? ` p.${x.page}` : ""}`).join(", ")}
            </p>
          )}
        </section>

        <div className="gr-toolbar" role="toolbar" aria-label={t(k("grammarEco.toolbar"))} data-testid="grammar-toolbar">
          <button type="button" className={`gr-tool${furigana ? " is-on" : ""}`} aria-pressed={furigana} onClick={toggleFurigana} data-testid="grammar-furigana">
            <span lang="ja">あ</span> {t(k("grammarEco.furigana"))}
          </button>
          <button type="button" className={`gr-tool${showTr ? " is-on" : ""}`} aria-pressed={showTr} onClick={() => setShowTr((v) => !v)} data-testid="grammar-translation">
            <Languages className="size-4" aria-hidden /> {t(k("grammarEco.translationToggle"))}
          </button>
          <button
            type="button"
            className={`gr-tool${speaking !== null ? " is-on" : ""}`}
            aria-pressed={speaking !== null}
            onClick={() => (speaking !== null ? stopAll() : readAll(d.examples.map((e) => e.ja)))}
            disabled={!d.examples.length}
            data-testid="grammar-read-all"
          >
            <Volume2 className="size-4" aria-hidden /> {speaking !== null ? t(k("grammarEco.stop")) : t(k("grammarEco.readAll"))}
          </button>
          <span className="gr-toolbar__spacer" />
          {nav}
        </div>
        <div className="mcl-actions">
          <button type="button" className="mcl-outline-btn" onClick={() => setParam({ tab: "practice" })}>
            {t(k("grammarEco.drillTitle"))}
          </button>
          {idx < ordered.length - 1 && (
            <button type="button" className="dk-btn" onClick={() => go(ordered[idx + 1])}>
              {t(k("dokkai.next"))} <ChevronRight className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </div>
    ));

  const slideText = d ? [d.pattern, ...d.examples.map((e) => e.ja)].filter(Boolean).join("\n") : "";
  const slideTab =
    notReady ??
    (d && (
      <div className="dk-slide">
        <div className="dk-practice__head">
          <h3>
            {t(k("grammarEco.slideTitle"))} <span lang="ja">{d.pattern}</span>
          </h3>
          {nav}
        </div>
        {d.examples.length ? <SlideReader text={slideText} /> : <p className="mcl-note">{t(k("grammarEco.noExamples"))}</p>}
      </div>
    ));

  const materialsList = (
    <div className="mcl-drawer-stack" data-testid="grammar-materials">
      <b>{t(k("grammarEco.materialsTitle"))}</b>
      {!points ? (
        <div className="dk-skeleton h-16" />
      ) : items.length === 0 ? (
        <p className="mcl-note">{t(k("grammarEco.levelEmpty"), { level: lvl })}</p>
      ) : (
        <ul className="mcl-materials">
          {ordered.map((g) => (
            <li key={g.id}>
              <Link href={`/grammar/learn?level=${level}&point=${g.id}`}>
                <BookOpenText className="size-4" aria-hidden />
                <span lang="ja">{g.pattern}</span>
                <small>{STATUS_LABEL[g.state.status]}</small>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mcl-actions">
        {user?.role === "admin" && (
          <Link href="/grammar/import" className="mcl-outline-btn">
            <FileUp className="size-4" aria-hidden /> {t(k("grammarEco.manageLibrary"))}
          </Link>
        )}
      </div>
    </div>
  );

  // Pola tanpa soal terhubung langsung menawarkan Kuis bentuk, bukan halaman kosong.
  const drill = DRILLS.find((x) => x === params.get("drill")) ?? (d && !d.question_count ? "form" : "pattern");
  const inExam = drill === "exam" && (tab === "practice" || !!wantsRoom);
  const practiceTab = (
    <div className="kj-drill" data-testid="grammar-practice">
      <div className="gd-modes" role="group" aria-label={T.drillModes}>
        {DRILLS.map((x) => (
          <button key={x} type="button" aria-pressed={drill === x} onClick={() => setParam({ drill: x, exam: null, q: null, material: null, source: null })} data-testid={`grammar-drill-${x}`}>
            <b>{T.act[({ exam: "exam", form: "quiz", pattern: "drill", flashcard: "card" } as const)[x]]}</b>
            <span>{T.drills[x]}</span>
          </button>
        ))}
      </div>
      {drill === "exam" ? (
        <MaterialExamDrill
          category="grammar"
          // Level soal disimpan di ?exam= supaya pola yang sedang dipelajari tidak ikut pindah level.
          levelParam={params.get("exam") ?? params.get("level")}
          defaultLevel={level}
          materialId={params.get("material")}
          position={Number(params.get("q")) || null}
          onParams={({ level: l, ...rest }) => setParam({ ...rest, ...(l ? { exam: l } : {}) })}
          onItem={setExamItem}
          manage={user?.role === "admin"}
        />
      ) : drill === "form" ? (
        <FormQuiz />
      ) : drill === "flashcard" ? (
        <PatternCards level={level} source={params.get("source")} />
      ) : (
        (notReady ?? (d && <PatternDrill key={d.id} g={d} onExam={() => setParam({ drill: "exam" })} />))
      )}
    </div>
  );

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
      content: (
        <SenseiChat
          key={current?.id ?? "none"}
          questionId={inExam ? examItem?.id : undefined}
          context={d ? `Grammar JLPT ${lvl}: ${d.pattern} (${d.reading}), ${d.meaning_id}. Rumus: ${d.formation}` : `Grammar JLPT ${lvl}`}
          suggestions={[t(k("grammarEco.ask1")), t(k("grammarEco.ask2")), t(k("grammarEco.ask3")), t(k("grammarEco.ask4"))]}
        />
      ),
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

  // Smart Classroom: papan tulis dan Panel Pembelajaran dari pola aktif (data Grammar Library, tanpa contoh palsu).
  const virtualLesson: VirtualLesson | null = d
    ? {
        title: `Grammar ${lvl} – ${d.pattern}`,
        board: {
          heading: d.pattern,
          reading: d.reading && d.reading !== d.pattern ? d.reading : null,
          meaning: meaning(d),
          formation: d.formation || null,
          examples: d.examples.map((ex) => ({ ja: ex.ja, tokens: ex.tokens, tr: ex.en })),
        },
        objectives: [
          t(k("virtualClass.objMeaning"), { p: d.pattern }),
          ...(d.formation ? [t(k("virtualClass.objFormation"), { f: d.formation })] : []),
          ...(d.examples.length ? [t(k("virtualClass.objExamples"), { n: d.examples.length, p: d.pattern })] : []),
          ...(d.similar.length ? [t(k("virtualClass.objSimilar"), { p: d.pattern, q: d.similar[0].pattern })] : []),
        ],
        materials: [],
        practice: practiceTab,
        counts: {
          done: understood,
          learning: items.filter((x) => x.state.status === "learning").length,
          todo: items.filter((x) => x.state.status === "new").length,
        },
        context: `Grammar JLPT ${lvl}: ${d.pattern} (${d.reading}), ${d.meaning_id}. Rumus: ${d.formation}`,
      }
    : null;

  const tabs = [
    { id: "class", label: "Class", content: classTab },
    { id: "slide", label: "Slide", content: slideTab },
    { id: "material", label: t(k("classShell.materials")), content: materialsList },
    { id: "practice", label: t(k("intro.practiceTab")), content: practiceTab },
  ];

  // Riwayat = pola yang pernah dibuka (Grammar Library), nilai rata-rata = latihan grammar level ini yang selesai.
  const { average } = useClassHistory("grammar", level);
  const dashboard: ClassDashboardData = {
    level: lvl,
    jlpt: true,
    module: group ? `${t(k("grammarEco.moduleN"), { n: String(group.index).padStart(2, "0") })}: ${groupLabel(group)}` : null,
    meeting: group && current ? `${t(k("grammarEco.meetingN"), { n: group.items.indexOf(current) + 1 })}: ${current.pattern}` : null,
    moduleCount: points ? { done: group?.items.filter(isUnderstood).length ?? 0, total: group?.items.length ?? 0, unit: "meeting" } : null,
    summary: points ? { done: understood, total: items.length, unit: "meeting" } : null,
    history: points
      ? items
          .filter((g) => g.state.last_studied_at)
          .sort((a, b) => b.state.last_studied_at!.localeCompare(a.state.last_studied_at!))
          .map((g) => ({
            id: g.id,
            title: <span lang="ja">{g.pattern}</span>,
            done: isUnderstood(g),
            at: g.state.last_studied_at,
            minutes: null,
            score: null,
            href: `${pathname}?view=class&level=${level}&point=${g.id}`,
          }))
      : null,
    historyError: points?.error,
    average,
    planKinds: ["grammar"],
    enterParams: current ? { level: String(level), point: current.id } : undefined,
    extra: () => <GrammarPatternCenter level={level} onLevel={pickLevel} />,
  };

  return (
    <ClassShell
      dashboard={dashboard}
      // Pembahasan soal hanya ikut dicari setelah soalnya dijawab (docs/60), kalau belum ada tetap pembahasan polanya.
      explain={d ? { keys: [...(inExam && examItem?.answered ? [`question:${examItem.id}`] : []), `grammar:${d.id}`] } : null}
      room={virtualLesson && wantsRoom ? (wantsRoom === "practice" ? "practice" : "board") : null}
      onRoomClose={() => setParam({ room: null })}
      backFallback="/grammar"
      crumbs={[
        PROGRAM_CRUMB,
        { label: GRAMMAR_MASTER_CLASS, href: "/grammar" },
        { label: lvl },
      ]}
      eyebrow={`MANABI GRAMMAR · ${lvl}`}
      title={`${GRAMMAR_MASTER_CLASS} – JLPT ${lvl}`}
      titleJa="文法"
      subtitle={
        <>
          {group
            ? `${t(k("grammarEco.moduleN"), { n: String(group.index).padStart(2, "0") })}: ${groupLabel(group)}`
            : t(k("grammarEco.learnSub"))}
          {d && current && group && (
            <>
              <span className="mcl-sep">|</span>
              {t(k("grammarEco.meetingN"), { n: group.items.indexOf(current) + 1 })} – <span lang="ja">{d.pattern}</span>
            </>
          )}
        </>
      }
      progress={{ done: understood, total: items.length }}
      roadmap={roadmap}
      tabs={tabs}
      tab={tabs.some((x) => x.id === tab) ? tab : "class"}
      onTab={(id) => setParam({ tab: id, room: null })}
      tools={tools}
      canAddMaterial={user?.role === "admin"}
      addMaterialHref={addMaterialHref({ program: "jlpt", course: "grammar", cls: `n${level}` })}
      collectModule="other"
      virtualLesson={virtualLesson}
    />
  );
}

/** Latihan satu pola: soal Question Bank yang terhubung ke pola ini (mesin sesi latihan yang sudah ada). */
function PatternDrill({ g, onExam }: { g: GrammarDetail; onExam: () => void }) {
  const { t } = useI18n();
  const [session, setSession] = useState<PracticeSession | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "empty" | "failed">("idle");
  const [pos, setPos] = useState(1);
  const [busy, setBusy] = useState(false);

  async function start() {
    setState("busy");
    try {
      const s = await api("/practice/sessions", sessionSchema, {
        method: "POST",
        body: { mode: "learning", count: Math.min(Math.max(g.question_count, 1), 20), filters: { grammar_id: g.id } },
      });
      setSession(s);
      setPos(1);
      setState("idle");
    } catch (e) {
      setState(e instanceof ApiError && e.status === 422 ? "empty" : "failed");
    }
  }

  async function answer(optionId: string) {
    const item = session?.items.find((x) => x.position === pos);
    if (!session || !item || busy || item.answer) return;
    setBusy(true);
    try {
      setSession(
        await api(`/practice/sessions/${session.id}/answers`, sessionSchema, {
          method: "POST",
          body: { question_id: item.question_id, option_id: optionId },
        }),
      );
    } finally {
      setBusy(false);
    }
  }

  const goPractice = (
    <button type="button" className="mcl-outline-btn" onClick={onExam}>
      {t(k("grammarEco.goPractice"))} <ChevronRight className="size-4" aria-hidden />
    </button>
  );

  if (!session)
    return (
      <div className="dk-summary" data-testid="grammar-drill">
        <h3>
          {t(k("grammarEco.drillTitle"))} <span lang="ja">{g.pattern}</span>
        </h3>
        {g.question_count === 0 || state === "empty" ? (
          <p className="mcl-note" role="status">
            {t(k(state === "empty" ? "grammarEco.drillEmpty" : "grammarEco.drillNone"))}
          </p>
        ) : (
          <p className="dk-muted">{t(k("grammarEco.drillCount"), { n: g.question_count })}</p>
        )}
        {state === "failed" && (
          <p className="mcl-note" role="alert">
            {t("reading.errorBody")}
          </p>
        )}
        <div className="mcl-actions">
          {g.question_count > 0 && state !== "empty" && (
            <button type="button" className="dk-btn" disabled={state === "busy"} onClick={() => void start()} data-testid="grammar-drill-start">
              <PlayCircle className="size-4" aria-hidden /> {t(k("grammarEco.drillStart"))}
            </button>
          )}
          {goPractice}
        </div>
      </div>
    );

  const total = session.items.length;
  const item = session.items.find((x) => x.position === pos) ?? session.items[0];
  const answered = session.items.filter((x) => x.answer?.selected_option_id).length;
  const correct = session.items.filter((x) => x.answer?.is_correct).length;
  return (
    <div className="dk-practice" data-testid="grammar-drill">
      <div className="dk-practice__main">
        <div className="dk-practice__head">
          <h3>
            {t(k("grammarEco.drillTitle"))} <span lang="ja">{g.pattern}</span>
          </h3>
          <div className="dk-qnav">
            <button type="button" className="dk-icon-btn" disabled={pos <= 1} onClick={() => setPos(pos - 1)} aria-label={t(k("dokkai.prev"))}>
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <span>{t(k("dokkai.questionOf"), { n: item.position, total })}</span>
            <button type="button" className="dk-icon-btn" disabled={pos >= total} onClick={() => setPos(pos + 1)} aria-label={t(k("dokkai.next"))}>
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>
        {item.prompt_ja && (
          <p className="dk-instruction">
            <span lang="ja">{item.prompt_ja}</span>
          </p>
        )}
        <QuestionBlock item={item} busy={busy} onAnswer={(id) => void answer(id)} />
        {answered === total ? (
          <div className="mcl-actions">
            <p className="dk-muted" role="status">
              {t(k("grammarEco.drillDone"), { a: correct, n: total })}
            </p>
            <button type="button" className="mcl-outline-btn" onClick={() => setSession(null)}>
              <RotateCcw className="size-4" aria-hidden /> {t(k("grammarEco.drillAgain"))}
            </button>
            {goPractice}
          </div>
        ) : (
          item.answer?.selected_option_id &&
          pos < total && (
            <div className="mcl-actions">
              <button type="button" className="dk-btn" onClick={() => setPos(pos + 1)}>
                {t(k("dokkai.nextQuestion"))} <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
}
