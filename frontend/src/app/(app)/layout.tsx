import { AuthProvider } from "@/components/auth/auth-provider";
import { AppShell } from "@/components/layout/app-shell";
import { StudentSessionProvider } from "@/components/portal/student-session";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthProvider>
      <StudentSessionProvider>
        <AppShell>{children}</AppShell>
      </StudentSessionProvider>
    </AuthProvider>
  );
}
