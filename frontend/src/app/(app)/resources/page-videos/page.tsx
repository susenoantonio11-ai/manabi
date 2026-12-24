import type { Metadata } from "next";
import { AdminGate } from "@/components/auth/admin-gate";
import { PageVideoManager } from "@/components/official/page-video-manager";

export const metadata: Metadata = { title: "Kelola Video" };

// Hanya akun official (admin). Backend /admin/site/videos juga menolak selain admin (403).
export default function Page() {
  return (
    <AdminGate>
      <PageVideoManager />
    </AdminGate>
  );
}
