# Suara resmi MANABI (user 2026-12-23 17:31 WIB)

User: "jika bisa saya minta jadikan suara itu suara resmi manabi pengganti suara tts." Suara yang dimaksud adalah suara klon user di My Voices HeyGen (docs/82).

## Tahap 1, sudah ada
- Settings > "Suara resmi MANABI (admin)". Admin mendengarkan contoh, melihat perkiraan biaya, lalu menekan "Jadikan suara resmi". Tombol itu adalah persetujuan memakai saldo. Awalnya mati, dan Claude tidak menekannya atas nama user.
- Yang berganti: narasi pembahasan di Smart Classroom (opening, isi, penutup, tiga bahasa) dan suara pengganti kalimat di video HeyGen. Suara perempuan yang dipilih siswa tetap dari server.
- Naskah yang tayang langsung disiapkan. Naskah yang belum disetujui baru dibuatkan suara saat didengarkan, supaya saldo tidak terpakai untuk naskah yang akan ditolak.
- Setiap ucapan disimpan dan dibayar sekali. Mematikan lalu menyalakan lagi tidak membayar ulang.
- HeyGen gagal atau saldo habis: pelajaran tetap bersuara dengan suara server, tidak disimpan di browser, dan dicoba lagi pada pemutaran berikutnya.

## Yang tetap memakai suara lama
- Jawaban langsung マナビ先生 saat tanya jawab: teksnya selalu baru, jadi biayanya berjalan terus.
- Audio kalimat, kata, kanji, dan bacaan di kelas (suara browser atau server). Perkiraan seluruh isinya sekitar 300 ribu huruf atau $4,5. Menunggu persetujuan user setelah mendengar hasil tahap 1.
- Audio Choukai asli dan percakapan beberapa orang, karena setiap tokoh perlu suara berbeda.

## Batas
- Harga $15 per satu juta huruf berasal dari daftar OpenRouter. HeyGen menjawab `not_estimable`.
- Pelafalan Jepang dan Indonesia dengan suara ini belum diuji, karena mengujinya memakai saldo user.

Kode: `services/clone_voice.py`, `speech.narrator`/`speech.narrate`, `/admin/official-voice` (`site_settings`, kunci `official_voice`), `components/common/official-voice-card.tsx`. Uji: `tests/test_video_maker.py::test_official_voice`, `e2e/official-voice.mjs`.
