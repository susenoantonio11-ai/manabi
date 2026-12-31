# Editor naskah video Sensei (docs/86)

Permintaan user 2026-12-23 18:37 WIB: alat naskah seperti di editor HeyGen tersedia di MANABI, di kartu HeyGen > "Buat otomatis".

## Yang ada
- **Tag nada** (warm, happy, excited, calm, serious, surprised, slowly), **tag gestur** (open arms, point, thumbs up, ok sign, fist pump, peace sign, dan sejak 2026-12-31 bow untuk membungkuk ringan saat salam, diminta user), dan **jeda** 0,3 sampai 2 detik. Tag disisipkan di posisi kursor, bisa disembunyikan, dan tidak pernah ditulis di papan.
- **Gaya**: tanpa gaya, otomatis, ramah, percaya diri, semangat, tulus, santai, atau tulis sendiri, dengan kekuatan dan pilihan gestur. AI hanya memilih tag per kalimat, kalimatnya tidak pernah diubah.
- **Perbaiki pelafalan**: kata dan cara bacanya. Hanya suaranya yang berubah, papan tetap menulis kata asli.
- **Sumber suara**: dari naskah, unggah berkas suara, atau rekam lewat mikrofon.
- **Gerakan**: dari video dasar (cara lama, tetap ada) atau avatar HeyGen milik user.

## Apa yang berpengaruh pada apa
| Alat | Suara HeyGen user | Suara MANABI | Video dasar | Avatar HeyGen |
|---|---|---|---|---|
| Nada | ya | tidak | - | - |
| Jeda, pelafalan | ya | ya | - | - |
| Gestur | - | - | tidak | ya, tidak dijamin tepat di setiap kata |

Halaman menulis keterbatasan ini saat berlaku. API HeyGen tidak menerima tag gestur di naskah, jadi gestur dikirim sebagai `motion_prompt` (paling panjang 1.200 huruf).

## Harga per menit video 1080p (dokumentasi HeyGen, dibaca 2026-12-23)
Video dasar: speed $0,84, precision $1,74. Avatar 6 Turbo $3, Avatar 6 $6, Avatar V $7,20. Biaya avatar di halaman adalah perkiraan dari daftar harga ini, karena HeyGen tidak menyediakan perhitungan lewat API untuk jenis itu.

## Kode
`services/script_marks.py` (arti tag), `ai/script_style.py`, `services/video_maker.py`, `components/class/script-tools.tsx`, `own-voice.tsx`, `lib/script-marks.ts`. Uji: `tests/test_video_maker.py`, `e2e/script-tools.mjs`, `e2e/video-maker.mjs`.

`next.config.ts` sekarang mengizinkan mikrofon untuk situs sendiri (`microphone=(self)`). Sebelumnya mikrofon diblokir di semua halaman.

## Belum terbukti
Belum pernah dicoba dengan HeyGen sungguhan, karena memakai saldo user: nada pada suara klon, dan pembuatan video avatar.
