# Meniru suara, gaya, dan gestur video HeyGen milik user (docs/92)

Permintaan user 2026-12-24 06:52 WIB: ekspresi hasil "Buat otomatis" belum seimpresif video yang sudah ada, tirulah gaya dan gestur video HeyGen lama. Suaranya memakai Voice ID milik user yang sama.

## Yang dibaca dari 10 video lama (hanya baca, tanpa biaya)
| Hal | Video lama | "Buat otomatis" sebelum ini |
|---|---|---|
| Naskah ke mesin suara | satu naskah utuh | dipotong 22 sampai 27 bagian, nadanya terputus |
| Tag nada | pendek, 28 sampai 36 per menit, diulang sesudah koma | satu per kalimat, hampir setengahnya serious |
| Setelan | `eleven_v4`, stability 0,5 | 0,3 untuk gaya kuat (docs/91) |
| Jeda | `<break time="0.5s"/>` di dalam naskah | hening yang disambung sendiri |
| Isi | cerita sehari-hari, arti, perubahan bentuk, tebakan, satu contoh, ajakan | materi dibacakan sebagai daftar |
| Gestur | 2 sampai 9, tiap gestur diikat ke kata yang diucapkan | arahan umum |

## Sekarang
- `video_maker._whole`: untuk suara `#eleven`, beberapa bagian dibacakan sekaligus (sampai sekitar 1.000 huruf). Salam pembuka dikirim sendiri karena itulah contoh suaranya, jadi contoh tidak dibayar dua kali.
- `script_marks.again`: untuk gaya kuat, tag diulang sesudah setiap koma. `STRONG` dan `ELEVEN_LIVELY` dari docs/91 dihapus. HeyGen Voice tetap memakai `STRONG_HEYGEN`.
- Nada baru: curious, nervous, confident, frustrated, as if sharing a secret. Gestur baru: hand on heart.
- Gaya baru `mine`, "Seperti video HeyGen saya", menjadi pilihan awal untuk naskah yang belum bertag dan belum bersuara. Pilihan yang sudah disimpan tidak diubah.
- `video_maker.motion`: `motion_prompt` ditulis dengan susunan yang sama seperti video lama, paling banyak 9 gestur dan 1.200 huruf. Lebih dari itu diambil merata.
- `ai/video_script.py` v2: naskah bercerita. Situasi pembuka boleh dikarang, sedangkan kaidah, arti, contoh, dan soal tetap hanya dari materi.
- Avatar 6 menjadi mesin awal untuk pilihan avatar, sama dengan video lama. Biayanya tetap terlihat sebelum tombol ditekan.

## Batas
- Gerakan yang dibuat baru tidak bisa persis sama. Yang persis sama hanya "Dari video dasar", karena memakai gerakan aslinya, dan di sana tag gestur tidak berpengaruh.
- Rekaman suara sendiri memakai arahan gerak umum, karena kata-katanya tidak diketahui.
- Diuji dengan HeyGen tiruan. Hasil di HeyGen sungguhan baru terbukti dari contoh yang dibuat user.
