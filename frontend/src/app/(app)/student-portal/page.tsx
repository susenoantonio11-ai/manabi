import { redirect } from "next/navigation";

// Student Portal lama dihapus (user 2026-12-21): beranda "/" (landing page dengan header akun) menggantikannya.
// Login ID Siswa ada di /login?student=1. Proxy sudah mengalihkan, ini cadangan untuk link lama.
export default function StudentPortalPage() {
  redirect("/");
}
