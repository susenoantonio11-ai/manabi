"use client";

/**
 * Bagian khusus dashboard kelas Reading Master Class (docs/115), menggantikan halaman utama Dokkai lama: bacaan per level,
 * berita Jepang asli, akses cepat, dan tips. Progres bacaan dari tanda langkah papan di perangkat ini.
 */
import Link from "next/link";
import { ArrowRight, BookOpenText, Bookmark, CircleCheck, ClipboardList, Gauge, History, Lightbulb, ListChecks, Newspaper, WalletCards, Zap } from "lucide-react";
import { LevelBar } from "@/components/class/level-bar";
import { fill } from "@/components/course/jlpt-text";
import { DOKKAI_NEWS } from "@/lib/dokkai-news";
import { useI18n } from "@/lib/i18n/auth-i18n";
import { practiceStartHref } from "@/lib/practice-links";
import type { DokkaiLevel } from "./dokkai-data";
import { pad, STEP_IDS, stepsDone, type Done } from "./reading-class-data";
import { lessonsOf, say } from "./reading-lessons";
import { READING_MASTER_TEXT } from "./reading-master-text";

export function ReadingCenter({ level, onLevel, done, current }: { level: number; onLevel: (l: number) => void; done: Done; current: string }) {
  const { locale } = useI18n();
  const T = READING_MASTER_TEXT[locale];
  const at = `/practice/reading/class?level=${level}`;
  const quick = [
    { href: `${at}&tab=practice&drill=exam`, icon: ClipboardList, label: T.act.exam },
    { href: `${at}&tab=practice&drill=speed`, icon: Gauge, label: T.act.speed },
    { href: `${at}&tab=practice&drill=quiz`, icon: ListChecks, label: T.act.quiz },
    { href: `${at}&tab=practice&drill=flashcard`, icon: WalletCards, label: T.act.card },
    { href: practiceStartHref("bookmark", { category: "reading" }), icon: Bookmark, label: T.savedQuestions },
    { href: "/analytics", icon: History, label: T.history },
  ];
  return (
    <div className="dk-scope gr-scope kj-center" data-testid="reading-center">
      <LevelBar level={level as DokkaiLevel} onPick={onLevel} allowAll={false} hint={T.levelHint} />
      <div className="dk-grid">
        <div className="dk-main">
          <section className="dk-card dk-recs" aria-labelledby="rc-lessons" data-testid="reading-lessons">
            <div className="dk-section-head">
              <h2 id="rc-lessons">
                <BookOpenText className="size-5" aria-hidden /> {fill(T.lessonsTitle, { l: level })}
              </h2>
            </div>
            <ul className="dk-rec-grid mnb-scroll">
              {lessonsOf(level).map((l) => {
                const n = stepsDone(done, l.id);
                return (
                  <li key={l.id}>
                    <Link href={`${at}&lesson=${l.id}`} className="dk-rec gr-rec" aria-current={l.id === current ? "true" : undefined} data-testid="reading-lesson-item">
                      <span className="gr-rec__pattern">{pad(l.number)}</span>
                      <span className="dk-rec__body">
                        <b>{say(l.name, locale)}</b>
                        <span className="dk-meter dk-meter--sm" aria-hidden>
                          <i style={{ width: `${(100 * n) / STEP_IDS.length}%` }} />
                        </span>
                        <small>{fill(T.stepsOf, { a: n })}</small>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="dk-card dk-recs" aria-labelledby="rc-news" data-testid="reading-center-news">
            <div className="dk-section-head">
              <h2 id="rc-news">
                <Newspaper className="size-5" aria-hidden /> {T.newsList}
              </h2>
              <Link href="/practice/reading/library" className="dk-link">
                {T.newsAll} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            <ul className="mcl-materials">
              {DOKKAI_NEWS.slice(0, 3).map((n) => (
                <li key={n.id}>
                  <Link href={`/practice/reading/library?article=${n.id}`}>
                    <Newspaper className="size-4" aria-hidden />
                    <span lang="ja">{n.title}</span>
                    <small>{fill(T.minutes, { n: n.minutes })}</small>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside className="dk-aside">
          <section className="dk-card dk-quick">
            <h2>
              <Zap className="size-5" aria-hidden /> {T.quick}
            </h2>
            <ul>
              {quick.map(({ href, icon: Icon, label }) => (
                <li key={href}>
                  <Link href={href}>
                    <Icon className="size-4" aria-hidden /> <span>{label}</span> <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </li>
              ))}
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
    </div>
  );
}
