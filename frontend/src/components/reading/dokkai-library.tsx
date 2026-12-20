"use client";

/**
 * Dokkai: Artikel & Bacaan (/practice/reading/library). Mockup 03_Dokkai_Reading_Library.
 * Kiri daftar bacaan (materi published berisi soal 読解 dari katalog Learning Materials), kanan pembaca:
 * teks materi dari GET /learning-materials/{id} (halaman dokumen), tombol latihan untuk bacaan itu,
 * dan chat マナビ先生. Tanpa artikel contoh: bila belum ada materi, tampil empty state jujur.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpenText,
  ExternalLink,
  FileText,
  Layers,
  LayoutList,
  Minus,
  Plus,
  Search,
} from "lucide-react";
import { ClassShell, type ClassTool } from "@/components/class/class-shell";
import { SenseiChat } from "@/components/class/sensei-chat";
import { SlideReader } from "@/components/class/slide-reader";
import { useAuth } from "@/components/auth/auth-provider";
import { MANABI_SENSEI } from "@/lib/brand-assets";
import { api } from "@/lib/api";
import { useI18n, type I18nKey } from "@/lib/i18n/auth-i18n";
import {
  materialDetailSchema,
  type MaterialDetail,
} from "@/lib/learning-material-schemas";
import { DOKKAI_THUMBS, DokkaiImg } from "./dokkai-images";
import { LevelBar } from "./dokkai-hub";
import {
  readSavedLevel,
  saveLevel,
  useReadingMaterials,
  type DokkaiLevel,
  type ReadingMaterial,
} from "./dokkai-data";

const k = (key: string) => key as I18nKey;
const SIZES = [1, 1.15, 1.3] as const;

export function DokkaiLibrary() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [level, setLevel] = useState<DokkaiLevel>(0);
  const [q, setQ] = useState("");
  const [size, setSize] = useState(0);
  useEffect(() => {
    const saved = readSavedLevel();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- memulihkan level setelah hydration
    if (saved !== null) setLevel(saved);
  }, []);
  const pick = (l: DokkaiLevel) => {
    setLevel(l);
    saveLevel(l);
    const p = new URLSearchParams(params.toString());
    p.set("level", String(l));
    p.delete("material");
    router.replace(`${pathname}?${p}`, { scroll: false });
  };

  const catalog = useReadingMaterials(level);
  const list = useMemo(() => {
    const items = catalog?.items ?? [];
    const s = q.trim().toLowerCase();
    return s
      ? items.filter((m) =>
          `${m.title} ${m.folder_path ?? ""}`.toLowerCase().includes(s),
        )
      : items;
  }, [catalog, q]);

  const selectedId = params.get("material");
  const selected: ReadingMaterial | null =
    list.find((m) => m.id === selectedId) ?? list[0] ?? null;
  const select = (m: ReadingMaterial) => {
    const p = new URLSearchParams(params.toString());
    p.set("material", m.id);
    router.replace(`${pathname}?${p}`, { scroll: false });
  };

  const detail = useMaterialDetail(
    selected && selected.kind === "material" ? selected.id : null,
  );
  const date = (iso?: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString(
          locale === "ja" ? "ja-JP" : locale === "en" ? "en-US" : "id-ID",
          { dateStyle: "medium" },
        )
      : null;

  const readerText =
    selected?.kind === "material" && detail && detail.id === selected.id
      ? detail.pages
          .map((p) => p.text)
          .join("\n")
          .slice(0, 12000)
      : "";

  const chatContext = `Dokkai${selected ? ` N${selected.level}: ${selected.title}` : ""}`;
  const suggestions = [t(k("dokkai.ask1")), t(k("dokkai.ask3")), t(k("dokkai.ask4"))];

  const classTab = (
    <div className="grid gap-4">
      <LevelBar level={level} onPick={pick} />
      <div className="dk-library is-in-class">
        <section className="dk-card dk-list" aria-labelledby="dk-list-title">
          <div className="dk-section-head">
            <h2 id="dk-list-title">
              {t(k("dokkai.listTitle"))}{" "}
              <span className="dk-count">({catalog ? list.length : "…"})</span>
            </h2>
          </div>
          <label className="dk-search">
            <Search className="size-4" aria-hidden />
            <span className="sr-only">{t(k("dokkai.search"))}</span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t(k("dokkai.search"))}
              data-testid="dokkai-search"
            />
          </label>
          {!catalog ? (
            <div className="grid gap-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="dk-skeleton h-20" />
              ))}
            </div>
          ) : catalog.error ? (
            <p className="dk-empty" role="alert">
              {t("reading.errorTitle")}. {t("reading.errorBody")}
            </p>
          ) : list.length === 0 ? (
            <p className="dk-empty" role="status" data-testid="reading-empty">
              {q
                ? t(k("dokkai.noMatch"))
                : t(k("dokkai.emptyLevel"), {
                    level: level ? `N${level}` : t(k("dokkai.all")),
                  })}
            </p>
          ) : (
            <ul className="dk-items" data-testid="dokkai-items">
              {list.map((m, i) => (
                <li key={`${m.level}-${m.id}`}>
                  <button
                    type="button"
                    className={`dk-item${selected?.id === m.id ? " is-on" : ""}`}
                    onClick={() => select(m)}
                    aria-current={selected?.id === m.id ? "true" : undefined}
                  >
                    <DokkaiImg
                      name={DOKKAI_THUMBS[i % DOKKAI_THUMBS.length]}
                      className="dk-item__img"
                    />
                    <span className="dk-item__body">
                      <b>{m.title}</b>
                      <small>
                        <span className="dk-tag">N{m.level}</span>
                        {m.kind === "collection" ? (
                          <Layers className="size-3.5" aria-hidden />
                        ) : (
                          <FileText className="size-3.5" aria-hidden />
                        )}
                        {t("reading.questions", { n: m.readingCount })}
                      </small>
                      {m.folder_path && (
                        <small className="dk-muted truncate">
                          {m.folder_path}
                        </small>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          className="dk-card dk-reader"
          aria-label={t(k("dokkai.reader"))}
          data-testid="dokkai-reader"
        >
          {!selected ? (
            <div className="mcl-empty">
              <BookOpenText className="size-6" aria-hidden />
              <b>{t(k("dokkai.pickReading"))}</b>
            </div>
          ) : (
            <>
              <div className="dk-reader__head">
                <span className="dk-tag">N{selected.level}</span>
                <h2>{selected.title}</h2>
                <p className="dk-muted">
                  {[
                    selected.folder_path,
                    t("reading.questions", { n: selected.readingCount }),
                    date(selected.published_at),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {selected.kind === "material" && (
                <div className="dk-reader__tools">
                  <span className="dk-muted">{t(k("dokkai.textSize"))}</span>
                  <button
                    type="button"
                    className="dk-icon-btn"
                    onClick={() => setSize((s) => Math.max(0, s - 1))}
                    disabled={size === 0}
                    aria-label={t(k("dokkai.smaller"))}
                  >
                    <Minus className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="dk-icon-btn"
                    onClick={() =>
                      setSize((s) => Math.min(SIZES.length - 1, s + 1))
                    }
                    disabled={size === SIZES.length - 1}
                    aria-label={t(k("dokkai.larger"))}
                  >
                    <Plus className="size-4" aria-hidden />
                  </button>
                </div>
              )}
              <div
                className="dk-reader__text"
                lang="ja"
                style={{ fontSize: `${SIZES[size]}rem` }}
              >
                {selected.kind === "collection" ? (
                  <p className="dk-muted dk-reader__note" lang={locale}>
                    {t(k("dokkai.collectionNote"))}
                  </p>
                ) : !detail || detail.id !== selected.id ? (
                  detail === undefined ? (
                    <p className="dk-muted dk-reader__note" lang={locale}>
                      {t(k("dokkai.textMissing"))}
                    </p>
                  ) : (
                    <div className="grid gap-2">
                      <div className="dk-skeleton h-5" />
                      <div className="dk-skeleton h-5" />
                      <div className="dk-skeleton h-5" />
                    </div>
                  )
                ) : detail.pages.length === 0 ? (
                  <p className="dk-muted dk-reader__note" lang={locale}>
                    {t(k("dokkai.textMissing"))}
                  </p>
                ) : (
                  detail.pages.map((p, i) => (
                    <div key={i} className="dk-page">
                      {p.page != null && (
                        <small lang={locale}>
                          {t(k("dokkai.page"), { n: p.page })}
                        </small>
                      )}
                      <p>{p.text}</p>
                    </div>
                  ))
                )}
              </div>
              <div className="dk-reader__actions">
                <Link
                  href={`/practice/reading/class?level=${selected.level}&material=${selected.id}`}
                  className="dk-btn"
                  data-testid="dokkai-practice-this"
                >
                  {t(k("dokkai.practiceThis"))}{" "}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                {selected.kind === "material" && (
                  <Link
                    href={`/practice/materials/${selected.id}`}
                    className="mcl-outline-btn"
                  >
                    <ExternalLink className="size-4" aria-hidden />{" "}
                    {t(k("dokkai.openReader"))}
                  </Link>
                )}
              </div>
            </>
          )}
        </section>

      </div>
    </div>
  );

  const slideTab = !selected ? (
    <div className="mcl-empty">
      <BookOpenText className="size-6" aria-hidden />
      <b>{t(k("dokkai.pickReading"))}</b>
    </div>
  ) : readerText ? (
    <div className="dk-slide">
      <div className="dk-practice__head">
        <h3>
          {selected.title} <span className="dk-tag">N{selected.level}</span>
        </h3>
      </div>
      <SlideReader key={selected.id} text={readerText} />
    </div>
  ) : (
    <p className="dk-muted dk-reader__note" role="status">
      {selected.kind === "collection"
        ? t(k("dokkai.collectionNote"))
        : !detail || detail.id !== selected.id
          ? "…"
          : t(k("dokkai.textMissing"))}
    </p>
  );

  const materialsList = (
    <ul className="mcl-materials" data-testid="dokkai-library-materials">
      {list.map((m) => (
        <li key={`${m.level}-${m.id}`}>
          <Link href={`/practice/reading/library?level=${level}&material=${m.id}`} onClick={() => select(m)}>
            <FileText className="size-4" aria-hidden />
            <span>{m.title}</span>
            <small>
              N{m.level} · {t("reading.questions", { n: m.readingCount })}
            </small>
          </Link>
        </li>
      ))}
      {catalog && list.length === 0 && <li className="mcl-note">{t(k("dokkai.noMatch"))}</li>}
    </ul>
  );

  const practiceTab = !selected ? (
    <p className="mcl-note">{t(k("dokkai.pickReading"))}</p>
  ) : (
    <div className="dk-class-empty">
      <DokkaiImg name="reading-sheet" className="dk-class-empty__img" />
      <div>
        <b>{selected.title}</b>
        <p>{t("reading.questions", { n: selected.readingCount })}</p>
        <Link
          href={`/practice/reading/class?level=${selected.level}&material=${selected.id}`}
          className="dk-btn"
          data-testid="dokkai-practice-tab-start"
        >
          {t(k("dokkai.practiceThis"))} <ArrowRight className="size-4" aria-hidden />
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
      content: <SenseiChat context={chatContext} suggestions={suggestions} />,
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
  const setTab = (id: string) => {
    const p = new URLSearchParams(params.toString());
    p.set("tab", id);
    router.replace(`${pathname}?${p}`, { scroll: false });
  };

  return (
    <div className="dk-scope" data-testid="dokkai-library">
      <ClassShell
        backFallback="/practice/reading"
        crumbs={[
          { label: "Learning Center", href: "/practice" },
          { label: "Dokkai (読解)", href: "/practice/reading" },
          { label: t(k("dokkai.articlesTitle")) },
        ]}
        eyebrow="MANABI DOKKAI · ARTICLES & READING"
        title={`Dokkai – ${t(k("dokkai.articlesTitle"))}`}
        titleJa="読解"
        subtitle={t(k("dokkai.libraryDesc"))}
        tabs={tabs}
        tab={tabs.some((x) => x.id === tab) ? tab : "class"}
        onTab={setTab}
        tools={tools}
        canAddMaterial={user?.role === "admin"}
        addMaterialHref="/resources/content-studio"
        collectModule="reading"
      />
    </div>
  );
}

/** Detail materi (teks halaman). null = memuat, undefined = gagal. */
function useMaterialDetail(id: string | null) {
  const [state, setState] = useState<{
    id: string;
    data: MaterialDetail | undefined;
  } | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    api(`/learning-materials/${id}`, materialDetailSchema)
      .then((data) => alive && setState({ id, data }))
      .catch(() => alive && setState({ id, data: undefined }));
    return () => {
      alive = false;
    };
  }, [id]);
  if (!id || !state || state.id !== id) return null;
  return state.data;
}
