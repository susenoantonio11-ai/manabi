"use client";

/**
 * Sesi latihan satu kategori Learning Materials (docs/52, docs/112), dipakai tab Latihan Kanji dan Grammar Master Class:
 * pilih materi terbit per level atau JFT, lanjutkan sesi yang ada (POST /learning-materials/session), simpan jawaban.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { DOKKAI_LEVELS, isJftMaterial, useCategoryMaterials, type CatalogCategory, type ReadingMaterial } from "@/components/reading/dokkai-data";
import { api, ApiError } from "@/lib/api";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { sessionSchema, type PracticeSession, type SessionItem } from "@/lib/practice-schemas";
import { catalogSessionSchema } from "@/lib/question-bank-schemas";

type SessionState = { key: string; data: PracticeSession | null; error: "empty" | "failed" | null };

/** levelParam = "1" sampai "5", "jft", atau kosong. Kosong = savedLevel, lalu level pertama (N5 ke N1) yang punya materi. */
export function useMaterialSession({ category, levelParam, savedLevel, materialId }: { category: CatalogCategory; levelParam: string | null; savedLevel: number | null; materialId: string | null }) {
  const { t } = useI18n();
  const all = useCategoryMaterials(0, category);
  // Kategori JFT (user 2026-12-20): materi nyata yang judul/foldernya memuat "JFT" (JFT-Basic setara A2).
  const isJft = levelParam === "jft";
  const jftMaterials = useMemo(() => (all?.items ?? []).filter(isJftMaterial), [all]);
  const asked = Number(levelParam);
  const firstWithMaterial = () => DOKKAI_LEVELS.find((l) => all?.items.some((m) => m.level === l)) ?? 5;
  const level: number | null = isJft
    ? all && (jftMaterials[0]?.level ?? 4)
    : asked >= 1 && asked <= 5
      ? asked
      : savedLevel || (all && firstWithMaterial());
  const materials: ReadingMaterial[] = useMemo(
    () => (isJft ? jftMaterials : (all?.items ?? [])).filter((m) => m.level === level),
    [all, level, isJft, jftMaterials],
  );

  const key = `${isJft ? "jft" : level}|${materialId ?? ""}`;
  const [state, setState] = useState<SessionState | null>(null);
  const [restarts, setRestarts] = useState(0);
  // Hanya sesi yang diminta diulang yang dibuat baru. Pindah level sesudahnya tetap melanjutkan sesi level itu.
  const fresh = useRef(false);
  const hasMaterials = materials.length > 0;
  useEffect(() => {
    if (level === null || !all) return;
    if (!hasMaterials) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tidak ada materi: status kosong tanpa membuat sesi
      setState({ key, data: null, error: all.error ? "failed" : "empty" });
      return;
    }
    let alive = true;
    const body = {
      level,
      categories: [category],
      mode: "learning",
      restart: fresh.current,
      material_ids: materialId ? [materialId] : isJft ? materials.map((m) => m.id) : [],
    };
    fresh.current = false;
    api("/learning-materials/session", catalogSessionSchema, { method: "POST", body })
      .then((r) => api(`/practice/sessions/${r.session_id}`, sessionSchema))
      .then((data) => alive && setState({ key, data, error: null }))
      .catch((e) => alive && setState({ key, data: null, error: e instanceof ApiError && e.status === 422 ? "empty" : "failed" }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- materials sudah terwakili oleh key + all
  }, [key, level, materialId, all, hasMaterials, restarts]);

  const [busy, setBusy] = useState(false);
  const [answerError, setAnswerError] = useState<string | null>(null);
  const cur = state?.key === key ? state : null;
  const session = cur?.data ?? null;
  /** true = jawaban tersimpan. */
  async function answer(item: SessionItem, optionId: string): Promise<boolean> {
    if (!session || busy || item.answer) return false;
    setBusy(true);
    setAnswerError(null);
    try {
      const data = await api(`/practice/sessions/${session.id}/answers`, sessionSchema, { method: "POST", body: { question_id: item.question_id, option_id: optionId } });
      setState({ key, data, error: null });
      return true;
    } catch (e) {
      setAnswerError(e instanceof Error ? e.message : t("dokkai.answerFailed" as I18nKey));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return {
    /** Katalog sudah dimuat. */
    ready: !!all,
    isJft,
    level,
    materials,
    session,
    loading: !cur,
    error: cur?.error ?? null,
    busy,
    answer,
    answerError,
    restart: () => {
      fresh.current = true;
      setRestarts((n) => n + 1);
    },
  };
}
