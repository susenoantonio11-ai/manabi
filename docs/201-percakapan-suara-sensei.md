# 201. Percakapan suara dengan マナビ先生

Permintaan user 2026-12-29 07:13 WIB: "ya bisa juga percakapan suara bisa". Dibaca sebagai: siswa berbicara lewat chat Sensei, dan Sensei menjawab dengan suara.

## Cara memakainya
- Tombol kuning "Bicara langsung dengan Sensei" ada di chat mengambang (juga untuk tamu) dan di chat ruang kelas.
- Alurnya berulang sendiri: Silakan bicara (cincin kuning), Sensei berpikir, Sensei berbicara (cincin biru nila), lalu mendengar lagi.
- Tombol utama: Selesai bicara, Potong dan bicara, atau Bicara lagi. Akhiri kembali ke chat, dan percakapannya tertulis di sana.
- Mikrofon mati saat Sensei berbicara, setelah dua kali hening, saat tab ditinggalkan, dan saat chat dikecilkan atau ditutup.
- Di chat kelas, "Sensei bertanya" (docs/154) juga berlaku untuk percakapan suara.

## Cara kerjanya
- Satu alur (`components/tutor/use-talk.ts`) dan satu tampilan (`sensei-talk.tsx`) untuk kedua chat. Pengenal suara browser di `lib/listen.ts`, dipakai juga mikrofon chat kelas. Siswa menyetujui pemakaiannya dulu (`micConsent`).
- `spoken: true` di `POST /site/sensei/messages` dan `POST /ai/tutor/messages` meminta jawaban satu sampai tiga kalimat (`SPOKEN` di `ai/enrichment.py`).
- Suaranya hanya suara server yang sudah ada (VOICEVOX dan Supertonic 3), tanpa layanan berbayar. Kelas lewat `/study/tts`. Chat mengambang lewat `POST /site/sensei/voice`: hanya kalimat yang ditandatangani server yang dibacakan, supaya mesin suara tidak bisa dipakai orang luar untuk teks lain.
- Tamu dijawab dari jawaban siap pakai tanpa AI (docs/203), dibacakan dalam bahasa jawabannya. Untuk akun yang masuk, satu giliran bicara = satu pertanyaan ke AI, dengan batas yang sama.

## Batasnya
- Pengenal suara tergantung browser. Chrome, Edge, dan Safari umumnya punya, Firefox tidak, dan halaman menuliskannya dengan jujur.
- Suara server baru ada dalam bahasa Indonesia, Inggris, Jepang, Korea, Vietnam, dan Spanyol. Di chat kelas, bahasa lain tetap dijawab tertulis.
- Belum diuji dengan mikrofon dan suara asli di perangkat, terutama iPhone.

Tes: `backend/tests/test_site_guide.py`, `e2e/sensei-talk.mjs` (pengenal suara ditiru).
