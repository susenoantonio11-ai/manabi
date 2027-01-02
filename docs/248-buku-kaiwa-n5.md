# 248. Buku 会話 N5 di Daily Conversation Class

Disetujui user 2027-01-02 09:09 WIB ("oke setuju"), disuruh pasang 09:49 WIB ("pasang sekarang").

## Yang terlihat

- `/about/kurikulum#kaiwa-n5`: penjelasan buku. Ditulis jujur bahwa bukunya direncanakan 40 pertemuan dan yang siap baru pertemuan 1.
- `#w5-1` sampai `#w5-40`: alamat QR yang tercetak. Pertemuan yang belum ditulis membuka penjelasan bukunya.
- Daily Conversation Class, N5: entri "Buku percakapan 会話 N5" di roadmap membuka `/practice/choukai/learning/class?book=w5-1`.
  - Layar Materi, langkah 形: percakapannya sebagai adegan (`conversation-stage.tsx`). Pilih percakapan, dengarkan saja atau ambil satu peran, Pelan, Tutup teks, dan Suasana.
  - Daftar materi: halaman bukunya, sama dengan halaman QR.
  - Latihan: soal mendengarnya dalam empat bentuk. Pilihan yang hanya terdengar ditulis sebagai nomor, teks dan naskahnya tampil setelah dijawab.
- Tamu melihat judulnya dengan gembok dan ajakan mendaftar.

## Paket buku

ZIP diunggah akun official di `/about/kurikulum#kaiwa-n5`. Isi buku tidak ada di repo.

| Berkas | Isi |
| --- | --- |
| `manabi-book.json` | slug `kaiwa-n5`, judul, edisi |
| `bagian/w5-N.json` | halaman buku pertemuan N dan detik setiap kalimatnya |
| `bagian/w5-N-gambar.json` | gambar adegan dan gambar soal, satu `<div data-g="kunci">` per gambar |
| `suara/*.mp3` | suara halaman, satu berkas per percakapan, suara suasana, dan suara soal |
| `kelas.json` | format `manabi-conversation/1`, diperiksa `services/conversation_book.py` |

Setiap tokoh di gambar punya `.orang[data-t]`, kepala `.kpl`, mulut tertutup `.m0`, dan mulut terbuka `.m1`. Gilirannya ditandai `-hari:klip` di `data-seq`, dan barisnya `data-j` dengan nilai yang sama.

## Menambah pertemuan

1. Susun paket baru dengan pertemuannya.
2. Ganti `frontend/src/components/about/curriculum-w5-outline.json` dengan kerangka dari penyusunnya, dan jumlah soal di `conversationBook(...)` serta teks di `curriculum-conversation-text.ts`.
3. Setelah deploy, akun official mengunggah ZIP-nya.

## Sekalian dibetulkan

Kanji bercara baca di jawaban benar tab Latihan tampil putih di atas hijau muda di semua kelas. Sekarang hitam (`class-neon.css`).

## Catatan

- Tanda selesai dan nilai soal buku disimpan di perangkat siswa, dan halamannya menuliskannya.
- Suara dibuat mesin dan belum diperiksa penutur asli. Kalimat Jepangnya juga belum diperiksa guru.

## Tes

`BOOK=buku-kaiwa-n5.zip node e2e/kaiwa-book.mjs` (1440, 390, 360) dan `backend/tests/test_curriculum.py`.

## Kelas bicara 話す di setiap pertemuan (2027-01-02)

User: "selanjutnya hanasu harus ada di setiap materi pertemuan". Setiap pertemuan di paket buku membawa bagian `speak` (bentuknya di docs/249), jadi naskah dan rekamannya ikut ZIP dan tidak ada di repo. Suaranya: マナビ先生 memakai suara Sensei di situs (VOICEVOX:玄野武宏), アンディさん dan ミンさん memakai dua suara buku (VOICEVOX:剣崎雌雄 dan VOICEVOX:四国めたん), dengan kecepatan N5. Paket yang diperbarui baru tampil setelah akun official mengunggahnya lagi.
