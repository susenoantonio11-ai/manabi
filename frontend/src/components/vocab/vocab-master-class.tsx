"use client";

/**
 * Vocabulary Master Class (/vocabulary), docs/114. Desain disetujui user 2026-12-25, identitasnya sama dengan Kanji dan Grammar
 * Master Class: panel masuk Smart Classroom (satu-satunya papan hijau), satu kata Indonesia lima kata Jepang, satu stasiun yang
 * katanya bertambah per level, contoh belajar dan latihan (vocab-master-room.tsx), kata yang perlu diulang, dan hitungan tanggal
 * selesai. Pelajaran berikutnya, kotak kata, dan jadwal ulang dari data siswa. Teks di vocab-master-text.ts.
 */
import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { fill } from "@/components/course/jlpt-text";
import { PROGRAMS_HREF, PROGRAM_CRUMB } from "@/lib/course-labels";
import { SMART_CLASSROOM, VOCABULARY_MASTER_CLASS } from "@/lib/brand-assets";
import { INTL_LOCALE, useI18n, type AuthLocale } from "@/lib/i18n/auth-i18n";
import type { VocabWord } from "@/lib/vocab-schemas";
import { classFrontHref } from "@/lib/practice-links";
import { StationScene } from "./station-scene";
import { isMastered, isStarted, LEVELS_ASC, meaningOf, pad, useDueWords, useNextLesson, type NextLesson } from "./vocab-class-data";
import { ICONS } from "./vocab-icons";
import { COLORS, STATION, WORDS, type Pairing } from "./vocab-master-data";
import { VocabMasterRoom } from "./vocab-master-room";
import { VOCAB_MASTER_TEXT, type VocabMasterText } from "./vocab-master-text";
import "@/components/course/course-hub.css";
import "@/components/kanji/kanji-master.css";
import "@/components/grammar/grammar-master.css";
import "./vocab-master.css";

const roomHref = (p: Record<string, string | number> = {}) => `/vocabulary/learn?${new URLSearchParams(Object.entries({ room: "board", ...p }).map(([a, b]) => [a, String(b)]))}`;
const frontHref = (p: Record<string, string | number> = {}) => classFrontHref("/vocabulary/learn", p);
const wordHref = (n: NextLesson, w: VocabWord, to = roomHref) => to({ level: n.level!, set: n.set!.id, word: w.vocabulary_id! });

export function VocabularyMasterClass() {
  const { locale } = useI18n();
  const T = VOCAB_MASTER_TEXT[locale];
  const next = useNextLesson();
  return (
    <div className="jh" data-testid="vocabulary-hub">
      <div className="mcl-crumbs">
        <ClassBackButton fallback={PROGRAMS_HREF} />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href={PROGRAM_CRUMB.href}>{PROGRAM_CRUMB.label}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{VOCABULARY_MASTER_CLASS}</strong>
        </nav>
      </div>
      <section aria-labelledby="vm-title">
        <div className="jh-hero km-hero">
          <div>
            <h1 id="vm-title" className="jh-serif">
              <span>{T.title[0]}</span> <span>{T.title[1]}</span>
            </h1>
            <p className="km-title-ja" lang="ja">
              語彙マスタークラス
            </p>
          </div>
          <p>{T.lead}</p>
        </div>
        <Door T={T} next={next} />
      </section>
      <Pairs T={T} locale={locale} />
      <Station T={T} locale={locale} />
      <VocabMasterRoom T={T} />
      <Review T={T} next={next} locale={locale} />
      <Goal T={T} next={next} locale={locale} />
    </div>
  );
}

/** Kenapa belum ada pelajaran: gagal dimuat, belum ada kata sama sekali, atau semuanya sudah dikuasai. */
const reason = (T: VocabMasterText, n: NextLesson) => (n.failed ? T.failed : n.empty ? T.noWords : n.finished ? T.allDone : null);

function Door({ T, next }: { T: VocabMasterText; next: NextLesson }) {
  const tiles = next.todo.slice(0, 4);
  const started = !!next.overview && next.overview.learning + next.overview.familiar + next.overview.mastered > 0;
  const why = reason(T, next);
  return (
    <div className="avr-chalk km-door" data-testid="vocabulary-door">
      <div>
        <h2 className="jh-serif">{SMART_CLASSROOM}</h2>
        <p>{T.doorBody}</p>
        <div className="km-door-go">
          <Link href={tiles.length ? wordHref(next, tiles[0], frontHref) : frontHref()} className="jh-btn is-red" data-testid="vocabulary-enter-room">
            {T.enter} <ArrowRight aria-hidden />
          </Link>
          <a href="#ruang">{T.look}</a>
        </div>
      </div>
      <div className="km-next gm-next" data-testid="vocabulary-next-lesson">
        {tiles.length ? (
          <>
            <p>
              <b>{started ? T.next : T.first}</b>
              <br />
              {fill(started ? T.nextLine : T.firstLine, { l: next.level!, s: pad(next.set!.number) })}
            </p>
            <div className="km-next-tiles">
              {tiles.map((w) => (
                <Link key={w.vocabulary_id} href={wordHref(next, w)} aria-label={fill(T.open, { c: w.term })} lang="ja" data-testid="vocabulary-next-tile">
                  {w.term}
                </Link>
              ))}
            </div>
          </>
        ) : why ? (
          <p role={next.failed ? "alert" : undefined}>{why}</p>
        ) : (
          <div className="km-next-tiles" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Picture({ p, label }: { p: Pairing; label?: string }) {
  return (
    <svg viewBox="0 0 120 100" role={label ? "img" : undefined} aria-label={label} aria-hidden={!label} stroke="#111" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round">
      <g transform={p.fallen ? "translate(8 14) rotate(-32 30 85)" : undefined}>
        {ICONS[p.icon].map(([color, d]) => (
          <path key={d} d={d} fill={color} />
        ))}
      </g>
    </svg>
  );
}

function Pairs({ T, locale }: { T: VocabMasterText; locale: AuthLocale }) {
  const [at, setAt] = useState({ word: 0, pair: 0 });
  const { pairs } = WORDS[at.word];
  const picked = pairs[at.pair];
  const [noun, sentence, use] = T.pairs[at.word][at.pair];
  return (
    <section className="gm-forms" aria-labelledby="vm-pairs-title">
      <div className="jh-head">
        <h2 id="vm-pairs-title" className="jh-serif jh-h2">
          {T.pairTitle}
        </h2>
        <p>{T.pairBody}</p>
      </div>
      <div className="gm-verbs vm-words" role="group" aria-label={T.pickWord}>
        {WORDS.map((w, i) => (
          <button key={w.word} type="button" aria-pressed={i === at.word} onClick={() => setAt({ word: i, pair: 0 })} data-testid={`vocabulary-word-${w.word}`}>
            <b lang="id">{w.word}</b>
            {T.gloss[i] && <span>{T.gloss[i]}</span>}
          </button>
        ))}
      </div>
      <ol className="km-family vm-pairs" aria-label={T.pairList}>
        {pairs.map((p, i) => (
          <li key={p.icon}>
            <button type="button" aria-pressed={i === at.pair} onClick={() => setAt({ ...at, pair: i })} data-testid={`vocabulary-pair-${i}`}>
              <Picture p={p} />
              <span lang="ja">
                <span>{p.object}</span>
                <mark style={{ background: COLORS[i] }}>{p.verb}</mark>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <div className="gm-detail">
        <div className="gm-change">
          <Picture p={picked} label={fill(T.picture, { a: noun })} />
        </div>
        <div aria-live="polite" data-testid="vocabulary-pair-detail">
          <p className="gm-sentence" lang="ja">
            {picked.before}
            <mark style={{ background: COLORS[at.pair] }}>{picked.used}</mark>。
          </p>
          <p className="vm-kana" lang="ja">
            {picked.kana}
          </p>
          {locale !== "ja" && <p className="gm-translation">{sentence}</p>}
          <p className="gm-use">{use}</p>
          <dl>
            <div>
              <dt>{T.also}</dt>
              <dd lang="ja">{picked.also}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}

function Station({ T, locale }: { T: VocabMasterText; locale: AuthLocale }) {
  const [at, setAt] = useState({ level: 5, i: 0 });
  const words = STATION[at.level];
  const word = words[at.i];
  const [meaning, sentence] = T.station[at.level][at.i];
  return (
    <section className="jh-panel is-cream vm-station" aria-labelledby="vm-station-title" data-testid="vocabulary-station">
      <div className="jh-head">
        <h2 id="vm-station-title" className="jh-serif jh-h2">
          {T.stationTitle}
        </h2>
        <p>{T.stationBody}</p>
      </div>
      <div className="gm-verbs vm-words" role="group" aria-label={T.pickLevel}>
        {LEVELS_ASC.map((n) => (
          <button key={n} type="button" aria-pressed={n === at.level} onClick={() => setAt({ level: n, i: 0 })} data-testid={`vocabulary-station-level-${n}`}>
            <b>{`N${n}`}</b>
          </button>
        ))}
      </div>
      <div className="vm-scene">
        <StationScene label={T.stationLabel} />
        {words.map((w, i) => (
          <button
            key={w.word}
            type="button"
            lang="ja"
            aria-pressed={i === at.i}
            aria-label={`${w.word}, ${T.station[at.level][i][0]}`}
            style={{ left: `${w.x}%`, top: `${w.y}%` }}
            onClick={() => setAt({ ...at, i })}
            data-testid={`vocabulary-pin-${i}`}
          >
            {i === at.i ? w.word : i + 1}
          </button>
        ))}
      </div>
      <div className="vm-scene-words" role="group" aria-label={T.stationWords}>
        {words.map((w, i) => (
          <button key={w.word} type="button" aria-pressed={i === at.i} onClick={() => setAt({ ...at, i })}>
            <i>{i + 1}</i>
            <b lang="ja">{w.word}</b>
            <span>{T.station[at.level][i][0]}</span>
          </button>
        ))}
      </div>
      <div className="vm-meaning">
        <div aria-live="polite" data-testid="vocabulary-station-word">
          <p lang="ja">{word.word}</p>
          <p>
            <span lang="ja">{word.kana}</span>
            {locale === "ja" ? "、" : ", "}
            <b>{meaning}</b>
          </p>
        </div>
        <div>
          <p lang="ja">{word.sentence}</p>
          {sentence && <p>{sentence}</p>}
        </div>
        <Link href={frontHref({ level: at.level })} className="jh-btn is-black km-btn" data-testid="vocabulary-station-enter">
          {fill(T.enterLevel, { n: at.level })}
        </Link>
      </div>
      <p className="jh-source">{fill(T.stationNote, { l: at.level, n: (6 - at.level) * words.length })}</p>
    </section>
  );
}

const DUE_SHOWN = 4;
/** Batas jumlah kata per sesi ulang dari API (GET /vocab/study limit). */
const DUE_LIMIT = 100;

/** "3 hari lalu". Hari terakhir diulang = jadwal berikutnya dikurangi jaraknya. */
function lastReview(w: VocabWord, locale: AuthLocale): string | null {
  if (!w.srs?.due_at || !w.srs.interval_days) return null;
  const at = new Date(w.srs.due_at).getTime() - w.srs.interval_days * 86_400_000;
  const days = Math.max(0, Math.round((Date.now() - at) / 86_400_000));
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-days, "day");
}

function Review({ T, next, locale }: { T: VocabMasterText; next: NextLesson; locale: AuthLocale }) {
  const [open, setOpen] = useState<string[]>([]);
  const dueWords = useDueWords(DUE_LIMIT);
  const due = dueWords?.data?.items ?? [];
  const items = next.items ?? [];
  const count = { done: items.filter(isMastered).length, learning: items.filter((w) => isStarted(w) && !isMastered(w)).length };
  const legend = [count.done, count.learning, items.length - count.done - count.learning].map((n, i) => fill(T.legend[i], { n }));
  // Jumlah jatuh tempo dari ringkasan, supaya angkanya benar walau daftarnya dibatasi
  const total = Math.max(next.overview?.due_now ?? 0, due.length);
  return (
    <section className="jh-panel is-blue" aria-labelledby="vm-review-title" data-testid="vocabulary-review">
      <div className="jh-head">
        <h2 id="vm-review-title" className="jh-serif jh-h2">
          {T.reviewTitle}
        </h2>
        <p>{T.reviewBody}</p>
      </div>
      <div className="jh-two km-review">
        <div data-testid="vocabulary-current">
          <h3>{T.current}</h3>
          {next.set && items.length ? (
            <>
              <p>
                {fill(T.setLine, { l: next.level!, s: pad(next.set.number) })} <b>{T.boxNote}</b>
              </p>
              <div className="vm-boxes" role="img" aria-label={legend.join(", ")}>
                {[...items].sort((a, b) => Number(isMastered(b)) * 2 + Number(isStarted(b)) - Number(isMastered(a)) * 2 - Number(isStarted(a))).map((w) => (
                  <span key={w.vocabulary_id} className={isMastered(w) ? "is-done" : isStarted(w) ? "is-learning" : undefined} />
                ))}
              </div>
              <p className="vm-legend">
                {legend.map((x, i) => (
                  <span key={i}>
                    <i className={["is-done", "is-learning", undefined][i]} /> {x}
                  </span>
                ))}
              </p>
            </>
          ) : (
            <p>{reason(T, next) ?? "…"}</p>
          )}
          <Link href={next.todo[0] ? wordHref(next, next.todo[0], frontHref) : frontHref()} className="jh-btn is-black km-btn">
            {T.resume}
          </Link>
        </div>
        <div data-testid="vocabulary-due">
          <h3>{T.due}</h3>
          {due.length ? (
            <>
              <p>
                {T.dueBody} <b>{fill(T.dueCount, { n: total })}</b>
              </p>
              <ul className="gm-rows">
                {due.slice(0, DUE_SHOWN).map((w) => {
                  const key = w.card_id ?? w.term;
                  const on = open.includes(key);
                  const last = lastReview(w, locale);
                  return (
                    <li key={key}>
                      <button type="button" aria-pressed={on} onClick={() => setOpen(on ? open.filter((x) => x !== key) : [...open, key])} data-testid="vocabulary-due-word">
                        <b lang="ja">{w.term}</b>
                        <span>
                          {on ? (
                            <>
                              <span lang="ja">{w.reading}</span>, {meaningOf(w, locale)}
                            </>
                          ) : last ? (
                            fill(T.reviewed, { a: last })
                          ) : (
                            T.notReviewed
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p>{dueWords?.error ? T.failed : dueWords ? T.dueNone : "…"}</p>
          )}
          <Link href={roomHref({ room: "practice", drill: "flashcard", source: due.length ? "review" : "set" })} className="jh-btn is-black km-btn" data-testid="vocabulary-due-go">
            {due.length ? fill(T.dueGo, { n: total }) : T.dueNew}
          </Link>
        </div>
      </div>
    </section>
  );
}

const PACES = [10, 20, 30] as const;

function Goal({ T, next, locale }: { T: VocabMasterText; next: NextLesson; locale: AuthLocale }) {
  const [target, setTarget] = useState<number | null>(null);
  const [pace, setPace] = useState<(typeof PACES)[number]>(20);
  const level = target ?? next.savedLevel ?? 4;
  const upTo = next.overview?.levels.filter((s) => s.level >= level) ?? null;
  const left = upTo?.reduce((n, s) => n + s.database_total - s.mastered, 0) ?? null;
  const days = Math.ceil((left ?? 0) / pace);
  const end = new Date();
  end.setDate(end.getDate() + days - 1);
  const iso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
  const num = (n: number) => n.toLocaleString(INTL_LOCALE[locale]);
  return (
    <section className="jh-panel is-red" aria-labelledby="vm-goal-title" data-testid="vocabulary-goal">
      <div>
        <h2 id="vm-goal-title" className="jh-serif jh-h2 is-big">
          {T.goalTitle}
        </h2>
        <p>{T.goalBody}</p>
        <div className="jh-chips is-levels" role="group" aria-label={T.target}>
          {LEVELS_ASC.map((n) => (
            <button key={n} type="button" aria-pressed={n === level} onClick={() => setTarget(n)}>
              {`N${n}`}
            </button>
          ))}
        </div>
        <div className="jh-chips is-levels" role="group" aria-label={T.pace}>
          {PACES.map((n) => (
            <button key={n} type="button" aria-pressed={n === pace} onClick={() => setPace(n)}>
              {fill(T.perDay, { n })}
            </button>
          ))}
        </div>
      </div>
      <div className="jh-promise" aria-live="polite">
        {left === null || next.empty ? (
          <p className="km-date-note">{reason(T, next) ?? "…"}</p>
        ) : left > 0 ? (
          <>
            <span>{fill(T.finish, { n: num(left), l: level })}</span>
            <p className="jh-serif km-date" data-testid="vocabulary-finish-date">
              {end.toLocaleDateString(INTL_LOCALE[locale], { day: "numeric", month: "long", year: "numeric" })}
            </p>
            <p className="km-date-note">
              {fill(T.days, { n: num(days) })} {T.estimate}
            </p>
            <Link href={`/planner?${new URLSearchParams({ tab: "buat", level: String(level), exam: iso })}`} className="jh-btn is-black" data-testid="vocabulary-plan">
              {T.plan}
            </Link>
            <small>{T.planNote}</small>
          </>
        ) : (
          <>
            <b>{fill(T.finished, { l: level })}</b>
            <p className="km-date-note">{T.finishedSub}</p>
          </>
        )}
      </div>
    </section>
  );
}
