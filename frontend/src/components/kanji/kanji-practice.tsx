"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PenLine, RotateCcw } from "lucide-react";
import { StrokeOrder } from "@/components/cards/stroke-order";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import {
  GRADES,
  notifyKanjiChanged,
  reviewOutSchema,
  studyListSchema,
  type Grade,
  type KanjiFull,
} from "@/lib/kanji-library-schemas";
import { cn } from "@/lib/utils";
import { localizedList } from "@/lib/i18n/runtime";
import { tNow, useI18n } from "@/lib/i18n/auth-i18n";
import { useMeanings } from "@/lib/meanings";
import { Mean } from "./meaning-lang";

export async function sendReview(char: string, grade: Grade, mode: "flashcard" | "meaning" | "reading" | "writing") {
  const r = await api(`/kanji-library/kanji/${encodeURIComponent(char)}/review`, reviewOutSchema, { method: "POST", body: { grade, mode } });
  notifyKanjiChanged();
  return r;
}

function Pills<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          data-testid={`opt-${o.v}`}
          onClick={() => onChange(o.v)}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-medium transition-colors sm:text-sm",
            value === o.v ? "vk-red border-transparent text-white" : "border-[#f1d6cb] bg-white/85 hover:bg-white dark:border-white/10 dark:bg-white/10",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="text-muted-foreground rounded-2xl border border-dashed p-6 text-center text-sm" data-testid="practice-empty">
      {text}
    </p>
  );
}

/** Kartu-kartu dari /kanji-library/study. Dipakai latihan menulis. */
function useStudyList(level: number, source: string, reloadKey: number) {
  const [state, setState] = useState<{ items: KanjiFull[]; due: number } | null>(null);
  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat ulang saat filter berubah
    setState(null);
    api(`/kanji-library/study?level=${level}&source=${source}&limit=20`, studyListSchema)
      .then((r) => alive && setState({ items: r.items, due: r.total_due }))
      .catch((e) => {
        if (!alive) return;
        toast.error(e instanceof Error ? e.message : tNow("kj.gagal_memuat_kartu"));
        setState({ items: [], due: 0 });
      });
    return () => {
      alive = false;
    };
  }, [level, source, reloadKey]);
  return state;
}

function GradeButtons({ onGrade, disabled }: { onGrade: (g: Grade) => void; disabled: boolean }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {GRADES.map(({ g, label }) => (
        <Button key={g} variant="outline" disabled={disabled} data-testid={`grade-${g}`} onClick={() => onGrade(g)}>
          {label}
        </Button>
      ))}
    </div>
  );
}

const SOURCES = localizedList("kanji.src", "v", [{ v: "due" }, { v: "new" }, { v: "bookmark" }, { v: "all" }] as const);
type Source = (typeof SOURCES)[number]["v"];

/** Latihan menulis satu level JLPT (tab Latihan). Flashcard punya halamannya sendiri, /kanji/flashcard (docs/167). */
export function KanjiWriting({ level }: { level: number }) {
  const { t: tx } = useI18n();
  const [source, setSource] = useState<Source>("all");
  const [reload, setReload] = useState(0);
  const list = useStudyList(level, source, reload);
  const M = useMeanings();
  const [i, setI] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset saat daftar baru dimuat
    setI(0);
    setReveal(false);
  }, [list]);

  const k = list?.items[i];
  const grade = async (g: Grade) => {
    if (!k) return;
    setBusy(true);
    try {
      await sendReview(k.character, g, "writing");
      setI((x) => x + 1);
      setReveal(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tx("kj.gagal_menyimpan_nilai"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="writing">
      <Pills label={tx("kj.sumber_kanji")} value={source} options={[...SOURCES]} onChange={setSource} />
      {!list ? (
        <Skeleton className="h-72 w-full rounded-3xl" />
      ) : !k ? (
        <div className="space-y-3 text-center">
          <Empty text={tx("kj.tidak_ada_kanji_lagi_untuk")} />
          <Button variant="outline" onClick={() => setReload((r) => r + 1)}>
            <RotateCcw className="size-4" /> {tx("kj.muat_ulang")}
          </Button>
        </div>
      ) : (
        <div className="bg-card mx-auto max-w-xl space-y-3 rounded-3xl border p-5">
          <p className="text-muted-foreground text-xs">
            {tx("kj.kanji")} {tx("common.xOfY", { x: i + 1, y: list.items.length })}{tx("kj.tulis_kanji_dengan_arti_dan")}
          </p>
          <div className="rounded-2xl bg-white/80 p-3 text-center dark:bg-white/5">
            <p className="text-lg font-semibold" data-testid="writing-prompt">
              <Mean m={M.kanji(k)} />
            </p>
            <p lang="ja" className="text-sm">
              音 {k.onyomi.join("、") || "-"} · 訓 {k.kunyomi.join("、") || "-"}
            </p>
          </div>
          {reveal ? (
            <>
              <StrokeOrder char={k.character} />
              <p className="text-center text-sm">{tx("kj.seberapa_tepat_tulisanmu")}</p>
              <GradeButtons onGrade={grade} disabled={busy} />
            </>
          ) : (
            <Button className="vk-red w-full border-transparent text-white" onClick={() => setReveal(true)} data-testid="writing-reveal">
              <PenLine className="size-4" /> {tx("kj.lihat_kanji_dan_latihan_goresan")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
