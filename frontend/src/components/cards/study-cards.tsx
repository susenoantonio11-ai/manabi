"use client";

import { Badge } from "@/components/ui/badge";
import type { StudyCard } from "@/lib/card-schemas";
import { useI18n } from "@/lib/i18n/auth-i18n";

function strList(v: unknown): string[] {
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string")
    : [];
}

export function CardDetails({ card }: { card: StudyCard }) {
  const d = card.details;
  if (card.kind === "kanji") {
    const on = strList(d.onyomi);
    const kun = strList(d.kunyomi);
    const words = strList(d.words);
    return (
      <div className="text-muted-foreground space-y-0.5 text-xs" lang="ja">
        {(on.length > 0 || kun.length > 0) && (
          <p>
            音 {on.join("・") || "-"} / 訓 {kun.join("・") || "-"}
          </p>
        )}
        {words.length > 0 && <p>{words.join("、")}</p>}
      </div>
    );
  }
  const note = typeof d.note_id === "string" ? d.note_id : null;
  const ex = typeof d.example_ja === "string" ? d.example_ja : null;
  return (
    <div className="text-muted-foreground space-y-0.5 text-xs">
      {note && <p>{note}</p>}
      {ex && <p lang="ja">{ex}</p>}
    </div>
  );
}

export function OriginBadge({ origin }: { origin: string }) {
  const { t: tx } = useI18n();
  if (origin !== "ai_generated") return null;
  return (
    <Badge
      variant="outline"
      className="border-violet-300 text-violet-700 dark:text-violet-300"
      title={tx("cards.dibuat_ai_dari_pembahasan_soal")}
    >
      {tx("cards.dari_ai_perlu_dicek")}
    </Badge>
  );
}
