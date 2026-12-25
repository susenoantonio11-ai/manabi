"use client";

import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { CollectProvider } from "@/components/collect/collect-provider";
import { isOpenAppPath, useAuth } from "@/components/auth/auth-provider";
import { StudentGateNotice } from "@/components/portal/student-gate";
import { useStudent } from "@/components/portal/student-session";
import { isStudentGatedPath } from "@/lib/student-schemas";
import { I18nProvider, useI18n, type AuthKey } from "@/lib/i18n/auth-i18n";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { SceneBanner } from "./scene-banner";
import { UpdateNotice } from "./update-notice";
import { HomeFooter } from "@/components/landing/home-footer";
import { LandingNav } from "@/components/landing/landing-nav";
import { LandingAccountProvider } from "@/components/landing/landing-account";
import "@/components/landing/landing.css";
import { COURSE_LABEL_JFT, COURSE_LABEL_JFT_JA } from "@/lib/course-labels";
import { parseJlptLevel } from "@/lib/jlpt-landing";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <AppShellInner>{children}</AppShellInner>
    </I18nProvider>
  );
}

/**
 * Shell aplikasi MANABI (user 2026-12-21): TANPA sidebar supaya halaman kelas lebih luas. Header atas = header landing
 * page (LandingNav: lambang, Beranda, Program, Simulasi Ujian, Fitur, Tsunagu, pencarian, bahasa, My Learning, Analitik,
 * Keranjang, menu profil) dan tampil di SEMUA halaman. Semua menu lama sidebar tetap terjangkau lewat header
 * (Program/Fitur) atau menu profil (Pengaturan; Content Studio dan Question Bank untuk admin).
 * Banner pemandangan sekolah (SceneBanner) hanya di halaman hub dua jalur (Kanji, Grammar, Choukai, Reading);
 * halaman lain memakai judul polos tanpa gambar.
 */
function AppShellInner({ children }: { children: ReactNode }) {
  return (
    <CollectProvider>
      <LandingAccountProvider>
        <div className="manabi-app manabi-app-top flex min-h-svh flex-col">
          <div className="lp lp-chrome" data-testid="app-header">
            {/* usePathname di header: perlu Suspense agar halaman tetap bisa di-prerender */}
            <Suspense fallback={<div className="lp-header" style={{ minHeight: "5rem" }} />}>
              <LandingNav />
            </Suspense>
          </div>

          <Suspense fallback={null}>
            <PortalBanner />
          </Suspense>

          <main className="manabi-main min-w-0 flex-1">
            <Suspense fallback={<Loading />}>
              <MainContent>{children}</MainContent>
            </Suspense>
          </main>
          <Suspense fallback={null}>
            <PageFooter />
            <UpdateNotice />
          </Suspense>
        </div>
      </LandingAccountProvider>
    </CollectProvider>
  );
}

/** Halaman yang sudah mengikuti identitas beranda memakai bagian bawah yang sama (docs/109). */
function PageFooter() {
  return usePathname() === "/course/jlpt" ? <HomeFooter /> : null;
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
  { path: "/grammar", exact: true, eyebrow: "MANABI STUDIO", title: "grammarEco.bannerTitle", titleJa: "文法", subtitle: "grammarEco.bannerSub" },
  { path: "/practice/reading", exact: true, eyebrow: "MANABI STUDIO", title: "dokkai.bannerTitle", titleJa: "読解", subtitle: "dokkai.bannerSub" },
  { path: "/cards", exact: true, eyebrow: "MANABI STUDIO", title: "hero.cards.title", titleJaKey: "hero.cards.sub", subtitle: "hero.cards.desc" },
  { path: "/practice/choukai", exact: true, eyebrow: "MANABI STUDIO", title: "nav.item.choukai", titleJa: "聴解", subtitle: "choukaiEco.bannerSub" },
  { path: "/practice/choukai/learning", exact: true, eyebrow: "MANABI STUDIO", title: "choukaiEco.learnTitle", titleJa: "聴解", subtitle: "ckl.bannerSub" },
  { path: "/planner", exact: true, eyebrow: "ACADEMIC", title: "planner.title", titleJaKey: "planner.titleJa", subtitle: "planner.subtitle" },
  { path: "/analytics", exact: true, eyebrow: "ACADEMIC", title: "analytics.title", titleJaKey: "analytics.titleJa", subtitle: "analytics.subtitle" },
  { path: "/tutor", exact: true, eyebrow: "TSUNAGU", title: "tutor.title", titleJaKey: "tutor.titleJa", subtitle: "tutor.subtitle" },
  { path: "/resources/content-studio", exact: true, eyebrow: "ACADEMIC", title: "cs.title", subtitle: "cs2.heroSub" },
  { path: "/resources/question-bank", exact: true, eyebrow: "ACADEMIC", title: "qbw.title", titleJa: "問題バンク", subtitle: "qbw.sub" },
  { path: "/resources/page-videos", exact: true, eyebrow: "ACADEMIC", title: "pageVideos.title", titleJa: "動画管理", subtitle: "pageVideos.sub" },
  { path: "/media", exact: true, eyebrow: "ACADEMIC", title: "mla.title", titleJa: "メディアライブラリ", subtitle: "mla.sub" },
  { path: "/import", exact: true, eyebrow: "ACADEMIC", title: "imp.title", titleJaKey: "imp.titleJa", subtitle: "imp.subtitle" },
  { path: "/grammar/import", exact: true, eyebrow: "ACADEMIC", title: "imp.title", titleJaKey: "imp.titleJa", subtitle: "imp.subtitle" },
  { path: "/resources/content-studio/files", exact: true, eyebrow: "ACADEMIC", title: "hero.media.title", titleJaKey: "hero.media.sub", subtitle: "hero.media.desc" },
];

/**
 * Gambar sekolah DIHAPUS dari semua halaman (user 2026-12-21 21:56 WIB: hasil potongan buruk).
 * Semua banner memakai judul polos. Set ini sengaja kosong.
 */
const SCENERY_PATHS = new Set<string>();

function PortalBanner() {
  const { t } = useI18n();
  const pathname = usePathname();
  const alt = t("course.sceneAlt");
  const plain = !SCENERY_PATHS.has(pathname);
  if (pathname === "/course")
    return <SceneBanner plain={plain} alt={alt} eyebrow={t("course.eyebrow")} title={t("course.title")} subtitle={t("course.subtitle")} />;
  if (pathname === "/course/jft")
    return <SceneBanner plain={plain} alt={alt} eyebrow="JFT CLASS" title={COURSE_LABEL_JFT} titleJa={COURSE_LABEL_JFT_JA} subtitle={t("jft.heroDesc")} />;
  // /course/jlpt punya judul sendiri di hero (docs/105), halaman levelnya memakai judul polos
  const jlptLevel = pathname.startsWith("/course/jlpt/") ? parseJlptLevel(pathname.slice("/course/jlpt/".length)) : null;
  if (jlptLevel)
    return (
      <SceneBanner plain={plain} alt={alt} eyebrow="JLPT LEARNING HUB" title={t("jlptLanding.levelTitle", { level: `N${jlptLevel}` })} subtitle={t(`jlptLanding.lv${jlptLevel}.desc` as AuthKey)} />
    );
  const page = MODULE_BANNERS.find((b) => (b.exact ? pathname === b.path : pathname === b.path || pathname.startsWith(`${b.path}/`)));
  if (!page) return null;
  return (
    <SceneBanner
      plain={plain}
      alt={alt}
      eyebrow={page.eyebrow}
      title={t(page.title)}
      titleJa={page.titleJa ?? (page.titleJaKey ? t(page.titleJaKey) : undefined)}
      subtitle={page.subtitle ? t(page.subtitle) : undefined}
    />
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
  if (status === "authenticated" || openPath) return <div className="mnb-page-enter w-full">{children}</div>;
  return <Loading />;
}
