"use client";

/**
 * Kelas Kanji Master Class (/kanji/learn?module=N&char=X&tab=…&room=board|practice, docs/112). Mockup 02_Kanji_Learning_Class diseragamkan dengan
 * ClassShell standar (sama seperti Grammar/Dokkai): Back, breadcrumb, progres, Roadmap Kelas hide/unhide (scroll di
 * dalam kartu, satu entri per MODUL = sumber materi, hanya modul aktif terbuka), tab Class/Slide/Materi/Latihan, alat
 * Peserta/Chat/Materi/Tugas, Tambah Materi hanya admin, Favorit lewat CollectZone, Chat マナビ先生 hanya saat diklik.
 *
 * Konsep (user 2026-12-21): kanji dikelompokkan per modul 50 kanji, urut dari mudah ke sulit (level JLPT perkiraan
 * N5 -> N1, lalu frekuensi dan goresan dari KANJIDIC2). Satu modul = 5 pertemuan x 10 kanji.
 * Fitur pembeda: Asal-usul Kanji (字源) dari Wiktionary (CC BY-SA 4.0) dengan atribusi per revisi.
 * Fitur lama tetap: urutan goresan KanjiVG (StrokeOrder), status belajar, bookmark, contoh kata JMdict, contoh
 * kalimat Tatoeba, kuis/flashcard/menulis Kanji Library.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bookmark,
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleDot,
  FileText,
  Info,
  Languages,
  LayoutList,
  MessageSquareText,
  PenLine,
  PlayCircle,
  Volume2,
} from "lucide-react";
import { useClassHistory, useClassView, type ClassDashboardData } from "@/components/class/class-dashboard";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import type { VirtualLesson } from "@/components/class/ai-virtual-room";
import { MaterialExamDrill } from "@/components/class/material-exam-drill";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { useAuth } from "@/components/auth/auth-provider";
import { StrokeOrder } from "@/components/cards/stroke-order";
import { FuriganaText } from "@/components/questions/japanese-text";
import { PROGRAM_CRUMB } from "@/lib/course-labels";
import { api } from "@/lib/api";
import { KANJI_MASTER_CLASS, MANABI_SENSEI } from "@/lib/brand-assets";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import {
  kanjiFullSchema,
  moduleLevels,
  notifyKanjiChanged,
  shortMeaning,
  STATUS_LABEL,
  STATUS_ORDER,
  type KanjiCard,
  type KanjiFull,
} from "@/lib/kanji-library-schemas";
import { addMaterialHref } from "@/lib/material-destinations";
import { speakJa } from "@/lib/speech";
import { readerSchema, type ReaderOut } from "@/lib/study-schemas";
import { AiBadge } from "./kanji-bits";
import { KanjiLiveBoard } from "./kanji-live-board";
import { KanjiModuleCenter } from "./kanji-module-center";
import { KanjiOrigin } from "./kanji-origin";
import { KanjiModuleQuiz, KanjiPractice, PRACTICE_TABS } from "./kanji-practice";
import {
  firstModuleOfLevel,
  KANJI_FURIGANA_KEY,
  MEETING_SIZE,
  readLastModule,
  saveKanjiLevel,
  saveLastModule,
  useKanjiModule,
  useKanjiModules,
} from "./kanji-eco-data";

const k = (key: string) => key as I18nKey;
const LEVELS = [5, 4, 3, 2, 1] as const;
const pad = (n: number) => String(n).padStart(2, "0");
const isDone = (c: Pick<KanjiCard, "status">) => c.status === "mastered";

function useKanjiDetail(char: string | null) {
  const [state, setState] = useState<{ char: string; data: KanjiFull | null; error: boolean } | null>(null);
  useEffect(() => {
    if (!char) return;
    let alive = true;
    api(`/kanji-library/kanji/${encodeURIComponent(char)}`, kanjiFullSchema)
      .then((data) => alive && setState({ char, data, error: false }))
      .catch(() => alive && setState({ char, data: null, error: true }));
    return () => {
      alive = false;
    };
  }, [char]);
  const cur = state && state.char === char ? state : null;
  const patch = useCallback((d: KanjiFull) => setState({ char: d.character, data: d, error: false }), []);
  return { detail: cur, patch };
}

/** Furigana untuk contoh kalimat (SudachiPy di server, tanpa AI). Satu baris = satu kalimat Tatoeba. */
function useSentenceTokens(lines: string[], on: boolean) {
  const text = lines.join("\n");
  const [state, setState] = useState<{ text: string; data: ReaderOut | null } | null>(null);
  useEffect(() => {
    if (!on || !text) return;
    let alive = true;
    api("/study/reader", readerSchema, { method: "POST", body: { text } })
      .then((d) => alive && setState({ text, data: d }))
      .catch(() => alive && setState({ text, data: null }));
    return () => {
      alive = false;
    };
  }, [text, on]);
  return useMemo(() => {
    if (!state || state.text !== text || !state.data) return null;
    const byPara = new Map<number, ReaderOut["sentences"][number]["tokens"]>();
    for (const s of state.data.sentences) byPara.set(s.para, [...(byPara.get(s.para) ?? []), ...s.tokens]);
    return lines.map((_, i) => byPara.get(i) ?? null);
  }, [state, text, lines]);
}

export function KanjiLearnClass() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = params.get("tab") ?? "class";
  // Latihan modul: kuis (50 kanji modul), flashcard dan menulis (level modul), pindahan dari Kanji Library lama
  const drill = PRACTICE_TABS.find((x) => x.key === params.get("drill"))?.key ?? "quiz";
  /** Soal JLPT dan JFT yang sedang dibuka di tab Latihan, untuk Chat dan video pembahasannya. */
  const [examItem, setExamItem] = useState<{ id: string; answered: boolean } | null>(null);

  const setParam = useCallback(
    (patch: Record<string, string | null>) => {
      const q = new URLSearchParams(params.toString());
      const legacy = q.get("kanji");
      q.delete("kanji");
      if (legacy && !q.has("char")) q.set("char", legacy);
      for (const [a, b] of Object.entries(patch)) {
        if (b === null) q.delete(a);
        else q.set(a, b);
      }
      router.replace(`${pathname}?${q}`, { scroll: false });
    },
    [params, pathname, router],
  );

  // Modul: ?module, lalu modul yang memuat ?char, lalu modul pertama ?level, lalu modul terakhir dibuka, lalu 1.
  const mods = useKanjiModules();
  const list = mods?.data ?? null;
  const [last, setLast] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- modul terakhir dibaca setelah hydration
    setLast(readLastModule());
  }, []);
  const charParam = params.get("char") ?? params.get("kanji"); // ?kanji= dari tautan Kanji Library lama
  const urlModule = Number(params.get("module"));
  const urlLevel = Number(params.get("level"));
  const moduleNo = useMemo(() => {
    if (!list) return null;
    const max = list.modules.length;
    if (urlModule >= 1 && urlModule <= max) return urlModule;
    if (charParam) {
      const m = list.modules.find((x) => x.chars.includes(charParam));
      if (m) return m.number;
    }
    // Di Soal JLPT dan JFT, level adalah level soalnya, modul yang sedang dipelajari tidak ikut pindah.
    if (drill !== "exam" && urlLevel >= 1 && urlLevel <= 5) return firstModuleOfLevel(list, urlLevel) ?? 1;
    if (last && last <= max) return last;
    return max ? 1 : null;
  }, [list, urlModule, charParam, urlLevel, last, drill]);
  // Kanji di luar daftar N5-N1 tidak ada di modul mana pun: buka halaman detailnya, bukan modul lain tanpa penjelasan.
  const { view } = useClassView();
  const outside = !!list && !!charParam && !list.modules.some((x) => x.chars.includes(charParam));
  useEffect(() => {
    if (outside && charParam) router.replace(`/library/kanji/${encodeURIComponent(charParam)}`);
  }, [outside, charParam, router]);
  useEffect(() => {
    if (!moduleNo) return;
    saveLastModule(moduleNo);
    // Modul aktif digulir ke atas daftar roadmap (scroll di dalam kartu roadmap saja, halaman tidak ikut bergeser).
    const id = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-testid="kanji-module-${moduleNo}"]`);
      const body = el?.closest<HTMLElement>(".mcl-roadmap-body");
      if (el && body) body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
    }, 50);
    return () => window.clearTimeout(id);
  }, [moduleNo, list, view]);

  const mod = useKanjiModule(moduleNo);
  const m = mod?.data ?? null;
  const items = useMemo(() => m?.items ?? [], [m]);
  const current: KanjiCard | null =
    items.find((x) => x.character === charParam) ?? items.find((x) => x.status === "not_started") ?? items[0] ?? null;
  const idx = current ? items.indexOf(current) : -1;
  const meeting = idx >= 0 ? Math.floor(idx / MEETING_SIZE) + 1 : 1;
  const meetings = Math.ceil(items.length / MEETING_SIZE);
  const { detail, patch } = useKanjiDetail(current?.character ?? null);
  const d = detail?.data ?? null;
  const summary = list?.modules.find((x) => x.number === moduleNo) ?? null;
  const lvl = m ? moduleLevels(m.levels) : summary ? moduleLevels(summary.levels) : "";

  const [openMeeting, setOpenMeeting] = useState<Record<number, boolean>>({});
  const [showTr, setShowTr] = useState(true);
  const [furigana, setFurigana] = useState(true);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preferensi furigana dibaca setelah hydration
      setFurigana(window.localStorage.getItem(KANJI_FURIGANA_KEY) !== "0");
    } catch {
      /* localStorage diblokir */
    }
  }, []);
  const toggleFurigana = () => {
    setFurigana((v) => {
      try {
        window.localStorage.setItem(KANJI_FURIGANA_KEY, v ? "0" : "1");
      } catch {
        /* localStorage diblokir */
      }
      return !v;
    });
  };

  /** Audio Reader (TTS) bawaan browser: kanji, contoh kata, lalu contoh kalimat. Gratis, tanpa server. */
  const [speaking, setSpeaking] = useState(false);
  const stopAll = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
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
      if (i === lines.length - 1) u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      synth.speak(u);
    });
    setSpeaking(true);
  };
  useEffect(() => stopAll, [current?.character, stopAll]);

  const [stateMsg, setStateMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function post(path: "status" | "bookmark", body: unknown) {
    if (!d) return;
    setBusy(true);
    setStateMsg(null);
    try {
      const nd = await api(`/kanji-library/kanji/${encodeURIComponent(d.character)}/${path}`, kanjiFullSchema, { method: "POST", body });
      patch(nd);
      notifyKanjiChanged();
      setStateMsg(t(k("kanjiEco.statusSaved")));
    } catch {
      setStateMsg(t(k("kanjiEco.statusFailed")));
    } finally {
      setBusy(false);
    }
  }

  const sentenceLines = useMemo(() => (d?.sentences ?? []).map((s) => s.ja), [d]);
  const sentenceTokens = useSentenceTokens(sentenceLines, furigana && tab === "class");

  const go = (c: KanjiCard | undefined) => c && setParam({ char: c.character, module: moduleNo ? String(moduleNo) : null });
  const pickModule = (n: number) => setParam({ module: String(n), char: null, level: null });
  const pickLevel = (l: number) => {
    saveKanjiLevel(l);
    const n = firstModuleOfLevel(list, l);
    if (n) setParam({ module: String(n), char: null, level: null });
  };
  const meaning = (c: Pick<KanjiCard, "meaning_id" | "meanings_en">) =>
    locale === "id" ? shortMeaning(c, 3) : c.meanings_en.slice(0, 3).join(", ") || shortMeaning(c, 3);
  const mastered = items.filter(isDone).length;
  const levelOfModule = m?.levels[0] ?? 5;
  /** Flashcard dan menulis: level dari alamat (mis. kanji yang perlu diulang), kalau tidak ada level modul ini. */
  const drillLevel = urlLevel >= 1 && urlLevel <= 5 ? urlLevel : levelOfModule;
  const wantsRoom = params.get("room");
  const inExam = drill === "exam" && (tab === "practice" || !!wantsRoom);

  const roadmap = (
    <div data-testid="kanji-roadmap">
      <div className="mcl-foundation">
        <strong>{t(k("kanjiEco.programTitle"))}</strong>
        <span>{list ? t(k("kanjiEco.programSub"), { m: list.modules.length, n: list.module_size }) : "…"}</span>
        <div className="gr-classprog" data-testid="kanji-class-progress">
          <span>
            {t(k("kanjiEco.classProgress"))} <b>{items.length ? Math.round((mastered / items.length) * 100) : 0}%</b>
          </span>
          <span className="dk-meter dk-meter--sm" aria-hidden>
            <i style={{ width: `${items.length ? Math.round((mastered / items.length) * 100) : 0}%` }} />
          </span>
        </div>
        <div className="dk-roadmap-levels" role="group" aria-label={t(k("kanjiEco.pickLevel"))}>
          {LEVELS.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={!!m?.levels.includes(l)}
              className={`dk-level is-sm${m?.levels.includes(l) ? " is-on" : ""}`}
              onClick={() => pickLevel(l)}
              data-testid={`kanji-level-${l}`}
            >
              N{l}
            </button>
          ))}
          <Link href="/course/jft/kanji" className="dk-level is-sm" data-testid="kanji-level-jft" title={t(k("kanjiEco.jftNote"))}>
            JFT
          </Link>
        </div>
      </div>
      {(list?.modules ?? []).map((x) => {
        const isCur = x.number === moduleNo;
        const done = x.mastered === x.size;
        return (
          <div key={x.number}>
            <button
              type="button"
              className={`mcl-module mcl-group-toggle${isCur ? " is-current" : ""}`}
              aria-expanded={isCur}
              onClick={() => pickModule(x.number)}
              data-testid={`kanji-module-${x.number}`}
            >
              <span className={`mcl-status${done ? " is-done" : ""}`}>
                {done ? <CircleCheck className="size-3" /> : <ChevronRight className="size-3" />}
              </span>
              <div>
                <b>
                  {t(k("kanjiEco.moduleN"), { n: pad(x.number) })} · {moduleLevels(x.levels)}
                </b>
                <small>
                  <span lang="ja">{x.preview.slice(0, 5).join(" ")}</span> · {t(k("kanjiEco.masteredOf"), { a: x.mastered, n: x.size })}
                </small>
              </div>
              <ChevronRight className="mcl-chev size-4" aria-hidden />
            </button>
            {isCur &&
              Array.from({ length: meetings }, (_, mi) => {
                const no = mi + 1;
                const part = items.slice(mi * MEETING_SIZE, no * MEETING_SIZE);
                const open = openMeeting[no] ?? no === meeting;
                const partDone = part.length > 0 && part.every(isDone);
                return (
                  <div key={no} className="kj-meeting">
                    <button
                      type="button"
                      className={`mcl-lesson-row kj-meeting__toggle${no === meeting ? " is-active" : ""}`}
                      aria-expanded={open}
                      onClick={() => setOpenMeeting((o) => ({ ...o, [no]: !open }))}
                      data-testid={`kanji-meeting-${no}`}
                    >
                      {partDone ? <CircleCheck className="size-4" aria-hidden /> : <span className="mcl-dot" aria-hidden />}
                      <span>
                        <b>{t(k("kanjiEco.meetingN"), { n: no })}</b>
                        <small lang="ja">{part.map((c) => c.character).join("・")}</small>
                      </span>
                    </button>
                    {open &&
                      part.map((c) => {
                        const active = c.character === current?.character;
                        return (
                          <button
                            key={c.character}
                            type="button"
                            className={`mcl-lesson-row kj-row${active ? " is-active" : ""}`}
                            onClick={() => setParam({ char: c.character, module: String(moduleNo), tab: "class" })}
                            aria-current={active ? "step" : undefined}
                            data-testid="kanji-row"
                          >
                            {isDone(c) ? (
                              <CircleCheck className="size-4" aria-hidden />
                            ) : active ? (
                              <PlayCircle className="size-4" aria-hidden />
                            ) : c.status !== "not_started" ? (
                              <CircleDot className="size-4" aria-hidden />
                            ) : (
                              <span className="mcl-dot" aria-hidden />
                            )}
                            <span>
                              <b lang="ja" className="kj-row__char">
                                {c.character}
                              </b>
                              <small>{meaning(c).slice(0, 28)}</small>
                            </span>
                          </button>
                        );
                      })}
                  </div>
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
    <div className="dk-class-empty" role="status" data-testid="kanji-learn-empty">
      <div>
        <b>{t("reading.errorTitle")}</b>
        <p>{t(k("kanjiEco.loadFailed"))}</p>
        <div className="mcl-actions">
          <Link href="/kanji" className="mcl-outline-btn">
            <BookOpenText className="size-4" aria-hidden /> {t(k("kanjiEco.backHub"))}
          </Link>
        </div>
      </div>
    </div>
  );
  const notReady =
    mods?.error || mod?.error || detail?.error ? emptyView : !list || !m || !current || !d ? (list && !list.modules.length ? emptyView : loadingView) : null;

  const nav = (
    <div className="dk-qnav">
      <button type="button" className="dk-icon-btn" disabled={idx <= 0} onClick={() => go(items[idx - 1])} aria-label={t(k("dokkai.prev"))}>
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <span>{t(k("kanjiEco.kanjiOf"), { n: idx + 1, total: items.length })}</span>
      <button
        type="button"
        className="dk-icon-btn"
        disabled={idx >= items.length - 1}
        onClick={() => go(items[idx + 1])}
        aria-label={t(k("dokkai.next"))}
        data-testid="kanji-next"
      >
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );

  const sec = (icon: ReactNode, title: string, id?: string) => (
    <h3 className="gr-sec" id={id}>
      <span className="gr-sec__icon" aria-hidden>
        {icon}
      </span>
      {title}
    </h3>
  );
  const exTr = (e: { id: string | null; en: string | null }) => (locale === "id" ? e.id || e.en : e.en || e.id);

  const classTab =
    notReady ??
    (d && (
      <div className="gr-lesson kj-lesson" data-testid="kanji-lesson">
        <div className="dk-practice__head">
          <h3>
            {t(k("kanjiEco.meetingN"), { n: meeting })} · {t(k("kanjiEco.moduleN"), { n: pad(moduleNo ?? 1) })}{" "}
            <span className="dk-tag">{d.level ? `N${d.level}` : lvl}</span>
          </h3>
          {nav}
        </div>

        <section className="kj-top">
          <div className="kj-char-card">
            <span className="kj-char" lang="ja" data-testid="kanji-char">
              {d.character}
            </span>
            <p className="kj-char-card__read" lang="ja">
              {[...d.on.slice(0, 2).map((r) => r.reading), ...d.kun.slice(0, 2).map((r) => r.reading)].join("・")}
            </p>
            <p className="kj-char-card__meaning" data-testid="kanji-meaning">
              {meaning(d)}
              {locale === "id" && d.meaning_id_origin === "ai_generated" && (
                <>
                  {" "}
                  <AiBadge />
                </>
              )}
            </p>
            <div className="gr-pattern__actions">
              <button type="button" className="mcl-outline-btn" onClick={() => speakJa(d.character)}>
                <Volume2 className="size-4" aria-hidden /> {t(k("kanjiEco.listen"))}
              </button>
              <button
                type="button"
                className={`mcl-outline-btn${d.bookmarked ? " is-on" : ""}`}
                aria-pressed={d.bookmarked}
                disabled={busy}
                onClick={() => void post("bookmark", { bookmarked: !d.bookmarked })}
                data-testid="kanji-bookmark"
              >
                <Bookmark className="size-4" aria-hidden /> {t(k(d.bookmarked ? "kanjiEco.bookmarked" : "kanjiEco.bookmark"))}
              </button>
            </div>
          </div>
          <div className="kj-stroke" data-testid="kanji-stroke">
            <h4>
              <PenLine className="size-4" aria-hidden /> {t(k("kanjiEco.strokeTitle"))}
            </h4>
            <StrokeOrder char={d.character} />
          </div>
        </section>

        <div className="kj-info-grid">
          <section className="gr-info kj-info" aria-label={t(k("kanjiEco.info"))}>
            <h4>
              <Info className="inline size-4" aria-hidden /> {t(k("kanjiEco.info"))}
            </h4>
            <dl>
              <div>
                <dt>Onyomi</dt>
                <dd lang="ja">{d.on.map((r) => `${r.reading} (${r.romaji})`).join(", ") || "—"}</dd>
              </div>
              <div>
                <dt>Kunyomi</dt>
                <dd lang="ja">{d.kun.map((r) => `${r.reading} (${r.romaji})`).join(", ") || "—"}</dd>
              </div>
              <div>
                <dt>{t(k("kanjiEco.meaningLabel"))}</dt>
                <dd>{d.meanings_en.join(", ") || "—"}</dd>
              </div>
              <div>
                <dt>{t(k("kanjiEco.strokes"))}</dt>
                <dd>{d.stroke_count ?? "—"}</dd>
              </div>
              {d.radical && (
                <div>
                  <dt>{t(k("kanjiEco.radical"))}</dt>
                  <dd>
                    <span lang="ja">{d.radical}</span>
                    {d.radical_name ? ` (${d.radical_name})` : ""}
                  </dd>
                </div>
              )}
              <div>
                <dt>Level</dt>
                <dd>{d.level ? `JLPT N${d.level}` : "—"}</dd>
              </div>
              {d.grade && (
                <div>
                  <dt>{t(k("kanjiEco.grade"))}</dt>
                  <dd>{d.grade <= 6 ? t(k("kanjiEco.gradeSd"), { n: d.grade }) : d.grade === 8 ? t(k("kanjiEco.gradeSmp")) : "Jinmeiyō"}</dd>
                </div>
              )}
              {d.frequency && (
                <div>
                  <dt>{t(k("kanjiEco.frequency"))}</dt>
                  <dd>#{d.frequency}</dd>
                </div>
              )}
            </dl>
          </section>

          <section className="gr-examples kj-words" aria-labelledby="kj-words-title">
            {sec(<MessageSquareText className="size-4" />, t(k("kanjiEco.words")), "kj-words-title")}
            {d.words.length === 0 ? (
              <p className="mcl-note">{t(k("kanjiEco.noWords"))}</p>
            ) : (
              <ul className="kj-word-list">
                {d.words.map((w) => (
                  <li key={w.ja + w.reading} data-testid="kanji-word">
                    <button type="button" className="gr-play" onClick={() => speakJa(w.ja)} aria-label={t(k("kanjiEco.listen"))}>
                      <Volume2 className="size-4" aria-hidden />
                    </button>
                    <span lang="ja" className="kj-word">
                      {furigana && w.reading && w.reading !== w.ja ? (
                        <ruby>
                          {w.ja}
                          <rp>(</rp>
                          <rt>{w.reading}</rt>
                          <rp>)</rp>
                        </ruby>
                      ) : (
                        w.ja
                      )}
                    </span>
                    {showTr && (
                      <span className="kj-word__tr" data-collect-ignore>
                        {exTr(w)} {locale === "id" && w.id && w.id_origin === "ai_generated" && <AiBadge />}
                      </span>
                    )}
                    {w.vocab_level && <span className="dk-tag">N{w.vocab_level}</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <KanjiOrigin char={d.character} />

        <section className="gr-examples" aria-labelledby="kj-sent-title">
          {sec(<FileText className="size-4" />, t(k("kanjiEco.sentences")), "kj-sent-title")}
          {d.sentences.length === 0 ? (
            <p className="mcl-note">{t(k("kanjiEco.noSentences"))}</p>
          ) : (
            <ol>
              {d.sentences.map((s, i) => (
                <li key={s.ja} className="gr-example" data-testid="kanji-sentence">
                  <Volume2 className="gr-example__icon size-4" aria-hidden />
                  <div>
                    {furigana && sentenceTokens?.[i]?.length ? (
                      <FuriganaText tokens={sentenceTokens[i]!} target={d.character} overlap className="gr-example__ja" />
                    ) : (
                      <p lang="ja" className="gr-example__ja">
                        {s.ja}
                      </p>
                    )}
                    {showTr && exTr(s) && (
                      <p className="gr-example__tr" data-collect-ignore>
                        {exTr(s)} {locale === "id" && s.id && s.id_origin === "ai_generated" && <AiBadge />}
                      </p>
                    )}
                    {s.source_ref && <small className="kj-src">Tatoeba #{s.source_ref} (CC BY 2.0 FR)</small>}
                  </div>
                  <button type="button" className="gr-play" onClick={() => speakJa(s.ja)} aria-label={t(k("kanjiEco.listen"))}>
                    <PlayCircle className="size-5" aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="gr-status" aria-label={t(k("kanjiEco.status"))}>
          <h4>{t(k("kanjiEco.status"))}</h4>
          <div className="dk-roadmap-levels" role="radiogroup" aria-label={t(k("kanjiEco.status"))}>
            {STATUS_ORDER.map((st) => (
              <button
                key={st}
                type="button"
                role="radio"
                aria-checked={d.status === st}
                className={`dk-level${d.status === st ? " is-on" : ""}`}
                disabled={busy}
                onClick={() => void post("status", { status: st })}
                data-testid={`kanji-status-${st}`}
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
          <p className="dk-muted">{d.level_note}</p>
          <p className="dk-muted kj-src">{d.sources.map((s) => `${s.name}${s.version ? ` ${s.version}` : ""} (${s.license})`).join(" · ")}</p>
        </section>

        <div className="gr-toolbar" role="toolbar" aria-label={t(k("kanjiEco.toolbar"))} data-testid="kanji-toolbar">
          <button type="button" className={`gr-tool${furigana ? " is-on" : ""}`} aria-pressed={furigana} onClick={toggleFurigana} data-testid="kanji-furigana">
            <span lang="ja">あ</span> {t(k("kanjiEco.furigana"))}
          </button>
          <button type="button" className={`gr-tool${showTr ? " is-on" : ""}`} aria-pressed={showTr} onClick={() => setShowTr((v) => !v)} data-testid="kanji-translation">
            <Languages className="size-4" aria-hidden /> {t(k("kanjiEco.translationToggle"))}
          </button>
          <button
            type="button"
            className={`gr-tool${speaking ? " is-on" : ""}`}
            aria-pressed={speaking}
            onClick={() => (speaking ? stopAll() : readAll([d.character, ...d.words.map((w) => w.ja), ...d.sentences.map((s) => s.ja)]))}
            data-testid="kanji-read-all"
          >
            <Volume2 className="size-4" aria-hidden /> {speaking ? t(k("kanjiEco.stop")) : t(k("kanjiEco.readAll"))}
          </button>
          <span className="gr-toolbar__spacer" />
          {nav}
        </div>
        <div className="mcl-actions">
          <button type="button" className="mcl-outline-btn" onClick={() => setParam({ tab: "practice" })}>
            {t(k("kanjiEco.drillTitle"))}
          </button>
          {idx < items.length - 1 ? (
            <button type="button" className="dk-btn" onClick={() => go(items[idx + 1])}>
              {t(k("dokkai.next"))} <ChevronRight className="size-4" aria-hidden />
            </button>
          ) : (
            moduleNo &&
            list &&
            moduleNo < list.modules.length && (
              <button type="button" className="dk-btn" onClick={() => pickModule(moduleNo + 1)} data-testid="kanji-next-module">
                {t(k("kanjiEco.nextModule"))} <ChevronRight className="size-4" aria-hidden />
              </button>
            )
          )}
        </div>
      </div>
    ));

  const slideText = d ? [d.character, ...d.words.map((w) => w.ja), ...d.sentences.map((s) => s.ja)].join("\n") : "";
  const slideTab =
    notReady ??
    (d && (
      <div className="dk-slide">
        <div className="dk-practice__head">
          <h3>
            {t(k("kanjiEco.slideTitle"))} <span lang="ja">{d.character}</span>
          </h3>
          {nav}
        </div>
        <SlideReader text={slideText} />
      </div>
    ));

  const materialsList = (
    <div className="mcl-drawer-stack" data-testid="kanji-materials">
      <b>{moduleNo ? t(k("kanjiEco.materialsTitle"), { n: pad(moduleNo) }) : t(k("kanjiEco.programTitle"))}</b>
      {!m ? (
        <div className="dk-skeleton h-16" />
      ) : (
        <ul className="kj-grid">
          {items.map((c) => (
            <li key={c.character}>
              <Link
                href={`/kanji/learn?module=${moduleNo}&char=${encodeURIComponent(c.character)}`}
                className={`kj-tile${c.character === current?.character ? " is-on" : ""}${isDone(c) ? " is-done" : ""}`}
                title={`${meaning(c)} · ${STATUS_LABEL[c.status]}`}
              >
                <span lang="ja">{c.character}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const practiceTab =
    !moduleNo ? (
      loadingView
    ) : (
      <div className="kj-drill" data-testid="kanji-drill">
        <div className="dk-practice__head">
          <h3>
            {drill === "exam" ? t(k("kanji.view.exam")) : t(k("kanjiEco.drillModule"), { n: pad(moduleNo) })} {drill !== "exam" && <span className="dk-tag">{lvl}</span>}
          </h3>
        </div>
        <div className="dk-roadmap-levels" role="group" aria-label={t(k("kanjiEco.drillModes"))}>
          {PRACTICE_TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              aria-pressed={drill === key}
              className={`mcl-outline-btn${drill === key ? " is-on" : ""}`}
              onClick={() => setParam({ drill: key, level: null, q: null, material: null, source: null })}
              data-testid={`kanji-drill-${key}`}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
        <p className="dk-muted">{t(k(`kanjiEco.${{ exam: "drillExamNote", quiz: "drillNote", flashcard: "drillLevelNote", writing: "drillLevelNote" }[drill]}`), { level: drillLevel })}</p>
        {drill === "exam" ? (
          <MaterialExamDrill
            category="kanji"
            levelParam={params.get("level")}
            defaultLevel={levelOfModule}
            materialId={params.get("material")}
            position={Number(params.get("q")) || null}
            onParams={setParam}
            onItem={setExamItem}
            manage={user?.role === "admin"}
          />
        ) : drill === "quiz" ? (
          <KanjiModuleQuiz moduleNo={moduleNo} level={levelOfModule} />
        ) : (
          <KanjiPractice mode={drill} level={drillLevel} source={params.get("source")} />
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
          key={current?.character ?? "none"}
          questionId={inExam ? examItem?.id : undefined}
          context={
            d
              ? `Kanji ${d.character} (JLPT ${d.level ? `N${d.level}` : "-"}, modul ${moduleNo}). On: ${d.on.map((r) => r.reading).join(", ")}. Kun: ${d.kun
                  .map((r) => r.reading)
                  .join(", ")}. Arti: ${d.meanings_en.join(", ")}. Radikal: ${d.radical ?? "-"}. Goresan: ${d.stroke_count ?? "-"}.`
              : KANJI_MASTER_CLASS
          }
          suggestions={[t(k("kanjiEco.ask1")), t(k("kanjiEco.ask2")), t(k("kanjiEco.ask3")), t(k("kanjiEco.ask4"))]}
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

  const tabs = [
    { id: "class", label: "Class", content: classTab },
    { id: "slide", label: "Slide", content: slideTab },
    { id: "material", label: t(k("classShell.materials")), content: materialsList },
    { id: "practice", label: t(k("intro.practiceTab")), content: practiceTab },
  ];

  // Satu pertemuan = 10 kanji, selesai bila semuanya dikuasai. Riwayat = latihan kanji level ini yang tersimpan di server.
  const { history, average, historyError } = useClassHistory("kanji", m ? levelOfModule : null);
  const meetingsDone = Array.from({ length: meetings }, (_, i) => items.slice(i * MEETING_SIZE, (i + 1) * MEETING_SIZE)).filter((x) => x.every(isDone)).length;
  const dashboard: ClassDashboardData = {
    level: lvl || null,
    jlpt: true,
    module: moduleNo ? t(k("kanjiEco.moduleN"), { n: pad(moduleNo) }) : null,
    meeting: current ? `${t(k("kanjiEco.meetingN"), { n: meeting })}: ${current.character}` : null,
    moduleCount: m ? { done: meetingsDone, total: meetings, unit: "meeting" } : null,
    summary: m ? { done: mastered, total: items.length, unit: "kanji" } : null,
    history,
    historyError,
    average,
    planKinds: ["kanji"],
    enterParams: moduleNo && current ? { module: String(moduleNo), char: current.character } : undefined,
    extra: (enter) => (
      <KanjiModuleCenter
        list={list}
        error={!!(mods?.error || mod?.error)}
        detail={m}
        moduleNo={moduleNo}
        current={current}
        meaning={meaning}
        onPick={pickModule}
        enter={enter}
      />
    ),
  };

  // Ruang Smart Classroom: papan Kanji Interaktif (5 langkah per kanji) + data kanji untuk papan materi dan panel (docs/71).
  const virtualLesson: VirtualLesson | null =
    m && current
      ? {
          title: `${t(k("kanjiEco.moduleN"), { n: pad(m.number) })} · ${t(k("kanjiEco.meetingN"), { n: meeting })} – ${current.character}`,
          board: d
            ? {
                heading: d.character,
                reading: [...d.on, ...d.kun].slice(0, 4).map((r) => r.reading).join("・") || null,
                meaning: meaning(d),
                examples: [
                  ...d.words.slice(0, 3).map((w) => ({ ja: w.ja, tokens: [{ s: w.ja, r: w.reading }], tr: exTr(w) ?? "" })),
                  ...d.sentences.slice(0, 2).map((s) => ({ ja: s.ja, tr: exTr(s) ?? "" })),
                ],
              }
            : null,
          objectives: ["look", "write", "origin", "words", "match"].map((x) => t(k(`kanjiLive.goal_${x}`), { char: current.character })),
          materials: [],
          practice: practiceTab,
          counts: {
            done: mastered,
            learning: items.filter((c) => c.status === "learning" || c.status === "review").length,
            todo: items.filter((c) => c.status === "not_started").length,
          },
          context: `Kanji ${current.character} (JLPT ${lvl}), arti: ${current.meanings_en.join(", ")}. On: ${current.onyomi.join(", ")}. Kun: ${current.kunyomi.join(", ")}`,
          explainPrompt: t(k("kanjiLive.explainPrompt"), { char: current.character }),
          live: {
            label: t(k("kanjiLive.title")),
            node: (
              <KanjiLiveBoard
                userId={user?.id ?? "guest"}
                card={current}
                detail={d}
                meeting={items.slice((meeting - 1) * MEETING_SIZE, meeting * MEETING_SIZE)}
                meetingLabel={t(k("kanjiEco.meetingN"), { n: meeting })}
                meaning={meaning}
                busy={busy}
                onPick={go}
                onNext={idx < items.length - 1 ? () => go(items[idx + 1]) : moduleNo && list && moduleNo < list.modules.length ? () => pickModule(moduleNo + 1) : null}
                onMastered={() => void post("status", { status: "mastered" })}
              />
            ),
          },
        }
      : null;

  return (
    <ClassShell
      dashboard={dashboard}
      virtualLesson={virtualLesson}
      // Pembahasan soal hanya ikut dicari setelah soalnya dijawab (docs/60), kalau belum ada tetap pembahasan kanjinya.
      explain={d ? { keys: [...(inExam && examItem?.answered ? [`question:${examItem.id}`] : []), `kanji:${d.character}`] } : null}
      room={virtualLesson && wantsRoom ? (wantsRoom === "practice" ? "practice" : "board") : null}
      onRoomClose={() => setParam({ room: null })}
      backFallback="/kanji"
      crumbs={[
        PROGRAM_CRUMB,
        { label: KANJI_MASTER_CLASS, href: "/kanji" },
        ...(moduleNo ? [{ label: t(k("kanjiEco.moduleN"), { n: pad(moduleNo) }) }] : []),
      ]}
      eyebrow={`MANABI KANJI${lvl ? ` · ${lvl}` : ""}`}
      title={`${KANJI_MASTER_CLASS}${moduleNo ? ` – ${t(k("kanjiEco.moduleN"), { n: pad(moduleNo) })}` : ""}`}
      titleJa="漢字"
      subtitle={
        <>
          {lvl ? `JLPT ${lvl}` : t(k("kanjiEco.learnSub"))}
          {d && (
            <>
              <span className="mcl-sep">|</span>
              {t(k("kanjiEco.meetingN"), { n: meeting })} – <span lang="ja">{d.character}</span>
            </>
          )}
        </>
      }
      progress={{ done: mastered, total: items.length }}
      roadmap={roadmap}
      tabs={tabs}
      tab={tabs.some((x) => x.id === tab) ? tab : "class"}
      onTab={(id) => setParam({ tab: id, room: null })}
      tools={tools}
      canAddMaterial={user?.role === "admin"}
      addMaterialHref={addMaterialHref({ program: "jlpt", course: "kanji", cls: `n${levelOfModule}` })}
      collectModule="other"
    />
  );
}
