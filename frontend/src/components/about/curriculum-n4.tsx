"use client";

/** Penjelasan buku 文法 N4 di halaman Kurikulum, #bunpou-n4 (docs/144). Bukunya sendiri dibuka lewat #n4-1 sampai #n4-120. */
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { fill } from "@/components/course/jlpt-text";
import { SourceLink } from "@/components/sources/source-link";
import { INTL_LOCALE, useI18n } from "@/lib/i18n/auth-i18n";
import type { CurriculumInfo } from "./curriculum-api";
import { BUNPOU, N4_FACTS, N4_LESSONS, N4_VOLUMES, N4_WEEKS } from "./curriculum-data";
import { CurriculumDownload } from "./curriculum-download";
import { CURRICULUM_N4_TEXT } from "./curriculum-n4-text";
import { sectionLabel, useLastRead } from "./curriculum-page";
import type { CurriculumText } from "./curriculum-text";

export function CurriculumN4({ T, info, official, onChange }: { T: CurriculumText; info: CurriculumInfo | null | undefined; official: boolean; onChange: () => void }) {
  const { locale } = useI18n();
  const N = CURRICULUM_N4_TEXT[locale];
  const last = useLastRead(BUNPOU);
  const downloads = !!info?.downloads && (official || info.downloads.length > 0);
  return (
    <>
      <section className="cu-hero" aria-labelledby="cu-title" data-testid="cu-n4">
        <div>
          <h1 id="cu-title" className="jh-serif">
            {N.title}
          </h1>
          <p className="cu-ja" lang="ja">
            {N.ja}
          </p>
          <p className="cu-lead">{N.lead}</p>
          <div className="jh-row">
            <a className="jh-btn is-red" href={`#${BUNPOU.first}`} data-testid="cu-start">
              {N.start}
            </a>
            {last && (
              <a className="jh-btn cu-resume" href={`#${last.id}`} data-testid="cu-resume">
                {fill(T.resume, { title: sectionLabel(last, T) })}
              </a>
            )}
            {downloads && (
              <a className="jh-btn" href="#unduh-n4" data-testid="cu-to-download">
                {T.download}
              </a>
            )}
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- srcset sendiri, gambar statis dari /public */}
        <img className="cu-cover" src="/about/kurikulum-sampul-n4-532.webp" srcSet="/about/kurikulum-sampul-n4-532.webp 532w, /about/kurikulum-sampul-n4.webp 1064w" sizes="(max-width: 820px) 60vw, 380px" width={532} height={756} alt={N.coverAlt} fetchPriority="high" />
        <dl className="cu-facts">
          {(["patterns", "weeks", "questions", "volumes"] as const).map((k) => (
            <div key={k}>
              <dt>{N.facts[k]}</dt>
              <dd>{N4_FACTS[k].toLocaleString(INTL_LOCALE[locale])}</dd>
            </div>
          ))}
        </dl>
      </section>

      {downloads && <CurriculumDownload T={T} book={BUNPOU} info={info} official={official} onChange={onChange} />}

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
          {N4_VOLUMES.map((v) => (
            <section key={v} className={`cu-stage is-${v}`} aria-labelledby={`cu-stage-${v}`}>
              <header>
                <h3 id={`cu-stage-${v}`} className="jh-serif">
                  {fill(T.volume, { n: v })}
                </h3>
                <p>{N.stageAims[v]}</p>
              </header>
              <div>
                {N4_WEEKS.filter((w) => w.j === v).map((w) => {
                  const lessons = N4_LESSONS.filter((l) => l.w === w.n);
                  const gate = lessons.some((l) => l.k === "g");
                  return (
                    <details key={w.n} className="cu-week" data-testid={`cu-week-${w.n}`}>
                      <summary>
                        <span className="cu-wn">{fill(T.week, { n: w.n })}</span>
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
                            <a href={`#n4-${l.n}`}>
                              <span aria-hidden>{l.k === "p" ? l.n : l.k === "b" ? "工" : "門"}</span>
                              <span>
                                <b lang={l.k === "p" ? "ja" : undefined}>{l.p}</b> <small>{l.t}</small>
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
          <a className="jh-btn is-black" href={`#${BUNPOU.contents}`}>
            {N.contents}
          </a>
          <Link className="jh-btn" href="/grammar">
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
