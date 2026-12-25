"use client";

/** Tabel kata di My Vocabulary: buka detail, dengarkan, dan simpan ke favorit. */
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { detailSchema, emitVocabChanged, type VocabWord } from "@/lib/vocab-schemas";
import { AiTag, BookmarkButton, SpeakButton, StatusBadge, Term } from "./vocab-bits";
import { useI18n } from "@/lib/i18n/auth-i18n";

export function WordTable({
  words,
  onOpen,
  onChanged,
  showLevel,
}: {
  words: VocabWord[] | null;
  onOpen: (w: VocabWord) => void;
  onChanged: () => void;
  showLevel?: boolean;
}) {
  const { t: tx } = useI18n();
  async function toggleBookmark(w: VocabWord) {
    try {
      if (w.card_id) await api(`/vocab/my/${w.card_id}`, detailSchema, { method: "PATCH", body: { bookmarked: !w.bookmarked } });
      else await api(`/vocab/words/${w.vocabulary_id}/state`, detailSchema, { method: "PUT", body: { bookmarked: true } });
      emitVocabChanged();
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tx("kt.gagal_menyimpan"));
    }
  }
  if (!words)
    return (
      <div className="space-y-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-12" />
        ))}
      </div>
    );
  if (!words.length) return <p className="text-muted-foreground py-8 text-center text-sm">{tx("kt.tidak_ada_kosakata_yang_cocok")}</p>;
  return (
    <div className="max-h-[640px] overflow-auto">
      <table className="w-full text-sm" data-testid="word-table">
        <thead className="bg-card sticky top-0 z-10">
          <tr className="bg-muted/60 text-left">
            <th className="rounded-l-lg px-3 py-2 font-semibold">No.</th>
            <th className="px-3 py-2 font-semibold">{tx("kt.kosakata2")}</th>
            <th className="px-3 py-2 font-semibold">{tx("kt.arti_id")}</th>
            <th className="hidden px-3 py-2 font-semibold md:table-cell">{tx("kt.meaning_en")}</th>
            <th className="hidden px-3 py-2 font-semibold xl:table-cell">{tx("kt.status")}</th>
            <th className="rounded-r-lg px-3 py-2" aria-label={tx("kt.aksi")} />
          </tr>
        </thead>
        <tbody>
          {words.map((w, i) => (
            <tr key={w.vocabulary_id ?? w.card_id ?? i} className="hover:bg-muted/40 cursor-pointer border-b" onClick={() => onOpen(w)} data-testid="word-row">
              <td className="text-muted-foreground px-3 py-2">{w.position ?? i + 1}</td>
              <td className="px-3 py-2 whitespace-nowrap">
                <Term term={w.term} reading={w.reading} />
                {showLevel && w.jlpt_level && <span className="text-muted-foreground ml-2 text-xs">N{w.jlpt_level}</span>}
              </td>
              <td className="px-3 py-2" data-testid="row-meaning-id">
                <div className="line-clamp-2 max-w-64">
                  {w.meaning_id ? (
                    <>
                      {w.meaning_id}
                      <AiTag origin={w.meaning_id_origin} />
                    </>
                  ) : (
                    <span className="text-muted-foreground text-xs">{tx("kt.belum_ada")}</span>
                  )}
                </div>
              </td>
              <td className="hidden max-w-64 truncate px-3 py-2 md:table-cell" title={w.meanings_en.join(" / ")}>
                {w.meanings_en[0] ?? "-"}
              </td>
              <td className="hidden px-3 py-2 whitespace-nowrap xl:table-cell">
                {w.in_collection ? <StatusBadge status={w.status} /> : <span className="text-muted-foreground text-xs">–</span>}
              </td>
              <td className="px-1 py-1 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                <SpeakButton text={w.reading || w.term} />
                <BookmarkButton on={w.bookmarked} onToggle={() => toggleBookmark(w)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
