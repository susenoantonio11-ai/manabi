# Gestur baru dari HeyGen dalam satu proses (docs/97)

Permintaan user 2026-12-24 13:29 WIB: hasil penyamaan gestur dari video dasar kurang natural dibanding halaman resmi HeyGen, jadi gestur harus lahir bersama videonya, sesuai gaya dan intonasi di naskah. Lanjutan 13:33 WIB: video dasar jangan dihapus, cukup ada dua opsi.

## Dua pilihan di "Buat otomatis"
1. **Pakai video dasar**: alur docs/82, 85, 86, dan 90 utuh, termasuk rekaman sendiri dan avatar dengan suara yang dibuat lebih dulu. Tetap menjadi pilihan awal karena lebih murah.
2. **Gestur baru dari HeyGen**: naskah bertag, suara klon ElevenLabs v4, mesin avatar, dan arahan gerak dikirim dalam satu `POST /v3/videos` (`script`, `voice_id`, `voice_settings`, `engine`, `motion_prompt`). Tidak ada suara atau video dasar yang dibuat lebih dulu.

## Sama dengan video HeyGen user
- Naskah, tag nada, dan jeda disusun dengan cara yang sama seperti docs/92 (`one_script`), setelan suara `heygen.ELEVEN` (docs/90).
- Avatar, mesin, dan suara awal dibaca dari video terbaru yang dibuat user di HeyGen sendiri (`heygen.last_look`, daftar video dan `/scenes`, hanya membaca). Video buatan MANABI dilewati. Bila tidak terbaca, avatar pertama dan Avatar 6 yang dipilih.

## Saldo
- Naskah atau gaya yang berubah harus disiapkan dulu ("Siapkan naskah dan hitung biaya"), supaya tag dan biayanya diperiksa sebelum saldo terpakai. Server menolak bila naskahnya berubah setelah biaya dihitung (`mark`).
- Biaya = lama perkiraan dari naskah x daftar harga. Untuk 1 menit 20 detik: Avatar 6 sekitar $8, Avatar 6 Turbo sekitar $4, Avatar V sekitar $9,60. HeyGen tidak menyediakan perkiraan resmi untuk jalur ini dan tidak menyebut apakah suara ElevenLabs ditagih terpisah.

## Yang tetap berbeda dari halaman HeyGen
- Setiap pembuatan menghasilkan gerakan baru, jadi tidak pernah persis sama dan masih bisa kaku.
- HeyGen tidak menjamin gestur tepat di setiap kata.
- Suara lengkap baru terdengar setelah video jadi.

## Belum terbukti
Baru diuji dengan HeyGen tiruan (`tests/fake_heygen.py`, `e2e/one-process.mjs`). Percobaan sungguhan memakai saldo user, jadi hanya user yang menekannya.

Sumber: https://developers.heygen.com/reference/create-video, https://www.heygen.com/docs/reference/list-videos, https://help.heygen.com
