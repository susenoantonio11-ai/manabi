# 118. Halaman daftar Course dihapus

Permintaan user (2026-12-25 15:44 WIB, tangkapan layar `/course`): "hapus halaman lama learning center." Data dan API tidak dihapus.

| Dulu | Sekarang |
|---|---|
| `/course`, `/practice`, `/practice/materials` | Dialihkan (307) ke daftar program di beranda, `/#program` |
| Menu Program > Course | Dihapus, isi menu lainnya tetap |
| Breadcrumb "Course" | "Program", menuju `/#program` (`PROGRAM_CRUMB`) |
| Menu profil > Belajar Saya | Program yang sedang aktif, atau `/program` bila belum ada |
| Kartu Intermediate Japanese dan Advance Japanese | Hanya nama lain untuk `/course/jlpt/n3` dan `/course/jlpt/n1`, dibuka dari kartu level di `/course/jlpt` |
| Kartu Introduce to Japanese | Menu Program > Introduce to Japanese |

Tetap ada: `/course/jlpt`, `/course/jft`, `/course/introduce-to-japanese`, `/course/lesson`, `/course/add-material`, dan semua halaman di bawahnya.

Uji: `e2e/removed-pages.mjs`.
