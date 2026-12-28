# 117. Halaman utama Introduce to Japanese

> Halaman utamanya diganti halaman penjelasan program sejak 2026-12-27, lihat docs/163. Isi kelas dan latihannya tetap berlaku.

Permintaan user antonio 2026-12-25: "selanjutnya design dasar introduce to japanese" (14:25 WIB), lalu "kerjakan untuk design baru Introduce to japanese yang designnya sudah saya setujui" (14:49 WIB). Identitasnya sama dengan Kanji, Grammar, Vocabulary, Reading, dan Choukai Master Class. Nama program tetap "Introduce to Japanese".

## Alamat

| Alamat | Isi |
| --- | --- |
| `/course/introduce-to-japanese` | Halaman utama program (`components/intro/intro-master.tsx`) |
| `/course/introduce-to-japanese/class` | Kelasnya (`components/course/introduce-japanese.tsx`), dashboard, roadmap, dan Smart Classroom |

Tautan lama yang membawa `lesson`, `view`, `tab`, `room`, atau `drill` diteruskan ke `/class` (`next.config.ts`). Tautan ke ruang kelas dan latihan dibuat lewat `introRoomHref()` (`lib/practice-links.ts`).

## Isi halaman utama

1. Panel masuk Smart Classroom, satu-satunya papan hijau. Isinya huruf dari pertemuan pertama yang belum selesai, bisa didengar.
2. Nama siswa menjadi katakana (`name-kana.ts`). Aturannya buatan MANABI menurut bunyi nama Indonesia dan selalu disebut perkiraan.
3. Satu jalan, delapan papan nama. Toko terbuka begitu semua huruf namanya sudah dipelajari. Gambarnya buatan MANABI.
4. Belajar dan latihan di satu kelas: Tulis, Bunyi, Kata pertama, Ketukan, Salam, Tebak huruf, Dengar dan pilih, Susun kata, Flashcard. Contoh di halaman ini tidak disimpan.
5. Huruf kembar: tabel 46 huruf dasar hiragana dan katakana, dan pasangan huruf yang mirip dari huruf yang terakhir dijawab salah.
6. Hitungan tanggal selesai, lalu Study Planner.

## Kelas

- Modul Katakana sekarang berisi 12 pertemuan dengan urutan baris yang sama dengan Hiragana dan lima kata serapan tiap pertemuan (`KATAKANA_LESSONS` di `lib/intro-curriculum.ts`). Modul lain tetap "Segera".
- Papan Huruf Interaktif di Smartboard: 書く, 聞く, ことば, 拍, あいさつ (`intro-live-board.tsx`).
- Tab Latihan (`?drill=quiz|listen|arrange|cards`, `?cards=lesson|due|missed`). Tiap jawaban mencatat hurufnya. Kartu yang dinilai muncul lagi setelah 1, 3, 7, 14, lalu 30 hari.

## Data

- Progres dan catatan huruf disimpan di perangkat siswa per akun (`manabi.intro.progress.<id>`), belum di server, dan halaman menuliskannya. Belum ada catatan = contoh yang ditandai "Contoh siswa".
- "Hafal" berarti jawaban terakhir benar, atau pertemuannya ditandai selesai dan hurufnya belum pernah salah.
- Suara: satu berkas `public/intro/suara.m4a` (VOICEVOX 剣崎雌雄 dan 四国めたん sejak docs/185), letak tiap potongan di `intro-sound.json`. Sumbernya hanya ditulis di `/sources#suara` (aturan 87).
- Goresan: KanjiVG, dibulatkan satu desimal, di `kana-strokes.json`.

## Tes

`e2e/introduce-master.mjs` memeriksa bahwa potongan suara yang diminta benar-benar berjalan, toko, nama, papan, Katakana, catatan huruf, alamat lama, dan lebar halaman di tiga bahasa. `e2e/introduce-japanese.mjs` memeriksa kelasnya.
