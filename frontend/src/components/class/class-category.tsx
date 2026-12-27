"use client";

/**
 * Panel "Pilih kategori" di kiri papan (docs/148): enam kelas, level yang punya materi, dan roadmap di bawah level yang terbuka.
 * Satu panel untuk semuanya, tanpa warna, seluruh isinya bergulir di dalam panel.
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ROOM_CLASSES, type RoomCategory } from "@/components/class/class-list";
import { CLASSROOM_TEXT } from "@/components/class/classroom-text";
import { COURSE_LABEL_JFT } from "@/lib/course-labels";
import { useI18n } from "@/lib/i18n/auth-i18n";

export const Chevron = ({ to }: { to: "down" | "right" }) => (
  <svg className="scr-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={to === "down" ? "M6 9l6 6 6-6" : "M9 6l6 6-6 6"} />
  </svg>
);

export function ClassCategory({ category, roadmap, onHide }: { category: RoomCategory; roadmap: ReactNode; onHide: () => void }) {
  const { locale } = useI18n();
  const T = CLASSROOM_TEXT[locale];
  const { current, jft, levels } = category;
  const spot = `${current}|${levels?.current ?? ""}`;
  /** Roadmap yang dilipat siswa. Pindah kelas atau level membukanya lagi. */
  const [folded, setFolded] = useState<string | null>(null);
  const open = folded !== spot;
  const fold = () => setFolded(open ? spot : null);
  const list = levels ? [5, 4, 3, 2, 1].filter((l) => l === levels.current || levels.available?.includes(l)) : [];
  const lessons = open && (
    <div className="scr-cat-map" data-testid="class-roadmap-lessons">
      {roadmap}
    </div>
  );
  const here = (
    <button type="button" className="scr-cat-class" aria-expanded={open || !!list.length} onClick={fold} disabled={!!levels?.current} data-testid="category-here">
      <b lang="ja">{category.tile}</b>
      <span>{category.name}</span>
      <Chevron to={open || list.length ? "down" : "right"} />
    </button>
  );
  return (
    <>
      <div className="scr-map-head">
        <div>
          <h2>{T.pickCategory}</h2>
          <button type="button" onClick={onHide} data-testid="roadmap-hide">
            {T.hide}
          </button>
        </div>
        {jft && <p>{COURSE_LABEL_JFT}</p>}
      </div>
      <div className="mcl-roadmap-body" data-testid="class-roadmap-body">
        {!current && (
          <>
            {here}
            {lessons}
          </>
        )}
        {ROOM_CLASSES.filter((c) => !jft || c.id !== "intro").map((c) =>
          c.id !== current ? (
            <Link key={c.id} href={`${jft ? `/course/jft/${c.id}` : c.href}?view=class&tab=board`} className="scr-cat-class" data-testid={`category-${c.id}`}>
              <b lang="ja">{c.tile}</b>
              <span>{c.name}</span>
              <Chevron to="right" />
            </Link>
          ) : (
            <div key={c.id}>
              {here}
              {!levels?.current && lessons}
              {list.map((l) => (
                <div key={l}>
                  <button type="button" className="scr-cat-level" aria-pressed={l === levels!.current} aria-expanded={l === levels!.current ? open : undefined} onClick={() => (l === levels!.current ? fold() : levels!.onPick(l))} data-testid={`${levels!.testId}-${l}`}>
                    {`${c.name} N${l}`}
                  </button>
                  {l === levels!.current && lessons}
                </div>
              ))}
              {levels?.jft && (
                <Link href={levels.jft} className="scr-cat-level" data-testid={`${levels.testId}-jft`}>
                  {COURSE_LABEL_JFT}
                </Link>
              )}
            </div>
          ),
        )}
      </div>
    </>
  );
}
