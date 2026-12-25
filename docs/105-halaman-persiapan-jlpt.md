# Halaman Persiapan & Simulasi Ujian JLPT (docs/105)

> Tampilan `/course/jlpt` diganti docs/109 (2026-12-25). Yang masih berlaku dari sini: halaman level dan alamat lama `?level=`.

Permintaan user 2026-12-24 21:53 WIB: tampilan JLPT Hub (docs/46) dihapus dan diganti desain "JLPT Smart Exam Learning Dashboard" (kit `MANABI_JLPT_Learning_Hub_Kit`), margin kiri dan kanan tetap seperti format sekarang, videonya bisa diputar dan nanti diganti video sungguhan.

## Halaman
- `/course/jlpt` (`jlpt-learning-hub.tsx`): hero (judul, Masuk Smart Exam Room ke `/exam`, pemandangan dengan video demo), kartu level N5 sampai N1, enam fitur. Judul ada di hero, jadi halaman ini tidak memakai SceneBanner.
- `/course/jlpt/n5` sampai `/course/jlpt/n1` (`jlpt-level.tsx`): tujuan tombol Mulai Belajar, berisi enam modul level itu. Alamat lama `/course/jlpt?level=3` dialihkan ke `/course/jlpt/n3`.
- Lebar hanya dari container bersama (docs/63).

## Data
Jumlah materi, latihan, dan progres dari `GET /jlpt/overview`. Angka di gambar contoh (72, 320, 65%) tidak dipakai. API dan data lama tidak diubah.

| Tidak tampil lagi | Masih bisa dibuka di |
|---|---|
| Tanggal ujian dan target level | Pengaturan (`/settings`) dan Study Planner (`/planner`), pengingat tetap di lonceng |
| Riwayat pengerjaan, progres per kompetensi | Analytics (`/analytics`) |
| Modul per level | `/course/jlpt/n5` sampai `n1` |
| Hitung mundur, persentase kesiapan, rekomendasi | tidak ada halaman lain, datanya tetap ada di API |

## Yang berbeda dari gambar contoh
- Header dan lambang tetap yang resmi (aturan 14).
- Teks hitam (aturan 1). Warna level hanya di label, ikon, garis, dan batang progres. Putih hanya di atas pemandangan dan tombol merah.
- "Simulasi Ujian Resmi" ditulis "Simulasi Format JLPT" dengan keterangan bahwa ini latihan (aturan 46, juga diminta di kit).

## Gambar
Foto pihak ketiga tidak ditayangkan walau warnanya diubah, karena tetap karya turunan (disetujui user 2026-12-24 21:56 WIB). Pemandangan hero = gambar buatan AI dari user, dipakai utuh (user 2026-12-24 22:19 WIB). Lima gambar kartu = ilustrasi baru dengan tema yang sama, dibuat dari teks saja. Sumber dan lisensi: `frontend/public/course/jlpt/NOTICE.md`.

## Video demo
- Berkas `frontend/public/course/jlpt/demo.mp4`, alamatnya di `JLPT_DEMO_VIDEO` (`lib/jlpt-landing.ts`). Ini video bawaan. Akun official menggantinya lewat Kelola Video (docs/106). Rasio paling pas 1920 x 819, rasio lain tetap utuh dengan pemandangan kabur di sisinya.
- Isi sekarang rekaman layar asli Smart Exam Room tanpa suara, dibuat ulang lewat `e2e/record-exam-demo.mjs`. Soalnya contoh buatan MANABI.
- Video baru dimuat setelah tombol ditekan, diputar di area pemandangan yang sama, dan kembali ke pemandangan setelah selesai atau ditutup.

Tes: `e2e/jlpt-hub.mjs`.
