"use client";

/**
 * Berita Artikel & Bacaan di Smartboard (/practice/reading/library?article=…&tab=…, docs/176): ClassShell dengan Pembahasan, alat
 * Slide, Catatan, Favorit, dan Chat, tanpa Roadmap (user 2026-12-20). Tombol Kembali dan Keluar pulang ke ruang bacanya.
 */
import { ArrowRight, Clock, LayoutList } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { fill } from "@/components/course/jlpt-text";
import { MANABI_SENSEI, READING_MASTER_CLASS } from "@/lib/brand-assets";
import { PROGRAM_CRUMB } from "@/lib/course-labels";
import { markReachedEnd, useTrackReading } from "@/lib/dokkai-read-progress";
import { articleKey } from "@/lib/explainers";
import { INTL_LOCALE, useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { addMaterialHref } from "@/lib/material-destinations";
import { NEWS_RACK, newsHref, newsTitle, type News } from "@/lib/news-reading";
import { readingExamHref } from "@/lib/practice-links";
import { newsDate } from "./news/news-parts";
import { NewsSource } from "./news/news-source";
import { NEWS_TEXT } from "./news/news-text";

const k = (key: string) => key as I18nKey;
/** Berita di Smart Classroom. Memilih dan membaca beritanya ada di rak koran dan ruang baca (components/reading/news). */
export function DokkaiLibrary({ n }: { n: News }) {
  const { t, locale } = useI18n();
  const T = NEWS_TEXT[locale];
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const setTab = (tab: string) => {
    const p = new URLSearchParams(params.toString());
    p.set("tab", tab);
    router.replace(`${pathname}?${p}`, { scroll: false });
  };

  const uid = user?.id ? String(user.id) : null;
  useTrackReading(uid, n.id, n.minutes);
  const onSeenEnd = useCallback(() => markReachedEnd(uid, n.id, n.minutes), [uid, n]);

  const slideTab = (
    <div className="dk-slide">
      <span className="dk-news-meta">
        <span className="dk-tag">
          <Clock className="size-3" aria-hidden /> {fill(T.minutes, { n: n.minutes })}
        </span>
        <span>{fill(T.chars, { n: n.chars.toLocaleString(INTL_LOCALE[locale]) })}</span>
        <span>{newsDate(n.date, locale)}</span>
      </span>
      <SlideReader key={n.id} text={n.paragraphs.join("\n")} />
      <NewsSource n={n} onSeen={onSeenEnd} />
    </div>
  );

  const practiceTab = (
    <div className="mcl-empty">
      <b>{T.practice}</b>
      <p>{T.practiceBody}</p>
      <Link href={readingExamHref(3)} className="dk-btn" data-testid="dokkai-practice-tab-start">
        {T.openPractice} <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );

  const tools: ClassTool[] = [
    {
      id: "participants",
      title: t(k("classShell.participants")),
      content: (
        <div className="mcl-drawer-stack">
          {user && (
            <div className="mcl-person">
              <span className="mcl-avatar">{user.display_name.slice(0, 2).toUpperCase()}</span>
              <div>
                <b>{user.display_name}</b>
                <small>{t(k(user.role === "admin" ? "intro.roleAdmin" : "intro.roleStudent"))}</small>
              </div>
            </div>
          )}
          <p className="mcl-note">{t(k("intro.participantsNote"))}</p>
        </div>
      ),
    },
    {
      id: "chat",
      title: t(k("classShell.chat")),
      // eslint-disable-next-line @next/next/no-img-element -- aset resmi MANABI Sensei dari /public
      icon: <img src={MANABI_SENSEI.icon} alt="" className="mcl-sensei" width={34} height={34} />,
      content: (
        <SenseiChat
          context={`Dokkai berita: ${n.title}`}
          suggestions={[t(k("dokkai.ask1")), t(k("dokkai.ask3")), t(k("dokkai.ask4"))]}
        />
      ),
    },
    {
      id: "assignments",
      title: t(k("classShell.assignments")),
      content: (
        <div className="mcl-empty">
          <LayoutList className="size-6" aria-hidden />
          <b>{t(k("intro.noAssignments"))}</b>
          <p>{t(k("intro.noAssignmentsNote"))}</p>
        </div>
      ),
    },
  ];

  const tabs = [
    { id: "slide", label: "Slide", content: slideTab },
    { id: "practice", label: t(k("intro.practiceTab")), content: practiceTab },
  ];

  return (
    <div className="dk-scope" data-testid="dokkai-library">
      <ClassShell
        explain={{ keys: [articleKey(n.id)] }}
        onBack={() => router.push(newsHref(n.id))}
        backFallback={newsHref(n.id)}
        crumbs={[
          PROGRAM_CRUMB,
          { label: READING_MASTER_CLASS, href: "/practice/reading" },
          { label: t(k("dokkai.articlesTitle")), href: NEWS_RACK },
          { label: n.title },
        ]}
        eyebrow="MANABI READING"
        title={n.title}
        titleJa="読解"
        subtitle={newsTitle(n, locale)}
        tabs={tabs}
        onTab={setTab}
        tools={tools}
        canAddMaterial={user?.role === "admin"}
        addMaterialHref={addMaterialHref({ program: "jlpt", course: "dokkai", cls: "n3" })}
        collectModule="reading"
        boardText={n.paragraphs.join("\n")}
      />
    </div>
  );
}
