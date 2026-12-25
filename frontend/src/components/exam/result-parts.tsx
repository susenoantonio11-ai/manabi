"use client";

/** Bagian yang sama di semua hasil ujian dan kuis (docs/125): nama ruang, jalan pulang, kartu pelajaran, dan soal yang dibuka lagi. */
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { nextSteps, TYPE_JA } from "@/components/landing/exam-room-data";
import { isPreviewId } from "@/lib/exam-preview";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { localizeTitle } from "@/lib/i18n/server-text";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";
import { CLASS_HREF, CLASS_JA, JFT_PARTS } from "./exam-format";
import type { FullView } from "./full-view";
import { Explanation, QuestionContent } from "./jlpt-question";
import type { Reading } from "./jlpt-tools";
import { PaperQuestion, RoomTools } from "./room-parts";
import type { RoomText } from "./room-text";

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

export function useNames(s: PracticeSession, T: RoomText) {
  const { t } = useI18n();
  if (isJft(s)) return { kind: T.jft, title: T.jft, ja: "国際交流基金日本語基礎テスト　模擬試験" };
  const cats = [...new Set(s.items.map((x) => x.category))];
  const kind = s.instant_feedback ? T.quiz : T.classExam;
  const named = s.mode === "exam" || s.mode === "random";
  return {
    kind,
    title: named ? [kind, cats.length === 1 && t(`practice.cat_${cats[0]}` as I18nKey), s.level && `N${s.level}`].filter(Boolean).join(" ") : localizeTitle(s.title),
    ja: `${s.instant_feedback ? "クイズ" : "クラス試験"}　${cats.length === 1 ? CLASS_JA[cats[0]] : "全科目"}`,
  };
}

/** Halaman pelajaran untuk satu soal: polanya bila tercatat, kalau tidak kelasnya di level atau program yang sama. */
export const lessonHref = (i: SessionItem, s: PracticeSession) =>
  i.grammar_id ? `/grammar/learn?point=${i.grammar_id}` : isJft(s) ? nextSteps(i.category, "jft", 0)[0] : s.level ? nextSteps(i.category, "jlpt", s.level)[0] : CLASS_HREF[i.category];
const lessonName = (i: SessionItem) => i.grammar_ja ?? [CLASS_JA[i.category], i.question_type && TYPE_JA[i.question_type]].filter(Boolean).join("　");

/** Jawaban salah dikelompokkan menurut pelajarannya, yang terbanyak dulu. */
export function lessonsOf(items: SessionItem[]): [name: string, wrong: SessionItem[]][] {
  const groups = new Map<string, SessionItem[]>();
  for (const x of items.filter(isWrong)) groups.set(lessonName(x), [...(groups.get(lessonName(x)) ?? []), x]);
  return [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
}

/** Kenapa salah, pelajarannya, lalu dicoba lagi. */
export function WayHome({ T, s, item, no, children }: { T: RoomText; s: PracticeSession; item: SessionItem; no: number | string; children: ReactNode }) {
  const { t } = useI18n();
  const key = item.options.find((o) => o.id === item.answer?.correct_option_id)?.text_ja ?? "";
  return (
    <section className="rx-way" data-testid="way-home">
      <h3 className="jh-serif">{fill(T.way, { n: no })}</h3>
      <ol>
        <li>
          <i aria-hidden>{no}</i>
          <div>
            <b>{T.why}</b>
            <p>{item.explanation?.trim() || fill(T.noWhy, { x: key })}</p>
            {item.answer_origin === "ai_suggested" && <p>{t("ses.kunci_masih_saran_ai_belum")}</p>}
            {item.translation_id && <p>{item.translation_id}</p>}
            {item.transcript_ja && (
              <details>
                <summary>{t("ses.skrip_audio")}</summary>
                <p lang="ja">{item.transcript_ja}</p>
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
          <Link href={lessonHref(item, s)} target="_blank" className="rx-btn">
            {T.openLesson}
          </Link>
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

/** Soal yang dibuka dari lembar jawaban. Layar bergulir ke soalnya saat pertama dibuka. */
export function useOpened(items: SessionItem[]) {
  const [id, open] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (id) card.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [id]);
  const index = items.findIndex((x) => x.question_id === id);
  return { card, open, index, item: items[index] as SessionItem | undefined };
}

export function OpenedQuestion({ T, s, items, opened, view, reading, onReading, label, note, no, busy, onRetry }: { T: RoomText; s: PracticeSession; items: SessionItem[]; opened: ReturnType<typeof useOpened>; view: FullView; reading: Reading; onReading: (p: Partial<Reading>) => void; label: string; note: string; no: string; busy: boolean; onRetry: (ids: string[]) => void }) {
  const { card, index, item, open } = opened;
  if (!item) return null;
  return (
    <div ref={card} className="rx-opened" data-testid="result-question">
      <RoomTools T={T} s={s} item={item} reading={reading} onReading={onReading} answered={s.answered}>
        <button type="button" className="rx-btn is-end" onClick={() => open(null)}>
          {T.close}
        </button>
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
export function Numbers({ T, rows, onOpen }: { T: RoomText; rows: { id: string; tag: string; green: boolean }[]; onOpen: (id: string) => void }) {
  return (
    <p className="rx-nums">
      {rows.map((x) => (
        <button key={x.id} type="button" className={x.green ? "is-green" : undefined} onClick={() => onOpen(x.id)} aria-label={`${T.openQ} ${x.tag}`}>
          {x.tag}
        </button>
      ))}
    </p>
  );
}
