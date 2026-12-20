import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminGate } from "@/components/auth/admin-gate";
import { AddMaterial } from "@/components/class/add-material";

export const metadata: Metadata = { title: "Add Material" };

/** Add Material universal untuk semua kelas (docs/50). Hanya admin (Teacher/Official); backend menolak learner (403). */
export default function Page() {
  return (
    <AdminGate>
      <Suspense>
        <AddMaterial />
      </Suspense>
    </AdminGate>
  );
}
