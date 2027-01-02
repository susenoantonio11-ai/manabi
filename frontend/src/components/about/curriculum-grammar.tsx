"use client";

/** Penjelasan satu buku tata bahasa di halaman Kurikulum: #bunpou-n4 (docs/144), #bunpou-n3 (docs/146), #bunpou-n2 (docs/150), dan #bunpou-n1 (docs/157). Bukunya sendiri dibuka lewat #n4-1, #n3-1, dan seterusnya. */
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { SourceLink } from "@/components/sources/source-link";
import { JFT_BOOK_CLASS } from "@/lib/jft-book";
import { bookTalkHref } from "@/lib/practice-links";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import { CURRICULUM_CONVERSATION_TEXT } from "./curriculum-conversation-text";
import type { CurriculumInfo } from "./curriculum-api";
import type { GrammarBook } from "./curriculum-data";
import { CurriculumDownload } from "./curriculum-download";
import { CURRICULUM_GRAMMAR_TEXT } from "./curriculum-grammar-text";
import { CURRICULUM_JFT_TEXT } from "./curriculum-jft-text";
import { CURRICULUM_READING_TEXT } from "./curriculum-reading-text";
import { sectionLabel, useLastRead } from "./curriculum-page";
import type { CurriculumText } from "./curriculum-text";

export function CurriculumGrammar({ T, book, info, official, onChange }: { T: CurriculumText; book: GrammarBook; info: CurriculumInfo | null | undefined; official: boolean; onChange: () => void }) {
  const { locale } = useI18n();
  const exam = book.kind === "exam";
  const N = exam ? CURRICULUM_JFT_TEXT[locale] : book.kind === "reading" ? CURRICULUM_READING_TEXT[locale] : book.kind === "conversation" ? CURRICULUM_CONVERSATION_TEXT[locale] : CURRICULUM_GRAMMAR_TEXT[book.level as 4 | 3 | 2 | 1][locale];
  const last = useLastRead(book);
  const downloads = !!info?.downloads && (official || info.downloads.length > 0);
  return (
    <>
      <section className="cu-hero" aria-labelledby="cu-title" data-testid={`cu-${book.prefix}`}>
        <div>
          <h1 id="cu-title" className="jh-serif">
            {N.title}
          </h1>
          <p className="cu-ja" lang="ja">
            {N.ja}
          </p>
          <p className="cu-lead">{N.lead}</p>
          <div className="jh-row">
            <a className="jh-btn is-red" href={`#${book.first}`} data-testid="cu-start">
              {N.start}
            </a>
            {last && (
              <a className="jh-btn cu-resume" href={`#${last.id}`} data-testid="cu-resume">
                {fill(T.resume, { title: sectionLabel(last, T) })}
              </a>
            )}
            {downloads && (
              <a className="jh-btn" href={`#unduh-${book.prefix}`} data-testid="cu-to-download">
                {T.download}
              </a>
            )}
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- srcset sendiri, gambar statis dari /public */}
        <img className="cu-cover" src={`/about/kurikulum-sampul-${book.prefix}-532.webp`} srcSet={`/about/kurikulum-sampul-${book.prefix}-532.webp 532w, /about/kurikulum-sampul-${book.prefix}.webp 1064w`} sizes="(max-width: 820px) 60vw, 380px" width={532} height={756} alt={N.coverAlt} fetchPriority="high" />
        <dl className="cu-facts">
          {(["patterns", "weeks", "questions", "volumes"] as const).map((k) => (
            <div key={k}>
              <dt>{N.facts[k]}</dt>
              <dd>{book.facts[k].toLocaleString(INTL_LOCALE[locale])}</dd>
            </div>
          ))}
        </dl>
      </section>

      {downloads && <CurriculumDownload T={T} book={book} info={info} official={official} onChange={onChange} />}

      <section className="jh-sec" aria-labelledby="cu-map">
        <div className="jh-head">
          <h2 id="cu-map" className="jh-serif jh-h2">
            {N.mapTitle}
          </h2>
          <p>
            {N.mapLead} {N.bookLanguage}
          </p>
        </div>
        <div className="cu-stages">
          {book.volumes.map((v) => (
            <section key={v} className={`cu-stage is-${v}`} aria-labelledby={`cu-stage-${v}`}>
              <header>
                <h3 id={`cu-stage-${v}`} className="jh-serif">
                  {fill(T.volume, { n: v })}
                </h3>
                <p>{N.stageAims[v]}</p>
              </header>
              <div>
                {book.weeks.filter((w) => w.j === v).map((w) => {
                  const lessons = book.lessons.filter((l) => l.w === w.n);
                  const gate = lessons.some((l) => l.k === "g");
                  return (
                    <details key={w.n} className="cu-week" data-testid={`cu-week-${w.n}`}>
                      <summary>
                        <span className="cu-wn">{fill(exam ? T.bookPart : T.week, { n: w.n })}</span>
                        <span className="cu-wt">
                          <b>{w.t}</b>
                          <small>{fill(N.range, { n: lessons.filter((l) => l.k === "p").length, a: lessons[0].n, b: lessons[lessons.length - 1].n })}</small>
                        </span>
                        {gate && <span className="cu-gate">{N.gate}</span>}
                        <ChevronDown aria-hidden />
                      </summary>
                      <ul>
                        {lessons.map((l) => (
                          <li key={l.n}>
                            <a href={`#${book.prefix}-${l.n}`}>
                              <span aria-hidden>{l.k === "p" ? l.n : l.k === "b" ? (exam ? "模" : "工") : "門"}</span>
                              <span>
                                <b lang={l.k === "p" && book.kind === "grammar" ? "ja" : undefined}>{l.p}</b> <small>{l.t}</small>
                              </span>
                              <ArrowRight aria-hidden />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </details>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </section>

      <section className="jh-sec" aria-labelledby="cu-how">
        <div className="jh-head">
          <h2 id="cu-how" className="jh-serif jh-h2">
            {N.howTitle}
          </h2>
          <p>{N.howLead}</p>
        </div>
        <ol className="cu-sessions is-five">
          {N.steps.map(([name, what], i) => (
            <li key={name}>
              <b aria-hidden>{i + 1}</b>
              <h3>{name}</h3>
              <p>{what}</p>
            </li>
          ))}
        </ol>
        <p className="cu-note">{N.note}</p>
      </section>

      <section className="jh-panel is-red cu-end" aria-labelledby="cu-book">
        <div>
          <h2 id="cu-book" className="jh-serif jh-h2">
            {N.endTitle}
          </h2>
          <p>{N.endBody}</p>
        </div>
        <div className="jh-promise">
          <b className="cu-who">{T.bookWho[info?.access ?? "students"]}</b>
          <a className="jh-btn is-black" href={`#${book.contents}`}>
            {N.contents}
          </a>
          <Link className="jh-btn" href={exam ? JFT_BOOK_CLASS : book.kind === "reading" ? "/practice/reading" : book.kind === "conversation" ? bookTalkHref(book.first) : "/grammar"}>
            {N.program}
          </Link>
          <small>
            {T.rights} <SourceLink />
          </small>
        </div>
      </section>
    </>
  );
}
