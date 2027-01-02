"use client";

/**
 * Halaman utama Reading Master Class di /practice/reading (docs/253, disuruh kerjakan user 2027-01-02 18:19 WIB dari rancangan revisi 4).
 * Kertas, cerita, berita, dan soal contohnya bisa langsung dicoba. Ruang kelasnya tetap /practice/reading/class.
 */
import Link from "next/link";
import { useState } from "react";
import { fill } from "@/components/course/jlpt-text";
import { ClassBackButton } from "@/components/layout/page-back";
import { lessonById, translate } from "@/components/reading/reading-lessons";
import { SAMPLE_EXAMS } from "@/components/reading/reading-master-data";
import { READING_MASTER_TEXT } from "@/components/reading/reading-master-text";
import { SourceLink } from "@/components/sources/source-link";
import { VoiceSources } from "@/components/sources/voice-sources";
import { CLASS_DOORS } from "@/lib/class-doors";
import { PROGRAMS_HREF } from "@/lib/course-labels";
import { NEWS_RACK } from "@/lib/news-reading";
import { Checks, Head, Icon, Ja, PriceText } from "../promo-bits";
import { usePromoPrices } from "../promo-facts";
import { useLandingText } from "../use-landing-text";
import { FiveSteps } from "./five-steps";
import { NewsSheet } from "./news-sheet";
import { Paper } from "./papers";
import { SHEETS, type SheetNews } from "./rc-data";
import { RC_TEXT } from "./rc-text";
import "../promo.css";
import "../offers.css";
import "../kanji-vocabulary/kanji-vocabulary.css";
import "../conversation/conversation.css";
import "./reading.css";

const ROOM = CLASS_DOORS["/practice/reading"];
const useTexts = () => {
  const { locale, T: L } = useLandingText();
  return { locale, L, T: RC_TEXT[locale], M: READING_MASTER_TEXT[locale] };
};

/** Lima kertas: satu pertanyaan, lalu siswa menekan baris yang menjawabnya. */
function Papers() {
  const { T, M, locale } = useTexts();
  const [n, setN] = useState(0);
  const [mine, setMine] = useState<number | null>(null);
  const sheet = SHEETS[n];
  const lesson = lessonById(sheet.lesson)!;
  const [ask, hint] = M.papers[n];
  const right = mine === sheet.answer;
  return (
    <div className="dc-side">
      <div className="dc-scene rc-scene" data-testid="rc-paper" data-kind={sheet.kind}>
        <div className="rc-desk">
          <Paper
            key={sheet.kind}
            kind={sheet.kind}
            title={lesson.title}
            count={sheet.lines.length}
            line={(i) => (
              <button key={i} type="button" className={mine === i ? (right ? "rc-ln is-hit" : "rc-ln is-miss") : "rc-ln"} aria-pressed={mine === i} onClick={() => setMine(i)} lang="ja" data-testid={`rc-line-${i}`}>
                <span>
                  <Ja of={sheet.lines[i]} />
                </span>
              </button>
            )}
          />
        </div>
        <div className="dc-caption">
          <i className="rc-q" lang="ja" aria-hidden>
            問
          </i>
          <div aria-live="polite" data-testid="rc-caption">
            <b>{ask}</b>
            <small>
              {mine === null ? T.press : right ? T.right : M.wrongLine} {mine !== null && (locale === "ja" ? !right && hint : translate([lesson.lines[mine][1], lesson.lines[mine][2]], locale))}
            </small>
          </div>
        </div>
      </div>
      <div className="dc-places" role="group" aria-label={T.pick}>
        {SHEETS.map((s, k) => (
          <button
            key={s.kind}
            type="button"
            aria-pressed={k === n}
            onClick={() => {
              setMine(null);
              setN(k);
            }}
            data-testid={`rc-pick-${s.level}`}
          >
            <b>N{s.level}</b>
            <span>{T.papers[k]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Exam() {
  const { T, M } = useTexts();
  const X = T.exam;
  const [n, setN] = useState(2);
  const [mine, setMine] = useState<number | null>(null);
  const q = SAMPLE_EXAMS[n];
  return (
    <section className="lp-wrap" aria-labelledby="rc-t-exam">
      <Head id="rc-t-exam" title={X.title} body={X.body} />
      <div className="pm-card rc-exam" data-testid="rc-exam">
        <div className="kv-rail" role="group" aria-label={X.pick}>
          {SAMPLE_EXAMS.map((x, i) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={i === n}
              onClick={() => {
                setN(i);
                setMine(null);
              }}
              data-testid={`rc-exam-${x.id}`}
            >
              <b>{x.label}</b>
            </button>
          ))}
        </div>
        <div className="rc-ex1">
          <small>{fill(X.sample, { l: q.label })}</small>
          <p className="rc-pass" lang="ja">
            <span>{q.text}</span>
          </p>
        </div>
        <div className="rc-ex2">
          <h3 lang="ja">{q.ask}</h3>
          <div className="pm-options" lang="ja">
            {q.options.map((o, i) => (
              <button key={o} type="button" disabled={mine !== null} className={mine === null ? undefined : i === q.answer ? "is-right" : i === mine ? "is-wrong" : undefined} onClick={() => setMine(i)} data-testid={`rc-answer-${i}`}>
                <i>{i + 1}</i>
                <span>{o}</span>
              </button>
            ))}
          </div>
          <p className="rc-why" aria-live="polite" data-testid="rc-why">
            {mine === null ? (
              X.wait
            ) : (
              <>
                <b>
                  {mine === q.answer ? `${M.right} ` : ""}
                  {fill(X.why, { n: q.answer + 1 })}
                </b>{" "}
                {M.why[q.id]}
              </>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}

function Close({ start, keep }: { start: string; keep: () => void }) {
  const { T, L, locale } = useTexts();
  const X = T.close;
  const { classPrice } = usePromoPrices(locale);
  return (
    <section className="lp-wrap" aria-labelledby="rc-t-close">
      <div className="pm-card pm-close kv-close">
        <div>
          <h2 id="rc-t-close" className="pm-brush">
            {X.title.map((x) => (
              <span key={x}>{x} </span>
            ))}
          </h2>
          <p>{X.body}</p>
          <Link href={`${ROOM}?level=5&lesson=n5-1`} className="pm-dark">
            {T.enter}
            <Icon name="arrow" />
          </Link>
        </div>
        <article className="po-ticket" data-testid="rc-ticket">
          <div>
            <small>{X.tag}</small>
            <h3>{L.links.reading}</h3>
            <Checks items={X.items} />
          </div>
          <div>
            <span>{X.price}</span>
            <p className="pm-price">
              <PriceText of={classPrice} />
            </p>
            <Link href={start} className="pm-go" onClick={keep} data-testid="rc-take">
              {X.take}
            </Link>
            <Link href="/promo" className="pm-line-link" onClick={keep}>
              {X.all}
            </Link>
          </div>
        </article>
      </div>
      <p className="pm-note">
        {X.level} <SourceLink to="wikinews" />, <VoiceSources />
      </p>
    </section>
  );
}

export function Reading({ start, keep, news }: { start: string; keep: () => void; news: SheetNews[] }) {
  const { T } = useTexts();
  return (
    <div className="kv dc rc">
      <section className="kv-hero dc-hero" aria-labelledby="rc-title">
        <div className="lp-wrap">
          <div className="kv-intro">
            <ClassBackButton fallback={PROGRAMS_HREF} />
            <h1 id="rc-title" className="pm-brush">
              {T.title.map((x) => (
                <span key={x}>{x} </span>
              ))}
            </h1>
            <p>{T.body}</p>
            <div className="pm-buttons">
              <Link href={ROOM} className="pm-go" data-testid="rc-enter">
                {T.enter}
                <Icon name="arrow" />
              </Link>
              <a href="#langkah" className="pm-dark">
                {T.trySteps}
              </a>
            </div>
            <small>
              {T.sample}{" "}
              <Link href="/promo" className="pm-line-link" onClick={keep}>
                {T.packages}
              </Link>
            </small>
          </div>
          <Papers />
        </div>
      </section>
      <FiveSteps />
      <section className="lp-wrap" aria-labelledby="rc-t-news">
        <Head id="rc-t-news" title={T.news.title} body={T.news.body}>
          <Link href={NEWS_RACK} className="pm-line-link" data-testid="rc-rack">
            {T.news.all}
          </Link>
        </Head>
        <NewsSheet news={news} />
      </section>
      <Exam />
      <Close start={start} keep={keep} />
    </div>
  );
}
