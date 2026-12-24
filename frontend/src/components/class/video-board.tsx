"use client";

/**
 * Papan untuk video avatar (docs/78, docs/79). Papan hanya memuat poin penting, bukan seluruh ucapan (user 2026-12-23, berlaku untuk
 * semua video). Tiap poin muncul pada detik saat dibahas. Papan soal memakai ExplainerBoard dengan isi Question Bank.
 */
import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { LETTER, STAGE, tint, type TintToken } from "@/components/class/board-art";
import { ArtItem, BoardStage, Grip, useStage, type BoardEdit } from "@/components/class/board-stage";
import { Ruby } from "@/components/class/explainer-board";
import type { BoardLabel, VideoCaption, VideoScene } from "@/lib/explainer-videos";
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
function useFit(on: boolean, box: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = box.current?.closest<HTMLElement>(".exb");
    if (!on || !el) return;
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
  }, [on, box]);
}

const JA = /[ぁ-ゖァ-ヺ一-鿿々]/;

/** Kotak tulis di papan. Lebarnya dan warna hurufnya mengikuti salinan di sel yang sama. */
function Writing({ c, edit }: { c: VideoCaption; edit: BoardEdit }) {
  return (
    <span className="exb-write">
      <span aria-hidden>
        <Ruby tokens={tint(c.text, [], c.look?.marks ?? [])} />{" "}
      </span>
      <textarea
        rows={1}
        autoFocus
        maxLength={600}
        value={c.text}
        aria-label={edit.words.text}
        onFocus={(e) => e.currentTarget.setSelectionRange(c.text.length, c.text.length)}
        onChange={(e) => edit.onText(e.target.value.replace(/\s*\n\s*/g, " "))}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || (e.key !== "Enter" && e.key !== "Escape")) return;
          e.preventDefault();
          edit.onSelect(null);
        }}
        data-testid="exb-write"
      />
    </span>
  );
}

const byPlace = (a: VideoCaption, b: VideoCaption) => (a.n ?? 9999) - (b.n ?? 9999) || a.start - b.start;

/**
 * Susunannya seperti papan tulis guru: nama pola dan artinya, kegunaan, 作り方, tabel perubahan per kelompok,
 * 例文. Satu papan untuk seluruh video, tiap poin muncul saat Sensei membahasnya dan tidak hilang lagi.
 * Begitu admin menggeser tulisan atau menambah gambar, papannya memakai kanvas berukuran tetap (docs/98).
 */
export function PointsBoard({ source, points, lang, time, edit }: { source: ExplainSource; points: VideoCaption[]; lang: ExplainLang; /** null = semua poin tampil. */ time: number | null; edit?: BoardEdit }) {
  const box = useRef<HTMLDivElement>(null);
  const staged = !!edit || points.some((c) => c.role === "art" || c.look?.x != null);
  useFit(!staged, box);
  const stage = useStage(staged, staged ? JSON.stringify(points.map((c) => [c.role, c.n, c.text, c.look, c.art?.w, c.art?.h])) : "");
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
  const colored = (c: VideoCaption) => tint(c.text, c.tokens, c.look?.marks ?? []);
  const text = (c: VideoCaption) => (c.tokens.length || c.look?.marks.length ? <Ruby tokens={colored(c)} /> : c.text);
  /** Tetap sama saat tulisannya berubah, supaya kursor tidak lepas. Dua poin di detik yang sama dibedakan urutannya. */
  const keyOf = (c: VideoCaption) => {
    const same = points.filter((p) => p.n === c.n && p.start === c.start);
    return `${c.n}-${c.start}-${same.indexOf(c)}`;
  };
  const tone = (c: VideoCaption | undefined) => (c?.look?.color ? `var(--chalk-${c.look.color})` : undefined);
  /** Tulisan dan gambar di tempat bebas, digambar di atas susunan papan. */
  const free: ReactNode[] = [];
  const item = (c: VideoCaption, children: ReactNode = text(c), extra = "") => {
    const id = String(points.indexOf(c));
    const moved = c.look?.x != null;
    const size = c.look?.size ?? 1;
    const picked = edit?.selected === c;
    const typing = picked && edit.typing;
    const cls = `exb-show${seen(c) ? " is-on" : ""}${extra}`;
    const node = (at: boolean) => (
      <span
        key={keyOf(c)}
        lang={c.tokens.length || JA.test(c.text) ? "ja" : lang}
        className={`${cls}${at ? " is-free" : ""}${edit && !typing ? " is-editable" : ""}${picked ? " is-picked" : ""}`}
        style={at ? { left: c.look!.x!, top: c.look!.y!, maxWidth: STAGE.w - c.look!.x!, fontSize: LETTER * size, color: tone(c) } : { color: tone(c), fontSize: size === 1 ? undefined : `${size * (extra.includes("exb-group") ? 0.8 : 1)}em` }}
        data-tint={c.look?.color ?? undefined}
        data-now={c.start === last}
        data-item={id}
        data-start={c.role === "art" ? undefined : c.start}
        aria-hidden={!seen(c)}
        {...(edit && !typing ? { role: "button", tabIndex: 0, "data-testid": "exb-item" } : {})}
      >
        {typing ? <Writing c={c} edit={edit} /> : children}
        {picked && <Grip edit={edit} />}
      </span>
    );
    if (!moved) return node(false);
    free.push(node(true));
    // Tempat asalnya tetap kosong, supaya tulisan lain tidak ikut bergeser
    return (
      <span key={keyOf(c)} className={`${cls} is-ghost`} aria-hidden>
        {children}
      </span>
    );
  };
  /** Judul dan nama bagian: tempat dan warnanya disimpan sebagai pengaturan tersendiri. */
  const label = (of: BoardLabel, cls: string, on: boolean, children: ReactNode) => {
    const c = points.find((p) => p.art?.kind === "label" && p.art.of === of);
    const picked = !!c && edit?.selected === c;
    const moved = c?.look?.x != null;
    const size = c?.look?.size ?? 1;
    const attrs = { lang: "ja", "data-item": `@${of}`, "aria-hidden": !on, ...(edit ? { role: "button", tabIndex: 0, "data-testid": `exb-label-${of}` } : {}) };
    const state = `${on ? " is-on" : ""}${edit ? " is-editable" : ""}${picked ? " is-picked" : ""}`;
    if (moved)
      free.push(
        <span key={of} {...attrs} className={`exb-show is-free is-label${state}`} style={{ left: c.look!.x!, top: c.look!.y!, fontSize: LETTER * size, color: tone(c) }}>
          {children}
          {picked && <Grip edit={edit!} />}
        </span>,
      );
    const Tag = of === "title" ? "h3" : "span";
    return (
      <Tag {...(moved ? { "aria-hidden": true } : attrs)} className={`${cls}${of === "title" ? "" : " exb-show"}${moved ? " is-ghost" : state}`} style={{ color: tone(c), fontSize: size === 1 || moved ? undefined : of === "title" ? `calc(var(--hero) * ${size})` : `${0.86 * size}em` }}>
        {children}
        {picked && !moved && <Grip edit={edit!} />}
      </Tag>
    );
  };
  /** Rumus: tiap bagian di dalam kotak, dihubungkan tanda ＋. */
  const formula = (c: VideoCaption) => {
    const parts: TintToken[][] = [[]];
    for (const tk of colored(c)) {
      const bits = tk.s.split(/\s*(?:[＋+]|プラス|\bditambah\b|\bplus\b)\s*/i);
      bits.forEach((s, i) => {
        if (i) parts.push([]);
        if (s) parts[parts.length - 1].push(bits.length > 1 ? { s, c: tk.c } : tk);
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
    const rest = colored(c).flatMap((tk) => {
      const from = at;
      at += tk.s.length;
      return at <= skip ? [] : [from < skip ? { ...tk, s: tk.s.slice(skip - from) } : tk];
    });
    return (
      <>
        <b>{m[1]}</b>
        <span>
          <Ruby tokens={rest} />
        </span>
      </>
    );
  };
  /** Label bagian muncul bersama poin pertamanya. */
  const part = (title: string, of: BoardLabel, list: VideoCaption[], children: ReactNode, name: string) =>
    list.length > 0 && (
      <div className={`exb-part is-${name}`}>
        {label(of, "exb-label", list.some(seen), title)}
        <div>{children}</div>
      </div>
    );
  const list = (cs: VideoCaption[]) => cs.map((c) => <p key={keyOf(c)}>{item(c)}</p>);
  const sheet = (
    <div className="exb-sheet" ref={box}>
      <div className="exb-top">
        {label("title", "exb-hero", true, <Ruby tokens={source.heading_tokens} />)}
        {of("meaning").length > 0 && <div className="exb-mean">{list(of("meaning"))}</div>}
        {of("text").length > 0 && <div className="exb-use">{list(of("text"))}</div>}
      </div>
      {part("作り方", "form", of("form"), of("form").map((c) => <p key={keyOf(c)}>{item(c, formula(c), " exb-formula")}</p>), "form")}
      {rows.length > 0 && (
        <div className="exb-table">
          {rows.map((r, i) => (
            <div key={i} className={[r.head, ...r.items].every((c) => !c || c.look?.x != null) ? "is-gone" : undefined}>
              {r.head && item(r.head, group(r.head), " exb-group")}
              <div>{r.items.map((c) => item(c))}</div>
            </div>
          ))}
        </div>
      )}
      {part("例文", "example", of("example"), list(of("example")), "example")}
      {part("ポイント", "points", of("points"), list(of("points")), "note")}
      {part("まとめ", "summary", of("summary"), list(of("summary")), "note")}
    </div>
  );
  for (const c of of("art")) if (!c.art) item(c);
  return (
    <div className={`avr-chalk exb is-points${edit ? " is-editing" : ""}${staged ? " is-staged" : ""}`} data-testid="explainer-board" data-scene="points-board" data-no-collect={edit ? "" : undefined}>
      {staged ? (
        <BoardStage stage={stage} points={points} edit={edit}>
          {sheet}
          {free}
          {of("art").map((c) => c.art && c.art.kind !== "label" && <ArtItem key={`art-${keyOf(c)}`} c={c} id={String(points.indexOf(c))} on={seen(c)} edit={edit} />)}
        </BoardStage>
      ) : (
        sheet
      )}
    </div>
  );
}
