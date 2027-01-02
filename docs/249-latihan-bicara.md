# 249. Latihan bicara 話す di Daily Conversation Class

Diminta user 2026-12-27 ("saya itu konsepnya pengen benar-benar menghadirkan konsep kelas seperti real percakapan"), rancangan
ruang neon disetujui 2027-01-02 09:09 WIB, disuruh pasang 09:49 WIB. Foto Sensei di sambungan telepon dari user 09:50 WIB.
Uji avatar realtime berbayar dihentikan user 09:52 WIB ("gunakan konsep awal saja").

## Yang dipasang

- Langkah kelima **話す** di papan Percakapan Interaktif (`choukai-live-board.tsx`), di samping 聞く, 答える, 読む, まねる.
  Sekarang hanya di percakapan N5 "Di toko" (`SPEAK_TALK` di `speak-data.ts`), karena baru satu kelas bicara yang ditulis.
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
- Foto Sensei di sambungan telepon = `MANABI_SENSEI_CALL` (foto user), diam, tidak digerakkan.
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
