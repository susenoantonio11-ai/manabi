"use client";

/** Satu soal pilihan ganda dengan pembahasan sesudah dijawab. Dipakai semua latihan soal nyata (Learning Materials). */
import { CircleCheck, CircleX } from "lucide-react";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import type { PracticeSession, SessionItem } from "@/lib/practice-schemas";

const k = (key: string) => key as I18nKey;
const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** Nomor soal pertama yang belum dijawab. */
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
