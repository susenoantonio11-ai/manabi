# Suara yang sama dengan video HeyGen (docs/90)

Permintaan user 2026-12-23 23:39 WIB: suara di "Buat otomatis" harus sama dengan suara di video pembelajaran yang sudah ada.

## Penyebab berbeda
Dibaca dari 9 video di akun HeyGen user (`GET /v3/videos/{id}/scenes`): semuanya memakai suara klon yang sama dengan My voices, dibacakan ElevenLabs `eleven_v4`, stability 0,5, speed 1. API suara HeyGen (`/v3/models/audio/tts`) hanya menyediakan mesin HeyGen Voice, jadi warna suaranya berbeda.

## Cara kerja
API video HeyGen menerima pilihan mesin itu, juga untuk video satu gambar tanpa avatar (`type: studio`). Tiap potongan naskah dibuat sebagai video kecil (`heygen.speak_video`), lalu diambil suaranya (`clone_voice.say_same`). Setelannya hanya di `heygen.ELEVEN`.
- Gambar polosnya diunggah sekali ke HeyGen dan dirujuk dengan `asset_id`. Gambar yang ditulis langsung (base64) ditolak HeyGen untuk jenis `studio`, terbukti dari percobaan user 24 Des 2026.
- Tiga potongan dikerjakan bersamaan. Potongan yang sudah jadi disimpan dan tidak dibayar lagi.
- Nomor kiriman dicatat sebelum dikirim, jadi pekerjaan yang terputus dilanjutkan tanpa bayar dua kali.
- HeyGen tidak menulis harga untuk cara ini. Admin membuat contoh satu kalimat dulu, biaya nyatanya diukur dari selisih saldo, lalu tampil sebagai biaya per menit. Kalimat contoh dipakai lagi di suara lengkap.

Suara HeyGen Voice dan suara MANABI tetap bisa dipilih. Suara resmi di Settings (docs/85) masih memakai HeyGen Voice.

## Belum terbukti
Kode diuji dengan HeyGen tiruan. Permintaan ini ke HeyGen sungguhan, harganya, dan kemiripan suaranya menunggu contoh pertama dari user.
