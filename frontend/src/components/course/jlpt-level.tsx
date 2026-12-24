"use client";

/** Isi satu level JLPT (/course/jlpt/n5 sampai n1, docs/105): pintu ke enam modul MANABI pada level itu. Tidak ada salinan konten. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { ClassBackButton } from "@/components/class/class-shell";
import { ApiError, api } from "@/lib/api";
import { COURSE_LABEL_JLPT } from "@/lib/course-labels";
import { examSetupHref } from "@/lib/exam-room";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { JLPT_LEVEL_ART, jlptLevelHref } from "@/lib/jlpt-landing";
import { jlptOverviewSchema, type JlptOverview } from "@/lib/jlpt-schemas";
import "./jlpt-learning-hub.css";

const k = (key: string) => key as I18nKey;
const MODULES = [
  { key: "vocabulary", ja: "語彙", href: (lv: number) => `/library/vocabulary?tab=jlpt&level=${lv}` },
  { key: "kanji", ja: "漢字", href: (lv: number) => `/kanji/learn?level=${lv}` },
  { key: "grammar", ja: "文法", href: (lv: number) => `/grammar?level=${lv}` },
  { key: "reading", ja: "読解", href: (lv: number) => `/practice/reading?level=${lv}` },
  { key: "choukai", ja: "聴解", href: (lv: number) => `/course/jlpt/choukai?level=${lv}` },
  { key: "mock", ja: "模擬試験", href: (lv: number) => examSetupHref("jlpt", { level: lv }) },
];

export function JlptLevel({ level }: { level: number }) {
  const { t } = useI18n();
  const [data, setData] = useState<JlptOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    api(`/jlpt/overview?level=${level}`, jlptOverviewSchema)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(null);
      })
      .catch((e) => alive && setError(e instanceof ApiError ? e.message : t(k("jlptHub.loadFailed"))));
    return () => {
      alive = false;
    };
  }, [level, tick, t]);
  const N = `N${level}`;
  const stat = (key: string) => {
    const m = data?.modules.find((x) => x.key === key);
    if (!m) return "–";
    if (key === "mock") return m.done ? t(k("jlptHub.stat.mockDone"), { n: m.done }) : t(k("jlptHub.stat.mockNone"));
    if (!m.total) return t(k("jlptHub.stat.empty"));
    if (key === "reading" || key === "choukai") return t(k(`jlptHub.stat.${key}`), { n: m.total });
    return t(k("jlptHub.stat.mastered"), { done: m.done ?? 0, n: m.total });
  };
  return (
    <div className="jlh mcl-scope" data-testid="jlpt-level-page">
      <div className="mcl-crumbs">
        <ClassBackButton fallback="/course/jlpt" />
        <nav aria-label="Breadcrumb" className="mcl-crumb-list">
          <Link href="/course">Course</Link>
          <span aria-hidden>›</span>
          <Link href="/course/jlpt">{COURSE_LABEL_JLPT}</Link>
          <span aria-hidden>›</span>
          <strong aria-current="page">{N}</strong>
        </nav>
      </div>
      <nav className="jlh-tabs" aria-label={t(k("jlptHub.pickLevel"))}>
        {JLPT_LEVEL_ART.map((x) => (
          <Link key={x.level} href={jlptLevelHref(x.level)} aria-current={x.level === level ? "page" : undefined}>
            N{x.level}
          </Link>
        ))}
      </nav>
      <section className="jlh-panel" aria-labelledby="jlh-modules">
        <div className="jlh-title">
          <h2 id="jlh-modules">{t(k("jlptHub.modules"), { level: N })}</h2>
          <p>{t(k("jlptHub.modulesDesc"), { level: N })}</p>
        </div>
        {error && !data && (
          <p className="jlh-error" role="alert" data-testid="jlpt-error">
            {error}{" "}
            <button type="button" onClick={() => setTick((x) => x + 1)}>
              {t(k("jlptHub.retry"))}
            </button>
          </p>
        )}
        <div className="jlh-modules">
          {MODULES.map((m) => (
            <Link key={m.key} href={m.href(level)} data-testid={`jlpt-module-${m.key}`}>
              <strong>
                {t(k(`jlptHub.mod.${m.key}`))} <span lang="ja">（{m.ja}）</span>
                <ChevronRight aria-hidden />
              </strong>
              <span>{t(k(`jlptHub.modDesc.${m.key}`), { level: N })}</span>
              <small>{stat(m.key)}</small>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
