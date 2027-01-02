"use client";

/**
 * Kelas Vocabulary Master Class (/vocabulary/learn?level=N&set=ID&word=ID&tab=…&drill=…&room=board|practice, docs/114),
 * satu format dengan kelas Kanji dan Grammar (ClassShell): Back, breadcrumb, progres, Roadmap Kelas hide/unhide, tab
 * Class/Slide/Materi/Latihan, alat Peserta/Chat/Materi/Tugas, Tambah Materi hanya admin, dan Favorit lewat CollectZone.
 *
 * Roadmap = level, set 100 kata, lalu pertemuan 10 kata. Data nyata dari /vocab: arti, contoh Tatoeba, status, dan jadwal
 * ulang. Latihan = Soal JLPT dan JFT (Learning Materials), Kuis cara baca, Kuis arti, dan Flashcard.
 * Membuka kata TIDAK mengubah statusnya, karena kata yang berstatus otomatis masuk ke My Vocabulary.
 */
import { SourceLink } from "@/components/sources/source-link";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { BookOpenText, Bookmark, ChevronLeft, ChevronRight, CircleCheck, CircleDot, FileText, Languages, LayoutList, PlayCircle, Sprout, Volume2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import type { VirtualBoard, VirtualLesson } from "@/components/class/class-lesson";
import { useClassHistory, useClassView, useRoomStart, useWatchable, type ClassDashboardData } from "@/components/class/class-dashboard";
import { RowLock, useGuest } from "@/components/class/guest-lessons";
import { TabColumns, TabTools } from "@/components/class/class-tabs";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { RowScore } from "@/components/class/material-practice/practice-sheet";
import { useMaterialScores } from "@/components/class/material-practice/practice-store";
import type { RunItem } from "@/components/class/material-practice/practice-run";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { fill } from "@/components/course/jlpt-text";
import { Mean, MeaningLang } from "@/components/kanji/meaning-lang";
import { SenseiLessonStrip } from "@/components/lesson/sensei-lesson-strip";
import { FuriganaText } from "@/components/questions/japanese-text";
import { PROGRAM_CRUMB, PROGRAMS_HREF } from "@/lib/course-labels";
import { api, ApiError } from "@/lib/api";
import { KANJI_VOCABULARY_CLASS, MANABI_SENSEI, VOCABULARY_TRACK } from "@/lib/brand-assets";
import { KANJI_VOCABULARY_PAGE } from "@/lib/class-doors";
import { INTL_LOCALE, useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { addMaterialHref } from "@/lib/material-destinations";
import { learnerQuestionPath } from "@/lib/question-links";
import { speakJa } from "@/lib/ja-voice";
import { useMeanings } from "@/lib/meanings";
import { detailSchema, emitVocabChanged, translateSchema, type VocabWord } from "@/lib/vocab-schemas";
import {
  isMastered,
  isReviewTime,
  isStarted,
  kanjiOf,
  MEETING_SIZE,
  pad,
  save,
  useSaved,
  useSetWords,
  useVocabOverview,
  useVocabSets,
  useWordDetail,
  useWordKanji,
} from "./vocab-class-data";
import { VocabPractice, vocabMaterial } from "./vocab-practice";
import { VocabLiveBoard } from "./vocab-live-board";
import { VOCAB_MASTER_TEXT } from "./vocab-master-text";
import { VocabWordCenter } from "./vocab-word-center";

const k = (key: string) => key as I18nKey;
const STATUSES = ["new", "learning", "familiar", "mastered"] as const;
const FURIGANA_KEY = "manabi.vocabulary.furigana";
const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;

export function VocabLearnClass() {
  const { t, locale } = useI18n();
  const T = VOCAB_MASTER_TEXT[locale];
  const { user } = useAuth();
  const { guest, open: isSample } = useGuest();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { view } = useClassView();
  const [examItem, setExamItem] = useState<RunItem | null>(null);
  const scoreOf = useMaterialScores("vocabulary");
  const withWords = useVocabOverview()?.data?.levels.filter((x) => x.database_total > 0).map((x) => x.level);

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

  // ?word= berisi id kata, atau tulisan katanya dari tautan lama dan dari Favorit (dibuka sebagai pencarian di dashboard).
  const wordParam = params.get("word");
  const wordId = wordParam && UUID.test(wordParam) ? wordParam : null;
  const urlSet = params.get("set");
  const urlLevel = Number(params.get("level"));
  const saved = useSaved();

  // Tautan ke satu kata tanpa set (pencarian, Favorit): setnya diambil dari data kata itu.
  const lookup = wordId && !urlSet ? wordId : null;
  const linked = useWordDetail(lookup);
  const linkedSet = linked?.data?.library_set_id ?? null;
  const unlinked = !!linked && !linkedSet;
  useEffect(() => {
    if (linkedSet) setParam({ set: linkedSet, level: null });
    else if (unlinked) setParam({ word: null });
  }, [linkedSet, unlinked, setParam]);

  const words = useSetWords(urlSet);
  const setLevel = words?.data?.items[0]?.jlpt_level ?? null;
  const badSet = !!urlSet && !!words && !setLevel;
  useEffect(() => {
    // Set dari tautan sudah tidak ada: buka set yang tersedia di level ini
    if (badSet && words?.error) setParam({ set: null, word: null });
  }, [badSet, words, setParam]);
  const level = urlLevel >= 1 && urlLevel <= 5 ? urlLevel : urlSet || lookup ? setLevel : saved ? (saved.level ?? 5) : null;
  const sets = useVocabSets(level);
  const setItems = sets?.data?.items ?? null;
  const set =
    setItems?.find((s) => s.id === urlSet) ??
    (lookup ? null : (setItems?.find((s) => s.id === saved?.set) ?? setItems?.find((s) => s.mastered < s.word_count) ?? setItems?.[0])) ??
    null;
  const setId = set?.id ?? null;
  const own = useSetWords(setId === urlSet ? null : setId);
  const list = setId === urlSet ? words : own;
  const items = useMemo(() => (setId ? (list?.data?.items ?? []) : []), [setId, list]);
  const loadError = !!(sets?.error || list?.error);
  const setIdx = setItems && set ? setItems.indexOf(set) : -1;
  const nextSet = setIdx >= 0 ? (setItems![setIdx + 1] ?? null) : null;

  const current: VocabWord | null = items.find((w) => w.vocabulary_id === wordId) ?? (guest ? items.find((w) => isSample(`vocab:${w.vocabulary_id}`)) : null) ?? items.find((w) => !isStarted(w)) ?? items.find((w) => !isMastered(w)) ?? items[0] ?? null;
  // Tanpa ?word=, kata yang tampil tidak boleh ikut berganti saat statusnya baru saja diubah.
  const [pinned, setPinned] = useState<{ set: string; id: string } | null>(null);
  const shown = (wordId && items.some((w) => w.vocabulary_id === wordId) ? null : pinned?.set === setId ? items.find((w) => w.vocabulary_id === pinned.id) : null) ?? current;
  const shownId = shown?.vocabulary_id ?? null;
  if (setId && shownId && (pinned?.set !== setId || pinned.id !== shownId)) setPinned({ set: setId, id: shownId });
  const idx = shown ? items.indexOf(shown) : -1;
  const meeting = idx >= 0 ? Math.floor(idx / MEETING_SIZE) + 1 : 1;
  const meetings = Math.ceil(items.length / MEETING_SIZE);
  const meetingWords = items.slice((meeting - 1) * MEETING_SIZE, meeting * MEETING_SIZE);
  const allowed = !!shownId && isSample(`vocab:${shownId}`);
  const detail = useWordDetail(allowed ? shownId : null);
  const d = detail?.data ?? null;
  const parts = useWordKanji(allowed ? shown!.term : null);
  const setName = set ? fill(T.setN, { s: pad(set.number) }) : null;
  const lvl = level ? `N${level}` : "";

  useEffect(() => {
    if (!setId || !level || view !== "class") return;
    save("level", level);
    save("set", setId);
    // Set aktif digulir ke atas daftar roadmap (scroll di dalam kartu roadmap saja, halaman tidak ikut bergeser).
    const id = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-set="${setId}"]`);
      const body = el?.closest<HTMLElement>(".mcl-roadmap-body");
      if (el && body) body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
    }, 50);
    return () => window.clearTimeout(id);
  }, [setId, level, view]);

  const [openMeeting, setOpenMeeting] = useState<Record<string, boolean>>({});
  const [showTr, setShowTr] = useState(true);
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
    setFurigana(!furigana);
    try {
      window.localStorage.setItem(FURIGANA_KEY, furigana ? "0" : "1");
    } catch {
      /* localStorage diblokir */
    }
  };

  const [msg, setMsg] = useState<{ id: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function saveState(body: { status?: (typeof STATUSES)[number]; bookmarked?: boolean }) {
    if (!shownId || guest) return;
    setBusy(true);
    setMsg(null);
    try {
      await api(`/vocab/words/${shownId}/state`, detailSchema, { method: "PUT", body });
      emitVocabChanged();
      setMsg({ id: shownId, text: T.statusSaved });
    } catch {
      setMsg({ id: shownId, text: T.statusFailed });
    } finally {
      setBusy(false);
    }
  }

  const missing = items.filter((w) => !w.meaning_id).length;
  const [translating, setTranslating] = useState(false);
  const [trMsg, setTrMsg] = useState<string | null>(null);
  async function translate() {
    setTranslating(true);
    setTrMsg(null);
    try {
      // Server melengkapi paling banyak 25 kata per panggilan
      for (let i = 0; i < 6; i++) {
        const r = await api(`/vocab/sets/${setId}/translate`, translateSchema, { method: "POST" });
        emitVocabChanged();
        if (!r.remaining || !r.filled) break;
      }
    } catch (e) {
      setTrMsg(e instanceof ApiError && e.code === "ai_not_configured" ? t(k("kt.fitur_ai_belum_aktif_di")) : T.failed);
    } finally {
      setTranslating(false);
    }
  }

  const go = (w: VocabWord | undefined) => w && setParam({ word: w.vocabulary_id, set: setId, level: String(level) });
  const pickSet = (id: string) => setParam({ set: id, word: null, level: String(level) });
  const pickLevel = (l: number) => {
    save("level", l);
    setParam({ level: String(l), set: null, word: null, exam: null });
  };
  const mastered = items.filter(isMastered).length;
  const pct = items.length ? Math.round((mastered / items.length) * 100) : 0;
  const meetingName = (n: number) => t(k("kanjiEco.meetingN"), { n });
  const M = useMeanings();
  const mean = (w: VocabWord) => M.word(w).text;

  const roadmap = (
    <div data-testid="vocabulary-roadmap">
      <div className="mcl-foundation">
        <strong>{setName ? `${lvl} · ${setName}` : lvl || "…"}</strong>
        <span>{VOCABULARY_TRACK}</span>
        <div className="gr-classprog" data-testid="vocabulary-class-progress">
          <span>
            {T.classProgress} <b>{pct}%</b>
          </span>
          <span className="dk-meter dk-meter--sm" aria-hidden>
            <i style={{ width: `${pct}%` }} />
          </span>
        </div>
      </div>
      {(setItems ?? []).map((s) => {
        const isCur = s.id === setId;
        const done = s.word_count > 0 && s.mastered >= s.word_count;
        return (
          <div key={s.id}>
            <button
              type="button"
              className={`mcl-module mcl-group-toggle${isCur ? " is-current" : ""}`}
              aria-expanded={isCur}
              onClick={() => pickSet(s.id)}
              data-set={s.id}
              data-testid={`vocabulary-set-${s.number}`}
            >
              <span className={`mcl-status${done ? " is-done" : ""}`}>{done ? <CircleCheck className="size-3" /> : <ChevronRight className="size-3" />}</span>
              <div>
                <b>{fill(T.setN, { s: pad(s.number) })}</b>
                <small>{fill(T.wordsOf, { a: s.mastered, n: s.word_count })}</small>
              </div>
              <ChevronRight className="mcl-chev size-4" aria-hidden />
            </button>
            {isCur &&
              Array.from({ length: meetings }, (_, mi) => {
                const no = mi + 1;
                const part = items.slice(mi * MEETING_SIZE, no * MEETING_SIZE);
                const key = `${s.id}|${no}`;
                const open = openMeeting[key] ?? no === meeting;
                return (
                  <div key={no} className="kj-meeting">
                    <button
                      type="button"
                      className={`mcl-lesson-row kj-meeting__toggle${no === meeting ? " is-active" : ""}`}
                      aria-expanded={open}
                      onClick={() => setOpenMeeting((o) => ({ ...o, [key]: !open }))}
                      data-testid={`vocabulary-meeting-${no}`}
                    >
                      {part.every(isMastered) ? <CircleCheck className="size-4" aria-hidden /> : <span className="mcl-dot" aria-hidden />}
                      <span>
                        <b>{meetingName(no)}</b>
                        <small lang="ja">{part.slice(0, 3).map((w) => w.term).join("・")}</small>
                      </span>
                      <RowScore score={scoreOf(vocabMaterial(s.id, no))} />
                    </button>
                    {open &&
                      part.map((w) => {
                        const active = w === shown;
                        return (
                          <button
                            key={w.vocabulary_id}
                            type="button"
                            className={`mcl-lesson-row kj-row${active ? " is-active" : ""}`}
                            onClick={() => setParam({ word: w.vocabulary_id, set: s.id, level: String(level) })}
                            aria-current={active ? "step" : undefined}
                            data-testid="vocabulary-row"
                          >
                            {isMastered(w) ? (
                              <CircleCheck className="size-4" aria-hidden />
                            ) : active ? (
                              <PlayCircle className="size-4" aria-hidden />
                            ) : isStarted(w) ? (
                              <CircleDot className="size-4" aria-hidden />
                            ) : (
                              <span className="mcl-dot" aria-hidden />
                            )}
                            <span>
                              <b lang="ja" className="kj-row__char">
                                {w.term}
                              </b>
                              <small>{mean(w).slice(0, 28)}</small>
                            </span>
                            <RowLock lesson={`vocab:${w.vocabulary_id}`} />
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
  const failedNow = loadError || !!detail?.error;
  const emptyView = (
    <div className="dk-class-empty" role="status" data-testid="vocabulary-learn-empty">
      <div>
        <b>{failedNow ? T.failed : fill(T.levelEmpty, { l: level ?? 5 })}</b>
        <div className="mcl-actions">
          <Link href={PROGRAMS_HREF} className="mcl-outline-btn">
            <BookOpenText className="size-4" aria-hidden /> {PROGRAM_CRUMB.label}
          </Link>
        </div>
      </div>
    </div>
  );
  const noWords = !!setItems && !lookup && (!set || (!!list && !items.length));
  useRoomStart({
    lessons: loadError || noWords ? [] : setId && items.length ? items.map((w) => ({ key: `vocab:${w.vocabulary_id}`, params: { level: String(level), set: setId, word: w.vocabulary_id ?? "" }, open: !isStarted(w) })) : null,
    at: idx,
    fixed: !!wordId,
    watchable: useWatchable("vocab"),
    // Tautan pencarian kata lama (?view=dashboard&word=会う) membuka pencarinya di tab Materi
    to: (wordParam && !wordId) || params.has("q") || params.has("list") ? "material" : null,
  });
  const notReady = failedNow || noWords ? emptyView : !shown || !d ? loadingView : null;

  const nav = (
    <div className="dk-qnav">
      <button type="button" className="dk-icon-btn" disabled={idx <= 0} onClick={() => go(items[idx - 1])} aria-label={t(k("dokkai.prev"))}>
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <span>{fill(T.wordOf, { n: idx + 1, total: items.length })}</span>
      <button type="button" className="dk-icon-btn" disabled={idx >= items.length - 1} onClick={() => go(items[idx + 1])} aria-label={t(k("dokkai.next"))} data-testid="vocabulary-next">
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );
  const sec = (icon: ReactNode, title: string, id: string) => (
    <h3 className="gr-sec" id={id}>
      <span className="gr-sec__icon" aria-hidden>
        {icon}
      </span>
      {title}
    </h3>
  );
  const row = (label: string, value: ReactNode, ja = false) =>
    value ? (
      <div>
        <dt>{label}</dt>
        <dd lang={ja ? "ja" : undefined}>{value}</dd>
      </div>
    ) : null;
  const nextReview = !d?.srs?.due_at
    ? T.nextReviewNone
    : isReviewTime(d)
      ? T.nextReviewNow
      : new Date(d.srs.due_at).toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" });

  const classTab =
    notReady ??
    (d && (
      <div className="gr-lesson kj-lesson" data-testid="vocabulary-lesson">
        <TabTools>
          <div className="gr-toolbar" role="toolbar" aria-label={t(k("kanjiEco.toolbar"))} data-testid="vocabulary-toolbar">
            <button
              type="button"
              className={`gr-tool${furigana ? " is-on" : ""}`}
              aria-pressed={furigana}
              onClick={toggleFurigana}
              data-testid="vocabulary-furigana"
              title={T.furigana}
            >
              <span lang="ja">あ</span> <span className="sr-only">{T.furigana}</span>
            </button>
            <button
              type="button"
              className={`gr-tool${showTr ? " is-on" : ""}`}
              aria-pressed={showTr}
              onClick={() => setShowTr(!showTr)}
              data-testid="vocabulary-translation"
              title={T.translation}
            >
              <Languages className="size-4" aria-hidden /> <span className="sr-only">{T.translation}</span>
            </button>
            {nav}
          </div>
        </TabTools>
        <TabColumns
          side={
            <>
              <section className="gr-status" aria-label={T.statusTitle}>
                <h4>{T.statusTitle}</h4>
                <div className="dk-roadmap-levels" role="radiogroup" aria-label={T.statusTitle}>
                  {STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      role="radio"
                      aria-checked={(d.status ?? "new") === st}
                      className={`dk-level${(d.status ?? "new") === st ? " is-on" : ""}`}
                      disabled={busy}
                      onClick={() => void saveState({ status: st })}
                      data-testid={`vocabulary-status-${st}`}
                    >
                      {T.status[st]}
                    </button>
                  ))}
                </div>
                {msg?.id === shownId && (
                  <p className="dk-muted" role="status">
                    {msg?.text}
                  </p>
                )}
                <p className="dk-muted">{T.levelEstimate}</p>
                <p className="dk-muted kj-src">
                  <SourceLink to="jmdict" sentences={d.examples.map((ex) => (ex.source === "tatoeba" ? ex.source_ref : null))} newTab />
                </p>
              </section>
              <section className="gr-info" aria-label={T.info}>
                <dl>
                  {row(T.readingLabel, d.reading, true)}
                  {row(T.romaji, d.romaji)}
                  {row(T.wordClass, d.category_label)}
                  {M.lang !== "en" && row(T.english, d.meanings_en.slice(0, 3).join(", "))}
                  {row(T.nextReview, nextReview)}
                </dl>
              </section>
              <div className="mcl-actions">
                <div className="ctb-dock">
                  <button type="button" className="ctb-go" onClick={() => setParam({ tab: "practice", drill: "reading" })}>
                    {T.toPractice}
                  </button>
                </div>
                {idx < items.length - 1 ? (
                  <button type="button" className="ctb-next" onClick={() => go(items[idx + 1])}>
                    {T.nextWord} <ChevronRight className="size-4" aria-hidden />
                  </button>
                ) : (
                  nextSet && (
                    <button type="button" className="ctb-next" onClick={() => pickSet(nextSet.id)} data-testid="vocabulary-next-set">
                      {fill(T.setN, { s: pad(nextSet.number) })} <ChevronRight className="size-4" aria-hidden />
                    </button>
                  )
                )}
              </div>
            </>
          }
        >
          <div className="dk-practice__head">
            <h3>
              {meetingName(meeting)} · {setName} <span className="dk-tag">{lvl}</span>
            </h3>
          </div>

          <section className="gr-pattern">
            <div className="gr-pattern__main">
              <h2 lang="ja" data-testid="vocabulary-term">
                {furigana && d.reading && d.reading !== d.term ? (
                  <ruby>
                    {d.term}
                    <rp>(</rp>
                    <rt>{d.reading}</rt>
                    <rp>)</rp>
                  </ruby>
                ) : (
                  d.term
                )}
              </h2>
              <p className="gr-pattern__meaning" data-testid="vocabulary-meaning">
                <Mean m={M.word(d)} />
              </p>
              <div className="gr-pattern__actions">
                <button type="button" className="mcl-outline-btn" onClick={() => speakJa(d.term)} title={T.listen}>
                  <Volume2 className="size-4" aria-hidden /> <span className="sr-only">{T.listen}</span>
                </button>
                <button
                  type="button"
                  className={`mcl-outline-btn${d.bookmarked ? " is-on" : ""}`}
                  aria-pressed={d.bookmarked}
                  disabled={busy}
                  onClick={() => void saveState({ bookmarked: !d.bookmarked })}
                  data-testid="vocabulary-bookmark" title={d.bookmarked ? T.bookmarked : T.bookmark}>
                  <Bookmark className="size-4" aria-hidden /> <span className="sr-only">{d.bookmarked ? T.bookmarked : T.bookmark}</span>
                </button>
              </div>
            </div>
          </section>

          <section aria-labelledby="vc-parts">
            {sec(<Sprout className="size-4" />, T.wordParts, "vc-parts")}
            {!kanjiOf(d.term).length || parts?.length === 0 ? (
              <p className="mcl-note">{T.noParts}</p>
            ) : !parts ? (
              <div className="dk-skeleton h-16" />
            ) : (
              <>
                <p className="dk-muted">{T.partsLead}</p>
                <ul className="dk-rec-grid" data-testid="vocabulary-parts">
                  {parts.map((c) => (
                    <li key={c.character}>
                      <Link href={`/kanji/learn?char=${encodeURIComponent(c.character)}`} className="dk-rec gr-rec">
                        <span className="gr-rec__pattern" lang="ja">
                          {c.character}
                        </span>
                        <span className="dk-rec__body">
                          <b>
                            <Mean m={M.kanji(c, 2)} />
                          </b>
                          <small lang="ja">{[...c.on.slice(0, 2), ...c.kun.slice(0, 2)].map((r) => r.reading).join("・")}</small>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="gr-examples" aria-labelledby="vc-examples">
            {sec(<FileText className="size-4" />, T.examples, "vc-examples")}
            {d.examples.length === 0 ? (
              <p className="mcl-note">{T.noExamples}</p>
            ) : (
              <ol>
                {d.examples.map((ex) => (
                  <li key={ex.ja} className="gr-example" data-testid="vocabulary-example">
                    <Volume2 className="gr-example__icon size-4" aria-hidden />
                    <div>
                      {furigana && ex.tokens.length ? (
                        <FuriganaText tokens={ex.tokens} target={d.term} overlap className="gr-example__ja" />
                      ) : (
                        <p lang="ja" className="gr-example__ja">
                          {ex.ja}
                        </p>
                      )}
                      {showTr && M.example(ex).text && (
                        <p className="gr-example__tr" data-collect-ignore>
                          <Mean m={M.example(ex)} />
                        </p>
                      )}
                      {ex.source !== "tatoeba" && (
                        <small className="kj-src">
                          {t(
                            k(
                              ex.source === "question"
                                ? "kt.dari_soal_yang_kamu_simpan"
                                : ex.source === "ai"
                                  ? "kt.dibuat_ai_perlu_dicek2"
                                  : "kt.ditulis_sendiri",
                            ),
                          )}
                        </small>
                      )}
                    </div>
                    <button type="button" className="gr-play" onClick={() => speakJa(ex.ja)} aria-label={T.listen}>
                      <PlayCircle className="size-5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {d.questions.length > 0 && (
            <section className="gr-field" data-testid="vocabulary-questions">
              <h4>{T.questions}</h4>
              <ul className="gr-chips">
                {d.questions.map((q) => (
                  <li key={q.id}>
                    <Link href={learnerQuestionPath(q.id)} lang="ja">
                      {q.sentence || q.snippet}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </TabColumns>
      </div>
    ));

  const slideTab =
    notReady ??
    (d && (
      <div className="dk-slide">
        <div className="dk-practice__head">
          <h3>
            {T.slideTitle} <span lang="ja">{d.term}</span>
          </h3>
          <TabTools>{nav}</TabTools>
        </div>
        <SlideReader text={[d.term, ...d.examples.map((ex) => ex.ja)].join("\n")} />
      </div>
    ));

  const materialsList = (
    <div className="mcl-drawer-stack" data-testid="vocabulary-materials">
      <b>{fill(T.materialsTitle, { s: set ? pad(set.number) : "…" })}</b>
      {failedNow || noWords ? (
        <p className="mcl-note">{failedNow ? T.failed : fill(T.levelEmpty, { l: level ?? 5 })}</p>
      ) : !items.length ? (
        <div className="dk-skeleton h-16" />
      ) : (
        <ul className="mcl-materials">
          {items.map((w) => (
            <li key={w.vocabulary_id}>
              <Link href={`/vocabulary/learn?level=${level}&set=${setId}&word=${w.vocabulary_id}`} aria-current={w === shown ? "true" : undefined}>
                <BookOpenText className="size-4" aria-hidden />
                <span lang="ja">{w.term}</span>
                <small>{mean(w)}</small>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {missing > 0 && (
        <div className="mcl-actions">
          <button type="button" className="mcl-outline-btn" disabled={translating} onClick={() => void translate()} title={t(k("kt.memakai_kuota_ai_hasil_ditandai"))} data-testid="vocabulary-translate">
            <Languages className="size-4" aria-hidden /> {translating ? t(k("kt.melengkapi")) : t(k("kt.lengkapi_arti_indonesia_missingid"), { missingId: missing })}
          </button>
        </div>
      )}
      {trMsg && (
        <p className="mcl-note" role="alert">
          {trMsg}
        </p>
      )}
    </div>
  );

  const board: VirtualBoard | null = d
    ? {
        heading: d.term,
        reading: d.reading !== d.term ? d.reading : null,
        meaning: mean(d),
        examples: d.examples.map((ex) => ({ ja: ex.ja, tokens: ex.tokens.length ? ex.tokens : undefined, tr: M.example(ex).text })),
      }
    : null;
  const addHref = addMaterialHref({ program: "jlpt", course: "vocabulary", cls: `n${level ?? 5}` });
  const practiceTab = (
    <div data-testid="vocabulary-practice">
      <MeaningLang className="is-bar" />
      {failedNow || noWords ? (
        emptyView
      ) : set && level && meetingWords.length ? (
        <VocabPractice
          setId={set.id}
          meeting={meeting}
          name={`${setName} · ${meetingName(meeting)}`}
          words={meetingWords}
          pool={items}
          level={level}
          board={board}
          mode={params.get("drill")}
          source={params.get("source")}
          onParams={setParam}
          onItem={setExamItem}
          addHref={user?.role === "admin" ? addHref : null}
        />
      ) : (
        loadingView
      )}
    </div>
  );

  const context = shown
    ? `Kosakata JLPT ${lvl}: ${shown.term} (${shown.reading}), arti: ${[shown.meaning_id, ...shown.meanings_en.slice(0, 3)].filter(Boolean).join(", ")}. Contoh: ${d?.examples[0]?.ja ?? "-"}`
    : VOCABULARY_TRACK;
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
      content: <SenseiChat key={shownId ?? "none"} questionId={examItem?.id} context={context} suggestions={T.askSensei} />,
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
  const tabs = [
    { id: "class", label: "Class", content: classTab },
    { id: "slide", label: "Slide", content: slideTab },
    { id: "material", label: t(k("classShell.materials")), content: materialsList },
    { id: "practice", label: t(k("intro.practiceTab")), content: practiceTab },
  ];

  // Satu pertemuan = 10 kata, selesai bila semuanya dikuasai. Riwayat = latihan kosakata level ini yang tersimpan di server.
  const { history, average, historyError } = useClassHistory("vocabulary", level);
  const groups = Array.from({ length: meetings }, (_, i) => items.slice(i * MEETING_SIZE, (i + 1) * MEETING_SIZE));
  const meetingsDone = groups.filter((x) => x.every(isMastered)).length;
  const few = (list: VocabWord[], n: number) => list.slice(0, n).map((w) => w.term).join("、");
  const search = wordId ? "" : (wordParam ?? (view === "dashboard" ? (params.get("q") ?? "") : ""));
  const dashboard: ClassDashboardData = {
    course: "vocabulary",
    level: lvl || null,
    jlpt: true,
    module: setName,
    next: shown ? { n: meeting, ja: few(meetingWords, 3), goal: meetingWords.slice(0, 3).map((w) => mean(w).split(/[,;]/)[0]).filter(Boolean).join(", ") } : loadError || (setItems && !setItems.length) ? null : undefined,
    steps: "意味 漢字 例文 使う 勝負",
    lessons: groups.map((g, i) => {
      const first = g.find((w) => !isMastered(w)) ?? g[0];
      return { id: String(i), n: i + 1, ja: few(g, 2), href: `${pathname}?view=class&tab=board&level=${level}&set=${setId}&word=${first.vocabulary_id}`, done: g.every(isMastered), now: i + 1 === meeting };
    }),
    moduleCount: items.length ? { done: meetingsDone, total: meetings, unit: "meeting" } : null,
    history,
    historyError,
    average,
    enterParams: setId && shownId ? { level: String(level), set: setId, word: shownId } : undefined,
    extra: () => (
      <>
        <SenseiLessonStrip program="jlpt" kinds={["vocabulary"]} />
        {level && <VocabWordCenter key={search} level={level} onLevel={pickLevel} sets={setItems} setsFailed={!!sets?.error} currentSet={setId} search={search} found={!!search || params.get("list") === "found"} />}
      </>
    ),
  };

  const virtualLesson: VirtualLesson | null =
    shown && set
      ? {
          title: `${setName} · ${meetingName(meeting)} – ${shown.term}`,
          board,
          objectives: T.goals.map((x) => fill(x, { c: shown.term })),
          context,
          explainPrompt: fill(T.explainPrompt, { c: shown.term }),
          live: {
            label: T.boardTitle,
            node: (
              <VocabLiveBoard
                userId={user?.id ?? "guest"}
                word={shown}
                detail={d}
                parts={parts}
                meeting={meetingWords}
                pool={items}
                meetingLabel={meetingName(meeting)}
                busy={busy}
                onPick={go}
                onNext={idx < items.length - 1 ? () => go(items[idx + 1]) : nextSet ? () => pickSet(nextSet.id) : null}
                onMastered={() => void saveState({ status: "mastered" })}
              />
            ),
          },
        }
      : null;

  return (
    <ClassShell
      dashboard={dashboard}
      virtualLesson={virtualLesson}
      // Pembahasan soal hanya ikut dicari setelah soalnya dijawab (docs/60), kalau belum ada tetap pembahasan katanya.
      explain={shownId ? { keys: [...(examItem?.answered ? [`question:${examItem.id}`] : []), `vocab:${shownId}`] } : null}
      backFallback={PROGRAMS_HREF}
      crumbs={[PROGRAM_CRUMB, { label: KANJI_VOCABULARY_CLASS, href: KANJI_VOCABULARY_PAGE }, ...(setName ? [{ label: `${lvl} · ${setName}` }] : [])]}
      eyebrow={`MANABI VOCABULARY${lvl ? ` · ${lvl}` : ""}`}
      title={`${VOCABULARY_TRACK}${setName ? ` – ${setName}` : ""}`}
      titleJa="語彙"
      subtitle={
        <>
          {lvl && `JLPT ${lvl}`}
          {shown && (
            <>
              <span className="mcl-sep">|</span>
              {meetingName(meeting)} – <span lang="ja">{shown.term}</span>
            </>
          )}
        </>
      }
      roadmap={roadmap}
      levels={{ current: level, available: withWords, onPick: pickLevel, testId: "vocabulary-level", jft: "/course/jft/vocabulary?view=class&tab=board" }}
      tabs={tabs}
      onTab={(id) => setParam({ tab: id, room: null })}
      tools={tools}
      canAddMaterial={user?.role === "admin"}
      addMaterialHref={addHref}
      collectModule="other"
    />
  );
}
