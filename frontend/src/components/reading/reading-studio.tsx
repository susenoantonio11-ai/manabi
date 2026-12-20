"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BookOpenText, ChevronRight, FileText, Layers, Play, ScrollText } from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { Breadcrumb, EmptyState, PageHero, Panel, SegmentedControl, SkeletonBlock } from "@/components/manabi";
import { SceneBackdrop } from "@/components/theme/scene-backdrop";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { learningCatalogSchema, type LearningCatalog } from "@/lib/question-bank-schemas";

const LEVELS = [5, 4, 3, 2, 1] as const;
const LEVEL_KEY = "manabi.reading.level";

/**
 * Reading 読解 (Learning > Manabi Studio > Reading). Halaman baca-saja untuk learner: memakai katalog Learning Materials
 * yang sama dengan Learning Center (GET /learning-materials/catalog, hanya materi published dari Question Bank), lalu
 * menampilkan materi yang punya soal kategori "reading". Latihan memakai mesin sesi Learning Center
 * (/practice?cats=reading). Bila belum ada materi 読解 untuk level ini, tampil empty state jujur, tanpa isi contoh.
 */
export function ReadingStudio() {
  const { t, locale } = useI18n();
  const [level, setLevel] = useState<number>(1);
  const [state, setState] = useState<{ level: number; data: LearningCatalog | null; error: boolean } | null>(null);

  useEffect(() => {
    // ?level=N dari JLPT Hub (/course/jlpt) menang atas level terakhir yang tersimpan
    const fromUrl = Number(new URLSearchParams(window.location.search).get("level"));
    const saved = fromUrl >= 1 && fromUrl <= 5 ? fromUrl : Number(window.localStorage.getItem(LEVEL_KEY));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan level terakhir setelah hydration
    if (saved >= 1 && saved <= 5) setLevel(saved);
  }, []);

  useEffect(() => {
    let alive = true;
    api(`/learning-materials/catalog?level=${level}`, learningCatalogSchema)
      .then((data) => alive && setState({ level, data, error: false }))
      .catch(() => alive && setState({ level, data: null, error: true }));
    return () => {
      alive = false;
    };
  }, [level]);

  const pick = (l: number) => {
    setLevel(l);
    try {
      window.localStorage.setItem(LEVEL_KEY, String(l));
    } catch {
      // abaikan
    }
  };

  const loading = state?.level !== level;
  const materials = useMemo(
    () => (!loading && state?.data ? state.data.materials.filter((m) => (m.category_counts.reading ?? 0) > 0) : []),
    [loading, state],
  );
  const questions = materials.reduce((s, m) => s + (m.category_counts.reading ?? 0), 0);

  return (
    <div className="md-scope relative overflow-x-clip pb-6" data-testid="reading-page">
      <SceneBackdrop theme="learning-fuji" />

      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <ClassBackButton fallback="/course" />
          <Breadcrumb
            homeLabel={t("reading.home")}
            items={[{ label: t("nav.item.learning") }, { label: t("nav.item.manabiStudio") }, { label: t("nav.item.reading") }]}
          />
        </div>
        <PageHero icon={BookOpenText} title={t("reading.title")} titleJa={locale === "ja" ? undefined : "読解"} subtitle={t("reading.subtitle")} />
      </div>

      <Panel
        className="mt-6"
        icon={ScrollText}
        title={t("reading.materialsTitle")}
        titleId="reading-materials"
        description={t("reading.materialsDesc")}
        action={
          <SegmentedControl
            label={t("reading.level")}
            value={level}
            onChange={(v) => pick(Number(v))}
            options={LEVELS.map((l) => ({ value: l, label: `N${l}` }))}
          />
        }
      >
        {loading ? (
          <div className="space-y-3">
            <SkeletonBlock className="h-16 w-full" />
            <SkeletonBlock className="h-16 w-full" />
          </div>
        ) : state?.error ? (
          <EmptyState icon={FileText} title={t("reading.errorTitle")} role="alert">
            <p>{t("reading.errorBody")}</p>
          </EmptyState>
        ) : materials.length === 0 ? (
          <div data-testid="reading-empty">
            <EmptyState icon={BookOpenText} title={t("reading.emptyTitle", { level: `N${level}` })} role="status">
              <p>{t("reading.emptyBody")}</p>
            </EmptyState>
          </div>
        ) : (
          <>
            <p className="mb-3 text-sm" data-testid="reading-summary">
              {t("reading.summary", { n: materials.length, q: questions, level: `N${level}` })}
            </p>
            <ul className="space-y-2" data-testid="reading-list">
              {materials.map((m) => (
                <li key={m.id} className="md-panel flex items-center gap-3 p-3">
                  {m.kind === "collection" ? <Layers className="size-5 shrink-0" aria-hidden /> : <FileText className="size-5 shrink-0" aria-hidden />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{m.title}</p>
                    <p className="text-sm">
                      {t("reading.questions", { n: m.category_counts.reading ?? 0 })}
                      {m.folder_path ? ` · ${m.folder_path}` : ""}
                    </p>
                  </div>
                  {m.kind !== "collection" && (
                    <Link href={`/practice/materials/${m.id}`} className="inline-flex items-center gap-1 text-sm font-semibold underline-offset-2 hover:underline">
                      {t("reading.open")} <ChevronRight className="size-4" aria-hidden />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <Link
                href={`/practice?level=${level}&cats=reading`}
                className="md-btn-primary"
                data-testid="reading-start"
              >
                <Play className="size-4" aria-hidden /> {t("reading.start")}
              </Link>
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}
