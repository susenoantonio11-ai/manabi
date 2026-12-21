"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Menu, UserRound } from "lucide-react";
import { CollectProvider } from "@/components/collect/collect-provider";
import { isOpenAppPath, useAuth } from "@/components/auth/auth-provider";
import { StudentGateNotice } from "@/components/portal/student-gate";
import { useStudent } from "@/components/portal/student-session";
import { isStudentGatedPath } from "@/lib/student-schemas";
import { LanguageSwitcher } from "@/components/auth/language-select";
import { I18nProvider, useI18n, type AuthKey } from "@/lib/i18n/auth-i18n";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { HeaderBrandCompact, SidebarBrand } from "./brand";
import { SceneBanner } from "./scene-banner";
import { HeaderSearch } from "./header-search";
import { SidebarNav } from "./sidebar-nav";
import { NotificationBell } from "./notification-bell";
import { UserMenu } from "./user-menu";
import { COURSE_LABEL_JFT, COURSE_LABEL_JFT_JA, COURSE_LABEL_JLPT, COURSE_LABEL_JLPT_JA } from "@/lib/course-labels";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <AppShellInner>{children}</AppShellInner>
    </I18nProvider>
  );
}

/**
 * Shell MANABI Student Portal (MANABI_Student_Portal_Complete_Design_Kit, Des 2026):
 * - Sidebar putih 260px dari atas sampai bawah layar (MANABI_Sidebar_Refresh): lambang resmi | Manabi,
 *   seksi Learning/Academic/Tsunagu/Settings tanpa ikon, Manabi Studio dan Assessment bisa dilipat (lib/navigation.ts).
 * - Header 64px di kanan sidebar: tagline, kolom Search, Notification, bahasa (globe), akun atau Masuk/Daftar.
 *   Tema terang/gelap ada di menu akun.
 * - Banner pemandangan (SceneBanner: gedung sekolah + momiji) menyambung tepat di bawah header.
 */
function AppShellInner({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <CollectProvider>
      <div className="manabi-app flex min-h-svh">
        {/* Sidebar putih penuh dari atas sampai bawah layar (MANABI_Sidebar_Refresh): lambang resmi, menu tanpa ikon */}
        <aside className="manabi-sidebar manabi-sidebar-rail mnb-sb isolate hidden shrink-0 flex-col overflow-x-hidden overflow-y-auto lg:flex">
          <SidebarBrand />
          <Suspense fallback={null}>
            <SidebarNav />
          </Suspense>
        </aside>

        <div className="manabi-column flex min-w-0 flex-1 flex-col">
          <header className="manabi-header sticky top-0 z-30" data-testid="app-header">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="manabi-topbar-menu shrink-0 lg:hidden" aria-label={t("nav.openNav")}>
                  <Menu className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="manabi-sidebar manabi-sidebar-drawer mnb-sb w-[var(--sb-width)] gap-0 overflow-y-auto p-0">
                <SheetHeader className="sr-only">
                  <SheetTitle>{t("nav.navTitle")}</SheetTitle>
                  <SheetDescription>{t("nav.navDesc")}</SheetDescription>
                </SheetHeader>
                <SidebarBrand />
                {/* Di HP pemilih bahasa pindah ke sini agar header tetap ramping */}
                <div className="manabi-drawer-controls sm:hidden">
                  <LanguageSwitcher variant="globe" />
                </div>
                <Suspense fallback={null}>
                  <SidebarNav onNavigate={() => setOpen(false)} />
                </Suspense>
                    </SheetContent>
            </Sheet>

            <HeaderBrandCompact />
            <HeaderSearch />

            <div className="manabi-header-actions">
              {status === "authenticated" && (
                <Suspense fallback={null}>
                  <NotificationBell />
                </Suspense>
              )}
              <div className="manabi-header-lang">
                <LanguageSwitcher variant="globe" />
              </div>
              {status === "authenticated" ? (
                <UserMenu />
              ) : status === "anonymous" ? (
                <Suspense fallback={null}>
                  <HeaderLogin />
                </Suspense>
              ) : null}
            </div>
          </header>

          <Suspense fallback={null}>
            <PortalBanner />
          </Suspense>

          <main className="manabi-main min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <Suspense fallback={<Loading />}>
              <MainContent>{children}</MainContent>
            </Suspense>
          </main>
        </div>
      </div>
    </CollectProvider>
  );
}

function Loading() {
  const { t } = useI18n();
  return (
    <div className="text-muted-foreground flex h-64 items-center justify-center gap-2 text-sm">
      <Spinner /> {t("nav.loadingSession")}
    </div>
  );
}

/**
 * Banner di bawah header. Student Portal, Course dan halaman utama kelas memakai template banner TETAP
 * (SceneBanner, docs/47) = judul di kiri + setengah kanan gedung sekolah dengan momiji.
 * Halaman lain tidak memakai banner.
 */
/**
 * Banner template untuk halaman modul (user 2026-12-20: "semua halaman harus diubah"). Halaman pertama tiap modul
 * memakai judul di banner; halaman kerja (sesi ujian, detail, studio) tidak memakai banner supaya ruang kerja lega.
 */
type ModuleBanner = { path: string; exact?: boolean; eyebrow: string; title: AuthKey; titleJa?: string; titleJaKey?: AuthKey; subtitle?: AuthKey };
const MODULE_BANNERS: ModuleBanner[] = [
  { path: "/library/vocabulary", exact: true, eyebrow: "MANABI STUDIO", title: "hero.kotoba.title", titleJaKey: "hero.kotoba.sub", subtitle: "hero.kotoba.desc" },
  { path: "/kanji", exact: true, eyebrow: "MANABI STUDIO", title: "kanjiEco.bannerTitle", titleJa: "漢字", subtitle: "kanjiEco.bannerSub" },
  { path: "/library/kanji", exact: true, eyebrow: "MANABI STUDIO", title: "hero.kanji.title", titleJaKey: "hero.kanji.sub", subtitle: "hero.kanji.desc" },
  { path: "/grammar", exact: true, eyebrow: "MANABI STUDIO", title: "grammarEco.bannerTitle", titleJa: "文法", subtitle: "grammarEco.bannerSub" },
  { path: "/grammar/library", exact: true, eyebrow: "MANABI STUDIO", title: "hero.grammar.title", titleJaKey: "hero.grammar.sub", subtitle: "hero.grammar.desc" },
  { path: "/practice/reading", exact: true, eyebrow: "MANABI STUDIO", title: "dokkai.bannerTitle", titleJa: "読解", subtitle: "dokkai.bannerSub" },
  { path: "/practice", exact: true, eyebrow: "MANABI STUDIO", title: "practice.title", titleJaKey: "practice.titleJa", subtitle: "lc.subtitle" },
  { path: "/cards", exact: true, eyebrow: "MANABI STUDIO", title: "hero.cards.title", titleJaKey: "hero.cards.sub", subtitle: "hero.cards.desc" },
  { path: "/practice/choukai", exact: true, eyebrow: "MANABI STUDIO", title: "nav.item.choukai", titleJa: "聴解", subtitle: "choukaiEco.bannerSub" },
  { path: "/practice/choukai/learning", exact: true, eyebrow: "MANABI STUDIO", title: "choukaiEco.learnTitle", titleJa: "聴解", subtitle: "ckl.bannerSub" },
  { path: "/exam", exact: true, eyebrow: "ASSESSMENT", title: "practice.examTitle", titleJaKey: "practice.examTitleJa", subtitle: "practice.examSubtitle" },
  { path: "/mock-exam", exact: true, eyebrow: "ASSESSMENT", title: "mock.title", titleJaKey: "mock.titleJa", subtitle: "mock.subtitle" },
  { path: "/planner", exact: true, eyebrow: "ACADEMIC", title: "planner.title", titleJaKey: "planner.titleJa", subtitle: "planner.subtitle" },
  { path: "/analytics", exact: true, eyebrow: "ACADEMIC", title: "analytics.title", titleJaKey: "analytics.titleJa", subtitle: "analytics.subtitle" },
  { path: "/tutor", exact: true, eyebrow: "TSUNAGU", title: "tutor.title", titleJaKey: "tutor.titleJa", subtitle: "tutor.subtitle" },
  { path: "/resources/content-studio", exact: true, eyebrow: "ACADEMIC", title: "cs.title", subtitle: "cs2.heroSub" },
  { path: "/resources/question-bank", exact: true, eyebrow: "ACADEMIC", title: "qbw.title", titleJa: "問題バンク", subtitle: "qbw.sub" },
  { path: "/media", exact: true, eyebrow: "ACADEMIC", title: "mla.title", titleJa: "メディアライブラリ", subtitle: "mla.sub" },
  { path: "/import", exact: true, eyebrow: "ACADEMIC", title: "imp.title", titleJaKey: "imp.titleJa", subtitle: "imp.subtitle" },
  { path: "/grammar/import", exact: true, eyebrow: "ACADEMIC", title: "imp.title", titleJaKey: "imp.titleJa", subtitle: "imp.subtitle" },
  { path: "/resources/content-studio/files", exact: true, eyebrow: "ACADEMIC", title: "hero.media.title", titleJaKey: "hero.media.sub", subtitle: "hero.media.desc" },
];

function PortalBanner() {
  const { t } = useI18n();
  const pathname = usePathname();
  const alt = t("course.sceneAlt");
  if (pathname === "/course")
    return <SceneBanner alt={alt} eyebrow={t("course.eyebrow")} title={t("course.title")} subtitle={t("course.subtitle")} />;
  if (pathname === "/course/introduce-to-japanese")
    return (
      <SceneBanner
        alt={alt}
        eyebrow={t("course.eyebrow")}
        title="Introduce to Japanese"
        subtitle={`日本語入門 · ${t("intro.heroTagline")}`}
        note={t("intro.heroNote")}
      />
    );
  if (pathname === "/course/jft")
    return <SceneBanner alt={alt} eyebrow="JFT CLASS" title={COURSE_LABEL_JFT} titleJa={COURSE_LABEL_JFT_JA} subtitle={t("jft.heroDesc")} />;
  if (pathname === "/course/jlpt")
    return <SceneBanner alt={alt} eyebrow="JLPT LEARNING HUB" title={COURSE_LABEL_JLPT} titleJa={COURSE_LABEL_JLPT_JA} subtitle={t("jlptHub.subtitle")} />;
  if (pathname === "/student-portal")
    return <SceneBanner alt={alt} eyebrow="MANABI" title={t("portal.pageTitle")} titleJa="学生ポータル" subtitle={t("portal.bannerSubtitle")} />;
  const page = MODULE_BANNERS.find((b) => (b.exact ? pathname === b.path : pathname === b.path || pathname.startsWith(`${b.path}/`)));
  if (!page) return null;
  return (
    <SceneBanner
      alt={alt}
      eyebrow={page.eyebrow}
      title={t(page.title)}
      titleJa={page.titleJa ?? (page.titleJaKey ? t(page.titleJaKey) : undefined)}
      subtitle={page.subtitle ? t(page.subtitle) : undefined}
    />
  );
}

function HeaderLogin() {
  const { t } = useI18n();
  const pathname = usePathname();
  return (
    <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="manabi-login-pill" data-testid="header-login">
      <UserRound className="size-4" aria-hidden />
      <span>{t("nav.loginRegister")}</span>
    </Link>
  );
}

/** Isi halaman sesuai status sesi. Tamu hanya boleh di halaman terbuka (Student Portal); selain itu ke /login. */
function MainContent({ children }: { children: ReactNode }) {
  const { status, error, reload } = useAuth();
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const openPath = isOpenAppPath(pathname);
  const student = useStudent();

  useEffect(() => {
    if (status === "anonymous" && !openPath) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, openPath, pathname, router]);

  if (status === "loading") return <Loading />;
  if (status === "error")
    return (
      <div className="mx-auto mt-16 max-w-md text-center">
        <p className="font-medium">{t("nav.sessionError")}</p>
        <p className="text-muted-foreground mt-1 text-sm">{error}</p>
        <Button className="mt-4" variant="outline" onClick={() => void reload()}>
          {t("nav.retry")}
        </Button>
      </div>
    );
  if (status === "authenticated" && isStudentGatedPath(pathname)) {
    if (student.loading) return <Loading />;
    if (!student.access) return <StudentGateNotice />;
  }
  if (status === "authenticated" || openPath) return <div className="mnb-page-enter mx-auto w-full max-w-7xl">{children}</div>;
  return <Loading />;
}
