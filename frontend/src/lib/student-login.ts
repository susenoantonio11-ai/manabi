/**
 * Login ID Siswa (pengganti kartu login Student Portal lama, user 2026-12-21). Halaman /login menerima Student ID;
 * `student=1` membuat proxy tetap membuka /login walau akun sudah masuk lewat email, supaya akun itu bisa
 * menambahkan sesi siswa. Setelah berhasil kembali ke `next` atau ke beranda "/".
 */
export function studentLoginHref(next?: string | null) {
  const qs = new URLSearchParams({ student: "1" });
  if (next && next.startsWith("/") && !next.startsWith("//") && next !== "/login") qs.set("next", next);
  return `/login?${qs.toString()}`;
}
