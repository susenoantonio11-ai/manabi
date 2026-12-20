"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  BookOpenText,
  FileText,
  LayoutGrid,
  Layers,
  List,
  MessageCircleMore,
  MonitorCheck,
  MonitorPlay,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";

/**
 * Dashboard Course (Learning > Manabi Studio > Course), mengikuti MANABI_Course_Redesign_Kit
 * (mockup course-approved-mockup.png). Hanya isi main content: sidebar, header, dan shell tidak disentuh.
 * Banner kampus + judul "Course" dirender oleh shell (PortalBanner di app-shell.tsx).
 *
 * Tautan kartu memakai route yang sudah ada, yaitu Learning Center (/practice) dengan filter level JLPT:
 * pemula -> N5, JFT (setara A2) -> N4, menengah -> N3, lanjut -> N1. JLPT membuka semua level.
 * Belum ada route detail khusus per program, jadi ini pemetaan sementara (lihat docs/43-course-dashboard.md).
 */
type Program = {
  id: "intro" | "jft" | "jlpt" | "intermediate" | "advanced";
  name: string;
  jp: string;
  href: string;
  wide?: boolean;
  features: { key: "f1" | "f2" | "f3"; icon: LucideIcon }[];
};

export const COURSE_PROGRAMS: Program[] = [
  {
    id: "intro",
    name: "Introduce to Japanese",
    jp: "日本語入門",
    href: "/course/introduce-to-japanese",
    features: [
      { key: "f1", icon: BookOpenText },
      { key: "f2", icon: MonitorPlay },
    ],
  },
  {
    id: "jft",
    name: "JFT",
    jp: "国際交流基金日本語基礎テスト",
    href: "/practice?level=4",
    features: [
      { key: "f1", icon: BookOpen },
      { key: "f2", icon: MonitorCheck },
    ],
  },
  {
    id: "jlpt",
    name: "JLPT",
    jp: "日本語能力試験",
    href: "/practice",
    features: [
      { key: "f1", icon: BookOpen },
      { key: "f2", icon: MonitorCheck },
    ],
  },
  {
    id: "intermediate",
    name: "Intermediate Japanese",
    jp: "中級日本語",
    href: "/practice?level=3",
    wide: true,
    features: [
      { key: "f1", icon: BookOpen },
      { key: "f2", icon: MessageCircleMore },
      { key: "f3", icon: Layers },
    ],
  },
  {
    id: "advanced",
    name: "Advance Japanese",
    jp: "上級日本語",
    href: "/practice?level=1",
    wide: true,
    features: [
      { key: "f1", icon: BookOpen },
      { key: "f2", icon: FileText },
      { key: "f3", icon: UsersRound },
    ],
  },
];

const k = (key: string) => key as I18nKey;

export function CourseDashboard() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"program" | "all">("program");
  const [view, setView] = useState<"grid" | "list">("grid");

  return (
    <section className="manabi-course" aria-label={t(k("course.title"))} data-testid="course-dashboard">
      <div className="manabi-course__toolbar">
        <div className="manabi-course__tabs" role="group" aria-label={t(k("course.filterLabel"))}>
          {(["program", "all"] as const).map((id) => (
            <button
              key={id}
              type="button"
              className={`manabi-course__tab${tab === id ? " is-active" : ""}`}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
            >
              {id === "program" && <BookOpen className="size-4" aria-hidden />}
              {t(k(id === "program" ? "course.tabProgram" : "course.tabAll"))}
            </button>
          ))}
        </div>
        <div className="manabi-course__view" role="group" aria-label={t(k("course.viewLabel"))}>
          <button
            type="button"
            className={`manabi-course__view-btn${view === "grid" ? " is-active" : ""}`}
            aria-pressed={view === "grid"}
            aria-label={t(k("course.viewGrid"))}
            onClick={() => setView("grid")}
            data-testid="course-view-grid"
          >
            <LayoutGrid className="size-[18px]" aria-hidden />
          </button>
          <button
            type="button"
            className={`manabi-course__view-btn${view === "list" ? " is-active" : ""}`}
            aria-pressed={view === "list"}
            aria-label={t(k("course.viewList"))}
            onClick={() => setView("list")}
            data-testid="course-view-list"
          >
            <List className="size-[18px]" aria-hidden />
          </button>
        </div>
      </div>

      <div className={`manabi-course__grid${view === "list" ? " is-list" : ""}`} data-testid="course-grid">
        {COURSE_PROGRAMS.map((p) => (
          <article
            key={p.id}
            className={`manabi-course-card manabi-course-card--${p.id}${p.wide ? " is-wide" : ""}`}
            data-testid={`course-card-${p.id}`}
          >
            <div className="manabi-course-card__head">
              <div className={`manabi-course-card__art manabi-course-card__art--${p.id}`} role="img" aria-label={t(k(`course.${p.id}.art`))} />
              <div className="manabi-course-card__text">
                {/* Judul program sengaja tanpa ikon dekoratif (aturan kit) */}
                <h2>{p.name}</h2>
                <p className="manabi-course-card__jp" lang="ja">
                  {p.jp}
                </p>
                <p className="manabi-course-card__description">{t(k(`course.${p.id}.desc`))}</p>
              </div>
            </div>
            <div className="manabi-course-card__footer">
              <div className="manabi-course-card__features">
                {p.features.map(({ key, icon: Icon }) => (
                  <span key={key}>
                    <Icon className="size-[17px]" aria-hidden />
                    {t(k(`course.${p.id}.${key}`))}
                  </span>
                ))}
              </div>
              <Link
                className="manabi-course-card__action"
                href={p.href}
                aria-label={t(k("course.open"), { name: p.name })}
                data-testid={`course-open-${p.id}`}
              >
                <ArrowRight className="size-[18px]" strokeWidth={2.6} aria-hidden />
              </Link>
            </div>
          </article>
        ))}
      </div>

      <section className="manabi-course-scenes" aria-labelledby="manabi-course-scenes-title">
        <h2 id="manabi-course-scenes-title">{t(k("course.scenesTitle"))}</h2>
        <div className="manabi-course-scenes__grid">
          {COURSE_PROGRAMS.map((p) => (
            <figure key={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element -- gambar statis kecil dari /public */}
              <img src={`/course/${p.id}.webp`} alt={t(k("course.scenesAlt"), { name: p.name })} loading="lazy" decoding="async" />
              <figcaption>{p.name}</figcaption>
            </figure>
          ))}
        </div>
      </section>
    </section>
  );
}
