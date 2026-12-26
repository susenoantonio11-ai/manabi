"use client";

/** Kartu "Materi dari Sensei" di halaman program (docs/81). Tidak tampil bila belum ada materi yang tayang. */
import Link from "next/link";
import { BookOpenText } from "lucide-react";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { MATERIAL_CODES, type MaterialKind, type MaterialProgram } from "@/lib/material-types";
import { senseiLessonHref, useSenseiLessons } from "@/lib/sensei-lessons";

export function SenseiLessonStrip({ program, kinds }: { program: MaterialProgram; kinds: MaterialKind[] }) {
  const { t, locale } = useI18n();
  const items = useSenseiLessons(program, kinds)?.items;
  if (!items?.length) return null;
  return (
    <section className="mcl-scope dk-card dk-recs" aria-labelledby="sl-title" data-testid="sensei-lessons">
      <div className="dk-section-head">
        <h2 id="sl-title">
          <BookOpenText className="size-5" aria-hidden /> {t("senseiLesson.stripTitle")}
        </h2>
      </div>
      <ul className="dk-rec-grid mnb-scroll">
        {items.map((l) => (
          <li key={l.key}>
            <Link href={senseiLessonHref(l)} className="dk-rec">
              <span className="dk-rec__body">
                <span className="dk-tag">{[MATERIAL_CODES[l.kind], l.level].filter(Boolean).join(" · ") || t(`senseiLesson.kinds.${l.kind}`)}</span>
                <b lang="ja">{l.source.title}</b>
                <small>{(locale === "id" ? l.source.meaning.id : l.source.meaning.en) || l.source.meaning.id || t(`senseiLesson.kinds.${l.kind}`)}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
