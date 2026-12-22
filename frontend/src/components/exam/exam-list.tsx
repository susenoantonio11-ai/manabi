"use client";

import Link from "next/link";
import { ArrowRight, List } from "lucide-react";
import { ALL_GROUPS, CATEGORIES, examSetupHref, groupCategories, MIN_MOCK_QUESTIONS, mockPlan, type ExamType } from "@/lib/exam-room";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { CardTitle } from "./exam-dashboard";
import { useAllMockAvailability, useAvailability, useJftPool } from "./use-exam";

type Row = { id: string; type: ExamType; name: string; level: string; /** undefined = memuat, null = gagal */ questions: number | null | undefined; minutes?: number; min: number; href: string };

/** Semua ujian yang bisa dikerjakan, dengan jumlah soal nyata yang siap saat ini. */
export function ExamList() {
  const { t } = useI18n();
  const mocks = useAllMockAvailability(true);
  const avail = useAvailability(true);
  const jft = useJftPool(true);
  const cats = groupCategories(ALL_GROUPS);
  const type = (x: ExamType) => t(`examRoom.types.${x}` as I18nKey);
  const pick = <A, B>(v: A | null | undefined, f: (v: A) => B) => (v ? f(v) : (v as null | undefined));

  const rows: Row[] = [
    ...[1, 2, 3, 4, 5].map((level, i): Row => {
      const plan = pick(mocks, (m) => mockPlan(m[i], cats, "full", null));
      return { id: `n${level}`, type: "jlpt", name: `${type("jlpt")} N${level}`, level: `N${level}`, questions: pick(plan, (p) => p.total), minutes: plan?.minutes, min: MIN_MOCK_QUESTIONS, href: examSetupHref("jlpt", { level }) };
    }),
    { id: "jft", type: "jft", name: type("jft"), level: "A2", questions: pick(jft, (j) => j.total), min: 1, href: examSetupHref("jft") },
    ...CATEGORIES.map((c): Row => ({
      id: c,
      type: "class",
      name: `${type("class")}: ${t(`practice.cat_${c}` as I18nKey)}`,
      level: t("practice.levelAll"),
      questions: pick(avail, (a) => a.by_category[c] ?? 0),
      min: 1,
      href: examSetupHref("class", { category: c }),
    })),
    { id: "quiz", type: "quiz", name: type("quiz"), level: t("practice.levelAll"), questions: pick(avail, (a) => a.total), min: 1, href: examSetupHref("quiz") },
  ];

  return (
    <section className="mcl-card exr-card" aria-labelledby="exam-list" data-testid="exam-list">
      <CardTitle id="exam-list" icon={List} sub={t("examRoom.listSub")}>
        {t("examRoom.nav.list")}
      </CardTitle>
      <div className="exr-scroll">
        <table className="exr-table is-roomy">
          <thead>
            <tr>
              <th>{t("examRoom.exam")}</th>
              <th className="is-wide">{t("mock.colLevel")}</th>
              <th className="is-num">{t("mock.colQuestions")}</th>
              <th className="is-num is-wide">{t("mock.colTime")}</th>
              <th>{t("mock.colStatus")}</th>
              <th>
                <span className="sr-only">{t("mock.colAction")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const ready = (r.questions ?? 0) >= r.min;
              return (
                <tr key={r.id} data-testid={`exam-row-${r.id}`}>
                  <td>
                    <b>{r.name}</b>
                  </td>
                  <td className="is-wide">{r.level}</td>
                  <td className="is-num">{r.questions === undefined ? "…" : (r.questions ?? "-")}</td>
                  <td className="is-num is-nowrap is-wide">{r.minutes ? t("mock.minutes", { n: r.minutes }) : "-"}</td>
                  <td>
                    {r.questions != null && <span className={`exr-pill${ready ? " is-blue" : ""}`}>{t(ready ? "examRoom.available" : "examRoom.lacking")}</span>}
                  </td>
                  <td>
                    <Link href={r.href} className="exr-more" aria-label={`${t("examRoom.open")}: ${r.name}`}>
                      <span className="exr-more__text">{t("examRoom.open")}</span> <ArrowRight aria-hidden />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
