"use client";

/** Satu soal di meja tinjau: dibaca, dipilih jawabannya, dan diubah di tempat. Dipakai soal hasil impor dan soal kuis (docs/131). */
import { useState, type ReactNode } from "react";
import { FuriganaText, StemText } from "@/components/questions/japanese-text";
import { useRuby } from "@/components/study-room/script-text";
import { hasKanji } from "@/components/study-room/study-data";
import { STUDY_TEXT } from "@/components/study-room/study-text";
import { usePrefs } from "@/components/study-room/use-prefs";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { DeskText } from "./desk-text";
import { Field } from "./parts";

export type QuestionText = {
  passage: string;
  stem: string;
  target: string;
  options: string[];
  /** Nomor pilihan yang benar mulai 1, 0 = belum ada. */
  answer: number;
  explanation: string;
  translation?: string;
  notes?: string[];
  point?: string;
};

export function QuestionCard({ T, no, tags, q, kind, listening, hasPassage, media, fixed, wholeSentence, locked, busy, checks, actions, onAnswer, onSave, testId, tone, lockPassage }: {
  T: DeskText;
  no: number;
  tags?: ReactNode;
  q: QuestionText;
  kind?: ReactNode;
  listening?: boolean;
  /** Bacaan atau naskah bisa diisi di soal ini. */
  hasPassage: boolean;
  /** Audio atau gambar soal, tampil sebelum bacaannya. */
  media?: ReactNode;
  /** Soal, pilihan, dan kuncinya tidak diubah di sini, hanya penjelasannya. */
  fixed?: boolean;
  /** Bacaan milik bersama beberapa soal, tidak diubah dari satu soal. */
  lockPassage?: boolean;
  wholeSentence?: string | null;
  locked: boolean;
  busy: boolean;
  checks?: ReactNode;
  actions?: ReactNode;
  onAnswer?: (n: number) => void;
  onSave: (q: QuestionText) => Promise<boolean>;
  testId: string;
  tone?: "ok" | "look";
}) {
  const [draft, setDraft] = useState<QuestionText | null>(null);
  const set = (p: Partial<QuestionText>) => setDraft((d) => d && { ...d, ...p });
  const put = (list: string[], i: number, v: string) => q.options.map((_, j) => (j === i ? v : (list[j] ?? "")));
  // Hiragana di atas kanji untuk naskah, soal, dan pilihannya. Satu pilihan untuk semua soal di halaman, diingat di perangkat.
  const { locale } = useI18n();
  const [prefs, setPrefs] = usePrefs();
  const japanese = [q.passage, q.stem, ...q.options];
  const ruby = useRuby(japanese, prefs.furigana);
  const stem = ruby ? <FuriganaText tokens={ruby[1]} target={q.target || null} overlap className="t-stem" /> : <StemText text={q.stem} target={q.target || null} className="t-stem" />;
  const source = (
    <>
      {media}
      {q.passage && (
        <div className="t-pas" tabIndex={0} role="region" aria-label={listening ? T.script : T.passage}>
          <small>{listening ? T.script : T.passage}</small>
          <p lang="ja">{ruby ? <FuriganaText tokens={ruby[0]} inline /> : q.passage}</p>
        </div>
      )}
    </>
  );
  return (
    <article className={`t-q${tone ? ` is-${tone}` : ""}`} data-testid={testId}>
      <header>
        <b className="t-no">{no}</b>
        {kind && <span className="t-kd">{kind}</span>}
        {japanese.some(hasKanji) && (
          <button type="button" className="t-hira" aria-pressed={prefs.furigana} onClick={() => setPrefs({ furigana: !prefs.furigana })} data-testid={`${testId}-hiragana`}>
            <i aria-hidden />
            {STUDY_TEXT[locale].hiragana}
          </button>
        )}
        <span className="t-tags">{tags}</span>
      </header>
      {draft ? (
        <form
          className="t-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await onSave(draft)) setDraft(null);
          }}
        >
          {hasPassage && !lockPassage && !fixed && (
            <Field label={listening ? T.script : T.passage} wide>
              <textarea lang="ja" rows={5} value={draft.passage} onChange={(e) => set({ passage: e.target.value })} data-testid={`${testId}-passage`} />
              {listening && <small>{T.scriptNote}</small>}
            </Field>
          )}
          {fixed ? (
            <div>
              {source}
              {stem}
            </div>
          ) : (
            <Field label={T.stem} wide>
              <textarea lang="ja" rows={2} value={draft.stem} onChange={(e) => set({ stem: e.target.value })} data-testid={`${testId}-stem`} />
            </Field>
          )}
          {!fixed && (q.target || draft.target) && (
            <Field label={T.target} wide>
              <input lang="ja" value={draft.target} onChange={(e) => set({ target: e.target.value })} />
            </Field>
          )}
          <fieldset>
            <legend>{T.options}</legend>
            {draft.options.map((o, i) => (
              <div key={i} className="t-opt-edit">
                <input type="radio" name={`${testId}-key`} aria-label={`${T.right} ${i + 1}`} checked={draft.answer === i + 1} disabled={fixed} onChange={() => set({ answer: i + 1 })} />
                <b>{i + 1}</b>
                <input lang="ja" aria-label={`${T.options} ${i + 1}`} value={o} readOnly={fixed} onChange={(e) => set({ options: put(draft.options, i, e.target.value) })} data-testid={`${testId}-option-${i + 1}`} />
                {draft.notes && <input aria-label={`${T.whyOption} ${i + 1}`} placeholder={`${T.whyOption} ${i + 1}`} value={draft.notes[i] ?? ""} onChange={(e) => set({ notes: put(draft.notes ?? [], i, e.target.value) })} data-testid={`${testId}-note-${i + 1}`} />}
              </div>
            ))}
          </fieldset>
          <Field label={T.why} wide>
            <textarea rows={3} value={draft.explanation} onChange={(e) => set({ explanation: e.target.value })} data-testid={`${testId}-why`} />
          </Field>
          {draft.translation !== undefined && (
            <Field label={T.meaning} wide>
              <textarea rows={2} value={draft.translation} onChange={(e) => set({ translation: e.target.value })} />
            </Field>
          )}
          {draft.point !== undefined && (
            <Field label={T.point} wide>
              <input value={draft.point} onChange={(e) => set({ point: e.target.value })} />
            </Field>
          )}
          <div className="t-row">
            <button type="submit" className="t-kc is-hi" disabled={busy} data-testid={`${testId}-save`}>
              {busy ? T.saving : T.save}
            </button>
            <button type="button" className="t-kc" onClick={() => setDraft(null)}>
              {T.cancel}
            </button>
          </div>
        </form>
      ) : (
        <>
          {source}
          {q.stem && stem}
          <ol className="t-ops">
            {q.options.map((o, i) => (
              <li key={i}>
                <button type="button" aria-pressed={q.answer === i + 1} disabled={locked || busy || fixed} title={locked || fixed ? undefined : T.setRight} onClick={() => q.answer !== i + 1 && onAnswer?.(i + 1)} data-testid={`${testId}-pick-${i + 1}`}>
                  <i>{i + 1}</i>
                  <span lang="ja">{ruby && o ? <FuriganaText tokens={ruby[i + 2]} inline /> : o || "…"}</span>
                  {q.answer === i + 1 && <em>{T.right}</em>}
                </button>
                {q.notes?.[i] && <small>{q.notes[i]}</small>}
              </li>
            ))}
          </ol>
          {(wholeSentence || q.explanation || q.translation || q.point) && (
            <dl className="t-why">
              {wholeSentence && (
                <div>
                  <dt>{T.whole}</dt>
                  <dd lang="ja">{wholeSentence}</dd>
                </div>
              )}
              {q.explanation && (
                <div>
                  <dt>{T.why}</dt>
                  <dd>{q.explanation}</dd>
                </div>
              )}
              {q.translation && (
                <div>
                  <dt>{T.meaning}</dt>
                  <dd>{q.translation}</dd>
                </div>
              )}
              {q.point && (
                <div>
                  <dt>{T.point}</dt>
                  <dd>{q.point}</dd>
                </div>
              )}
            </dl>
          )}
          {checks}
          {!locked && (
            <footer className="t-row">
              {actions}
              <button type="button" className="t-kc" disabled={busy} onClick={() => setDraft(q)} data-testid={`${testId}-edit`}>
                {T.edit}
              </button>
            </footer>
          )}
        </>
      )}
    </article>
  );
}
