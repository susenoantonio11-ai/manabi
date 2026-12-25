"use client";

/**
 * Dokkai: Artikel & Bacaan (/practice/reading/library). Format sama dengan kelas Reading Master Class (ClassShell, tab Class /
 * Slide / Materi / Latihan, alat Slide, Favorit, Chat) tanpa Roadmap (user 2026-12-20).
 * Isi = berita Jepang nyata 3 sampai 5 menit baca dari lib/dokkai-news.ts (Wikinews, CC BY 4.0), bukan lagi kumpulan
 * soal reading. Sumber, lisensi dan catatan perubahan selalu tampil di akhir bacaan.
 */
import { PROGRAM_CRUMB } from "@/lib/course-labels";
import { addMaterialHref } from "@/lib/material-destinations";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpenText, Clock, ExternalLink, FileText, LayoutList, Minus, Newspaper, Plus, Search } from "lucide-react";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { useAuth } from "@/components/auth/auth-provider";
import { MANABI_SENSEI, READING_MASTER_CLASS } from "@/lib/brand-assets";
import { DOKKAI_NEWS, type DokkaiNews } from "@/lib/dokkai-news";
import { markReachedEnd, useTrackReading } from "@/lib/dokkai-read-progress";
import { articleKey } from "@/lib/explainers";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import { readingExamHref } from "@/lib/practice-links";
import { DOKKAI_THUMBS, DokkaiImg } from "./dokkai-images";

const k = (key: string) => key as I18nKey;
const SIZES = [1, 1.15, 1.3] as const;

/** Sumber berita di akhir bacaan (atribusi CC BY 4.0: judul, sumber, lisensi, perubahan). */
export function NewsSource({ n, onSeen }: { n: DokkaiNews; onSeen?: () => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !onSeen || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && onSeen());
    io.observe(el);
    return () => io.disconnect();
  }, [onSeen]);
  return (
    <p ref={ref} className="dk-news-source" data-collect-ignore data-testid="dokkai-news-source">
      {t(k("dokkai.newsSource"))}:{" "}
      <a href={n.source.url} target="_blank" rel="noopener noreferrer">
        {n.source.name}「<span lang="ja">{n.title}</span>」
      </a>{" "}
      ({n.date}),{" "}
      <a href={n.source.licenseUrl} target="_blank" rel="noopener noreferrer">
        {n.source.license}
      </a>
      . <span lang="ja">{n.source.changes}</span>
    </p>
  );
}

export function DokkaiLibrary() {
  const { t } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [size, setSize] = useState(0);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? DOKKAI_NEWS.filter((n) => `${n.title} ${n.paragraphs.join("")}`.toLowerCase().includes(s)) : DOKKAI_NEWS;
  }, [q]);
  const selected = DOKKAI_NEWS.find((n) => n.id === params.get("article")) ?? list[0] ?? null;
  const setQuery = (patch: Record<string, string>) => {
    const p = new URLSearchParams(params.toString());
    for (const [a, b] of Object.entries(patch)) p.set(a, b);
    router.replace(`${pathname}?${p}`, { scroll: false });
  };
  const select = (n: DokkaiNews & { id: string }) => setQuery({ article: n.id });

  // Progres baca untuk "Reading History" di hub: waktu baca + sampai akhir teks (lib/dokkai-read-progress.ts).
  const uid = user?.id ? String(user.id) : null;
  useTrackReading(uid, selected?.id ?? null, selected?.minutes ?? 0);
  const selId = selected?.id;
  const selMin = selected?.minutes ?? 0;
  const onSeenEnd = useMemo(() => (selId ? () => markReachedEnd(uid, selId, selMin) : undefined), [uid, selId, selMin]);

  const meta = (n: DokkaiNews) => (
    <>
      <span className="dk-tag">
        <Clock className="size-3" aria-hidden /> {t(k("dokkai.minutes"), { n: n.minutes })}
      </span>
      <span>{t(k("dokkai.chars"), { n: n.chars.toLocaleString() })}</span>
      <span>{n.date}</span>
    </>
  );

  const listCard = (
    <section className="dk-card dk-list" aria-labelledby="dk-list-title">
      <div className="dk-section-head">
        <h2 id="dk-list-title">
          {t(k("dokkai.newsList"))} <span className="dk-count">({list.length})</span>
        </h2>
      </div>
      <label className="dk-search">
        <Search className="size-4" aria-hidden />
        <span className="sr-only">{t(k("dokkai.search"))}</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t(k("dokkai.search"))} data-testid="dokkai-search" />
      </label>
      {list.length === 0 ? (
        <p className="dk-empty" role="status" data-testid="reading-empty">
          {t(k("dokkai.noMatch"))}
        </p>
      ) : (
        <ul className="dk-items" data-testid="dokkai-items">
          {list.map((n, i) => (
            <li key={n.id}>
              <button
                type="button"
                className={`dk-item${selected?.id === n.id ? " is-on" : ""}`}
                onClick={() => select(n)}
                aria-current={selected?.id === n.id ? "true" : undefined}
              >
                <DokkaiImg name={DOKKAI_THUMBS[i % DOKKAI_THUMBS.length]} className="dk-item__img" />
                <span className="dk-item__body">
                  <b lang="ja">{n.title}</b>
                  <small>{meta(n)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const reader = (
    <section className="dk-card dk-reader" aria-label={t(k("dokkai.reader"))} data-testid="dokkai-reader">
      {!selected ? (
        <div className="mcl-empty">
          <BookOpenText className="size-6" aria-hidden />
          <b>{t(k("dokkai.pickReading"))}</b>
        </div>
      ) : (
        <>
          <div className="dk-reader__head">
            <span className="dk-tag">
              <Newspaper className="size-3" aria-hidden /> {t(k("dokkai.newsTag"))}
            </span>
            <h2 lang="ja">{selected.title}</h2>
            <p className="dk-muted dk-news-meta">{meta(selected)}</p>
          </div>
          <div className="dk-reader__tools">
            <span className="dk-muted">{t(k("dokkai.textSize"))}</span>
            <button type="button" className="dk-icon-btn" onClick={() => setSize((s) => Math.max(0, s - 1))} disabled={size === 0} aria-label={t(k("dokkai.smaller"))}>
              <Minus className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              className="dk-icon-btn"
              onClick={() => setSize((s) => Math.min(SIZES.length - 1, s + 1))}
              disabled={size === SIZES.length - 1}
              aria-label={t(k("dokkai.larger"))}
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
          <div className="dk-reader__text" lang="ja" style={{ fontSize: `${SIZES[size]}rem` }} data-testid="dokkai-news-text">
            {selected.paragraphs.map((p, i) => (
              <p key={i} className="dk-news-p">
                {p}
              </p>
            ))}
            <NewsSource n={selected} onSeen={onSeenEnd} />
          </div>
          <div className="dk-reader__actions">
            <button type="button" className="dk-btn" onClick={() => setQuery({ tab: "slide" })} data-testid="dokkai-open-slide">
              {t(k("dokkai.openSlide"))} <ArrowRight className="size-4" aria-hidden />
            </button>
            <a href={selected.source.url} target="_blank" rel="noopener noreferrer" className="mcl-outline-btn">
              <ExternalLink className="size-4" aria-hidden /> {t(k("dokkai.openSource"))}
            </a>
          </div>
        </>
      )}
    </section>
  );

  const classTab = <div className="dk-library is-in-class">{listCard}{reader}</div>;

  const slideTab = !selected ? (
    <div className="mcl-empty">
      <BookOpenText className="size-6" aria-hidden />
      <b>{t(k("dokkai.pickReading"))}</b>
    </div>
  ) : (
    <div className="dk-slide">
      <div className="dk-practice__head">
        <h3 lang="ja">{selected.title}</h3>
        <span className="dk-news-meta">{meta(selected)}</span>
      </div>
      <SlideReader key={selected.id} text={selected.paragraphs.join("\n")} />
      <NewsSource n={selected} onSeen={onSeenEnd} />
    </div>
  );

  const materialsList = (
    <ul className="mcl-materials" data-testid="dokkai-library-materials">
      {DOKKAI_NEWS.map((n) => (
        <li key={n.id}>
          <Link href={`/practice/reading/library?article=${n.id}`}>
            <FileText className="size-4" aria-hidden />
            <span lang="ja">{n.title}</span>
            <small>{t(k("dokkai.minutes"), { n: n.minutes })}</small>
          </Link>
        </li>
      ))}
    </ul>
  );

  const practiceTab = (
    <div className="dk-class-empty">
      <DokkaiImg name="reading-sheet" className="dk-class-empty__img" />
      <div>
        <b>{t(k("dokkai.newsPracticeTitle"))}</b>
        <p>{t(k("dokkai.newsPracticeBody"))}</p>
        <Link href={readingExamHref(3)} className="dk-btn" data-testid="dokkai-practice-tab-start">
          {t(k("dokkai.goPractice"))} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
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
          context={`Dokkai berita: ${selected?.title ?? ""}`}
          suggestions={[t(k("dokkai.ask1")), t(k("dokkai.ask3")), t(k("dokkai.ask4"))]}
        />
      ),
    },
    { id: "materials", title: t(k("classShell.materials")), content: materialsList },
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

  const tab = params.get("tab") ?? "class";
  const tabs = [
    { id: "class", label: "Class", content: classTab },
    { id: "slide", label: "Slide", content: slideTab },
    { id: "material", label: t(k("classShell.materials")), content: materialsList },
    { id: "practice", label: t(k("intro.practiceTab")), content: practiceTab },
  ];

  return (
    <div className="dk-scope" data-testid="dokkai-library">
      <ClassShell
        explain={selected ? { keys: [articleKey(selected.id)] } : null}
        backFallback="/practice/reading"
        crumbs={[
          PROGRAM_CRUMB,
          { label: READING_MASTER_CLASS, href: "/practice/reading" },
          { label: t(k("dokkai.articlesTitle")) },
        ]}
        eyebrow="MANABI READING"
        title={`${READING_MASTER_CLASS} – ${t(k("dokkai.articlesTitle"))}`}
        titleJa="読解"
        subtitle={t(k("dokkai.newsDesc"))}
        tabs={tabs}
        tab={tabs.some((x) => x.id === tab) ? tab : "class"}
        onTab={(id) => setQuery({ tab: id })}
        tools={tools}
        canAddMaterial={user?.role === "admin"}
        addMaterialHref={addMaterialHref({ program: "jlpt", course: "dokkai", cls: "n3" })}
        collectModule="reading"
      />
    </div>
  );
}
