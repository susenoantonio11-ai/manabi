import { IdCard, Layers, UserRoundPlus } from "lucide-react";
import { AuthSteps, AuthTopbar } from "@/components/auth/auth-chrome";
import { SenseiFloat } from "@/components/tutor/sensei-float";
import { AuthI18nProvider } from "@/lib/i18n/auth-i18n";

/**
 * Login Siswa / Daftar Siswa Baru (paket Program Selection 2026-12-21, gambar acuan antonio
 * "Clean Student Login and Registration Panel"). Halaman login lama (panorama musim dingin 70/30)
 * dihapus seluruhnya. Latar putih bersih, tiga langkah di kiri, kartu tab di kanan; di HP kartu
 * tampil dulu lalu langkah di bawahnya. Semua teks hitam, merah hanya aksen non-teks.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthI18nProvider>
      <div className="enr-auth" data-testid="auth-shell">
        <AuthTopbar />
        <main className="enr-auth-main">
          <AuthSteps icons={[<UserRoundPlus key="a" />, <Layers key="b" />, <IdCard key="c" />]} />
          <div className="enr-auth-card-wrap">{children}</div>
        </main>
        <SenseiFloat />
      </div>
    </AuthI18nProvider>
  );
}
