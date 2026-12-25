"use client";

/**
 * Kartu pola di luar pola yang sedang dibuka (perlu diulang, satu level, favorit), dibuka dari Flashcard di tab Latihan
 * Grammar Master Class (docs/113, docs/128). Memakai pola nyata, nilainya menjadi status pola itu.
 */
import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { z } from "zod";
import { fill } from "@/components/course/jlpt-text";
import { api } from "@/lib/api";
import { grammarItemSchema, grammarStateSchema, type GrammarItem, type GrammarStatus } from "@/lib/grammar-schemas";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { emitGrammarChanged, isDue, useGrammarDetail } from "./grammar-eco-data";
import { GRAMMAR_MASTER_TEXT } from "./grammar-master-text";
import "./grammar-drills.css";

const SOURCES = ["review", "level", "favorite"] as const;
type Source = (typeof SOURCES)[number];
/** Lupa dan Sulit = masih dipelajari (muncul lagi besok), Ingat = dipahami, Mudah = dikuasai. Urutannya sama dengan T.grades. */
const GRADES: GrammarStatus[] = ["learning", "learning", "familiar", "mastered"];

export function PatternCards({ level, source: asked }: { level: number; source: string | null }) {
  const { locale } = useI18n();
  const T = GRAMMAR_MASTER_TEXT[locale];
  const [source, setSource] = useState<Source>(SOURCES.find((x) => x === asked) ?? "level");
  const [reload, setReload] = useState(0);
  const key = `${source}|${level}|${reload}`;
  // Kartunya disimpan sekali per sesi, supaya urutannya tidak berubah setiap kali satu kartu dinilai.
  const [deck, setDeck] = useState<{ key: string; items: GrammarItem[]; failed: boolean } | null>(null);
  const [at, setAt] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [saving, setSaving] = useState<"busy" | "failed" | null>(null);
  useEffect(() => {
    let alive = true;
    const query = { review: "status=learning", level: `level=${level}`, favorite: "favorite=true" }[source];
    const show = (items: GrammarItem[], failed: boolean) => {
      if (!alive) return;
      setDeck({ key, items, failed });
      setAt(0);
      setFlipped(false);
      setSaving(null);
    };
    api(`/grammar?${query}`, z.array(grammarItemSchema))
      .then((items) => show(source === "review" ? items.filter((g) => isDue(g)) : items, false))
      .catch(() => show([], true));
    return () => {
      alive = false;
    };
  }, [key, source, level]);
  const ready = deck?.key === key ? deck : null;
  const g = ready?.items[at] ?? null;
  const { detail } = useGrammarDetail(g?.id ?? null);
  const d = detail?.data;
  const example = d?.examples[0];
  const translation = example && (locale === "id" ? example.id || example.en : example.en || example.id);

  async function grade(status: GrammarStatus) {
    if (!g) return;
    setSaving("busy");
    try {
      await api(`/grammar/${g.id}/state`, grammarStateSchema, { method: "PUT", body: { status, studied: true } });
      setSaving(null);
      setAt(at + 1);
      setFlipped(false);
      emitGrammarChanged();
    } catch {
      setSaving("failed");
    }
  }

  return (
    <div className="gd" data-testid="grammar-cards">
      <div className="dk-roadmap-levels" role="group" aria-label={T.cardSource}>
        {SOURCES.map((x) => (
          <button key={x} type="button" aria-pressed={source === x} className={`dk-level is-sm${source === x ? " is-on" : ""}`} onClick={() => setSource(x)} data-testid={`grammar-cards-${x}`}>
            {fill(T.sources[x], { l: level })}
          </button>
        ))}
      </div>
      {!ready ? (
        <div className="dk-skeleton h-48" />
      ) : g ? (
        <>
          <p className="dk-muted">
            {fill(T.cardOf, { n: at + 1, total: ready.items.length })}. {T.cardAsk}
          </p>
          <button type="button" className="gd-card" aria-pressed={flipped} onClick={() => setFlipped(!flipped)} data-testid="grammar-flashcard">
            <span className="gd-card__pattern" lang="ja">
              {g.pattern}
            </span>
            {flipped ? (
              <>
                <b>{locale === "id" ? g.meaning_id : g.meaning_en || g.meaning_id}</b>
                {d?.formation && <span lang="ja">{d.formation}</span>}
                {example && <span lang="ja">{example.ja}</span>}
                {translation && <span>{translation}</span>}
              </>
            ) : (
              <span>{T.cardFlip}</span>
            )}
          </button>
          {flipped && (
            <div className="gd-grades">
              {GRADES.map((status, i) => (
                <button key={i} type="button" className="mcl-outline-btn" disabled={saving === "busy"} onClick={() => void grade(status)} data-testid={`grammar-grade-${i}`}>
                  {T.grades[i]}
                </button>
              ))}
            </div>
          )}
          {saving === "failed" && (
            <p className="mcl-note" role="alert">
              {T.saveFailed}
            </p>
          )}
        </>
      ) : (
        <div className="gd-result" role="status" data-testid="grammar-cards-end">
          <b>{ready.failed ? T.failed : ready.items.length ? fill(T.cardsDone, { n: ready.items.length }) : fill(T.cardsNone[source], { l: level })}</b>
          {(ready.failed || ready.items.length > 0) && (
            <button type="button" className="mcl-outline-btn" onClick={() => setReload(reload + 1)}>
              <RotateCcw className="size-4" aria-hidden /> {T.cardsAgain}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
