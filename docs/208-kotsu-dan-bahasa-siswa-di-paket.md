# 208. コツ dan bahasa siswa di paket simulasi

Diminta user 2026-12-30: コツ ikut tampil untuk soal paket, paket simulasi juga dipakai di Persiapan, dan terjemahan dibuat sekali di Tambah Materi
supaya kelas tidak memanggil AI lagi.

## Paket di ruang Persiapan

Tidak ada pilihan khusus dan tidak perlu: satu paket otomatis tampil dengan nama yang sama di Simulasi, Persiapan ("Atur lebih rinci", "Pilih paket"),
dan Ujian kelas (`exam_setup.packages`). Halaman tinjau paket (docs/207) sekarang menuliskannya dan memberi tautan ke kedua ruang.

## コツ

- Format paket (docs/193) mendapat isian `tip` per soal, paling banyak 600 huruf: satu trik mengerjakan, tanpa menyebut jawabannya.
- Disimpan sebagai `EXAM_STRATEGY.key_points`, tempat yang sama dengan "Yang perlu diingat" di soal lain. ZIP tanpa `tip` tidak menghapus コツ yang ada.
- Tampil di halaman tinjau paket, sebagai petunjuk kedua di Ruang Belajar sebelum menjawab (`study_room.build_hints`, コツ yang memuat teks
  jawabannya dilewati), dan di pembahasan sesudah menjawab: Ruang Belajar, soal yang dibuka di Persiapan, dan hasil ujian (`Kotsu`).

## Bahasa siswa

- Di halaman tinjau paket ada bagian "Bahasa siswa" dengan 12 bahasa (`TRANSLATE_LANGS`). Akun official menekan "Siapkan" per bahasa. Tidak ada yang
  berjalan sendiri, dan perkiraan pemakaian AI ditulis di pertanyaan konfirmasinya.
- Yang disiapkan untuk setiap soal: terjemahan kalimat (bacaan, soal, pilihan) persis seperti yang diminta `useLines`, dan pembahasannya
  (penjelasan, arti, コツ, catatan pilihan) yang diterjemahkan dari bahasa Indonesia. Kata dan kutipan bahasa Jepang tidak diubah.
- Semuanya disimpan lewat `ai_store` (docs/135) dengan sidik jari teksnya, jadi AI dibayar sekali per soal per bahasa. Pembahasan yang diubah
  mendapat sidik jari baru dan terhitung belum siap.
- Siswa membacanya lewat `POST /study/notes`: halaman mengirim pembahasan Indonesia yang sudah dipegangnya dan menerima terjemahan yang tersimpan.
  Endpoint ini tidak pernah memanggil AI dan tidak bisa membocorkan kunci, karena pengirim harus sudah punya pembahasannya.
- Petunjuk sebelum menjawab di Ruang Belajar (`study/hint`) menerima `lang` dan menuliskan コツ serta catatan pilihannya dalam bahasa itu.
- Bahasanya mengikuti bahasa terjemahan pilihan siswa (`usePrefs`). Belum disiapkan = pembahasan Indonesia tetap tampil. Terjemahan AI selalu diberi
  keterangan.
- Satu permintaan menyiapkan 3 soal (`STEP`), halaman mengulanginya sampai selesai dan bisa dihentikan. AI yang gagal tidak menyimpan hasil setengah.

Belum ikut: soal di luar paket simulasi (layanannya sudah menerima daftar soal apa pun, tombolnya baru ada di tinjauan paket).

Kode: `backend/app/services/question_lang.py`, `backend/app/ai/question_lang.py`, `frontend/src/lib/question-notes.ts`,
`frontend/src/components/exam/kotsu.tsx`, `frontend/src/components/class/material-desk/pack-desk.tsx`.

Dijaga `backend/tests/test_question_lang.py`, `backend/tests/test_exam_pack.py`, dan `e2e/exam-pack.mjs` (LANG_MAKE=1 ikut menyiapkan satu bahasa).
