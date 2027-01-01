"use client";

/**
 * Papan tulis video pembahasan (docs/60). Isi papan (pola, contoh, soal, kunci) selalu dari `source` = materi dan
 * Question Bank, bukan dari tulisan AI. `progress` 0..1 = sejauh mana ucapan adegan ini, dipakai untuk memunculkan
 * bagian papan satu per satu.
 */
import { BoardTip } from "@/components/class/board-tip";
import { MATERIAL_JA, type MaterialKind } from "@/lib/material-types";
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { Check } from "lucide-react";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import type { ExplainLang, ExplainQuestion, ExplainScene, ExplainSource, ExplainToken } from "@/lib/explainers";

const k = (key: string) => key as I18nKey;

/** 日本 dibaca にほん seperti di kelas. Kamus analisis memberi にっぽん, termasuk di kalimat yang sudah tersimpan. */
const natural = (tk: ExplainToken): ExplainToken => (tk.r && tk.s.startsWith("日本") ? { ...tk, r: tk.r.replace(/^にっぽん/, "にほん") } : tk);

export function Ruby({ tokens, mark }: { tokens: (ExplainToken & { /** Warna kapur (docs/98). */ c?: string })[]; mark?: string }) {
  const needle = (mark ?? "").replace(/[〜～\s]/g, "");
  const full = tokens.map((x) => x.s).join("");
  const from = needle ? full.indexOf(needle) : -1;
  const to = from + needle.length;
  const out: ReactNode[] = [];
  let at = 0;
  tokens.map(natural).forEach((tk, i) => {
    const color = tokens[i].c;
    const style = color ? { color: `var(--chalk-${color})` } : undefined;
    const start = at;
    at += tk.s.length;
    if (tk.r) {
      const hit = from >= 0 && start < to && at > from;
      const node = (
        <ruby>
          {tk.s}
          <rt>{tk.r}</rt>
        </ruby>
      );
      out.push(hit ? <em key={i}>{node}</em> : <span key={i} style={style}>{node}</span>);
      return;
    }
    if (from < 0 || start >= to || at <= from) {
      out.push(<span key={i} style={style}>{tk.s}</span>);
      return;
    }
    const a = Math.max(0, from - start);
    const b = Math.min(tk.s.length, to - start);
    out.push(
      <span key={i}>
        {tk.s.slice(0, a)}
        <em>{tk.s.slice(a, b)}</em>
        {tk.s.slice(b)}
      </span>,
    );
  });
  return <>{out}</>;
}

/** Pilihan soal bergerak halus dari tempat asalnya ke slot (teknik FLIP), tanpa pustaka animasi. */
function useFly(dep: string) {
  const root = useRef<HTMLDivElement>(null);
  const boxes = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, DOMRect>();
    el.querySelectorAll<HTMLElement>("[data-piece]").forEach((n) => {
      const id = n.dataset.piece!;
      const now = n.getBoundingClientRect();
      const old = boxes.current.get(id);
      next.set(id, now);
      const dx = old ? old.left - now.left : 0;
      const dy = old ? old.top - now.top : 0;
      if (!calm && (Math.abs(dx) > 4 || Math.abs(dy) > 4))
        n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)" });
    });
    boxes.current = next;
  }, [dep]);
  return root;
}

function Show({ on, children, className = "" }: { on: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={`exb-show${on ? " is-on" : ""} ${className}`} aria-hidden={!on}>
      {children}
    </div>
  );
}

/** Tulisan yang tidak muat di papannya dikecilkan dulu sampai muat, baru digulung bila terlalu kecil (docs/240). */
function useShrink(box: RefObject<HTMLElement | null>, key: string) {
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      el.style.setProperty("--zoom", "1"); // ukuran pilihan siswa (docs/149) dipasang lagi sesudahnya
      for (let n = 1; ; n -= 0.04) {
        el.style.setProperty("--shrink", n.toFixed(2));
        if (n <= 0.5 || (el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1)) break;
      }
      el.style.removeProperty("--zoom");
    };
    fit();
    const size = new ResizeObserver(fit);
    size.observe(el);
    void document.fonts?.ready.then(fit);
    return () => size.disconnect();
  }, [box, key]);
}

export function ExplainerBoard({ source, scene, lang, progress, tip = false }: { source: ExplainSource; scene: ExplainScene; lang: ExplainLang; progress: number; /** Adegan ini memuat コツ (docs/153). */ tip?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useShrink(box, `${scene.kind}-${scene.ref}-${lang}-${tip}`);
  const { t } = useI18n();
  const meaning = lang === "id" ? source.meaning.id || source.meaning.en : source.meaning.en || source.meaning.id;
  /** Bagian ke-n dari total muncul saat ucapan mencapai porsinya. Bagian pertama langsung tampil. */
  const at = (n: number, total: number) => progress >= n / total;
  const q = scene.ref ? source.questions[scene.ref - 1] : undefined;
  let body: ReactNode = null;

  if (scene.kind === "opening" || scene.kind === "closing")
    // Papan opening dan penutup tetap, sama di semua materi (docs/62)
    body = (
      <div className="exb-center">
        <span className="exb-tag" lang="ja">
          マナビ日本語スクール
        </span>
        <h3 className="exb-hero" lang="ja">
          {scene.kind === "opening" ? "こんにちは！" : "お疲れ様でした！"}
        </h3>
        <p className="exb-level" lang="ja">
          {scene.kind === "opening" ? <Ruby tokens={source.heading_tokens} /> : "また次の授業で会いましょう！"}
        </p>
      </div>
    );
  else if (scene.kind === "intro")
    body = (
      <div className="exb-center">
        <span className="exb-tag">{t(k("explainer.boardIntro"))}</span>
        <h3 className="exb-hero" lang="ja">
          <Ruby tokens={source.heading_tokens} />
        </h3>
        {source.level && <p className="exb-level">{source.level}</p>}
        {meaning && <Show on={at(1, 2)}>{meaning}</Show>}
      </div>
    );
  else if (scene.kind === "pattern") {
    const rows: [string, ReactNode][] = [];
    if (meaning) rows.push(["意味", meaning]);
    if (source.formation) rows.push(["接続", <span key="f" lang="ja">{source.formation}</span>]);
    if (source.kind === "kanji") rows.push(...source.facts.slice(0, 3).map((f): [string, ReactNode] => [f.label, <span key={f.label} lang="ja">{f.text}</span>]));
    if (!rows.length && source.text) rows.push(["本文", <span key="t" lang="ja">{source.text.slice(0, 180)}</span>]);
    body = (
      <>
        {source.level && (
          <span className="exb-tag exb-corner" lang="ja">
            {[source.level, MATERIAL_JA[source.kind as MaterialKind] ?? ""].filter(Boolean).join(" ")}
          </span>
        )}
        <h3 className="exb-title is-pattern" lang="ja">
          <Ruby tokens={source.heading_tokens} />
          {source.reading && <small>{source.reading}</small>}
        </h3>
        <dl className="exb-rows">
          {rows.map(([label, text], i) => (
            <Show key={label} on={at(i, rows.length)}>
              <dt lang="ja">{label}</dt>
              <dd>{text}</dd>
            </Show>
          ))}
        </dl>
      </>
    );
  } else if (scene.kind === "example") {
    const ex = source.examples[(scene.ref ?? 1) - 1];
    if (ex)
      body = (
        <div className="exb-center">
          <span className="exb-tag" lang="ja">
            例文 {scene.ref}
          </span>
          <p className="exb-sentence" lang="ja">
            <Ruby tokens={ex.tokens.length ? ex.tokens : [{ s: ex.ja }]} mark={source.heading} />
          </p>
          {lang !== "ja" && (ex.id || ex.en) && <Show on={at(1, 2)}>{lang === "id" ? ex.id || ex.en : ex.en || ex.id}</Show>}
        </div>
      );
  } else if (scene.kind === "compare") {
    const other = source.similar[(scene.ref ?? 1) - 1];
    if (other)
      body = (
        <div className="exb-compare">
          <div>
            <b lang="ja">{source.heading}</b>
            <p>{meaning}</p>
          </div>
          <Show on={at(1, 3)}>
            <b lang="ja">{other.pattern}</b>
            {/* Data pembanding di Grammar Library hanya berbahasa Indonesia, bahasa lain cukup lewat ucapan */}
            {lang === "id" && <p>{other.difference_id}</p>}
          </Show>
        </div>
      );
  } else if (scene.kind === "points" || scene.kind === "summary")
    body = (
      <>
        <h3 className="exb-title" lang="ja">
          {scene.kind === "summary" ? "まとめ" : "ポイント"}
        </h3>
        {scene.kind === "summary" && !scene.points.length && (
          <p className="exb-sentence" lang="ja">
            <Ruby tokens={source.heading_tokens} />
          </p>
        )}
        <ul className="exb-points">
          {scene.points.map((p, i) => (
            <li key={i}>
              <Show on={at(i, scene.points.length)}>{p[lang] || p.id}</Show>
            </li>
          ))}
        </ul>
      </>
    );
  else if (q && scene.kind === "arrange" && q.arrange) body = <Arrange q={q} order={scene.order} progress={progress} n={scene.ref!} />;
  else if (q) body = <QuestionBoard q={q} n={scene.ref!} focus={scene.focus_option} reveal={scene.kind === "answer"} progress={progress} />;

  return (
    <div ref={box} className={`avr-chalk exb is-${scene.kind}`} data-testid="explainer-board" data-scene={scene.kind}>
      {body}
      {tip && <BoardTip tip={source.tip} lang={lang} />}
    </div>
  );
}

/** Potongan token dari huruf ke-a sampai sebelum huruf ke-b, furigana tetap ikut. */
function slice(tokens: ExplainToken[], a: number, b: number): ExplainToken[] {
  let at = 0;
  return tokens.flatMap((tk) => {
    const start = at;
    at += tk.s.length;
    if (at <= a || start >= b) return [];
    return tk.r ? [tk] : [{ s: tk.s.slice(Math.max(0, a - start), b - start) }];
  });
}

function QuestionBoard({ q, n, focus, reveal, progress }: { q: ExplainQuestion; n: number; focus: number | null; reveal: boolean; progress: number }) {
  // Jawaban langsung ditandai di adegan answer. Kurung kosong （　） diisi pilihan yang benar.
  const right = q.options[q.answer - 1];
  const gap = reveal ? /[（(][\s　]*[）)]/.exec(q.stem_tokens.map((x) => x.s).join("")) : null;
  return (
    <div className="exb-question" lang="ja">
      <span className="exb-tag">問題 {n}</span>
      {q.passage && <p className="exb-passage">{q.passage_tokens.length ? <Ruby tokens={q.passage_tokens} /> : q.passage}</p>}
      <p className="exb-stem">
        {gap ? (
          <>
            <Ruby tokens={slice(q.stem_tokens, 0, gap.index)} />
            <em className="exb-fill">
              <Ruby tokens={right.tokens} />
            </em>
            <Ruby tokens={slice(q.stem_tokens, gap.index + gap[0].length, Infinity)} />
          </>
        ) : (
          <Ruby tokens={q.stem_tokens} />
        )}
      </p>
      <ol className="exb-options">
        {q.options.map((o, i) => {
          const no = i + 1;
          const state = reveal ? (no === q.answer ? " is-right" : " is-dim") : focus === no && progress > 0 ? " is-focus" : "";
          return (
            <li key={no} className={`exb-option${state}`}>
              <b>{no}</b>
              <span>
                <Ruby tokens={o.tokens} />
              </span>
              {reveal && no === q.answer && <Check className="size-5" aria-hidden />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Arrange({ q, order, progress, n }: { q: ExplainQuestion; order: number[]; progress: number; n: number }) {
  const a = q.arrange!;
  const placed = Math.min(order.length, Math.floor(progress * (order.length + 0.99)));
  const root = useFly(`${n}-${placed}`);
  const done = new Set(order.slice(0, placed));
  const piece = (no: number) => (
    <span className="exb-piece" data-piece={no}>
      <b>{no}</b>
      <span>
        <Ruby tokens={q.options[no - 1]?.tokens ?? []} />
      </span>
    </span>
  );
  return (
    <div className="exb-question" lang="ja" ref={root}>
      <span className="exb-tag">問題 {n}</span>
      <div className="exb-stem exb-line">
        <span>
          <Ruby tokens={a.before} />
        </span>
        {Array.from({ length: a.slots }, (_, i) => (
          <span key={i} className={`exb-slot${i + 1 === a.star ? " is-star" : ""}`}>
            {i + 1 === a.star && <i aria-label="★">★</i>}
            {i < placed && order[i] ? piece(order[i]) : null}
          </span>
        ))}
        <span>
          <Ruby tokens={a.after} />
        </span>
      </div>
      <div className="exb-pool">{q.options.map((_, i) => (done.has(i + 1) ? null : <span key={i}>{piece(i + 1)}</span>))}</div>
    </div>
  );
}
