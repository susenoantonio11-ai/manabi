# 82. Membuat video Sensei langsung dari MANABI (user 2026-12-23)

Permintaan user: "kerjakan projek sensei explainer video untuk langsung generate dari manabi environment dengan catatan fitur lama jangan dihilangkan". Sebabnya, video dari situs HeyGen perlu 2 sampai 3 kali dibuat ulang karena gestur tangannya kaku.

## Cara kerja
1. Add Material, Sensei Explainer Video, kartu HeyGen, pilihan **Buat otomatis (baru)**. Pilihan **Unggah video** berisi semua cara lama dan tidak berubah.
2. AI menulis naskah per bagian dari materi dan berkas (`ai/video_script.py`), atau guru menulis sendiri. Salam pembuka dan penutup tetap (docs/62).
3. Suara seluruh naskah dibuat server suara MANABI. Gratis dan bisa didengar dulu, jadi salah baca dibetulkan sebelum ada biaya.
4. Guru memilih video dasar: video HeyGen asli yang gestur tangannya bagus, beserta rentang detiknya. AI Worker mengulang rentang itu maju dan mundur sampai sepanjang suaranya (`worker/sensei_base.py`), jadi gesturnya tidak dibuat ulang oleh HeyGen.
5. Perkiraan biaya tampil, lalu guru menekan **Buat video**. HeyGen Lipsync API hanya menyesuaikan gerak mulut.
6. Hasilnya diambil ke object storage dan masuk ke alur lama: latar dibuat transparan, papan poin penting, tinjau, setujui.

## Aturan
- Saldo hanya terpakai setelah tombol Buat video ditekan. Satu tombol = satu pengiriman: Idempotency-Key tersimpan sebelum mengirim, jadi jawaban yang hilang tidak dibayar dua kali. Tidak ada pembuatan ulang otomatis.
- Naskah yang berubah membuat suara lama tidak berlaku.
- Pekerjaan yang gagal kembali menjadi naskah dan alasannya ditulis.
- Kunci API diisi admin di Settings, disimpan terenkripsi (`ai_keys.py`, SERVICES), tidak pernah lewat chat. Saldo API terpisah dari kredit langganan HeyGen.
- Video buatan MANABI tidak dipakai lagi sebagai video dasar supaya gambarnya tidak menurun.
- Pemutar menyebut mesin suaranya (VOICEVOX atau Supertonic) dan bahwa suaranya dibuat mesin.

## Batas
- Suaranya suara MANABI, bukan suara avatar HeyGen.
- Gesturnya bagus tetapi umum, tidak mengikuti arti tiap kalimat.
- Harga di `heygen.LIST_PRICE` hanya cadangan bila perkiraan resmi HeyGen tidak bisa diambil.
- API HeyGen sungguhan belum pernah dipanggil saat fitur ini dibuat, karena kuncinya belum ada. Alurnya diuji dengan server tiruan (`tests/fake_heygen.py`) yang mengikuti dokumentasi API v3.

Kode: `services/video_maker.py`, `services/heygen.py`, kolom `explainer_videos.gen`, `components/class/video-maker.tsx`, `components/common/heygen-key-card.tsx`.
Uji: `backend/tests/test_video_maker.py`, `e2e/video-maker.mjs`.

## Suara di dalam video dasar (perbaikan 2026-12-23)

Percobaan pertama dengan HeyGen sungguhan gagal: "The video's audio track is silent. Video translation uses the original speech in the video to detect who is speaking and when". Dokumentasi Lipsync tidak menyebut syarat ini, dan video dasar waktu itu dikirim dengan suara hening.

Sekarang AI Worker memasang suara Sensei yang baru di dalam video dasar, sama persis dengan suara yang dikirim terpisah. Suara asli video dasar tidak dipakai karena tidak cocok lagi saat gambarnya diputar mundur, dan jeda bicaranya berbeda. Suara yang hening ditolak sebelum dikirim. Jangan kembalikan suara hening.

## Suara klon HeyGen (user 2026-12-23 17:27 dan 17:30 WIB)

User: "suara yang digunakan masih tidak sama". Suara yang dimaksud adalah suara di My Voices akun HeyGen, yang juga menjadi suara bawaan semua avatar user.

- Daftar suara: `GET /v3/models/audio/voices?type=private`, tanpa saldo. Yang berstatus ACTIVE ditawarkan, yang pertama terpilih otomatis.
- Membuat suara: `POST /v3/models/audio/tts` dengan `heygen-voice-1`. Klon lama yang ditolak mesin itu memakai `POST /v3/voices/speech` (Starfish). Mesin tidak berganti di tengah satu naskah.
- Bahasa: kalimat Jepang dikirim dengan `ja`, kalimat Indonesia atau Inggris dengan bahasanya, kalimat campuran dibiarkan dikenali HeyGen.
- Biaya: HeyGen menjawab `not_estimable` untuk suara, jadi halaman memakai perkiraan $15 per satu juta huruf dari daftar harga OpenRouter dan mengatakan bahwa angkanya tidak pasti.
- Potongan suara disimpan di `tts/klon1/`, jadi kalimat yang tidak berubah tidak dibayar lagi.
- Pelafalan Jepang dan Indonesia dengan suara asli belum diuji, karena itu memakai saldo user. Admin mendengarkan dulu sebelum menekan Buat video.

## Unduhan yang macet (2026-12-23 23:32 WIB)
Keluhan user: suara klon gagal. Penyebab di server: HeyGen menerima semua permintaan (HTTP 200), tetapi tiga unduhan suara tertahan 4 sampai 8,5 menit. Prosesnya selesai setelah 21,5 menit, sedangkan halaman menganggapnya terhenti setelah 5 menit tanpa kemajuan.
- `heygen.download` menyambung ulang sambungan yang putus atau lebih lambat dari 8 KB per detik selama 15 detik, dari bagian terakhir. Ucapan yang sudah dibayar tidak diminta ulang diam-diam.
- Pembuat suara menulis tanda masih bekerja tiap 30 detik, jadi "terhenti" hanya muncul bila prosesnya memang mati.
- Suara My voices yang di situs HeyGen memakai ElevenLabs dibacakan mesin HeyGen Voice lewat API suara, jadi hasilnya bisa terdengar berbeda.
