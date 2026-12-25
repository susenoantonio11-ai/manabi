"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Headphones,
  ListOrdered,
  Play,
  Search,
  Settings2,
  Timer,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassBackButton } from "@/components/class/class-shell";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";
import {
  CHOUKAI_ADMIN,
  catalogSchema,
  workspaceSchema,
  type CatalogItem,
  type ChoukaiWorkspace,
} from "@/lib/choukai-schemas";
import { isPractical } from "@/lib/choukai-categories";
import { COURSE_LABEL_JLPT, PROGRAM_CRUMB } from "@/lib/course-labels";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { cn } from "@/lib/utils";
import { ClipPlayerBar } from "./clip-player-bar";
import { choukaiLearnClass, inBand, isStarted, saveChoukaiLevel, type DurationBand } from "./choukai-eco-data";
import { useClipPlayer, type Clip } from "./use-clip-player";

/** Petunjuk standar lembar 聴解 JLPT (dipakai bila paket tidak membawa petunjuknya sendiri). */
const DEFAULT_INSTRUCTION =
  "これから、問題用紙にある問題を見ながら、音声を聞いてください。質問に対して、最もよいものを一つ選んで、解答してください。";

const minutes = (s: number | null) => (s ? Math.max(1, Math.round(s / 60)) : null);
const pct = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);

/**
 * Paket listening JLPT (/course/jlpt/choukai). Dulu bernama Choukai Learning di /practice/choukai/learning; sejak paket
 * MANABI_Choukai_Learning_Package (2026-12-21) Choukai Learning khusus listening praktis, jadi paket JLPT pindah ke area
 * JLPT (docs/54). Isinya tetap sama (mockup 02_Choukai_Learning_Library).
 * Learner hanya MEMBACA paket listening yang sudah dipublish dari Question Bank: daftar dengan filter (level, sumber,
 * durasi, cari), tab Audio & Materi / Riwayat, lalu workspace (audio asli, petunjuk, navigasi Mondai) dengan tombol ke
 * kelas Choukai Learning (ClassShell), Learning Mode, dan Exam Mode.
 * Tidak ada upload, pilihan audio, deteksi, review, atau publish di sini: semua itu ada di Content Studio (admin).
 */
export function ChoukaiMaterials() {
  const { t } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selected = params.get("material");
  const [items, setItems] = useState<CatalogItem[] | null>(null);
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  // ?level=N dari JLPT Hub (/course/jlpt) langsung menyaring daftar materi
  const [level, setLevel] = useState(() => (/^[1-5]$/.test(params.get("level") ?? "") ? params.get("level")! : ""));
  const [q, setQ] = useState("");
  const [source, setSource] = useState("");
  const [band, setBand] = useState<DurationBand>("");
  const view = params.get("view") === "history" ? "history" : "all";
  const setView = (v: "all" | "history") => {
    const next = new URLSearchParams(params.toString());
    if (v === "history") next.set("view", "history");
    else next.delete("view");
    router.replace(`${pathname}?${next}`, { scroll: false });
  };
  const sources = useMemo(
    () => [...new Set((items ?? []).map((it) => it.source_label).filter((x): x is string => !!x))].sort(),
    [items],
  );

  useEffect(() => {
    api("/choukai/catalog", catalogSchema)
      .then((c) => {
        // Paket praktis (kategori Choukai Learning) tidak tampil di sini: halaman ini khusus listening JLPT.
        const jlpt = c.items.filter((it) => !isPractical(it));
        setItems(jlpt);
        const lv: Record<string, number> = {};
        for (const it of jlpt) if (it.jlpt_level) lv[String(it.jlpt_level)] = (lv[String(it.jlpt_level)] ?? 0) + 1;
        setLevels(lv);
      })
      .catch((e) => {
        setError(e instanceof ApiError ? e.message : t("lst.loadFailed"));
        setItems([]);
      });
  }, [t]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (items ?? []).filter(
      (it) =>
        (!level || String(it.jlpt_level) === level) &&
        (view !== "history" || isStarted(it)) &&
        (!source || it.source_label === source) &&
        inBand(it.total_duration, band) &&
        (!needle ||
          it.title.toLowerCase().includes(needle) ||
          (it.source_label ?? "").toLowerCase().includes(needle) ||
          (it.description ?? "").toLowerCase().includes(needle)),
    );
  }, [items, level, q, view, source, band]);

  const activeId = selected && items?.some((x) => x.id === selected) ? selected : (shown[0]?.id ?? items?.[0]?.id ?? null);
  const [picked, setPicked] = useState(false);
  const select = (id: string) => {
    setPicked(true);
    const next = new URLSearchParams(params.toString());
    next.set("material", id);
    router.replace(`${pathname}?${next}`, { scroll: false });
  };

  return (
    <div className="mcl-scope dk-scope ck-scope ck-library" data-testid="choukai-materials">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/course/jlpt" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
          <span aria-hidden>›</span>
          <Link href="/course/jlpt">{COURSE_LABEL_JLPT}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{t("ckl.jlptListTitle")}</strong>
        </nav>
      </div>
      <header className="ck-libhead">
        <span className="ck-libhead__icon" aria-hidden>
          <Headphones className="size-7" />
        </span>
        <div>
          <h1>
            {t("ckl.jlptListTitle")} <span lang="ja">聴解</span>
          </h1>
          <p>{t("ckl.jlptListDesc")}</p>
        </div>
      </header>
      <div className="ck-viewtabs" role="tablist" aria-label={t("ckl.jlptListTitle")}>
        <button type="button" role="tab" aria-selected={view === "all"} className={view === "all" ? "is-on" : undefined}
          onClick={() => setView("all")} data-testid="choukai-view-all">
          <Headphones className="size-4" aria-hidden /> {t("choukaiEco.viewAll")}
        </button>
        <button type="button" role="tab" aria-selected={view === "history"} className={view === "history" ? "is-on" : undefined}
          onClick={() => setView("history")} data-testid="choukai-view-history">
          <Clock3 className="size-4" aria-hidden /> {t("choukaiEco.viewHistory")}
        </button>
      </div>
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {items == null ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-96 rounded-3xl" />
          <Skeleton className="h-96 rounded-3xl" />
        </div>
      ) : items.length === 0 ? (
        <Card className="mx-auto max-w-xl text-center" data-testid="choukai-empty">
          <CardContent className="space-y-3 py-10">
            <span className="bg-primary/10 text-primary mx-auto grid size-14 place-items-center rounded-2xl">
              <Headphones className="size-7" aria-hidden />
            </span>
            <p className="text-lg font-semibold">{t("lst.emptyTitle")}</p>
            <p className="text-muted-foreground text-sm">{t("lst.emptyBody")}</p>
            {user?.role === "admin" && (
              <Link href={CHOUKAI_ADMIN} className="text-primary inline-flex items-center gap-1 text-sm font-medium underline">
                <Settings2 className="size-4" aria-hidden /> {t("lst.manage")}
              </Link>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <Card className="rounded-3xl">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <CardTitle className="flex items-center gap-2">
                <Headphones className="text-primary size-5" aria-hidden /> {t("lst.listTitle")}
              </CardTitle>
              <Badge variant="secondary" data-testid="choukai-total">{t("lst.total", { n: items.length })}</Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <NativeSelect aria-label={t("choukaiEco.source")} value={source} onChange={(e) => setSource(e.target.value)} data-testid="choukai-source">
                  <option value="">{t("choukaiEco.allSources")}</option>
                  {sources.map((x) => (
                    <option key={x} value={x}>{x}</option>
                  ))}
                </NativeSelect>
                <NativeSelect aria-label={t("choukaiEco.duration")} value={band} onChange={(e) => setBand(e.target.value as DurationBand)} data-testid="choukai-duration">
                  <option value="">{t("choukaiEco.allDurations")}</option>
                  <option value="short">{t("choukaiEco.durShort")}</option>
                  <option value="medium">{t("choukaiEco.durMedium")}</option>
                  <option value="long">{t("choukaiEco.durLong")}</option>
                </NativeSelect>
                <NativeSelect aria-label={t("lst.level")} value={level} onChange={(e) => {
                  setLevel(e.target.value);
                  if (e.target.value) saveChoukaiLevel(Number(e.target.value) as 1 | 2 | 3 | 4 | 5);
                }} data-testid="choukai-level">
                  <option value="">{t("lst.allLevels")}</option>
                  {[1, 2, 3, 4, 5].map((l) => (
                    <option key={l} value={l} disabled={!levels[String(l)]}>
                      N{l} ({levels[String(l)] ?? 0})
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="relative">
                  <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
                  <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("lst.search")} aria-label={t("lst.search")} maxLength={80} />
              </div>
              {shown.length === 0 && (
                <p className="text-muted-foreground py-6 text-center text-sm" role="status">
                  {view === "history" ? t("choukaiEco.historyEmpty") : t("lst.noMatch")}
                </p>
              )}
              <ul className="space-y-2.5" aria-label={t("lst.listTitle")}>
                {shown.map((it) => (
                  <li key={it.id}>
                    <MaterialCard item={it} active={it.id === activeId} onSelect={() => select(it.id)} />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {activeId ? <Workspace key={activeId} id={activeId} reveal={picked} /> : null}
        </div>
      )}
    </div>
  );
}

function LevelBadge({ level }: { level: number | null }) {
  return (
    <span className="bg-primary text-primary-foreground inline-flex h-6 min-w-9 items-center justify-center rounded-full px-2 text-xs font-bold">
      {level ? `N${level}` : "–"}
    </span>
  );
}

function Meta({ item }: { item: CatalogItem }) {
  const { t } = useI18n();
  const m = minutes(item.total_duration);
  return (
    <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      {m && (
        <span className="inline-flex items-center gap-1"><Clock3 className="size-3.5" aria-hidden /> {t("lst.minutes", { n: m })}</span>
      )}
      <span className="inline-flex items-center gap-1"><ListOrdered className="size-3.5" aria-hidden /> {t("lst.mondai", { n: item.mondai_count })}</span>
      <span>{t("lst.questions", { n: item.question_count })}</span>
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
        <CheckCircle2 className="size-3" aria-hidden /> {t("lst.published")}
      </span>
    </p>
  );
}

function MaterialCard({ item, active, onSelect }: { item: CatalogItem; active: boolean; onSelect: () => void }) {
  const { t } = useI18n();
  return (
    <div
      className={cn(
        "bg-card/90 flex flex-wrap items-center gap-3 rounded-2xl border p-3 transition md:flex-nowrap",
        active ? "border-primary/60 ring-primary/30 shadow-sm ring-2" : "hover:border-primary/30",
      )}
      data-testid="choukai-row"
      aria-current={active ? "true" : undefined}
    >
      <div className="from-primary/80 to-primary text-primary-foreground grid size-14 shrink-0 place-items-center rounded-xl bg-gradient-to-br shadow-sm">
        <span lang="ja" className="font-serif-jp text-lg font-bold">聴</span>
      </div>
      <div className="min-w-0 flex-1 basis-[calc(100%-4.75rem)] space-y-1 md:basis-auto">
        <p className="flex items-start gap-2">
          <LevelBadge level={item.jlpt_level} />
          <button type="button" onClick={onSelect} className="line-clamp-2 text-left font-semibold hover:underline" title={item.title}>
            {item.title}
          </button>
        </p>
        {(item.source_label || item.description) && (
          <p className="text-muted-foreground line-clamp-1 text-xs">{item.description || item.source_label}</p>
        )}
        <Meta item={item} />
        {(item.exam_attempts > 0 || item.exam_in_progress || item.learning_in_progress) && (
          <p className="text-xs" data-testid="choukai-progress">
            {item.exam_attempts > 0 && (
              <span className="text-primary font-medium">
                {t("lst.progress", { n: item.exam_attempts, last: pct(item.last_exam_accuracy), best: pct(item.best_exam_accuracy) })}
              </span>
            )}
            {item.exam_in_progress && <span className="text-amber-600"> · {t("choukai.examInProgress")}</span>}
            {item.learning_in_progress && <span className="text-muted-foreground"> · {t("choukai.learningInProgress")}</span>}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onSelect}
        className="bg-primary text-primary-foreground inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold shadow-sm hover:brightness-105 md:w-auto"
        data-testid={`choukai-open-${item.id}`}
      >
        <Play className="size-3.5" aria-hidden /> {t("lst.start")}
      </button>
    </div>
  );
}

/** Workspace satu paket: audio asli (klip per Mondai/soal), petunjuk, navigasi Mondai, dan dua mode belajar. */
function Workspace({ id, reveal }: { id: string; reveal: boolean }) {
  const { t } = useI18n();
  const [ws, setWs] = useState<ChoukaiWorkspace | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mondai, setMondai] = useState<number | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // Di layar sempit workspace ada di bawah daftar: setelah memilih materi, gulir ke workspace
  useEffect(() => {
    if (reveal && ws && window.matchMedia("(max-width: 1023px)").matches)
      boxRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [reveal, ws]);

  useEffect(() => {
    api(`/choukai/catalog/${id}`, workspaceSchema)
      .then(setWs)
      .catch((e) => setError(e instanceof ApiError ? e.message : t("lst.loadFailed")));
  }, [id, t]);

  const activeMondai = ws?.mondai.find((m) => m.mondai_number === (mondai ?? ws.mondai[0]?.mondai_number)) ?? null;
  const clip: Clip = useMemo(() => {
    if (!activeMondai) return null;
    const qs = activeMondai.questions.filter((x) => x.audio_start != null && x.audio_end != null);
    const one = qs.find((x) => x.id === question);
    if (one) return { start: one.audio_start!, end: one.audio_end! };
    if (!qs.length) return null;
    const start = Math.min(activeMondai.start_time ?? Infinity, ...qs.map((x) => x.audio_start!));
    return { start, end: Math.max(...qs.map((x) => x.audio_end!)) };
  }, [activeMondai, question]);
  const player = useClipPlayer(audioRef, clip);

  if (error) return <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>;
  if (!ws) return <Skeleton className="h-[560px] rounded-3xl" />;
  const m = ws.material;
  const activeQ = activeMondai?.questions.find((x) => x.id === question) ?? null;
  const label = activeQ
    ? t("lst.clipQuestion", { mondai: activeMondai!.mondai_number, n: activeQ.question_number })
    : t("lst.clipMondai", { mondai: activeMondai?.mondai_number ?? 1 });
  const unkeyed = m.question_count - m.keyed_count;

  return (
    <Card ref={boxRef} className="scroll-mt-4 rounded-3xl" data-testid="choukai-workspace">
      <CardContent className="space-y-4 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="from-primary/80 to-primary text-primary-foreground grid size-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br shadow">
            <Headphones className="size-7" aria-hidden />
          </div>
          <div className="min-w-0 space-y-1">
            <LevelBadge level={m.jlpt_level} />
            <h2 className="text-xl leading-tight font-bold sm:text-2xl">{m.title}</h2>
            {m.source_label && <p className="text-muted-foreground text-xs">{m.source_label}{m.source_year ? ` · ${m.source_year}` : ""}</p>}
            <Meta item={m} />
          </div>
        </div>

        <section aria-labelledby="ls-audio" className="space-y-2">
          <h3 id="ls-audio" className="flex items-center gap-2 text-sm font-semibold">
            <Headphones className="text-primary size-4" aria-hidden /> {t("lst.audio")}
          </h3>
          <ClipPlayerBar audioRef={audioRef} mediaId={m.media_id} label={label} player={player} />
          <p className="text-muted-foreground text-xs">{t("lst.audioHint")}</p>
        </section>

        <section aria-labelledby="ls-instr" className="bg-muted/40 rounded-2xl border p-3">
          <h3 id="ls-instr" className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <BookOpen className="text-primary size-4" aria-hidden /> {t("lst.instructions")} <span lang="ja">（聴解の説明）</span>
          </h3>
          <p lang="ja" className="font-serif-jp text-sm leading-relaxed whitespace-pre-line">{ws.instruction || DEFAULT_INSTRUCTION}</p>
        </section>

        <section aria-labelledby="ls-nav" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 id="ls-nav" className="flex items-center gap-2 text-sm font-semibold">
              <ListOrdered className="text-primary size-4" aria-hidden /> {t("lst.nav")}
            </h3>
            <span className="text-muted-foreground text-xs">{t("lst.mondai", { n: ws.mondai.length })}</span>
          </div>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("lst.nav")}>
            {ws.mondai.map((x) => {
              const on = x.mondai_number === activeMondai?.mondai_number;
              return (
                <button
                  key={x.mondai_number}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => {
                    setMondai(x.mondai_number);
                    setQuestion(null);
                  }}
                  className={cn(
                    "h-10 min-w-10 rounded-xl border px-3 text-sm font-semibold transition",
                    on ? "bg-primary text-primary-foreground border-primary shadow-sm" : "bg-card hover:border-primary/40",
                  )}
                  data-testid={`mondai-${x.mondai_number}`}
                >
                  {x.mondai_number}
                </button>
              );
            })}
          </div>
          {activeMondai && (
            <div className="flex flex-wrap gap-1.5" aria-label={t("lst.questionsOf", { mondai: activeMondai.mondai_number })}>
              {activeMondai.questions.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  disabled={x.audio_start == null}
                  onClick={() => setQuestion(x.id === question ? null : x.id)}
                  className={cn(
                    "h-8 rounded-lg border px-2.5 text-xs tabular-nums transition disabled:opacity-40",
                    x.id === question ? "border-primary bg-primary/10 text-primary font-semibold" : "hover:border-primary/40",
                  )}
                >
                  {x.question_number}番{x.sub_number ? `-${x.sub_number}` : ""}
                </button>
              ))}
            </div>
          )}
        </section>

        <Link href={choukaiLearnClass(m.id, question)} className="dk-btn w-full justify-center" data-testid="choukai-class-link">
          <BookOpen className="size-4" aria-hidden /> {t("choukaiEco.openClass")} <ChevronRight className="size-4" aria-hidden />
        </Link>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href={`/practice/choukai/${m.id}/learn`}
            className="group bg-card hover:border-primary/40 flex items-center gap-3 rounded-2xl border p-4 transition"
            data-testid="choukai-learning-link"
          >
            <BookOpen className="text-primary size-8 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Learning Mode{m.learning_in_progress ? ` · ${t("choukai.resume")}` : ""}</span>
              <span className="text-muted-foreground block text-xs">{t("lst.learningDesc")}</span>
            </span>
            <ChevronRight className="size-5 transition group-hover:translate-x-0.5" aria-hidden />
          </Link>
          <Link
            href={`/practice/choukai/${m.id}/exam`}
            className="group bg-primary text-primary-foreground flex items-center gap-3 rounded-2xl p-4 shadow-sm transition hover:brightness-105"
            data-testid="choukai-exam-link"
          >
            <Timer className="size-8 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Exam Mode{m.exam_in_progress ? ` · ${t("choukai.resume")}` : ""}</span>
              <span className="block text-xs opacity-90">{t("lst.examDesc")}</span>
            </span>
            <ChevronRight className="size-5 transition group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </div>
        {unkeyed > 0 && <p className="text-muted-foreground text-xs">{t("lst.unkeyed", { n: unkeyed })}</p>}
      </CardContent>
    </Card>
  );
}
