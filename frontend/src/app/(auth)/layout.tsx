import { AuthPage } from "@/components/auth/auth-page";
import { AuthI18nProvider } from "@/lib/i18n/auth-i18n";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthI18nProvider>
      <AuthPage>{children}</AuthPage>
    </AuthI18nProvider>
  );
}
