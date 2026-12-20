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
import { I18nProvider, useI18n } from "@/lib/i18n/auth-i18n";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { HeaderBrandCompact, HeaderTagline, SidebarBrand } from "./brand";
import { HeaderSearch } from "./header-search";
import { MomijiLineArt } from "./momiji-line-art";
import { SidebarNav } from "./sidebar-nav";
import { NotificationBell } from "./notification-bell";
import { UserMenu } from "./user-menu";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <AppShellInner>{children}</AppShellInner>
    </I18nProvider>
  );
}

/**
 * Shell MANABI Student Portal (MANABI_Student_Portal_Complete_Design_Kit, Des 2026):
 * - Sidebar 224px dari atas sampai bawah layar: blok merah lambang + MANABI, menu bertingkat (lib/navigation.ts).
 * - Header 64px di kanan sidebar: tagline, kolom Search, Notification, bahasa (globe), akun atau Masuk/Daftar.
 *   Tema terang/gelap ada di menu akun.
 * - Di Student Portal, panorama kampus musim dingin (Momiji kiri, Sakura kanan) menyambung tepat di bawah header.
 */
function AppShellInner({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <CollectProvider>
      <div className="manabi-app flex min-h-svh">
        {/* Sidebar penuh dari atas sampai bawah layar: blok merah lambang, menu bertingkat, ornamen */}
        <aside className="manabi-sidebar manabi-sidebar-rail isolate hidden shrink-0 flex-col overflow-x-hidden overflow-y-auto lg:flex">
          <SidebarBrand />
          <Suspense fallback={null}>
            <SidebarNav />
          </Suspense>
          <MomijiLineArt className="manabi-sidebar-ornament" />
        </aside>

        <div className="manabi-column flex min-w-0 flex-1 flex-col">
          <header className="manabi-header sticky top-0 z-30" data-testid="app-header">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="manabi-topbar-menu shrink-0 lg:hidden" aria-label={t("nav.openNav")}>
                  <Menu className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="manabi-sidebar manabi-sidebar-drawer w-[var(--sb-width)] gap-0 overflow-y-auto p-0">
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
                <MomijiLineArt className="manabi-sidebar-ornament" />
              </SheetContent>
            </Sheet>

            <HeaderBrandCompact />
            <HeaderTagline />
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
 * Panorama kampus Momiji di bawah header: di Student Portal, dan di Course dengan judul halaman
 * di sisi kiri (MANABI_Course_Redesign_Kit). Halaman lain tidak memakai banner.
 */
function PortalBanner() {
  const { t } = useI18n();
  const pathname = usePathname();
  if (pathname === "/course")
    return (
      <div className="manabi-campus-banner manabi-campus-banner--course" data-testid="campus-banner">
        <span className="sr-only">{t("course.bannerAlt")}</span>
        <div className="manabi-course-hero">
          <p className="manabi-course-hero__eyebrow">{t("course.eyebrow")}</p>
          <h1>{t("course.title")}</h1>
          <p className="manabi-course-hero__subtitle">{t("course.subtitle")}</p>
        </div>
      </div>
    );
  if (pathname === "/course/introduce-to-japanese")
    return (
      <div className="manabi-campus-banner manabi-campus-banner--course manabi-campus-banner--class" data-testid="campus-banner">
        <span className="sr-only">{t("course.bannerAlt")}</span>
        <div className="manabi-course-hero">
          <p className="manabi-course-hero__eyebrow">{t("course.eyebrow")}</p>
          <h1>Introduce to Japanese</h1>
          <p className="manabi-course-hero__subtitle" lang="ja">
            日本語入門 · {t("intro.heroTagline")}
          </p>
          <p className="manabi-course-hero__note">{t("intro.heroNote")}</p>
        </div>
      </div>
    );
  if (pathname !== "/student-portal") return null;
  return <div className="manabi-campus-banner" role="img" aria-label={t("portal.bannerAlt")} data-testid="campus-banner" />;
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
  if (status === "authenticated" || openPath) return <div className="mx-auto w-full max-w-7xl">{children}</div>;
  return <Loading />;
}
