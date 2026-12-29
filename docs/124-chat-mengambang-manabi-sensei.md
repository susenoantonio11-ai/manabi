# 124. Chat mengambang マナビ先生

Permintaan user 2026-12-25 20:21 WIB: tombol chat Manabi Sensei di pojok kanan bawah, supaya orang yang baru pertama kali membuka situs langsung menemukan tempat bertanya. Tampil juga di ponsel (20:21 WIB).

## Tampilan (`components/tutor/sensei-float.tsx`, teks di `sensei-float-text.ts`)
- Tombol bulat berfoto Sensei (`MANABI_SENSEI`) dengan tanda chat. Sapaan "Ada yang ingin ditanyakan?" muncul sekali per perangkat.
- Panel terbuka hanya setelah tombol ditekan. Di ponsel panel naik dari bawah selebar layar.
- Dipasang di beranda, `AppShell`, dan halaman masuk serta daftar.
- Tidak tampil di halaman kelas (sudah punya alat Chat), AI Tutor, ujian, latihan, dan alat admin. Daftarnya `HIDDEN`. Halaman kelas atau ujian baru wajib ditambahkan ke sana.

## Jawaban (`app/ai/site_guide.py`, `services/site_guide.py`)
- `GET /site/sensei` dan `POST /site/sensei/messages` terbuka untuk tamu. Jawabannya mengikuti bahasa situs (docs/122).
- Fakta tentang MANABI hanya dari `FACTS`, harga hanya dari `program_packages`. Yang tidak tertulis dijawab belum ada informasinya. Alur atau fitur situs berubah = ubah juga `FACTS`.
- AI memilih kunci halaman, alamatnya dari daftar tetap di situs. Kunci yang tidak dikenal dibuang.
- Percakapan tidak disimpan di server, hanya di tab browser (`sessionStorage`).

## Batas pemakaian
- Tamu tidak memakai AI lagi, dijawab dari jawaban siap pakai (docs/201). Akun yang masuk memakai batas AI per akun.
- 30 pertanyaan per menit per alamat IP.
- Alamat IP ikut dicatat di audit log pemakaian, tanpa isi pertanyaan.

Tes: `backend/tests/test_site_guide.py`, `e2e/sensei-float.mjs` (backend dengan `AI_PROVIDER=mock`).
