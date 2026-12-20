"use client";

/**
 * Dashboard kelas JFT (MANABI_JFT_Class_Complete_Kit, docs/45). Dibuka dari kartu JFT di /course.
 * Hero kampus (aset resmi campus-winter.webp), ringkasan, lima kartu fokus dengan gambar dari kit,
 * Mock Examination (rute /mock-exam yang sudah ada), aktivitas terakhir, dan target JFT.
 * Angka progres dan aktivitas berasal dari progres nyata di perangkat ini, bukan angka contoh dari mockup.
 * Header, sidebar, dan shell MANABI tidak disentuh. CSS terbatas pada .jft-course-*. Semua teks hitam.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, CircleCheck, ClipboardCheck, Clock3, Layers, PlayCircle, Target } from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { JFT_CLASSES, JFT_TOTAL_LESSONS, classLessons, jftClass, pick } from "@/lib/jft-curriculum";
import { useJftProgress } from "./jft-progress";

const k = (key: string) => key as I18nKey;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

export function JftCourse() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { p } = useJftProgress(user?.id);
  // Waktu sekarang diambil setelah mount (label "kemarin", "2 hari lalu"), bukan saat render.
  const [now, setNow] = useState(0);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- jam perangkat hanya tersedia di klien
    setNow(Date.now());
  }, []);
  const totalDone = p.done.filter((id) => JFT_CLASSES.some((c) => classLessons(c).some((l) => l.id === id))).length;

  const stats = [
    { icon: Layers, label: t(k("jft.statProgress")), value: `${pct(totalDone, JFT_TOTAL_LESSONS)}%`, bar: pct(totalDone, JFT_TOTAL_LESSONS) },
    { icon: BookOpen, label: t(k("jft.statModules")), value: String(JFT_CLASSES.length), note: t(k("jft.statModulesNote")) },
    { icon: CalendarDays, label: t(k("jft.statMeetings")), value: String(JFT_TOTAL_LESSONS), note: t(k("jft.statMeetingsNote")) },
    { icon: CircleCheck, label: t(k("jft.statDone")), value: String(totalDone), note: t(k("jft.statDoneNote")) },
  ];

  const recent = p.activity
    .map((a) => {
      const c = jftClass(a.cat);
      const l = c ? classLessons(c).find((x) => x.id === a.lesson) : null;
      return c && l ? { a, c, l } : null;
    })
    .filter((x) => x !== null)
    .slice(0, 3);
  const ago = (at: number) => {
    const days = Math.floor((now - at) / 86_400_000);
    return days <= 0 ? t(k("jft.today")) : days === 1 ? t(k("jft.yesterday")) : t(k("jft.daysAgo"), { n: days });
  };

  return (
    <div className="jft-course mcl-scope" data-testid="jft-course">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/course" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/practice">Learning Center</Link>
          <span aria-hidden>›</span>
          <Link href="/course">Course</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">JFT Class</strong>
        </nav>
      </div>

      <section className="jft-course-hero" aria-labelledby="jft-title">
        <div className="jft-course-hero__copy">
          <p className="jft-course-eyebrow">JFT CLASS</p>
          <h1 id="jft-title">JFT-Basic Course</h1>
          <p className="jft-course-hero__ja" lang="ja">
            国際交流基金日本語基礎テスト対策
          </p>
          <p className="jft-course-hero__en">Japan Foundation Test for Basic Japanese (JFT-Basic) Preparation</p>
          <p className="jft-course-hero__desc">{t(k("jft.heroDesc"))}</p>
        </div>
        <span className="sr-only">{t(k("course.bannerAlt"))}</span>
      </section>

      <section className="jft-course-stats" data-testid="jft-stats">
        {stats.map(({ icon: Icon, label, value, note, bar }) => (
          <article key={label}>
            <span className="jft-course-icon">
              <Icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <small>{label}</small>
              <b>{value}</b>
              {bar !== undefined ? (
                <div className="mcl-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={bar}>
                  <i style={{ width: `${bar}%` }} />
                </div>
              ) : (
                <small>{note}</small>
              )}
            </div>
          </article>
        ))}
      </section>

      <h2 className="mcl-section jft-course-heading">{t(k("jft.focusTitle"))}</h2>
      <section className="jft-course-cards" data-testid="jft-cards">
        {JFT_CLASSES.map((c) => {
          const ls = classLessons(c);
          const done = ls.filter((l) => p.done.includes(l.id)).length;
          const v = pct(done, ls.length);
          return (
            <article key={c.id} className="jft-course-card" data-testid={`jft-card-${c.id}`}>
              <div className="jft-course-card__top">
                <b>{String(c.order).padStart(2, "0")}</b>
                <span lang="ja">{c.ja}</span>
              </div>
              <h3>{c.name}</h3>
              <p>{pick(c.desc, locale)}</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- gambar kartu dari kit JFT di /public */}
              <img src={c.image} alt={t(k("jft.cardAlt"), { name: c.name })} width={560} height={200} loading="lazy" />
              <div className="jft-course-card__progress">
                <span>{ls.length ? t(k("jft.progressOf"), { done, total: ls.length }) : t(k("jft.soon"))}</span>
                <b>{v}%</b>
              </div>
              <div className="mcl-track">
                <i style={{ width: `${v}%` }} />
              </div>
              <Link href={`/course/jft/${c.id}`} className="jft-course-start" data-testid={`jft-open-${c.id}`}>
                {t(k("jft.start"))} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </article>
          );
        })}
      </section>

      <section className="jft-course-lower">
        <article className="jft-course-exam">
          <span className="jft-course-icon jft-course-icon--lg">
            <ClipboardCheck className="size-6" aria-hidden />
          </span>
          <div>
            <h3>JFT Mock Examination</h3>
            <p>{t(k("jft.mockDesc"))}</p>
            <Link href="/mock-exam" className="mcl-primary-btn" data-testid="jft-mock">
              {t(k("jft.mockStart"))} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </article>
        <article data-testid="jft-activity">
          <h3>
            <Clock3 className="size-4" aria-hidden /> {t(k("jft.activityTitle"))}
          </h3>
          {recent.length ? (
            <ul className="jft-course-activity">
              {recent.map(({ a, c, l }) => (
                <li key={a.lesson}>
                  <Link href={`/course/jft/${c.id}?lesson=${l.id}`}>
                    <PlayCircle className="size-4" aria-hidden />
                    <span>
                      <b>
                        {c.name.replace(" JFT", "")} · {pick(l.body.title, locale)}
                      </b>
                      <small>{t(k("jft.meeting"), { n: l.number })}</small>
                    </span>
                    <small>{ago(a.at)}</small>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mcl-note">{t(k("jft.noActivity"))}</p>
          )}
        </article>
        <article>
          <h3>
            <Target className="size-4" aria-hidden /> {t(k("jft.targetTitle"))}
          </h3>
          <ul className="jft-course-targets">
            {(["t1", "t2", "t3", "t4", "t5"] as const).map((x) => (
              <li key={x}>
                <CircleCheck className="size-4" aria-hidden /> {t(k(`jft.targets.${x}`))}
              </li>
            ))}
          </ul>
        </article>
      </section>
    </div>
  );
}
