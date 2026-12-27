"use client";

/**
 * Isi hub /grammar lama di dashboard kelas Grammar Master Class (docs/113): cari pola, pola favorit, progres per level,
 * akses cepat ke latihan, dan tips. Data nyata dari /grammar, tanpa angka contoh.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookMarked, BookOpenText, ChartNoAxesColumnIncreasing, CircleCheck, ClipboardList, History, Lightbulb, PenLine, Search, Target, Zap } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import type { DokkaiLevel } from "@/components/reading/dokkai-data";
import { LevelBar } from "@/components/class/level-bar";
import { STATUS_LABEL, type GrammarItem } from "@/lib/grammar-schemas";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { isUnderstood, useClassLevels, useGrammarPoints } from "./grammar-eco-data";
import { GRAMMAR_MASTER_TEXT } from "./grammar-master-text";

const k = (key: string) => key as I18nKey;

export function GrammarPatternCenter({ level, onLevel }: { level: number; onLevel: (l: number) => void }) {
  const { t, locale } = useI18n();
  const T = GRAMMAR_MASTER_TEXT[locale];
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const id = window.setTimeout(() => setQ(input.trim()), 300);
    return () => window.clearTimeout(id);
  }, [input]);
  // Kolom kosong = pola favorit, diisi = pencarian di semua level
  const found = useGrammarPoints(q ? `q=${encodeURIComponent(q)}` : "favorite=true");
  const learn = useClassLevels();
  const patterns = learn?.groups(level).flatMap((g) => g.items);
  const rows = learn && !learn.error ? [5, 4, 3, 2, 1].map((l) => ({ level: l, total: learn.of(l).length, done: learn.of(l).filter(isUnderstood).length })) : [];
  const sel = rows.find((r) => r.level === level);
  const done = sel?.done ?? 0;
  const pct = sel?.total ? Math.round((done / sel.total) * 100) : 0;
  const drills = [
    { drill: "exam", icon: ClipboardList, label: T.act.exam },
    { drill: "form", icon: PenLine, label: T.act.quiz },
    { drill: "pattern", icon: Target, label: T.act.drill },
    { drill: "flashcard", icon: BookOpenText, label: T.act.card },
  ];
  return (
    <div className="dk-scope gr-scope kj-center" data-testid="grammar-center">
      <LevelBar level={level as DokkaiLevel} onPick={onLevel} allowAll={false} hint={t(k("grammarEco.levelHint"))} />
      <div className="dk-grid">
        <div className="dk-main">
          <section className="dk-card dk-recs" aria-labelledby="gr-find-title" data-testid="grammar-finder">
            <div className="dk-section-head">
              <h2 id="gr-find-title" className="scroll-mt-28">
                <BookMarked className="size-5" aria-hidden /> {T.finder}
              </h2>
            </div>
            <label className="dk-search">
              <Search className="size-4" aria-hidden />
              <input type="search" value={input} maxLength={60} onChange={(e) => setInput(e.target.value)} placeholder={T.findLabel} aria-label={T.findLabel} data-testid="grammar-find-input" />
            </label>
            {!q && <p className="dk-muted">{t(k("grammarEco.quickFav"))}</p>}
            {!found ? (
              <div className="dk-skeleton h-16" />
            ) : found.items.length === 0 ? (
              <p className="dk-muted" role="status" data-testid="grammar-find-empty">
                {found.error ? t(k("grammarEco.loadFailed")) : q ? T.findNone : t(k("grammarEco.favEmpty"))}
              </p>
            ) : (
              <PatternGrid items={found.items.slice(0, 24)} />
            )}
          </section>
          <section className="dk-card dk-recs" aria-labelledby="gr-level-title" data-testid="grammar-level-patterns">
            <div className="dk-section-head">
              <h2 id="gr-level-title">
                <BookOpenText className="size-5" aria-hidden /> {fill(T.sources.level, { l: level })}
              </h2>
            </div>
            {!patterns ? (
              <div className="dk-skeleton h-16" />
            ) : patterns.length ? (
              <PatternGrid items={patterns} level={level} />
            ) : (
              <p className="dk-muted">{learn?.error ? t(k("grammarEco.loadFailed")) : fill(T.cardsNone.level, { l: level })}</p>
            )}
          </section>
        </div>
        <aside className="dk-aside">
          <section className="dk-card dk-progress" data-testid="grammar-progress">
            <div className="dk-section-head">
              <h2>
                <ChartNoAxesColumnIncreasing className="size-5" aria-hidden /> {t(k("grammarEco.progressTitle"))}
              </h2>
              <b>N{level}</b>
            </div>
            {!learn ? (
              <div className="dk-skeleton h-8" />
            ) : learn.error ? (
              <p className="dk-muted">{t(k("grammarEco.loadFailed"))}</p>
            ) : sel?.total ? (
              <>
                <div className="dk-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                  <i style={{ width: `${pct}%` }} />
                </div>
                <p className="dk-muted">{t(k("grammarEco.progressLine"), { a: done, n: sel.total, pct })}</p>
              </>
            ) : (
              <p className="dk-muted">{t(k("grammarEco.progressNone"))}</p>
            )}
            {rows.length > 0 && (
              <ul className="gr-levels" data-testid="grammar-level-progress">
                {rows.map((r) => {
                  const p = r.total ? Math.round((r.done / r.total) * 100) : 0;
                  return (
                    <li key={r.level} className={level === r.level ? "is-on" : undefined}>
                      <b>N{r.level}</b>
                      <span className="dk-meter dk-meter--sm" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
                        <i style={{ width: `${p}%` }} />
                      </span>
                      <small>
                        {r.done}/{r.total}
                      </small>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <section className="dk-card dk-quick">
            <h2>
              <Zap className="size-5" aria-hidden /> {t(k("grammarEco.quickTitle"))}
            </h2>
            <ul>
              {drills.map(({ drill, icon: Icon, label }) => (
                <li key={drill}>
                  <Link href={`/grammar/learn?tab=practice&drill=${drill}&level=${level}`}>
                    <Icon className="size-4" aria-hidden /> <span>{label}</span> <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/analytics">
                  <History className="size-4" aria-hidden /> <span>{t(k("grammarEco.quickHistory"))}</span> <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
            </ul>
          </section>
          <section className="dk-card dk-tips">
            <h2>
              <Lightbulb className="size-5" aria-hidden /> {t(k("grammarEco.tipsTitle"))}
            </h2>
            <ul>
              {["tip1", "tip2", "tip3", "tip4"].map((x) => (
                <li key={x}>
                  <CircleCheck className="size-4" aria-hidden /> {t(k(`grammarEco.${x}`))}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

function PatternGrid({ items, level }: { items: GrammarItem[]; /** Level kelasnya. Kosong = level polanya. */ level?: number }) {
  const { locale } = useI18n();
  return (
    <ul className="dk-rec-grid mnb-scroll">
      {items.map((g) => (
        <li key={g.id}>
          <Link href={`/grammar/learn?level=${level ?? g.jlpt_level}&point=${g.id}`} className="dk-rec gr-rec" data-testid="grammar-find-item">
            <span className="gr-rec__pattern" lang="ja">
              {g.pattern}
            </span>
            <span className="dk-rec__body">
              <span className="dk-tag">N{g.jlpt_level}</span>
              <b>{locale === "id" ? g.meaning_id : g.meaning_en || g.meaning_id}</b>
              <small>{STATUS_LABEL[g.state.status]}</small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
