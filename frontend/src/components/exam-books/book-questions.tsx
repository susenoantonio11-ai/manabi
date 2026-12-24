"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { AudioPlayer, MediaImage } from "@/components/media/audio-player";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { bookQuestionsSchema, type BookQuestion } from "@/lib/exam-books";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

const PAGE = 10;

/** Soal beserta kuncinya untuk diperiksa admin. Halaman ini dan API-nya tertutup untuk siswa. */
export function BookQuestions({ bookId }: { bookId: string }) {
  const { t } = useI18n();
  const [items, setItems] = useState<BookQuestion[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    let live = true;
    api(`/exam-books/${bookId}/questions?offset=${offset}&limit=${PAGE}`, bookQuestionsSchema)
      .then((r) => {
        if (!live) return;
        setItems((old) => [...old.slice(0, offset), ...r.items]);
        setTotal(r.total);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [bookId, offset]);
  return (
    <div className="bks-questions" data-testid="book-questions">
      <h3 className="bks-sub">
        {t("examBooks.previewTitle")} {total !== null && `(${total})`}
      </h3>
      <p className="mcl-note">{failed ? t("examBooks.loadError") : t("examBooks.adminOnly")}</p>
      {total === null && !failed && <Skeleton className="h-40 w-full" />}
      <ol>
        {items.map((q, i) => (
          <li key={q.id}>
            <p className="bks-q__head">
              <b>
                {q.number ?? i + 1}. {t(`examBooks.section.${q.section}` as I18nKey)}
              </b>
              {q.source_page && <span>{t("examBooks.pageRange", { a: q.source_page, b: q.source_page })}</span>}
              <Link href={`/resources/question-bank/questions/${q.id}`}>{t("examBooks.edit")}</Link>
            </p>
            {q.prompt_i18n?.en ? <p lang="en">{q.prompt_i18n.en}</p> : q.prompt_ja && <p lang="ja">{q.prompt_ja}</p>}
            {q.image_asset_id && <MediaImage assetId={q.image_asset_id} alt="" />}
            {q.audio_asset_id && <AudioPlayer assetId={q.audio_asset_id} />}
            {q.passage_ja && (
              <p lang="ja" className="bks-q__text">
                {q.passage_ja}
              </p>
            )}
            {q.stem_ja !== q.prompt_i18n?.en && (
              <p lang="ja" className="bks-q__text">
                <b>{q.stem_ja}</b>
              </p>
            )}
            <ul>
              {q.options.map((o) => (
                <li key={o.position} className={o.is_correct ? "is-key" : undefined}>
                  <span>{o.position}.</span>
                  {o.image_asset_id && <MediaImage assetId={o.image_asset_id} alt="" />}
                  <span lang="ja">{o.text_ja}</span>
                  {o.is_correct && (
                    <b>
                      <Check aria-hidden /> {t("examBooks.key")}
                    </b>
                  )}
                </li>
              ))}
            </ul>
            {q.explanation && <p className="mcl-note">{q.explanation}</p>}
          </li>
        ))}
      </ol>
      {total !== null && items.length < total && (
        <button type="button" className="mcl-outline-btn" onClick={() => setOffset(items.length)}>
          {t("examBooks.more")}
        </button>
      )}
    </div>
  );
}
