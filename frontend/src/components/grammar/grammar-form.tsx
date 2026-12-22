"use client";

import { Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FIELD_ORIGIN_LABEL, type GrammarDraft } from "@/lib/grammar-schemas";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { cn } from "@/lib/utils";

type TextKey = Exclude<keyof GrammarDraft, "similar" | "examples">;
const FIELDS: { key: TextKey; long?: boolean; ja?: boolean }[] = [
  { key: "reading", ja: true },
  { key: "romaji" },
  { key: "category" },
  { key: "meaning_id" },
  { key: "meaning_en" },
  { key: "explanation_id", long: true },
  { key: "explanation_en", long: true },
  { key: "formation", ja: true },
  { key: "connections" },
  { key: "usage_notes", long: true },
  { key: "nuance", long: true },
  { key: "formality" },
  { key: "common_mistakes", long: true },
  { key: "exam_tips", long: true },
];

function OriginBadge({ origin }: { origin?: string }) {
  if (!origin) return null;
  return (
    <Badge
      variant="outline"
      className={cn(
        "text-[10px] font-normal",
        origin === "ai_generated" && "border-amber-400 text-amber-700",
        origin === "source" && "border-sky-400 text-sky-700",
      )}
    >
      {FIELD_ORIGIN_LABEL[origin] ?? origin}
    </Badge>
  );
}

/** Editor isi pola (dipakai saat meninjau hasil import). origins: asal kolom untuk label. */
export function DraftEditor({
  draft,
  onChange,
  origins = {},
}: {
  draft: GrammarDraft;
  onChange: (d: GrammarDraft) => void;
  origins?: Record<string, string>;
}) {
  const { t: tx } = useI18n();
  const set = <K extends keyof GrammarDraft>(k: K, v: GrammarDraft[K]) => onChange({ ...draft, [k]: v });
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="g-pattern">{tx("gr.pola_grammar")}</Label>
        <Input id="g-pattern" lang="ja" value={draft.pattern} onChange={(e) => set("pattern", e.target.value)} placeholder="～にほかならない" data-testid="field-pattern" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <div key={f.key} className={f.long ? "space-y-1 sm:col-span-2" : "space-y-1"}>
            <Label htmlFor={`g-${f.key}`} className="flex items-center gap-2">
              {tx(`gr.field.${f.key}` as I18nKey)} <OriginBadge origin={origins[f.key]} />
            </Label>
            {f.long ? (
              <Textarea id={`g-${f.key}`} rows={2} value={draft[f.key]} onChange={(e) => set(f.key, e.target.value)} data-testid={`field-${f.key}`} />
            ) : (
              <Input id={`g-${f.key}`} lang={f.ja ? "ja" : undefined} value={draft[f.key]} onChange={(e) => set(f.key, e.target.value)} data-testid={`field-${f.key}`} />
            )}
          </div>
        ))}
      </div>
      <div className="space-y-2">
        <Label className="flex items-center gap-2">
          {tx("gr.contoh_kalimat_minimal_3_disarankan")} <OriginBadge origin={origins.examples} />
        </Label>
        {draft.examples.map((ex, i) => (
          <div key={i} className="space-y-1 rounded-md border p-2" data-testid="example-editor">
            <div className="flex gap-2">
              <Input
                lang="ja"
                value={ex.ja}
                placeholder={tx("gr.kalimat_jepang_hiragana_dibuat_otomatis")}
                onChange={(e) => set("examples", draft.examples.map((x, j) => (j === i ? { ...x, ja: e.target.value, origin: "user" } : x)))}
              />
              <Button size="icon" variant="ghost" aria-label={tx("gr.hapus_contoh")} onClick={() => set("examples", draft.examples.filter((_, j) => j !== i))}>
                <Trash2 />
              </Button>
            </div>
            <Input
              value={ex.id}
              placeholder={tx("gr.terjemahan_indonesia")}
              onChange={(e) => set("examples", draft.examples.map((x, j) => (j === i ? { ...x, id: e.target.value, translation_origin: "user" } : x)))}
            />
            <Input
              value={ex.en}
              placeholder={tx("gr.english_translation")}
              onChange={(e) => set("examples", draft.examples.map((x, j) => (j === i ? { ...x, en: e.target.value, translation_origin: "user" } : x)))}
            />
            <OriginBadge origin={ex.origin} />
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => set("examples", [...draft.examples, { ja: "", id: "", en: "", origin: "user", translation_origin: "user" }])}>
          <Plus /> {tx("gr.tambah_contoh")}
        </Button>
      </div>
      <div className="space-y-2">
        <Label>{tx("gr.pola_mirip_dan_perbedaannya")}</Label>
        {draft.similar.map((s, i) => (
          <div key={i} className="flex gap-2">
            <Input lang="ja" className="w-40" value={s.pattern} onChange={(e) => set("similar", draft.similar.map((x, j) => (j === i ? { ...x, pattern: e.target.value } : x)))} />
            <Input value={s.difference_id} placeholder={tx("gr.perbedaannya")} onChange={(e) => set("similar", draft.similar.map((x, j) => (j === i ? { ...x, difference_id: e.target.value } : x)))} />
            <Button size="icon" variant="ghost" aria-label={tx("gr.hapus")} onClick={() => set("similar", draft.similar.filter((_, j) => j !== i))}>
              <Trash2 />
            </Button>
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => set("similar", [...draft.similar, { pattern: "", difference_id: "" }])}>
          <Plus /> {tx("gr.tambah_pola_mirip")}
        </Button>
      </div>
    </div>
  );
}
