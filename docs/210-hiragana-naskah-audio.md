# 210. Hiragana di naskah audio dan naskah yang tertulis di penjelasan

Diminta user 2026-12-30 18:12 WIB: togel Hiragana di lembar soal sudah ada, tetapi naskah audio (script) belum ikut diberi hiragana.
Koordinator menambahkan temuan: tab Naskah di Ruang Belajar menulis "Naskah audio ini belum tersedia" padahal naskahnya ada.

## Penyebab

Paket simulasi dari ZIP (JFT.Simulasi dan impor JLPT) menyimpan naskah 聴解 di akhir penjelasan, sesudah baris `Naskah audio:`.
Kolom naskahnya sendiri kosong, jadi tab Naskah menganggapnya belum ada, dan naskah itu tampil sebagai teks polos di penjelasan.

## Yang berubah

- `backend/app/services/audio_script.py`: memisahkan penjelasan dan naskah saat dibaca. Data paket TIDAK diubah.
  Naskah yang tersimpan sendiri selalu didahulukan.
- Sesi latihan dan ujian (`practice_service.session_items`): untuk soal 聴解, naskah dikirim sebagai `passage_ja` dan penjelasannya
  tanpa naskah. Tetap baru dikirim setelah jawabannya dibuka.
- Ruang Belajar (`study_room.script`): tab Naskah, Kata kunci, dan Arti memakai naskah itu, dan tetap dihitung sebagai bantuan.
- Tinjauan paket di Tambah Materi (`exam_pack.view`): naskah tampil di kotak "Naskah audio", bukan di dalam "Mengapa benar".
- Soal dalam bahasa siswa (`question_lang`): yang diterjemahkan adalah penjelasan tanpa naskah, dan naskahnya diterjemahkan per
  kalimat. Akibatnya soal 聴解 paket yang sudah disiapkan sebelumnya dihitung belum siap lagi dan perlu ditekan "Siapkan" sekali lagi.
- `frontend/src/components/study-room/script-text.tsx`: `ScriptText` dan `useRuby` memberi hiragana di atas kanji lewat pembaca
  server yang sama dengan Ruang Belajar (SudachiPy, tanpa AI). Dipakai di ruang ujian dan hasilnya, tab Latihan kelas, halaman
  satu soal, dan kartu soal di Tambah Materi.
- Kartu soal Tambah Materi (`question-card.tsx`, dipakai tinjauan paket, impor, dan kuis) punya togel **Hiragana** untuk naskah,
  bacaan, soal, dan pilihannya. Pilihannya sama dengan togel di Ruang Belajar dan diingat di perangkat (`usePrefs`), dan sekarang
  satu tekanan berlaku untuk semua kartu di halaman.

## Aturan

- Naskah audio baru tampil setelah jawabannya dibuka (atau lewat tab Naskah Ruang Belajar yang dihitung bantuan).
- Tempat baru yang menampilkan naskah audio atau bacaan Jepang tanpa furigana tersimpan wajib memakai `ScriptText`.
- Rumus pemisah di `audio_script.py` dan `splitScript` (halaman satu soal) harus sama.

## Tes

`backend/tests/test_study_room.py::test_script_inside_the_explanation`, lalu `e2e/exam-pack.mjs` dengan ZIP paket.
