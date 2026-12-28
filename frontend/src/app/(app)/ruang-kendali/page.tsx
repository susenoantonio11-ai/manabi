import type { Metadata } from "next";
import { AdminGate } from "@/components/auth/admin-gate";
import { ControlRoom } from "@/components/control-room/control-room";

export const metadata: Metadata = { title: "Ruang kendali" };

// Hanya akun official (admin). Backend /admin/control-room juga menolak selain admin (403).
export default function Page() {
  return (
    <AdminGate>
      <ControlRoom />
    </AdminGate>
  );
}
