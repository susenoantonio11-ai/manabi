"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Eye, PenLine, RotateCcw } from "lucide-react";
import { StrokeOrder } from "@/components/cards/stroke-order";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import {
  GRADES,
  levelLabel,
  notifyKanjiChanged,
  reviewOutSchema,
  shortMeaning,
  studyListSchema,
  type Grade,
  type KanjiFull,
} from "@/lib/kanji-library-schemas";
import { cn } from "@/lib/utils";
import { localizedList } from "@/lib/i18n/runtime";
import { AiBadge, StatusPill } from "./kanji-bits";
import { tNow, useI18n } from "@/lib/i18n/auth-i18n";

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

/** Kartu-kartu dari /kanji-library/study. Dipakai flashcard dan latihan menulis. */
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

function Flashcards({ level, from }: { level: number; from: Source }) {
  const { t: tx } = useI18n();
  const [source, setSource] = useState<Source>(from);
  const [reload, setReload] = useState(0);
  const list = useStudyList(level, source, reload);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset saat daftar baru dimuat
    setI(0);
    setFlipped(false);
    setDone(0);
  }, [list]);

  const grade = async (g: Grade) => {
    const k = list?.items[i];
    if (!k) return;
    setBusy(true);
    try {
      const r = await sendReview(k.character, g, "flashcard");
      if (r.auto_mastered) toast.success(tx("kj.character_sekarang_sudah_dikuasai", { character: k.character }));
      setDone((d) => d + 1);
      setI((x) => x + 1);
      setFlipped(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : tx("kj.gagal_menyimpan_nilai"));
    } finally {
      setBusy(false);
    }
  };

  const k = list?.items[i];
  return (
    <div className="space-y-4" data-testid="flashcards">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Pills label={tx("kj.sumber_kartu")} value={source} options={[...SOURCES]} onChange={setSource} />
        {list && <span className="text-muted-foreground text-xs">{list.due} {tx("kj.kartu_jatuh_tempo_di")} {levelLabel(level)}</span>}
      </div>
      {!list ? (
        <Skeleton className="h-72 w-full rounded-3xl" />
      ) : !k ? (
        done > 0 ? (
          <div className="space-y-3 text-center">
            <p className="text-sm" data-testid="flashcard-done">
              {tx("kj.selesai")} {done} {tx("kj.kartu_sudah_dinilai")}
            </p>
            <Button variant="outline" onClick={() => setReload((r) => r + 1)}>
              <RotateCcw className="size-4" /> {tx("kj.muat_kartu_lagi")}
            </Button>
          </div>
        ) : (
          <Empty text={source === "due" ? tx("kj.tidak_ada_kartu_jatuh_tempo") : tx("kj.tidak_ada_kanji_untuk_sumber")} />
        )
      ) : (
        <div className="mx-auto max-w-xl space-y-3">
          <p className="text-muted-foreground text-center text-xs">
            {tx("kj.kartu")} {tx("common.xOfY", { x: i + 1, y: list.items.length })}
          </p>
          <button
            type="button"
            data-testid="flashcard"
            onClick={() => setFlipped((f) => !f)}
            className="bg-card flex min-h-64 w-full flex-col items-center justify-center gap-2 rounded-3xl border p-6 text-center shadow-sm"
          >
            <span lang="ja" className="font-serif-jp text-7xl sm:text-8xl">
              {k.character}
            </span>
            <StatusPill status={k.status} />
            {flipped ? (
              <div className="mt-2 space-y-1" data-testid="flashcard-back">
                <p className="text-lg font-semibold">
                  {shortMeaning(k, 3)} {k.meaning_id_origin === "ai_generated" && <AiBadge />}
                </p>
                {k.meaning_id && <p className="text-muted-foreground text-sm">{k.meanings_en.slice(0, 3).join(", ")}</p>}
                <p lang="ja" className="text-sm">
                  音 {k.onyomi.join("、") || "-"} · 訓 {k.kunyomi.join("、") || "-"}
                </p>
                {k.words[0] && (
                  <p className="text-muted-foreground text-xs" lang="ja">
                    {k.words[0].ja} ({k.words[0].reading}) {k.words[0].id ?? k.words[0].en}
                  </p>
                )}
              </div>
            ) : (
              <span className="text-muted-foreground mt-2 inline-flex items-center gap-1 text-xs">
                <Eye className="size-3" /> {tx("kj.ketuk_untuk_melihat_arti_dan")}
              </span>
            )}
          </button>
          {flipped && <GradeButtons onGrade={grade} disabled={busy} />}
        </div>
      )}
    </div>
  );
}

function Writing({ level }: { level: number }) {
  const { t: tx } = useI18n();
  const [source, setSource] = useState<Source>("all");
  const [reload, setReload] = useState(0);
  const list = useStudyList(level, source, reload);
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
              {shortMeaning(k, 3)}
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

/** Flashcard dan latihan menulis satu level JLPT (tab Latihan). source = sumber kartu awal dari alamat. */
export function KanjiPractice({ mode, level, source }: { mode: "flashcard" | "writing"; level: number; source?: string | null }) {
  if (mode === "writing") return <Writing key={level} level={level} />;
  return <Flashcards key={level} level={level} from={SOURCES.find((x) => x.v === source)?.v ?? "due"} />;
}
