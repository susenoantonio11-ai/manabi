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
import { useClassView } from "@/components/class/class-dashboard";
import { SceneBanner } from "./scene-banner";
import { UpdateNotice } from "./update-notice";
import { SenseiFloat } from "@/components/tutor/sensei-float";
import { HomeFooter } from "@/components/landing/home-footer";
import { LandingNav } from "@/components/landing/landing-nav";
import { LandingAccountProvider } from "@/components/landing/landing-account";
import "@/components/landing/landing.css";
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
            <SenseiFloat />
          </Suspense>
        </div>
      </LandingAccountProvider>
    </CollectProvider>
  );
}

const CLASS_PATHS = /^\/(course\/introduce-to-japanese\/class|course\/lesson|course\/jft\/[a-z]+|kanji\/learn|vocabulary\/learn|grammar\/learn|practice\/reading\/class|practice\/choukai\/learning\/class)$/;

/** Halaman yang sudah mengikuti identitas beranda memakai bagian bawah yang sama (docs/109). */
function PageFooter() {
  const pathname = usePathname();
  const { view } = useClassView();
  // Halaman depan Smart Classroom ikut memakainya, ruang belajarnya tidak (docs/121)
  if (CLASS_PATHS.test(pathname)) return view === "dashboard" ? <HomeFooter /> : null;
  return ["/course/jlpt", "/course/jft", "/kanji", "/grammar", "/vocabulary", "/practice/reading", "/practice/choukai", "/course/introduce-to-japanese", "/exam"].includes(pathname) ? <HomeFooter /> : null;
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
 * Banner di bawah header. Halaman utama kelas memakai template banner TETAP
 * (SceneBanner, docs/47) = judul di kiri + setengah kanan gedung sekolah dengan momiji.
 * Halaman lain tidak memakai banner.
 */
/**
 * Banner template untuk halaman modul (user 2026-12-20: "semua halaman harus diubah"). Halaman pertama tiap modul
 * memakai judul di banner; halaman kerja (sesi ujian, detail, studio) tidak memakai banner supaya ruang kerja lega.
 */
type ModuleBanner = { path: string; exact?: boolean; eyebrow: string; title: AuthKey; titleJa?: string; titleJaKey?: AuthKey; subtitle?: AuthKey };
const MODULE_BANNERS: ModuleBanner[] = [
  { path: "/cards", exact: true, eyebrow: "MANABI STUDIO", title: "hero.cards.title", titleJaKey: "hero.cards.sub", subtitle: "hero.cards.desc" },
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
  // /course/jlpt, /course/jft, /kanji, /grammar, dan /vocabulary punya judul sendiri (docs/109, docs/110, docs/112 sampai docs/114), halaman levelnya memakai judul polos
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
