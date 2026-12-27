"use client";

/** Kertas latihan per materi dan angka nilainya di roadmap (docs/128). */
import { GuestNote, useGuest } from "@/components/class/guest-lessons";
import type { ReactNode } from "react";
import { fill } from "@/components/course/jlpt-text";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { PRACTICE_TEXT, type PracticeText } from "./practice-text";
import "./material-practice.css";

/** Kertas latihan 練習プリント, dipakai saat menyusun dan di hasil. */
export function Sheet({ T, title, name, count, children, foot }: { T: PracticeText; title: string; name: string; count: number; children: ReactNode; foot: ReactNode }) {
  return (
    <div className="mpr-paper">
      <div className="mpr-paper-head">
        <span>
          <small lang="ja">練習プリント</small>
          <span className="mpr-jp" lang="ja">
            {title}
          </span>
        </span>
        {name && <span className="mpr-name">{fill(T.name, { n: name })}</span>}
      </div>
      <ol className="mpr-cells" data-cols={count <= 10 ? 5 : count <= 24 ? 6 : 8} aria-label={T.sheet} data-testid="practice-sheet">
        {children}
      </ol>
      <p className="mpr-paper-foot">{foot}</p>
    </div>
  );
}

/** Nilai latihan terakhir di kanan satu baris roadmap. */
export function RowScore({ score }: { score: { correct: number; total: number } | null }) {
  const { locale } = useI18n();
  if (!score) return null;
  return (
    <span className="mpr-score" title={fill(PRACTICE_TEXT[locale].scoreLabel, { a: score.correct, n: score.total })} data-testid="roadmap-score">
      {score.correct}/{score.total}
    </span>
  );
}
export function ScoreNote() {
  const { locale } = useI18n();
  if (useGuest().guest) return <GuestNote className="scr-guestnote" />;
  return <p className="mpr-scorenote">{PRACTICE_TEXT[locale].scores}</p>;
}
