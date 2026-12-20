# 44. Halaman Introduce to Japanese dan standar kelas

Sumber desain: `docs/design/introduce-to-japanese/` (salinan handoff MANABI_Introduce_to_Japanese_Handoff).

## Alur
- `/course` → tombol panah kartu **Introduce to Japanese** → `/course/introduce-to-japanese`.
- Banner kampus musim dingin (aset yang sudah disetujui, dengan monumen 学び日本語学校) memakai `PortalBanner` di `app-shell.tsx`.
- Pertemuan dan tab aktif ada di URL (`?lesson=h3&tab=practice`), jadi Back dan reload tetap di posisi yang sama.

## Komponen
- `components/class/class-shell.tsx`: shell kelas yang dipakai ulang (Back, breadcrumb, judul, progres, Roadmap Kelas hide/unhide yang disimpan di localStorage, tab, alat Peserta/Chat/Materi/Tugas dalam drawer, Tambah Materi khusus admin).
- `components/course/introduce-japanese.tsx`: isi kelas Hiragana.
- `lib/intro-curriculum.ts`: Modul 02 Hiragana, 12 pertemuan (あ–こ sampai yōon), romaji Hepburn, contoh kata dengan arti Indonesia/Inggris. Modul 01, 03, 04, 05 tampil "Segera" sampai materinya disusun.

## Data dan keterbatasan
- Urutan goresan: pemutar `StrokeOrder` milik Kanji Library (putar/jeda, ulang, langkah, kecepatan, latihan menulis). Data kana (173 file hiragana, katakana, ー) dibuat dari rilis KanjiVG r20260714 yang sama dengan Kanji Library (sha256 b5df6cd2…), path tidak diubah. Ini animasi goresan dari data vektor, bukan file video MP4. MANABI belum punya video MP4 urutan goresan.
- Progres (selesai, perlu review, bookmark) disimpan di perangkat per akun (localStorage), belum di server.
- Peserta: belum ada tabel pendaftaran kelas, jadi hanya akun sendiri yang tampil.
- Chat: membuka マナビ先生 (`/tutor`) dengan ikon resmi Manabi Sensei memegang buku (`MANABI_SENSEI` di `frontend/src/lib/brand-assets.ts`, file `public/brand/manabi-sensei-holding-book*.webp`).
- Materi: katalog Learning Materials level N5 (`GET /learning-materials/catalog?level=5`).
- Tugas: belum ada fitur tugas, tampil keadaan kosong.
- Tambah Materi: hanya admin (peran yang ada di MANABI: learner/admin; Teacher/Official belum ada). Mengarah ke Content Studio yang backend-nya sudah khusus admin.

## Aturan teks hitam (semua halaman)
- Token `--manabi-ink` (#111111, terang di mode gelap).
- 47 deklarasi `color:` merah di globals.css diganti otomatis (ikon, logo, dan wordmark dikecualikan).
- Utilitas `text-primary`, `text-destructive`, `text-red-*`, `text-rose-*`, `text-[#merah]`, `text-[var(--token-merah)]`, dan toast error ikut hitam.
- Diuji dengan Playwright: tidak ada teks merah di 21 halaman (selain wordmark logo).

## Uji
`e2e/introduce-japanese.mjs`.
