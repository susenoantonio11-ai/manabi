"use client";

/** Rak koran Artikel & Bacaan (docs/177): setiap berita satu koran berjudul tegak, disaring menurut menit atau kata. */
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useWidePage } from "@/components/class/smart-room/smart-room";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/layout/page-back";
import { SourceLink } from "@/components/sources/source-link";
import { READING_MASTER_CLASS } from "@/lib/brand-assets";
import { useReadProgress, type ReadEntry } from "@/lib/dokkai-read-progress";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { addMaterialHref } from "@/lib/material-destinations";
import { useMeanings } from "@/lib/meanings";
import { NEWS, newsHref, newsTitle, type News } from "@/lib/news-reading";
import { Headline, headlineSize, newsDate, useSavedWords } from "./news-parts";
import { NEWS_TEXT } from "./news-text";

const MINUTES = [...new Set(NEWS.map((n) => n.minutes))].sort((a, b) => a - b);
/** Koran per papan rak di komputer. */
const SHELF = 5;
const minuteOf = (e: ReadEntry) => Math.max(1, Math.floor(e.seconds / 60));

export function NewsRack() {
  useWidePage();
  const { t, locale } = useI18n();
  const T = NEWS_TEXT[locale];
  const { user } = useAuth();
  const progress = useReadProgress(user?.id ? String(user.id) : null);
  const [minutes, setMinutes] = useState(0);
  const [q, setQ] = useState("");

  const s = q.trim().toLowerCase();
  const list = NEWS.filter((n) => (!minutes || n.minutes === minutes) && (!s || [n.title, ...Object.values(n.extra.title), ...Object.values(n.extra.topic), ...n.paragraphs].join(" ").toLowerCase().includes(s)));
  const shelves = Array.from({ length: Math.ceil(list.length / SHELF) }, (_, i) => list.slice(i * SHELF, (i + 1) * SHELF));

  const about = (n: News) => `${n.extra.topic[locale]}${locale === "ja" ? "、" : ", "}${fill(T.minutes, { n: n.minutes })}`;
  const state = (n: News) => {
    const e = progress[n.id];
    if (!e) return null;
    return e.done ? <em className="is-done">{T.done}</em> : <em className="is-open">{fill(T.resume, { n: minuteOf(e) })}</em>;
  };
  const name = (n: News) => <b lang={n.extra.title[locale] ? undefined : "ja"}>{newsTitle(n, locale)}</b>;

  return (
    <div className="nr" data-testid="news-rack">
      <section className="nr-top" aria-labelledby="nr-title">
        <div className="mcl-crumbs">
          <ClassBackButton fallback="/" />
          <nav aria-label="Breadcrumb" className="mcl-crumb-list">
            <Link href="/">{t("pageBack.home" as I18nKey)}</Link>
            <span aria-hidden>›</span>
            <strong aria-current="page">{t("dokkai.articlesTitle" as I18nKey)}</strong>
          </nav>
          {user?.role === "admin" && (
            <Link className="nr-line nr-add" href={addMaterialHref({ program: "jlpt", course: "dokkai", cls: "n3" })} data-testid="class-add-material">
              {T.addMaterial}
            </Link>
          )}
        </div>
        <div className="lp-wrap nr-head">
          <div>
            <h1 id="nr-title">{T.title}</h1>
            <p>{T.lead}</p>
          </div>
          <div className="nr-filter">
            <div>
              <span id="nr-time">{T.time}</span>
              <div className="nr-pills" role="group" aria-labelledby="nr-time">
                {[0, ...MINUTES].map((m) => (
                  <button key={m} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(m)} data-testid={`news-minutes-${m}`}>
                    {m || T.all}
                  </button>
                ))}
              </div>
            </div>
            <label>
              <span>{T.search}</span>
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={T.searchHint} data-testid="dokkai-search" />
            </label>
          </div>
        </div>
        {!list.length && (
          <p className="lp-wrap nr-none" role="status" data-testid="reading-empty">
            {T.none}
          </p>
        )}
      </section>

      {shelves.map((shelf) => (
        <div key={shelf[0].id} className="nr-shelf">
          <div className="nr-papers">
            <div className="lp-wrap nr-row">
              {shelf.map((n) => (
                <Link key={n.id} href={newsHref(n.id)} className="nr-paper" tabIndex={-1} aria-hidden>
                  {progress[n.id] && !progress[n.id].done && <span className="nr-ribbon" />}
                  <span className="nr-sheet" lang="ja">
                    <span className={`nr-lines ${headlineSize(n.extra.headline)}`} style={{ background: n.extra.color }}>
                      <Headline lines={n.extra.headline} />
                    </span>
                    {n.extra.sub && <span className="nr-sub">{n.extra.sub}</span>}
                    <span className="nr-body">
                      <span>{n.paragraphs[0]}</span>
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
          <ul className="lp-wrap nr-row nr-labels">
            {shelf.map((n) => (
              <li key={n.id}>
                <Link href={newsHref(n.id)} data-testid="news-item">
                  <small>
                    <i style={{ background: n.extra.color }} />
                    {about(n)}
                  </small>
                  {name(n)}
                  <small>{newsDate(n.date, locale)}</small>
                  {state(n)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {!!list.length && (
        <div className="nr-phone">
          <ul className="lp-wrap mnb-scroll">
            {list.map((n) => (
              <li key={n.id}>
                <Link href={newsHref(n.id)} data-testid="news-item-phone">
                  <span className={`nr-lines ${headlineSize(n.extra.headline)}`} lang="ja" style={{ background: n.extra.color }} aria-hidden>
                    <Headline lines={n.extra.headline} />
                  </span>
                  <span className="nr-phone-text">
                    <small>{about(n)}</small>
                    {name(n)}
                    <span className="nr-lead" lang="ja">{n.paragraphs[0]}</span>
                    {state(n)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <section className="nr-more">
        <div className="lp-wrap">
          <History progress={progress} />
          <SavedWords />
          <p className="nr-source">
            <SourceLink />
          </p>
        </div>
      </section>
    </div>
  );
}

function History({ progress }: { progress: Record<string, ReadEntry> }) {
  const { locale } = useI18n();
  const T = NEWS_TEXT[locale];
  const read = NEWS.filter((n) => progress[n.id]).sort((a, b) => progress[b.id].updatedAt - progress[a.id].updatedAt);
  return (
    <div>
      <h2>{T.history}</h2>
      {!read.length ? (
        <p data-testid="news-history-empty">{T.historyNone}</p>
      ) : (
        <>
          <ul className="nr-history mnb-scroll" data-testid="news-history">
            {read.map((n) => {
              const e = progress[n.id];
              return (
                <li key={n.id}>
                  <div>
                    <b lang="ja">{n.title}</b>
                    <small>{fill(e.done ? T.finished : T.progress, { n: minuteOf(e), all: n.minutes })}</small>
                    {!e.done && (
                      <span className="nr-bar" aria-hidden>
                        <i style={{ width: `${Math.round((e.seconds / (n.minutes * 60)) * 100)}%` }} />
                      </span>
                    )}
                  </div>
                  <Link className="nr-line" href={newsHref(n.id)} aria-label={`${e.done ? T.again : T.go}: ${newsTitle(n, locale)}`}>
                    {e.done ? T.again : T.go}
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="nr-small">{T.historyNote}</p>
        </>
      )}
    </div>
  );
}

const WORDS = new Map(NEWS.flatMap((n) => n.extra.words).map((w) => [w.term, w]));

function SavedWords() {
  const { locale } = useI18n();
  const T = NEWS_TEXT[locale];
  const M = useMeanings();
  const saved = useSavedWords();
  return (
    <div>
      <h2>{T.words}</h2>
      {saved?.error ? (
        <p role="status">{T.wordsError}</p>
      ) : saved && !saved.items.length ? (
        <p data-testid="news-words-empty">{T.wordsNone}</p>
      ) : (
        <ul className="nr-saved mnb-scroll" data-testid="news-words" aria-busy={!saved}>
          {saved?.items.map(({ card, picked }) => {
            const own = WORDS.get(card.term) ?? WORDS.get(picked);
            const en = String(card.details.meaning_en ?? "");
            const m = M.word({ term: card.term, reading: card.reading, meaning_id: card.meaning_id || own?.id || null, meanings_en: own ? [own.en] : en ? [en] : [] });
            return (
              <li key={card.id}>
                <b lang="ja">{card.term}</b>
                <span lang={m.lang}>{m.text}</span>
              </li>
            );
          })}
        </ul>
      )}
      <Link className="nr-line" href="/vocabulary/flashcard">
        {T.flashcard}
      </Link>
      <p className="nr-easier">
        {T.easier} <Link href="/practice/reading">{READING_MASTER_CLASS}</Link>
      </p>
    </div>
  );
}
