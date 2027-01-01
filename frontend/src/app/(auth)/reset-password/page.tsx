import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = { title: "Kata sandi baru", robots: { index: false } };

export default function Page() {
  return <ResetPasswordForm />;
}
