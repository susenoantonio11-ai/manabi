# 249. Latihan bicara 話す di Daily Conversation Class

Diminta user 2026-12-27 ("saya itu konsepnya pengen benar-benar menghadirkan konsep kelas seperti real percakapan"), rancangan
ruang neon disetujui 2027-01-02 09:09 WIB, disuruh pasang 09:49 WIB. Foto Sensei di sambungan telepon dari user 09:50 WIB.
Uji avatar realtime berbayar dihentikan user 09:52 WIB ("gunakan konsep awal saja").

## Yang dipasang

- Langkah kelima **話す** di papan Percakapan Interaktif (`choukai-live-board.tsx`), di samping 聞く, 答える, 読む, まねる.
  Sejak 2027-01-02 ada di keenam percakapan (lihat bagian "Kelas bicara di setiap percakapan").
- Kelas sekitar 15 menit, lima bagian: 挨拶, 順番, 場面, 自由, まとめ. Siswa berperan sebagai リナさん, bersama マナビ先生
  dan dua teman virtual, ミンさん dan アンディさん.
- Kalimat digantung di benang telepon (motif sampul buku 会話). Siswa menjawab lewat mikrofon atau menekan arah jawaban,
  lalu percakapannya bercabang (`TURNS`).
- Rangkuman: kalimat yang perlu dibetulkan, kalimat yang diucapkan siswa, dan lima simpul percakapan.

## Aturan

- **Tanpa AI, tanpa avatar realtime, tanpa layanan berbayar.** Semua ucapan Sensei dan teman adalah rekaman yang sudah jadi
  (`public/choukai/speak/`, VOICEVOX, kreditnya di `/sources#suara`). Bagian 自由 juga rekaman, dan halaman menulisnya.
- Mikrofon hanya dipakai setelah siswa menyetujuinya di pintu masuk, dan selalu ada jalan tanpa mikrofon. Suara diubah menjadi
  tulisan oleh pengenal suara browser (`lib/listen.ts`), tidak ada rekaman yang disimpan, dan halaman menulisnya.
- Ucapan siswa dicocokkan dengan dua arah jawaban (`matchTurn`). Tidak cocok = ditulis jujur apa yang terdengar, tidak ditebak.
- Pembetulan hanya dari tulisan yang benar-benar terdengar dari mikrofon, dan baru dua pola partikel (`FIXES`). Halaman
  menulis batas itu. Tidak ada nilai pelafalan.
- Percakapannya tidak disimpan ke akun atau Catatan, dan halaman menulisnya.
- Teman virtual selalu ditulis "teman virtual, suara dibuat mesin". Tidak ada jumlah peserta.
- (Diganti, lihat bagian terakhir) Foto Sensei di sambungan telepon = `MANABI_SENSEI_CALL` (foto user), diam.
- Tamu tidak mendapat kelas bicara, hanya ajakan mendaftar (aturan 136).
- Selama suara kelas berbunyi, sapaan ikon chat ditahan (`useSounding`, aturan 167).
- Warna: papan 話す ditulis dengan warna layar putih dan membalik kembali `--tv-ink` (`choukai-speak.css`).

## Berkas

- `frontend/src/components/choukai/speak-data.ts`: naskah, cabang, pembetulan, pencocokan ucapan.
- `frontend/src/components/choukai/speak-text.ts`: teks tiga bahasa, arti Indonesia dan Inggris.
- `frontend/src/components/choukai/choukai-speak.tsx`, `choukai-speak.css`: layarnya.
- `frontend/public/choukai/speak/*.mp3`: 27 rekaman. Cara membuatnya: `docs/design/conversation-speak/suara.py`.
- Rancangan: kanvas "Ruang latihan bicara", sumbernya di folder proyek `ruang-bicara-desain/`.

## Yang belum

- Kalimat Jepangnya ditulis dengan bantuan AI dan belum diperiksa guru atau penutur asli.
- Kelas bicara untuk percakapan lain dan level lain belum ditulis.
- Sub langkah di dalam 形 dan pemilih situasi per level (rancangan perbaikan papan) belum diperintahkan user.

Dijaga `e2e/choukai-speak.mjs` di 1440, 390, dan 360 px.

## Tokoh bergambar dan kolom langkah (user 2027-01-02 11:30 sampai 12:05 WIB)

- Benang telepon dan foto Sensei di sambungan telepon dihapus. Sensei, ミンさん, アンディさん, dan リナさん tampil sebagai tokoh
  bergambar (`speak-cast.ts`), kalimat terakhir di balon di atas kepala yang mengucapkannya, dan hanya mulut yang sedang
  berbicara yang bergerak (rekaman berbunyi, atau siswa selama mikrofon mendengar). Ini bukan lip-sync.
- Khusus kelas bicara, マナビ先生 adalah tokoh bergambar yang dibuat dari foto seluruh badan user (jas biru tua, kemeja putih
  tanpa dasi). Foto aslinya tidak ditampilkan di sini. Halaman lain tetap memakai foto Sensei (aturan 7).
- Gambarnya vektor buatan MANABI, gaya yang sama dengan adegan buku 会話. Yang masuk repo hanya gambar tokoh, bukan isi buku.
- Lima langkah papan Percakapan Interaktif (聞く, 答える, 読む, まねる, 話す) menjadi kolom di kanan tanpa kotak, 話す berlambang
  mikrofon. Di ponsel satu baris lambang, hanya langkah yang dibuka yang bertulisan.
- Tokoh dan tombol bicara dibuat kecil atas permintaan user, jangan diperbesar.

## Kelas bicara di setiap percakapan (user 2027-01-02 13:50 sampai 13:59 WIB)

User: "kenapa 話す tidak ada di semua materi?", lalu "kerjakan", dan "selanjutnya hanasu harus ada di setiap materi pertemuan".

- Keenam percakapan punya kelas bicara: コンビニ (N5, 約束をする), 歯医者 (N4, 予約を変える), 電話 (N4, 友だちを誘う, bentuk santai),
  家 (N3, 頼みごとをする), 会社 (N2, 日程を調整する, bahasa hormat), ラジオ (N1, 意見を述べる).
- Susunan percakapannya satu untuk semua kelas (siapa berbicara, lima bagian, dan cabangnya, dari `SAID` dan `TURNS` di
  `speak-data.ts`). Kelas baru hanya mengganti kalimat, arti, niat jawaban, kartu tugas, dan rekamannya. Sumbernya
  `docs/design/conversation-speak/kelas.py`, hasilnya `speak-lessons.json` dan rekaman di `public/choukai/speak/<kelas>/`.
  Furigana dari analisis morfologi, bacaan yang keliru dibetulkan di `FIX` sesudah diperiksa satu per satu.
- Kelas baru belum punya pembetulan partikel otomatis, dan halamannya menulis itu. Kalimat Jepangnya ditulis dengan bantuan AI
  dan belum diperiksa guru.
- Percakapan baru nanti wajib mendapat kelas bicaranya juga. Pertemuan buku 会話 mendapat 話す dari paket ZIP-nya, bukan dari repo.

## Saran jawaban selalu terlihat (user 2027-01-02 13:59 WIB)

User: "yang ini harus tetap muncul. soalnya kalau siswa baru pasti lupa kalau tidak sambil melihat. jadi sambil melihat bisa sambil bicara".

- Dua saran jawaban dan kalimat Jepangnya (dengan furigana) terlihat sejak giliran siswa dimulai dan TETAP terlihat selama
  mikrofon mendengar. Siswa boleh menutup kalimatnya sendiri lewat "Tutup kalimatnya".

## 話す di pertemuan buku 会話 (2027-01-02)

User: "selanjutnya hanasu harus ada di setiap materi pertemuan". Pertemuan buku 会話 mendapat kelas bicaranya dari paket ZIP yang sama dengan bukunya, jadi isinya tidak ada di repo.

- `kelas.json` setiap pertemuan boleh membawa bagian `speak`: `big`, `title`, `call` (judul dan keterangan bagian 場面), `card` (empat baris kartu tugas), `sound` (satu berkas suara), `said` (25 ucapan dengan kunci yang sama dengan kelas "Di toko", masing-masing `ja`, `tr`, dan `at` = detik mulai dan lama), dan `turns` (`t1` sampai `t11`, dua arah jawaban dengan `ja`, `intent`, `tr`). Cara baca ditulis seperti di buku, `学{がく}`.
- Susunan percakapannya tetap satu untuk semua kelas: siapa yang berbicara, bagiannya, dan cabangnya. Nama tokohnya juga tetap (マナビ先生, ミンさん, アンディさん, siswa sebagai リナさん).
- Server menolak paket yang bagian `speak`-nya tidak lengkap atau berkas suaranya tidak ada (`conversation_book.parse`). Pertemuan tanpa `speak` tetap diterima.
- Di layar Materi ada pilihan 会話 dan 話す (`conversation-book-board.tsx`). 話す memakai komponen `ChoukaiSpeak` yang sama, suaranya dipotong dari satu berkas menurut `at`. Paket yang belum membawa kelas bicaranya menulis "belum ada di paket bukunya", tidak diisi kelas lain.
- `?do=speak` membuka pertemuan langsung di kelas bicaranya.
- Dijaga `tests/test_curriculum.py` dan `e2e/kaiwa-book.mjs`.
