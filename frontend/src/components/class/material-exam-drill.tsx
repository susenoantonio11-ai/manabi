"use client";

/**
 * Soal JLPT dan JFT di tab Latihan Kanji, Grammar, Vocabulary, Reading, dan Choukai Master Class (docs/112 sampai docs/116),
 * pengganti halaman Practice yang lama. Soal nyata dari Learning Materials (use-material-session.ts), dilanjutkan otomatis,
 * kunci dan pembahasan baru tampil setelah menjawab. Belum ada materi = status kosong yang jujur.
 */
import Link from "next/link";
import { useEffect } from "react";
import { BookOpenText, ChevronLeft, ChevronRight, RotateCcw, ScrollText, Settings2 } from "lucide-react";
import { PracticeAudio } from "@/components/choukai/practice-audio";
import { SlideReader } from "@/components/class/slide-reader";
import { FullArea, ReadSplit } from "@/components/exam/full-view";
import { useMaterialSession } from "@/components/class/use-material-session";
import { firstOpen, QuestionBlock } from "@/components/reading/question-block";
import { DOKKAI_LEVELS } from "@/components/reading/dokkai-data";
import { examSetupHref } from "@/lib/exam-room";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const k = (key: string) => key as I18nKey;

const ECO = {
  kanji: { ns: "kanjiEco", jft: "/course/jft/kanji" },
  grammar: { ns: "grammarEco", jft: "/course/jft/grammar" },
  vocabulary: { ns: "vocabEco", jft: "/course/jft/vocabulary" },
  reading: { ns: "dokkai", jft: "/course/jft/reading" },
  listening: { ns: "choukaiEco", jft: "/course/jft/choukai" },
} as const;

/** passage = bacaan soal ini bila semua soalnya sudah dijawab, karena pembahasan bacaan membuka semua jawabannya. */
export type ExamItem = { id: string; answered: boolean; passage: string | null };

export function MaterialExamDrill({
  category,
  levelParam,
  defaultLevel,
  materialId,
  position,
  onParams,
  onItem,
  manage,
}: {
  category: keyof typeof ECO;
  levelParam: string | null;
  /** Level pelajaran yang sedang dipelajari, dipakai sebelum siswa memilih level. */
  defaultLevel: number;
  materialId: string | null;
  /** Nomor soal dari alamat (?q=). Kosong = soal pertama yang belum dijawab. */
  position: number | null;
  onParams: (patch: Record<string, string | null>) => void;
  onItem: (item: ExamItem | null) => void;
  manage: boolean;
}) {
  const { t } = useI18n();
  const { ns, jft } = ECO[category];
  const { isJft, level, materials, session, loading, error, busy, answer, answerError, restart } = useMaterialSession({ category, levelParam, savedLevel: defaultLevel, materialId });
  const items = session?.items ?? [];
  const total = items.length;
  const pos = Math.max(1, Math.min(position ?? firstOpen(session), total || 1));
  const item = items.find((x) => x.position === pos) ?? null;
  const label = isJft ? "JFT" : `N${level}`;
  const answered = items.filter((x) => x.answer?.selected_option_id).length;
  const correct = items.filter((x) => x.answer?.is_correct).length;

  const id = item?.question_id ?? null;
  const done = !!item?.answer?.selected_option_id;
  const passage = item?.passage_id && items.every((x) => x.passage_id !== item.passage_id || x.answer) ? item.passage_id : null;
  useEffect(() => onItem(id ? { id, answered: done, passage } : null), [id, done, passage, onItem]);

  // Naskah audio membuka jawabannya, jadi di soal mendengar baru tampil setelah menjawab
  const listening = category === "listening";
  const script = listening ? item?.transcript_ja?.trim() || item?.passage_ja?.trim() || null : null;
  const reading = script ?? item?.passage_ja?.trim();

  const go = (n: number) => onParams({ q: String(n) });
  return (
    <div className="kj-exam" data-testid={`${category}-exam`}>
      <div className="kj-exam__bar">
        <div className="dk-roadmap-levels" role="group" aria-label={t(k("dokkai.pickLevel"))}>
          {[...DOKKAI_LEVELS.map(String), "jft"].map((l) => {
            const on = l === "jft" ? isJft : !isJft && level === Number(l);
            return (
              <button
                key={l}
                type="button"
                aria-pressed={on}
                className={`dk-level is-sm${on ? " is-on" : ""}`}
                onClick={() => onParams({ level: l, material: null, q: null })}
                data-testid={`${category}-exam-level-${l}`}
              >
                {l === "jft" ? "JFT" : `N${l}`}
              </button>
            );
          })}
        </div>
        {materials.length > 1 && (
          <label className="kj-exam__material">
            <span>{t(k("kanjiEco.examMaterial"))}</span>
            <select value={materialId ?? ""} onChange={(e) => onParams({ material: e.target.value || null, q: null })} data-testid={`${category}-exam-material`}>
              <option value="">{t(k(`${ns}.allMaterials`))}</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({t("reading.questions", { n: m.readingCount })})
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {loading ? (
        <div className="grid gap-3" aria-busy="true">
          <div className="dk-skeleton h-10" />
          <div className="dk-skeleton h-48" />
        </div>
      ) : !item ? (
        <div className="kj-exam__empty" role="status" data-testid={`${category}-exam-empty`}>
          <b>{error === "failed" ? t("reading.errorTitle") : t(k(`${ns}.examEmptyTitle`), { level: label })}</b>
          <p>{error === "failed" ? t("reading.errorBody") : t(k(`${ns}.${isJft ? "jftEmpty" : "emptyLevel"}`), { level: label })}</p>
          <div className="mcl-actions">
            {isJft && (
              <Link href={jft} className="mcl-outline-btn">
                <BookOpenText className="size-4" aria-hidden /> {t(k(`${ns}.openJft`))}
              </Link>
            )}
            {manage && (
              <Link href="/resources/question-bank" className="mcl-outline-btn">
                <Settings2 className="size-4" aria-hidden /> {t(k("dokkai.manage"))}
              </Link>
            )}
          </div>
        </div>
      ) : (
        <FullArea testId={`${category}-exam-full`}>
          <div className="dk-practice__head">
            <span data-testid={`${category}-exam-progress`}>{t(k("kanjiEco.examProgress"), { a: answered, n: total, c: correct })}</span>
            <div className="dk-qnav">
              <button type="button" className="dk-icon-btn" disabled={pos <= 1} onClick={() => go(pos - 1)} aria-label={t(k("dokkai.prev"))}>
                <ChevronLeft className="size-4" aria-hidden />
              </button>
              <span>{t(k("dokkai.questionOf"), { n: pos, total })}</span>
              <button type="button" className="dk-icon-btn" disabled={pos >= total} onClick={() => go(pos + 1)} aria-label={t(k("dokkai.next"))} data-testid={`${category}-exam-next`}>
                <ChevronRight className="size-4" aria-hidden />
              </button>
            </div>
          </div>
          {item.source_title && <p className="dk-muted">{item.source_title}</p>}
          <ReadSplit
            passage={listening ? null : (item.passage_ja ?? null)}
            read={
              <>
                {item.prompt_ja && (
                  <p className="gr-question-head__prompt" lang="ja">
                    {item.prompt_ja}
                  </p>
                )}
                {listening &&
                  (item.audio_asset_id ? (
                    <PracticeAudio
                      key={`${item.question_id}-${item.audio_asset_id}`}
                      assetId={item.audio_asset_id}
                      startMs={item.audio_start_ms ?? null}
                      endMs={item.audio_end_ms ?? null}
                      label={t(k("dokkai.questionN"), { n: item.position })}
                    />
                  ) : (
                    <p className="mcl-note" role="status" data-testid="listening-exam-noaudio">
                      {t(k("choukaiEco.noAudio"))}
                    </p>
                  ))}
                {!listening && item.passage_ja && (
                  <article className="dk-passage" lang="ja">
                    {item.passage_ja}
                  </article>
                )}
              </>
            }
          >
            <QuestionBlock
              item={item}
              busy={busy}
              numbered={listening}
              onAnswer={(option) =>
                // Nomornya ditulis di alamat supaya umpan balik tetap terlihat (tanpa ?q soal lompat ke yang belum dijawab)
                void answer(item, option).then((saved) => saved && !position && go(pos))
              }
            />
            {answerError && (
              <p className="mcl-note" role="alert">
                {answerError}
              </p>
            )}
            {listening && !done && <p className="mcl-note">{t(k("choukaiEco.scriptAfter"))}</p>}
            {done && script && (
              <section className="ck-transcript" data-testid="listening-exam-script">
                <h4>
                  <ScrollText className="size-4" aria-hidden /> {t(k("choukaiEco.transcriptTitle"))}
                </h4>
                <p className="ck-script" lang="ja">
                  {script}
                </p>
              </section>
            )}
            {/* Furigana membuka cara baca, jadi pembaca baru ditawarkan setelah menjawab. Di soal membaca bukan cara bacanya yang diuji. */}
            {(done || category === "reading") && (
              <details className="kj-exam__reader" data-testid={`${category}-exam-reader`}>
                <summary>{t(k("kanjiEco.examReader"))}</summary>
                <SlideReader text={reading ? `${reading}\n${item.stem_ja}` : item.stem_ja} questionId={item.question_id} />
              </details>
            )}
          </ReadSplit>
          <div className="mcl-actions">
            {done && pos < total && (
              <button type="button" className="dk-btn" onClick={() => go(pos + 1)} data-testid={`${category}-exam-continue`}>
                {t(k("dokkai.nextQuestion"))} <ChevronRight className="size-4" aria-hidden />
              </button>
            )}
            {answered > 0 && (
              <button
                type="button"
                className="mcl-outline-btn"
                onClick={() => {
                  restart();
                  onParams({ q: null });
                }}
                data-testid={`${category}-exam-restart`}
              >
                <RotateCcw className="size-4" aria-hidden /> {t(k("dokkai.restart"))}
              </button>
            )}
            <Link href={examSetupHref("class", { level, category })} className="mcl-outline-btn">
              {t(k("dokkai.examMode"))}
            </Link>
          </div>
        </FullArea>
      )}
    </div>
  );
}
