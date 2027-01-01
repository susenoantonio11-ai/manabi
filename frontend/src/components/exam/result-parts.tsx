"use client";

/** Bagian yang sama di semua hasil ujian dan kuis (docs/125): nama ruang, jalan pulang, kartu pelajaran, dan soal yang dibuka lagi. */
import { ScriptText } from "@/components/study-room/script-text";
import { usePrefs } from "@/components/study-room/use-prefs";
import { useItemNotes } from "@/lib/question-notes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { TYPE_JA } from "@/components/landing/exam-room-data";
import { isPreviewId } from "@/lib/exam-preview";
import { readSpot, saveSpot, withReturn, type Spot } from "@/lib/exam-return";
import { sessionRules } from "@/lib/exam-setup";
import { useI18n, type AuthLocale, type I18nKey } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";
import type { Category } from "@/lib/schemas";
import { CLASS_JA, JFT_PARTS } from "./exam-format";
import type { FullView } from "./full-view";
import { Explanation, QuestionContent } from "./jlpt-question";
import type { Reading } from "./jlpt-tools";
import { PaperQuestion, RoomTools } from "./room-parts";
import type { RoomText } from "./room-text";
import { SETUP_TEXT } from "./setup/setup-text";

export const isWrong = (i: SessionItem) => i.revealed && !i.answer?.is_correct;
export const isJft = (s: PracticeSession) => s.source === "jft";
export const roomClass = (full: boolean, passage: boolean) => ["jh mcl-scope exr sim rx", full && "is-fullview", passage && "has-passage"].filter(Boolean).join(" ");

/** Bagian simulasi JFT yang ada soalnya. `from` = nomor pertama bagian itu. */
export function jftParts(items: SessionItem[]) {
  let from = 1;
  return JFT_PARTS.flatMap(({ ja, cats }) => {
    const of = items.filter((x) => cats.includes(x.category));
    if (!of.length) return [];
    from += of.length;
    return [{ ja, items: of, from: from - of.length }];
  });
}
/** Urutan soal JFT mengikuti empat bagian ujian, soal dari bacaan yang sama berdampingan. */
export function jftOrder(items: SessionItem[]): SessionItem[] {
  return JFT_PARTS.flatMap(({ cats }) => {
    const groups = new Map<string, SessionItem[]>();
    for (const x of items) {
      if (!cats.includes(x.category)) continue;
      const key = x.passage_id ?? x.passage_ja ?? x.question_id;
      groups.set(key, [...(groups.get(key) ?? []), x]);
    }
    return [...groups.values()].flat();
  });
}

/** Ujian asal soalnya. Persiapan JFT dari menu Atur ujianmu tidak punya level JLPT. */
const examOf = (s: PracticeSession): "jlpt" | "jft" => (isJft(s) || (sessionRules(s) && !s.level) ? "jft" : "jlpt");
export function useNames(s: PracticeSession, T: RoomText) {
  const { t, locale } = useI18n();
  if (isJft(s)) return { kind: T.jft, title: T.jft, ja: "国際交流基金日本語基礎テスト　模擬試験" };
  const cats = [...new Set(s.items.map((x) => x.category))];
  const quiz = s.mode !== "exam" && s.instant_feedback;
  const rules = sessionRules(s);
  const prep = rules?.kind === "prep";
  const kind = prep ? SETUP_TEXT[locale].kinds.prep : s.mode === "random" || quiz ? T.quiz : T.classExam;
  const named = s.mode === "exam" || s.mode === "random";
  return {
    kind,
    title: named ? [kind, cats.length === 1 && t(`practice.cat_${cats[0]}` as I18nKey), s.level ? `N${s.level}` : examOf(s) === "jft" && "JFT"].filter(Boolean).join(" ") : localizeTitle(s.title),
    ja: `${prep ? "準備" : kind === T.quiz ? "クイズ" : "クラス試験"}　${cats.length === 1 ? CLASS_JA[cats[0]] : "全科目"}`,
  };
}

/** Kelas yang langsung membuka pelajarannya, tidak lewat halaman depan Smart Classroom. */
export function lessonPage(cat: Category, exam: "jlpt" | "jft", level: number | null) {
  if (cat === "listening") return "/practice/choukai/learning/class?view=class"; // tanpa paket, kelas membuka percakapan MANABI
  if (exam === "jft") return `/course/jft/${cat}?view=class`;
  return `${{ kanji: "/kanji/learn", vocabulary: "/vocabulary/learn", grammar: "/grammar/learn", reading: "/practice/reading/class" }[cat]}?${level ? `level=${level}&` : ""}view=class`;
}
/** Pelajaran untuk satu soal: polanya, kanjinya, atau kelasnya di level atau program yang sama. */
export function lessonHref(i: SessionItem, exam: "jlpt" | "jft", level: number | null) {
  if (i.grammar_id) return `/grammar/learn?point=${i.grammar_id}&view=class`;
  const kanji = i.category === "kanji" && `${i.target_text ?? ""}${keyOf(i)?.text_ja ?? ""}`.match(/\p{Script=Han}/u)?.[0];
  if (kanji && kanji !== "々") return `/kanji/learn?char=${encodeURIComponent(kanji)}&view=class`;
  return lessonPage(i.category, exam, level);
}
const keyOf = (i: SessionItem) => i.options.find((o) => o.id === i.answer?.correct_option_id);
/** Pilihan 聴解 yang hanya diucapkan ditulis nomornya saja. */
const optionText = (o: SessionItem["options"][number]) => (o.text_ja.trim() === `${o.position}` ? `${o.position}` : `${o.position}　${o.text_ja}`);

/** Tautan pelajaran yang membawa alamat hasil dan soalnya, supaya Kembali pulang ke soal yang sama. */
function LessonLink({ T, s, item, at }: { T: RoomText; s: PracticeSession; item: SessionItem; at: Spot }) {
  const path = usePathname();
  return (
    <Link href={withReturn(lessonHref(item, examOf(s), s.level ?? null), `${path}?${at}=${item.question_id}`)} onClick={() => saveSpot(at, item.question_id)} className="rx-btn" data-testid="open-lesson">
      {T.openLesson}
    </Link>
  );
}

/** Dua kalimat pertama penjelasan yang tersimpan. */
const brief = (text: string) => (text.match(/[^.。!?！？\n]+[.。!?！？\n]*/g) ?? [text]).slice(0, 2).join("").trim();
/** Alasan singkat dari data soal: pola yang diuji, lalu catatan yang sudah tertulis. Tidak pernah dikarang. */
function reasonsOf(i: SessionItem, locale: AuthLocale, T: RoomText, full = false) {
  const meaning = locale === "ja" ? null : (i.grammar_meaning?.[locale] ?? i.grammar_meaning?.id);
  const pattern = i.grammar_ja && [fill(T.usesPattern, { x: i.grammar_ja }), meaning].filter(Boolean).join(": ");
  const text = i.explanation?.trim();
  const written = [i.why_key ?? (text && (full ? text : brief(text))), i.why_mine, ...(i.why_points ?? [])].filter((x): x is string => !!x);
  const shown = full ? written.length : 3;
  return { list: [pattern, ...written.slice(0, shown)].filter((x): x is string => !!x), text: text && text !== written[0] ? text : null, written: written.length > 0 };
}

/** Pilihan pertama untuk setiap jawaban salah: jawaban yang benar dan alasannya, langsung terbaca. */
export function ShortWhy({ T, item: plain, full }: { T: RoomText; item: SessionItem; /** Seluruh alasan yang tersimpan, untuk satu soal yang sedang dibuka. */ full?: boolean }) {
  const { t, locale } = useI18n();
  const [prefs] = usePrefs();
  const item = useItemNotes(plain, prefs.lang);
  const key = keyOf(item);
  const { list, written } = reasonsOf(item, locale, T, full);
  return (
    <div className="rx-why" data-testid="short-why">
      {key && (
        <p>
          {T.key}: <b lang="ja">{optionText(key)}</b>
        </p>
      )}
      {list.length > 0 && (
        <ul>
          {list.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
      {!written && <p>{T.noWhy}</p>}
      {item.answer_origin === "ai_suggested" && <p>{t("ses.kunci_masih_saran_ai_belum")}</p>}
    </div>
  );
}

/** Alasan singkat di kartu hasil, lalu dua pilihan yang lebih dalam: penjelasan panjang di soalnya, dan pelajarannya. */
export function WhyCard({ T, s, item, no, onDeeper }: { T: RoomText; s: PracticeSession; item: SessionItem; no: string; onDeeper: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (readSpot("why") === item.question_id) box.current?.scrollIntoView({ block: "center" });
  }, [item.question_id]);
  const mine = item.options.find((o) => o.id === item.answer?.selected_option_id);
  return (
    <div ref={box} className="rx-whycard" data-testid="why-card">
      <h3>{fill(T.whyNo, { n: no })}</h3>
      <p lang="ja">{item.stem_ja}</p>
      <p>{mine ? fill(T.picked, { x: mine.text_ja }) : T.skipped}</p>
      <ShortWhy T={T} item={item} />
      <p className="rx-actions">
        <button type="button" className="rx-btn" onClick={onDeeper} data-testid="deeper">
          {T.deeper}
        </button>
        <LessonLink T={T} s={s} item={item} at="why" />
      </p>
    </div>
  );
}

/** Kartu satu pelajaran: nomor yang salah, dan alasan singkat untuk nomor yang dipilih. */
export function LessonWhy({ T, s, wrong, tagOf, onDeeper }: { T: RoomText; s: PracticeSession; wrong: SessionItem[]; tagOf: (x: SessionItem) => string; onDeeper: (id: string) => void }) {
  const [id, pick] = useState(() => readSpot("why"));
  const item = wrong.find((x) => x.question_id === id) ?? wrong.find((x) => !x.recovered) ?? wrong[0];
  return (
    <>
      {wrong.length > 1 && <Numbers rows={wrong.map((x) => ({ id: x.question_id, tag: tagOf(x), green: x.recovered }))} current={item.question_id} label={T.whyNo} onOpen={pick} />}
      <WhyCard key={item.question_id} T={T} s={s} item={item} no={tagOf(item)} onDeeper={() => onDeeper(item.question_id)} />
    </>
  );
}

/** Bentuk soalnya, tanpa nama pola. */
export const typeName = (i: SessionItem) => (i.question_type && TYPE_JA[i.question_type]) || CLASS_JA[i.category];

const lessonName = (i: SessionItem) => i.grammar_ja ?? [CLASS_JA[i.category], i.question_type && TYPE_JA[i.question_type]].filter(Boolean).join("　");

/** Jawaban salah dikelompokkan menurut pelajarannya, yang terbanyak dulu. */
export function lessonsOf(items: SessionItem[]): [name: string, wrong: SessionItem[]][] {
  const groups = new Map<string, SessionItem[]>();
  for (const x of items.filter(isWrong)) groups.set(lessonName(x), [...(groups.get(lessonName(x)) ?? []), x]);
  return [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
}

/** Pelajaran yang ditampilkan sebagai kartu. Selebihnya tetap bisa dibuka dari lembar jawaban. */
const LESSONS = 5;
/** Kartu pelajaran di hasil simulasi JLPT dan JFT: berapa yang salah, dan alasan singkatnya. */
export function LessonCards({ T, s, tagOf, onDeeper }: { T: RoomText; s: PracticeSession; tagOf: (x: SessionItem) => string; onDeeper: (id: string) => void }) {
  return lessonsOf(s.items)
    .slice(0, LESSONS)
    .map(([name, wrong]) => {
      const back = wrong.filter((x) => x.recovered).length;
      const same = s.items.filter((x) => x.category === wrong[0].category && x.question_type === wrong[0].question_type && x.grammar_ja === wrong[0].grammar_ja).length;
      return (
        <section key={name}>
          <h2 lang="ja">{name}</h2>
          <p>
            {fill(T.wrongOf, { n: wrong.length - back, t: same })} {back > 0 && fill(T.fixedN, { n: back })}
          </p>
          <LessonWhy T={T} s={s} wrong={wrong} tagOf={tagOf} onDeeper={onDeeper} />
        </section>
      );
    });
}

/** Kenapa salah secara singkat, penjelasan panjang dan pelajarannya, lalu dicoba lagi. */
export function WayHome({ T, s, item: plain, no, children }: { T: RoomText; s: PracticeSession; item: SessionItem; no: number | string; children: ReactNode }) {
  const { t, locale } = useI18n();
  const [prefs] = usePrefs();
  const item = useItemNotes(plain, prefs.lang);
  const { text } = reasonsOf(item, locale, T, true);
  return (
    <section className="rx-way" data-testid="way-home">
      <h3 className="jh-serif">{fill(T.way, { n: no })}</h3>
      <ol>
        <li>
          <i aria-hidden>{no}</i>
          <div>
            <b>{T.why}</b>
            <ShortWhy T={T} item={item} full />
            {(text || item.translation_id || item.transcript_ja) && (
              <details data-testid="long-why">
                <summary>{T.deeper}</summary>
                {text && <p>{text}</p>}
                {item.translation_id && <p>{item.translation_id}</p>}
                {item.transcript_ja && (
                  <>
                    <b>{t("ses.skrip_audio")}</b>
                    <p lang="ja">
                      <ScriptText text={item.transcript_ja} />
                    </p>
                  </>
                )}
              </details>
            )}
          </div>
        </li>
        <li>
          <i lang="ja" aria-hidden>
            本
          </i>
          <div>
            <b>{T.lesson}</b>
            <p lang="ja">{lessonName(item)}</p>
          </div>
          <LessonLink T={T} s={s} item={item} at="q" />
        </li>
        <li>
          <i lang="ja" className="is-again" aria-hidden>
            再
          </i>
          <div>
            <b>{T.retry}</b>
            {typeof children === "string" ? <p>{children}</p> : children}
          </div>
        </li>
      </ol>
    </section>
  );
}

/** Soal yang dibuka dari lembar jawaban, tercatat di alamat halaman. Layar bergulir ke soalnya saat dibuka dan saat pulang dari pelajaran. */
export function useOpened(items: SessionItem[]) {
  const [id, setId] = useState(() => readSpot("q") ?? readSpot("why"));
  const card = useRef<HTMLDivElement>(null);
  const open = (next: string | null) => {
    setId(next);
    saveSpot("q", next);
  };
  useEffect(() => {
    const el = card.current;
    if (!el || !id || readSpot("q") !== id) return;
    // Soal di samping lembar jawaban sudah terlihat, jadi layarnya tidak ikut bergeser
    const { top } = el.getBoundingClientRect();
    if (el.dataset.docked && top > 0 && top < innerHeight * 0.6) return;
    el.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [id]);
  const index = items.findIndex((x) => x.question_id === id);
  return { card, open, index, item: items[index] as SessionItem | undefined };
}

export function OpenedQuestion({ T, s, items, opened, view, reading, onReading, label, note, no, busy, onRetry, docked }: { T: RoomText; s: PracticeSession; items: SessionItem[]; opened: ReturnType<typeof useOpened>; /** Selalu terbuka di samping lembar jawaban, tanpa tombol Tutup. */ docked?: boolean; view: FullView; reading: Reading; onReading: (p: Partial<Reading>) => void; label: string; note: string; no: string; busy: boolean; onRetry: (ids: string[]) => void }) {
  const { card, index, item, open } = opened;
  if (!item) return null;
  return (
    <div ref={card} className="rx-opened" data-docked={docked || undefined} data-testid="result-question">
      <RoomTools T={T} s={s} item={item} reading={reading} onReading={onReading} answered={s.answered}>
        {!docked && (
          <button type="button" className="rx-btn is-end" onClick={() => open(null)}>
            {T.close}
          </button>
        )}
      </RoomTools>
      <PaperQuestion T={T} view={view} label={label} note={note} onPrev={index > 0 ? () => open(items[index - 1].question_id) : undefined} onNext={index < items.length - 1 ? () => open(items[index + 1].question_id) : undefined}>
        <QuestionContent s={s} item={item} furigana={reading.furigana} onChoose={() => undefined} tags={{ key: T.key, mine: T.mine }}>
          {isWrong(item) ? (
            <WayHome T={T} s={s} item={item} no={no}>
              {item.recovered ? (
                <p>{fill(T.retryRight, { n: no })}</p>
              ) : isPreviewId(s.id) ? (
                <p>{T.sampleRetry}</p>
              ) : (
                <button type="button" className="rx-btn" disabled={busy} onClick={() => onRetry([item.question_id])}>
                  {fill(T.redo, { n: 1 })}
                </button>
              )}
            </WayHome>
          ) : (
            <Explanation item={item} />
          )}
        </QuestionContent>
      </PaperQuestion>
    </div>
  );
}

/** Tombol nomor soal, kuning = salah, hijau = sudah benar setelah diulang. */
export function Numbers({ rows, current, label, onOpen }: { rows: { id: string; tag: string; green: boolean }[]; /** Nomor yang alasannya sedang tampil. */ current?: string; /** Nama tombol, {n} = nomornya. */ label: string; onOpen: (id: string) => void }) {
  return (
    <p className="rx-nums">
      {rows.map((x) => (
        <button key={x.id} type="button" className={x.green ? "is-green" : undefined} aria-pressed={current ? current === x.id : undefined} onClick={() => onOpen(x.id)} aria-label={fill(label, { n: x.tag })}>
          {x.tag}
        </button>
      ))}
    </p>
  );
}
