"use client";

/**
 * Isi halaman kosakata lama di dashboard kelas Vocabulary Master Class (docs/114): pencarian kata, set per level, My
 * Vocabulary (tambah kata, impor dan ekspor CSV, kata dari soal dan audio), progres, akses cepat, dan tips. Data nyata dari /vocab.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookMarked, BookOpenText, ChartNoAxesColumnIncreasing, CircleCheck, ClipboardList, History, Languages, Lightbulb, Search, Star, WholeWord, Zap } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import type { DokkaiLevel } from "@/components/reading/dokkai-data";
import { LevelBar } from "@/components/class/level-bar";
import { useI18n } from "@/lib/i18n/auth-i18n";
import type { VocabDetail, VocabSet, VocabWord } from "@/lib/vocab-schemas";
import { AiTag } from "./vocab-bits";
import { isAiMeaning, meaningOf, pad, useFoundWords } from "./vocab-class-data";
import { VocabDetailDialog, type DetailTarget } from "./vocab-detail";
import { VocabFormDialog } from "./vocab-form";
import { VOCAB_MASTER_TEXT } from "./vocab-master-text";
import { MyVocabulary } from "./vocab-mine";
import { LearningProgress } from "./vocab-progress";

export function VocabWordCenter({
  level,
  onLevel,
  sets,
  setsFailed,
  currentSet,
  search,
  found: startFound,
}: {
  level: number;
  onLevel: (l: number) => void;
  /** Set di level ini. null = masih dimuat. */
  sets: VocabSet[] | null;
  setsFailed: boolean;
  currentSet: string | null;
  /** Kata yang dicari dari tautan (?word= atau ?q=). */
  search: string;
  /** Buka daftar kata dari soal dan audio. */
  found: boolean;
}) {
  const { locale } = useI18n();
  const T = VOCAB_MASTER_TEXT[locale];
  const [input, setInput] = useState(search);
  const [q, setQ] = useState(search);
  useEffect(() => {
    const id = window.setTimeout(() => setQ(input.trim()), 300);
    return () => window.clearTimeout(id);
  }, [input]);
  const found = useFoundWords(q);
  const [detail, setDetail] = useState<DetailTarget>(null);
  const [form, setForm] = useState<{ open: boolean; editing: VocabDetail | null; level?: number }>({ open: false, editing: null });
  const learnHref = (w: VocabWord) => `/vocabulary/learn?word=${w.vocabulary_id}`;
  const drills = [
    { drill: "exam", icon: ClipboardList, label: T.act.exam },
    { drill: "reading", icon: WholeWord, label: T.act.reading },
    { drill: "meaning", icon: Languages, label: T.act.quiz },
    { drill: "flashcard", icon: BookOpenText, label: T.act.card },
  ];
  return (
    <div className="dk-scope gr-scope kj-center" data-testid="vocabulary-center">
      <LevelBar level={level as DokkaiLevel} onPick={onLevel} allowAll={false} hint={T.levelEstimate} />
      <div className="dk-grid">
        <div className="dk-main">
          <section className="dk-card dk-recs" aria-labelledby="vc-find" data-testid="vocabulary-finder">
            <div className="dk-section-head">
              <h2 id="vc-find" className="scroll-mt-28">
                <BookMarked className="size-5" aria-hidden /> {T.finder}
              </h2>
            </div>
            <label className="dk-search">
              <Search className="size-4" aria-hidden />
              <input type="search" value={input} maxLength={60} onChange={(e) => setInput(e.target.value)} placeholder={T.findLabel} aria-label={T.findLabel} data-testid="vocabulary-find-input" />
            </label>
            {q && !found ? (
              <div className="dk-skeleton h-16" />
            ) : found?.data?.items.length ? (
              <ul className="dk-rec-grid mnb-scroll">
                {found.data.items.map((w) => (
                  <li key={w.vocabulary_id}>
                    <Link href={learnHref(w)} className="dk-rec gr-rec" data-testid="vocabulary-find-item">
                      <span className="gr-rec__pattern" lang="ja">
                        {w.term}
                      </span>
                      <span className="dk-rec__body">
                        <span className="dk-tag">{`N${w.jlpt_level}`}</span>
                        <b>
                          {meaningOf(w, locale)}
                          {isAiMeaning(w, locale) && <AiTag origin={w.meaning_id_origin} />}
                        </b>
                        <small lang="ja">{w.reading}</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              q && (
                <p className="dk-muted" role="status" data-testid="vocabulary-find-empty">
                  {found?.error ? T.failed : T.findNone}
                </p>
              )
            )}
          </section>
          <section className="dk-card dk-recs" aria-labelledby="vc-sets" data-testid="vocabulary-sets">
            <div className="dk-section-head">
              <h2 id="vc-sets">
                <BookOpenText className="size-5" aria-hidden /> {fill(T.setsTitle, { l: level })}
              </h2>
            </div>
            {!sets ? (
              setsFailed ? (
                <p className="dk-muted">{T.failed}</p>
              ) : (
                <div className="dk-skeleton h-16" />
              )
            ) : sets.length ? (
              <ul className="dk-rec-grid mnb-scroll">
                {sets.map((s) => (
                  <li key={s.id}>
                    <Link href={`/vocabulary/learn?level=${level}&set=${s.id}`} className="dk-rec gr-rec" aria-current={s.id === currentSet ? "true" : undefined} data-testid="vocabulary-set-item">
                      <span className="gr-rec__pattern">{pad(s.number)}</span>
                      <span className="dk-rec__body">
                        <b>{fill(T.wordsOf, { a: s.mastered, n: s.word_count })}</b>
                        <span className="dk-meter dk-meter--sm" aria-hidden>
                          <i style={{ width: `${s.word_count ? (100 * s.mastered) / s.word_count : 0}%` }} />
                        </span>
                        <small>{fill(T.setMeta, { a: s.mastered, b: s.learning })}</small>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dk-muted">{fill(T.levelEmpty, { l: level })}</p>
            )}
          </section>
        </div>
        <aside className="dk-aside">
          <section className="dk-card dk-quick">
            <h2>
              <Zap className="size-5" aria-hidden /> {T.quick}
            </h2>
            <ul>
              {drills.map(({ drill, icon: Icon, label }) => (
                <li key={drill}>
                  <Link href={`/vocabulary/learn?tab=practice&drill=${drill}&level=${level}`}>
                    <Icon className="size-4" aria-hidden /> <span>{label}</span> <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </li>
              ))}
              <li>
                <a href="#vc-mine">
                  <Star className="size-4" aria-hidden /> <span>{T.mine}</span> <ArrowRight className="size-4" aria-hidden />
                </a>
              </li>
              <li>
                <Link href="/analytics">
                  <History className="size-4" aria-hidden /> <span>{T.history}</span> <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
            </ul>
          </section>
          <section className="dk-card dk-tips">
            <h2>
              <Lightbulb className="size-5" aria-hidden /> {T.tipsTitle}
            </h2>
            <ul>
              {T.tips.map((x) => (
                <li key={x}>
                  <CircleCheck className="size-4" aria-hidden /> <span>{x}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
      <section className="dk-card" aria-labelledby="vc-mine" data-testid="vocabulary-mine">
        <div className="dk-section-head">
          <h2 id="vc-mine" className="scroll-mt-28">
            <Star className="size-5" aria-hidden /> {T.mine}
          </h2>
        </div>
        <MyVocabulary
          initialQ={search}
          startFound={startFound}
          onOpen={(w) => setDetail(w.card_id ? { card_id: w.card_id } : { vocabulary_id: w.vocabulary_id })}
          onAdd={(lv) => setForm({ open: true, editing: null, level: lv ?? level })}
        />
      </section>
      <section className="dk-card" aria-labelledby="vc-progress" data-testid="vocabulary-progress">
        <div className="dk-section-head">
          <h2 id="vc-progress">
            <ChartNoAxesColumnIncreasing className="size-5" aria-hidden /> {T.progressTitle}
          </h2>
        </div>
        <LearningProgress />
      </section>
      <VocabDetailDialog
        target={detail}
        onClose={() => setDetail(null)}
        onEdit={(d) => {
          setDetail(null);
          setForm({ open: true, editing: d });
        }}
      />
      <VocabFormDialog
        open={form.open}
        editing={form.editing}
        defaultLevel={form.level}
        onClose={() => setForm({ open: false, editing: null })}
        onSaved={(d) => {
          setForm({ open: false, editing: null });
          setDetail({ card_id: d.card_id });
        }}
      />
    </div>
  );
}
