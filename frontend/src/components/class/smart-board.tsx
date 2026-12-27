"use client";

/**
 * Isi Smartboard (docs/66, user 2026-12-22): materi yang SAMA dengan tab Pembahasan, di papan yang sama, dibagi per
 * bagian. Tanpa avatar dan tanpa suara otomatis (docs/64). Urutan sumbernya:
 *   1. video avatar atau naskah bersuara yang sudah disetujui, sesuai pilihan siswa di tab Pembahasan
 *   2. data pelajaran dari halaman kelas (mis. pola Grammar Library)
 * Bila keduanya tidak ada, ruang kelas menampilkan teks materi lewat SlideReader di papan yang sama.
 */
import { type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { VirtualBoard } from "@/components/class/class-lesson";
import { tipScene } from "@/components/class/board-tip";
import { ExplainerBoard } from "@/components/class/explainer-board";
import { PointsBoard, boardTag } from "@/components/class/video-board";
import { boardScene, isAsked, type VideoCaption } from "@/lib/explainer-videos";
import { sceneSchema, type ExplainLang, type ExplainScene, type ExplainSource } from "@/lib/explainers";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { pickView, type Explained, type ExplainPref } from "@/lib/use-explainers";

const k = (key: string) => key as I18nKey;

/** text = tulisan di papan untuk "Bacakan papan" dan "Sensei, jelaskan". */
export type BoardPage = { label: string; text: string; lang: ExplainLang; node: ReactNode };

const sentence = (x: string) => (/[。！？!?]$/.test(x) ? x : `${x}。`);

/** Tulisan Jepang di papan yang isinya diambil dari data sumber. */
function sourceText(source: ExplainSource, s: Pick<ExplainScene, "kind" | "ref"> & Partial<Pick<ExplainScene, "points" | "say">>): string {
  const q = source.questions[(s.ref ?? 0) - 1];
  if (q && ["question", "arrange", "answer"].includes(s.kind))
    return s.kind === "answer" ? sentence(q.options[q.answer - 1]?.text ?? "") : [q.stem, ...q.options.map((o) => o.text)].map(sentence).join("");
  if (s.kind === "example") return source.examples[(s.ref ?? 1) - 1]?.ja ?? "";
  if (s.kind === "compare") return [source.heading, source.similar[(s.ref ?? 1) - 1]?.pattern ?? ""].filter(Boolean).map(sentence).join("");
  if (s.kind === "opening" || s.kind === "closing") return s.say?.ja ?? "";
  if (s.points?.length) return s.points.map((p) => sentence(p.ja)).join("");
  return sentence(source.heading);
}

export function lessonSource(b: VirtualBoard): ExplainSource {
  return {
    kind: "lesson",
    title: b.heading,
    level: null,
    heading: b.heading,
    heading_tokens: [{ s: b.heading }],
    reading: b.reading ?? null,
    meaning: { id: b.meaning, en: b.meaning },
    formation: b.formation ?? null,
    facts: [],
    text: "",
    examples: b.examples.map((e) => ({ ja: e.ja, tokens: e.tokens ?? [], id: e.tr, en: e.tr })),
    similar: [],
    questions: [],
    tip: b.tip,
  };
}
const lessonScene = (kind: "pattern" | "example", ref: number | null): ExplainScene =>
  sceneSchema.parse({ kind, ref, focus_option: null, order: [], points: [], say: { id: "", ja: "", en: "" } });

export function boardPages(explained: Explained, pref: Partial<ExplainPref>, lesson: VirtualBoard | null, locale: ExplainLang): BoardPage[] {
  const fromSource = (source: ExplainSource, scenes: ExplainScene[], lang: ExplainLang, tipAt = tipScene(scenes)) =>
    scenes.map((s, i): BoardPage => ({ label: boardTag(s), text: sourceText(source, s), lang: "ja", node: <ExplainerBoard source={source} scene={s} lang={lang} progress={1} tip={i === tipAt} /> }));
  if (explained.state === "ready") {
    const { video, view } = pickView(explained, pref);
    if (view === "video" && video) {
      const points = video.captions.filter((c) => c.role);
      const sheet: BoardPage = {
        label: "板書",
        text: [video.source.heading, ...points.filter((c) => c.role !== "quiz" && c.role !== "key").map((c) => c.text).filter(Boolean)].map(sentence).join(""),
        lang: "ja",
        node: <PointsBoard source={video.source} points={points} lang={video.lang} time={null} />,
      };
      // Semua poin ada di satu papan, papan soal mengikuti sesudahnya
      const asked = video.scenes.filter(isAsked).map((s): BoardPage => ({ label: boardTag(s), text: sourceText(video.source, s), lang: "ja", node: <ExplainerBoard source={video.source} scene={boardScene(s)} lang={video.lang} progress={1} /> }));
      return [sheet, ...asked];
    }
    const script = explained.scripts[0];
    if (script) return fromSource(script.source, script.scenes, pref.lang ?? locale);
  }
  // Sedang dimuat: papan tidak menampilkan isi lama yang sebentar lagi berganti
  if (explained.state === "loading" || !lesson) return [];
  return fromSource(lessonSource(lesson), [lessonScene("pattern", null), ...lesson.examples.slice(0, 5).map((_, i) => lessonScene("example", i + 1))], locale, 0);
}

/** Papan pelajaran yang disusun akun official di Smart Classroom (docs/149). */
export function savedPage(lesson: VirtualBoard, points: VideoCaption[], lang: ExplainLang): BoardPage {
  return {
    label: "板書",
    text: [lesson.heading, ...points.map((c) => c.text).filter(Boolean)].map(sentence).join(""),
    lang: "ja",
    node: <PointsBoard source={lessonSource(lesson)} points={points} lang={lang} time={null} />,
  };
}

export function SmartBoard({ pages, index, onPick, note }: { pages: BoardPage[]; index: number; onPick: (i: number) => void; note?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="sbd" data-testid="smart-board" data-page={index + 1}>
      <div className="sbd-board" key={index}>
        {pages[index].node}
      </div>
      {pages.length > 1 && (
        <nav className="sbd-nav" aria-label={t(k("explainer.scenes"))}>
          <button type="button" className="sbd-step" onClick={() => onPick(index - 1)} disabled={index === 0} aria-label={t(k("explainer.prev"))} data-testid="smart-board-prev">
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <ol>
            {pages.map((p, i) => (
              <li key={i}>
                <button type="button" lang="ja" aria-current={i === index ? "true" : undefined} onClick={() => onPick(i)} data-testid={`smart-board-part-${i + 1}`}>
                  {p.label}
                </button>
              </li>
            ))}
          </ol>
          <button type="button" className="sbd-step" onClick={() => onPick(index + 1)} disabled={index === pages.length - 1} aria-label={t(k("explainer.next"))} data-testid="smart-board-next">
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </nav>
      )}
      {note}
    </div>
  );
}
