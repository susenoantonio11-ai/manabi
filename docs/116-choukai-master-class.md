# Choukai Master Class (/practice/choukai)

Disetujui user 2026-12-25 13:48 WIB ("setuju dengan design ini, saya minta audionya bisa di play, kerjakan"), termasuk namanya.
Konsepnya sama dengan Kanji (docs/112), Grammar (docs/113), Vocabulary (docs/114), dan Reading Master Class (docs/115).
Menggantikan halaman utama Choukai dan Choukai Practice (docs/53). Label menu tetap "Choukai".

## Halaman /practice/choukai

1. Panel masuk Smart Classroom, satu-satunya papan hijau, berisi empat kata yang bisa didengar.
2. Satu gedung lima suara: lantai N5 sampai N1, dengar dulu, jawab, baru buka teksnya.
3. Bentuk tulis dan bentuk ucap (〜てしまう menjadi 〜ちゃう, dan empat lainnya), keduanya bisa didengar.
4. Belajar dan latihan di satu kelas, contohnya percakapan telepon N4 dengan empat jam. Soal contoh selalu ditandai contoh.
5. Dengar tiga kali: catatan siswa dan kalimat yang belum tertangkap. Belum ada catatan = contoh yang ditandai.
6. Hitungan jam mendengar dalam 90 hari, diteruskan ke Study Planner.

Kode: `components/choukai/choukai-master-*.tsx`, `choukai-building.tsx`, `choukai-exercises.tsx`, teks tiga bahasa di
`choukai-master-text.ts`.

## Suara

84 berkas mp3 di `frontend/public/choukai/`, dibuat dengan VOICEVOX (玄野武宏 dan 冥鳴ひまり) dari naskah yang ditulis MANABI. Daftar
panjang dan bentuk gelombangnya di `choukai-sound.json`. Pemutarnya satu, `useVoicePlayer` (`choukai-play.tsx`): satu suara pada
satu waktu, bisa diperlambat, dan menampilkan pesan bila gagal. Kreditnya ditulis di `/sources#suara`, halaman cukup
menampilkan tautannya lewat `VoiceSources` (user 14:48 WIB). Opsi jawaban selalu bahasa Jepang di semua bahasa situs.
Guru sebaiknya meninjau naskah percakapannya.

## Sumber & Lisensi (user 2026-12-25 13:49 dan 13:51 WIB)

`/sources#suara` memuat VOICEVOX beserta pemilik suaranya, Supertonic 3 (Open RAIL-M, batasan Attachment A ikut berlaku untuk
pengguna), dan FluidR3 GM (MIT). Layanan berbayar seperti HeyGen tidak didaftarkan, cukup keterangan bahwa video dan suara
Sensei dibuat dengan bantuan AI. Suara baru wajib ditambahkan di `source-list.tsx`. Audio ujian resmi yang diunggah admin TIDAK
tercakup lisensi di halaman itu dan butuh izin pemiliknya.

## Kelas /practice/choukai/learning/class

- Percakapan MANABI (`?talk=`) berdampingan dengan paket listening yang sudah dipublikasikan (`?material=`).
- Papan Percakapan Interaktif (`choukai-live-board.tsx`): 聞く (tiga kali), 答える, 読む, まねる. Catatannya tersimpan di perangkat
  per akun (`choukai-log.ts`), bukan di server.
- Tab Latihan (`choukai-drills.tsx`, `?drill=`): Paket ini, Soal JLPT dan JFT (`exam`, `em`, `eq`, kosong = status jujur, naskah
  baru tampil setelah menjawab), Jawab cepat, Dikte angka, dan Flashcard yang didengar dulu.
- Choukai Learning, paket JLPT, Learning Mode, Exam Mode, dan penulisan di Content Studio tidak berubah.

`/practice/choukai/practice` dialihkan ke tab Latihan, tautan soalnya lewat `choukaiExamHref()`.

## Tes

`e2e/choukai-master.mjs`: suara diperiksa benar-benar berjalan, gedung, tiga kali mendengar, latihan, soal ujian, sumber suara,
copyright, tiga bahasa, 1440 dan 390. Paket dan daftar materi di `choukai-ecosystem.mjs` dan `choukai-learning.mjs`.
