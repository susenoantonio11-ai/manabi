"use client";

import { Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { STATUS_LABEL, type KanjiStatus } from "@/lib/kanji-library-schemas";
import { cn } from "@/lib/utils";

export function AiBadge() {
  const { t: tx } = useI18n();
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
      title={tx("kj.diterjemahkan_ai_dari_arti_inggris")}
    >
      <Sparkles className="size-3" /> {tx("kj.ai_perlu_dicek")}
    </span>
  );
}

export function StatusPill({ status, className }: { status: KanjiStatus; className?: string }) {
  const tone: Record<KanjiStatus, string> = {
    not_started: "bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300",
    learning: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
    mastered: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
    review: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200",
  };
  return <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap", tone[status], className)}>{STATUS_LABEL[status]}</span>;
}
