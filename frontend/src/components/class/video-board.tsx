"use client";

/**
 * Papan untuk video avatar (docs/65). Ucapan avatar dan papan harus sama (user 2026-12-22), jadi papan menulis kalimat
 * yang sedang diucapkan, muncul pada detik saat terdengar. Hanya soal, pilihan, dan kunci yang diambil dari Question Bank.
 */
import { useEffect, useRef } from "react";
import { ExplainerBoard, Ruby } from "@/components/class/explainer-board";
import { boardScene, type VideoCaption, type VideoScene } from "@/lib/explainer-videos";
import type { ExplainLang, ExplainSource } from "@/lib/explainers";

const TAG: Partial<Record<VideoScene["kind"], string>> = {
  opening: "はじめに",
  intro: "今日のテーマ",
  pattern: "意味と接続",
  example: "例文",
  compare: "比較",
  points: "ポイント",
  summary: "まとめ",
  closing: "おわりに",
};

export function VideoBoard({ source, scene, lines, lang, time, progress }: { source: ExplainSource; scene: VideoScene; /** Kalimat yang diucapkan di bagian ini. */ lines: VideoCaption[]; lang: ExplainLang; /** null = belum diputar, semua kalimat tampil. */ time: number | null; progress: number }) {
  const box = useRef<HTMLDivElement>(null);
  const now = time === null ? -1 : lines.findLastIndex((c) => c.start <= time + 0.05);
  // Kalimat yang sedang diucapkan selalu terlihat. Hanya papan yang bergeser, bukan halaman.
  useEffect(() => {
    const el = box.current?.closest<HTMLElement>(".exb");
    const line = box.current?.querySelector<HTMLElement>("[data-now=true]");
    if (now < 0 || !el || !line) return;
    const a = line.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(el).paddingBottom);
    if (a.bottom > b.bottom - pad || a.top < b.top) el.scrollTo({ top: el.scrollTop + a.top - b.top - (b.height - pad - a.height) / 2, behavior: "smooth" });
  }, [now]);

  if (scene.kind === "question" || scene.kind === "arrange" || scene.kind === "answer") return <ExplainerBoard source={source} scene={boardScene(scene)} lang={lang} progress={progress} />;
  return (
    <div className={`avr-chalk exb is-${scene.kind} is-spoken`} data-testid="explainer-board" data-scene={scene.kind}>
      <div className="exb-spoken" ref={box}>
        <span className="exb-tag" lang="ja">
          {TAG[scene.kind]}
          {scene.kind === "example" && scene.ref ? ` ${scene.ref}` : ""}
        </span>
        {scene.kind === "intro" && (
          <h3 className="exb-hero" lang="ja">
            <Ruby tokens={source.heading_tokens} />
          </h3>
        )}
        {lines.map((c, i) => {
          const on = time === null || i <= now;
          return (
            <p key={i} lang={lang} className={`exb-show exb-say${on ? " is-on" : ""}${c.big ? " is-big" : ""}`} data-now={i === now || time === null} aria-hidden={!on}>
              {c.tokens.length ? <Ruby tokens={c.tokens} mark={source.heading} /> : c.text}
            </p>
          );
        })}
      </div>
    </div>
  );
}
