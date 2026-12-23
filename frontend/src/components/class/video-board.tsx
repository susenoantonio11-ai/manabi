"use client";

/**
 * Papan untuk video avatar (docs/78, docs/79). Papan hanya memuat poin penting, bukan seluruh ucapan (user 2026-12-23, berlaku untuk
 * semua video). Tiap poin muncul pada detik saat dibahas. Papan soal memakai ExplainerBoard dengan isi Question Bank.
 */
import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { Ruby } from "@/components/class/explainer-board";
import type { VideoCaption, VideoScene } from "@/lib/explainer-videos";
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

const byPlace = (a: VideoCaption, b: VideoCaption) => (a.n ?? 9999) - (b.n ?? 9999) || a.start - b.start;

/**
 * Susunannya seperti papan tulis guru: nama pola dan artinya, kegunaan, 作り方, tabel perubahan per kelompok,
 * 例文. Satu papan untuk seluruh video, tiap poin muncul saat Sensei membahasnya dan tidak hilang lagi.
 */
export function PointsBoard({ source, points, lang, time }: { source: ExplainSource; points: VideoCaption[]; lang: ExplainLang; /** null = semua poin tampil. */ time: number | null }) {
  const box = useRef<HTMLDivElement>(null);
  useFit(box);
  const seen = (c: VideoCaption) => time === null || c.start <= time + 0.05;
  const shown = points.filter(seen);
  const last = time === null ? -1 : shown.reduce((m, c) => Math.max(m, c.start), -1);
  // Materi panjang: poin yang baru muncul selalu terlihat. Hanya papan yang bergeser, bukan halaman.
  useEffect(() => {
    const el = box.current?.closest<HTMLElement>(".exb");
    const line = box.current?.querySelector<HTMLElement>("[data-now=true]");
    if (last < 0 || !el || !line) return;
    const r = line.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(el).paddingBottom);
    if (r.bottom > b.bottom - pad || r.top < b.top) el.scrollTo({ top: el.scrollTop + r.top - b.top - (b.height - pad - r.height) / 2, behavior: "smooth" });
  }, [last]);

  const of = (...roles: VideoCaption["role"][]) => points.filter((c) => roles.includes(c.role)).sort(byPlace);
  const text = (c: VideoCaption) => (c.tokens.length ? <Ruby tokens={c.tokens} /> : c.text);
  const item = (c: VideoCaption, children: ReactNode = text(c), extra = "") => (
    <span key={`${c.n}-${c.start}`} lang={c.tokens.length ? "ja" : lang} className={`exb-show${seen(c) ? " is-on" : ""}${extra}`} data-now={c.start === last} aria-hidden={!seen(c)}>
      {children}
    </span>
  );
  /** Rumus: tiap bagian di dalam kotak, dihubungkan tanda ＋. */
  const formula = (c: VideoCaption) => {
    const parts: VideoCaption["tokens"][] = [[]];
    for (const tk of c.tokens.length ? c.tokens : [{ s: c.text }]) {
      const bits = tk.s.split(/\s*(?:[＋+]|プラス|\bditambah\b|\bplus\b)\s*/i);
      bits.forEach((s, i) => {
        if (i) parts.push([]);
        if (s) parts[parts.length - 1].push(bits.length > 1 ? { s } : tk);
      });
    }
    const first = parts[0][0];
    if (first) parts[0] = [{ ...first, s: first.s.replace(/^(?:[^:：]{2,20}[:：]|rumusnya(?: adalah)?|the form is)\s*/i, "") }, ...parts[0].slice(1)];
    return parts.map((tokens, i) => (
      <span key={i}>
        {i > 0 && <i>＋</i>}
        <b>
          <Ruby tokens={tokens} />
        </b>
      </span>
    ));
  };
  // Baris tabel: kelompok dan perubahan kata kerja di bawahnya, menurut urutan di berkas materi atau ucapan
  const rows: { head: VideoCaption | null; items: VideoCaption[] }[] = [];
  for (const c of of("group", "change")) {
    if (c.role === "group" || !rows.length) rows.push({ head: c.role === "group" ? c : null, items: [] });
    if (c.role === "change") rows[rows.length - 1].items.push(c);
  }
  const group = (c: VideoCaption) => {
    const m = /^(\d+\s*グループ)[:：\s]*(.*)$/.exec(c.text);
    if (!m) return text(c);
    const skip = c.text.length - m[2].length;
    let at = 0;
    const rest = c.tokens.flatMap((tk) => {
      const from = at;
      at += tk.s.length;
      return at <= skip ? [] : [from < skip ? { ...tk, s: tk.s.slice(skip - from) } : tk];
    });
    return (
      <>
        <b>{m[1]}</b>
        <span>{c.tokens.length ? <Ruby tokens={rest} /> : m[2]}</span>
      </>
    );
  };
  /** Label bagian muncul bersama poin pertamanya. */
  const part = (label: string, list: VideoCaption[], children: ReactNode, name: string) =>
    list.length > 0 && (
      <div className={`exb-part is-${name}`}>
        <span className={`exb-label exb-show${list.some(seen) ? " is-on" : ""}`} lang="ja" aria-hidden={!list.some(seen)}>
          {label}
        </span>
        <div>{children}</div>
      </div>
    );
  const list = (cs: VideoCaption[]) => cs.map((c) => <p key={`${c.n}-${c.start}`}>{item(c)}</p>);
  return (
    <div className="avr-chalk exb is-points" data-testid="explainer-board" data-scene="points-board">
      <div className="exb-sheet" ref={box}>
        <div className="exb-top">
          <h3 className="exb-hero" lang="ja">
            <Ruby tokens={source.heading_tokens} />
          </h3>
          {of("meaning").length > 0 && <div className="exb-mean">{list(of("meaning"))}</div>}
          {of("text").length > 0 && <div className="exb-use">{list(of("text"))}</div>}
        </div>
        {part("作り方", of("form"), of("form").map((c) => <p key={`${c.n}-${c.start}`}>{item(c, formula(c), " exb-formula")}</p>), "form")}
        {rows.length > 0 && (
          <div className="exb-table">
            {rows.map((r, i) => (
              <div key={i}>
                {r.head && item(r.head, group(r.head), " exb-group")}
                <div>{r.items.map((c) => item(c))}</div>
              </div>
            ))}
          </div>
        )}
        {part("例文", of("example"), list(of("example")), "example")}
        {part("ポイント", of("points"), list(of("points")), "note")}
        {part("まとめ", of("summary"), list(of("summary")), "note")}
      </div>
    </div>
  );
}
