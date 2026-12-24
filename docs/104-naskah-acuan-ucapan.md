# Naskah acuan untuk subtitle dan sulih suara (docs/104)

Permintaan user 2026-12-24 21:32 WIB, setelah memeriksa hasil bahasa Inggris: buat pola tetap yang dikenali sistem sejak awal pembuatan video HeyGen, supaya salah dengar di video asli tidak ikut terbawa ke bahasa lain.

## Yang ditemukan di 12 video tayang
- 10 video diunggah tanpa naskah, jadi semua teksnya tulisan pengenal suara. Contoh nyata: "Pakai bentuk ta, lalu tambah bakari", "Lihat papan? Ya." (aslinya "Lihat papan, ya"), ジャリ (= jadi).
- 2 video dibuat dari MANABI, tetapi kalimat naskah yang tidak dikenali mesin dibuang dan diganti hasil dengarnya: "Coba jawab!" menjadi 素晴らしい答えです.

## Aturannya sekarang
Suara di video dibuat mesin dari sebuah naskah, jadi naskah itulah teks ucapannya. Pengenal suara hanya mencari DETIK tiap kalimat.

| Asal | Dari mana | Kapan |
|---|---|---|
| `manabi` | `x.script`, video dibuat di MANABI | otomatis begitu video selesai diproses |
| `heygen` | `GET /v3/videos/{id}/scenes`, hanya membaca, tanpa saldo | otomatis untuk video unggahan baru dan lama. Judul HeyGen = nama berkas unduhan, isinya selalu dicocokkan dengan ucapan |
| `paste` | ditempel admin | bila naskahnya tidak ada di akun HeyGen |

- Pola tetap: satu kalimat satu bahasa, diakhiri tanda baca, istilah Jepang selalu huruf Jepang. Tiap kalimat mendapat kode nomor dan bahasa: `01 ID`, `02 JA`, `03 ID+JA`.
- Editor naskah menampilkan kode itu sebelum suara dibuat dan memperingatkan romaji, kalimat terlalu panjang, dan kalimat tanpa tanda baca (`lib/script-pattern.ts`). Naskah tetap bisa dipakai, ini hanya peringatan.
- AI penulis naskah mengikuti pola yang sama (`video-script-v4`).

## Memasang naskah
- `video_board.from_script(exact=True)`: semua kalimat naskah dipakai. Kalimat yang tidak dikenali mesin dipasang di celah antara dua kalimat yang dikenali, menggantikan hasil dengar di celah itu.
- Naskah yang tidak pasti (draf lalu diunggah) tetap memakai aturan lama: ucapan di luar naskah tidak dibuang (docs/73).
- Kalimat yang diganti suaranya di MANABI (docs/70) dipertahankan.
- Video yang belum ditinjau langsung memakai teksnya. Video tayang atau yang sudah disimpan admin hanya mendapat usulan: "Betulkan teks video ini", atau "Betulkan semua video" di daftar.
- Papan (catatan, gambar, letak, "Tulis di papan") tidak berubah. Kalimat ucapan yang tampil di papan ikut dibetulkan.
- Terjemahan disimpan per kalimat, jadi hanya kalimat yang berubah yang diterjemahkan lagi, lalu sulih suaranya dibuat ulang sendiri. AI diberi tahu bahwa teksnya naskah asli.
- Kolom `explainer_videos.spoken`, layanan `services/spoken_script.py`. Tidak ditemukan = teks lama tetap dipakai, dicari lagi setiap 6 jam paling banyak 4 kali.

## Batas
- Rekaman suara manusia tidak punya naskah pasti, jadi tetap hasil dengar kecuali admin menempel naskahnya.
- Yang diperbaiki teks sumbernya. Terjemahan tetap dibuat AI dan tidak ditinjau guru.

Tes: `backend/tests/test_spoken_script.py` (hasil dengar nyata ～たばかりだ), `e2e/spoken-script.mjs`.

## Perbaikan 24 Des 2026, 22:45 WIB

Dicek langsung di website: naskah asli 12 video tayang terbaca (10 dari akun HeyGen, 2 dari MANABI). Dari hasilnya:

- Naskah HeyGen yang disalin bersama furigananya (`今日きょうの授業じゅぎょう`) dibersihkan, tag gestur sepanjang satu kalimat dibuang, dan sapaan `minnasan` ditulis 皆さん.
- Video yang kalimatnya pernah diperbaiki: kalimat penutup lama tidak muncul lagi, dan sisa salah dengar di antara dua kalimat naskah dibuang.
- Papan AI untuk video yang belum tayang tidak lagi tertahan sebagai usulan hanya karena teks ucapannya dibetulkan sistem selagi AI menulis (`board_assistant.land`). Suntingan admin tetap tidak ditimpa.
- "Setujui dan tayangkan" menyimpan isi pratinjau sekaligus menayangkannya. "Unduh dengan papan" menyimpan dulu bila belum tayang, atau mengunduh papan yang sedang tayang. Bila tombol setujui tidak bisa dipakai, alasannya tertulis di bawahnya.
