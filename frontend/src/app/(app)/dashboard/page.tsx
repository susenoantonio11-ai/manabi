import { redirect } from "next/navigation";

/**
 * Dashboard sementara dikosongkan (permintaan antonio, 20 Des 2026): menu Dashboard langsung membuka
 * Learning > Student Portal. Tampilan Dashboard Momiji (components/dashboard/dashboard-view.tsx) tetap
 * disimpan untuk dipakai lagi nanti.
 */
export default function DashboardPage() {
  redirect("/student-portal");
}
