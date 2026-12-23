"use client";

/**
 * Papan untuk video avatar (docs/65). Ucapan avatar dan papan harus sama (user 2026-12-22), jadi papan menulis kalimat
 * yang sedang diucapkan, muncul pada detik saat terdengar. Hanya soal, pilihan, dan kunci yang diambil dari Question Bank.
 */
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { ExplainerBoard, Ruby } from "@/components/class/explainer-board";
import { boardScene, type VideoCaption, type VideoScene } from "@/lib/explainer-videos";
import type { ExplainLang, ExplainSource } from "@/lib/explainers";

export const TAG: Partial<Record<VideoScene["kind"], string>> = {
  opening: "はじめに",
  intro: "今日のテーマ",
  pattern: "意味と接続",
  example: "例文",
  compare: "比較",
  points: "ポイント",
  summary: "まとめ",
  closing: "おわりに",
};

/** Nama bagian di papan dan di daftar bagian Smartboard. */
export const boardTag = ({ kind, ref }: Pick<VideoScene, "kind" | "ref">) =>
  kind === "answer" ? `答え ${ref ?? ""}`.trim() : kind === "question" || kind === "arrange" ? `問題 ${ref ?? ""}`.trim() : `${TAG[kind]}${ref && (kind === "example" || kind === "compare") ? ` ${ref}` : ""}`;

/** Tulisan dibuat sebesar mungkin, lalu dikecilkan sampai seluruh kalimat bagian itu muat di papan. */
function useFit(box: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = box.current?.closest<HTMLElement>(".exb");
    if (!el) return;
    const fit = () => {
      for (let n = 1; n > 0.5; n -= 0.05) {
        el.style.setProperty("--fit", n.toFixed(2));
        if (el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth) return;
      }
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    void document.fonts?.ready.then(fit);
    return () => watch.disconnect();
  }, [box]);
}

export function VideoBoard({ source, scene, lines, lang, time, progress }: { source: ExplainSource; scene: VideoScene; /** Kalimat yang diucapkan di bagian ini. */ lines: VideoCaption[]; lang: ExplainLang; /** null = belum diputar, semua kalimat tampil. */ time: number | null; progress: number }) {
  const box = useRef<HTMLDivElement>(null);
  useFit(box);
  const now = time === null ? -1 : lines.findLastIndex((c) => !c.note && c.start <= time + 0.05);
  // Kalimat yang sedang diucapkan selalu terlihat. Hanya papan yang bergeser, bukan halaman.
  useEffect(() => {
    const el = box.current?.closest<HTMLElement>(".exb");
    const line = box.current?.querySelector<HTMLElement>("[data-now=true]");
    if (now < 0 || !el || !line) return;
    let last: Element = line; // catatan materi yang muncul bersama kalimat ini ikut terlihat
    while (last.nextElementSibling?.matches(".is-note")) last = last.nextElementSibling;
    const top = line.getBoundingClientRect().top;
    const bottom = last.getBoundingClientRect().bottom;
    const b = el.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(el).paddingBottom);
    if (bottom > b.bottom - pad || top < b.top) el.scrollTo({ top: el.scrollTop + top - b.top - Math.max(0, (b.height - pad - (bottom - top)) / 2), behavior: "smooth" });
  }, [now]);

  if (scene.kind === "question" || scene.kind === "arrange" || scene.kind === "answer") return <ExplainerBoard source={source} scene={boardScene(scene)} lang={lang} progress={progress} />;
  return (
    <div className={`avr-chalk exb is-${scene.kind} is-spoken`} data-testid="explainer-board" data-scene={scene.kind}>
      <div className="exb-spoken" ref={box}>
        <span className="exb-tag" lang="ja">
          {boardTag(scene)}
        </span>
        {scene.kind === "intro" && (
          <h3 className="exb-hero" lang="ja">
            <Ruby tokens={source.heading_tokens} />
          </h3>
        )}
        {lines.map((c, i) => {
          const on = time === null || (c.note ? c.start <= time + 0.05 : i <= now);
          return (
            <p key={i} lang={lang} className={`exb-show exb-say${on ? " is-on" : ""}${c.big ? " is-big" : ""}${c.note ? " is-note" : ""}`} data-now={!c.note && (i === now || time === null)} aria-hidden={!on}>
              {c.tokens.length ? <Ruby tokens={c.tokens} mark={source.heading} /> : c.text}
            </p>
          );
        })}
      </div>
    </div>
  );
}
