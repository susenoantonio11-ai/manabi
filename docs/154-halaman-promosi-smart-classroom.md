# 154. Halaman promosi Smart Classroom

Diminta user 2026-12-27 11:36 WIB: halaman Smart Classroom menjadi halaman yang menjelaskan keunggulan ruangnya. Desain disetujui 12:39 WIB. Arti 〜たら dalam lima bahasa diminta 12:43 WIB.

## Dua tempat, satu isi
- `/smart-classroom`: untuk semua orang, juga tamu. Tombol tamu menuju pendaftaran, siswa yang sudah masuk menuju daftar program di beranda.
- Halaman depan setiap kelas (`class-front.tsx`): baris "Lanjutkan pelajaran" di paling atas, lalu halaman yang sama. Buku catatan, sisa pertemuan, dan tujuan tetap di sini. My Learning tidak berubah.
- Isinya satu komponen, `components/class/smart-room/smart-room.tsx`, dengan teks tiga bahasa di `smart-room-text.ts`. Gayanya hanya di `smart-room.css`.

## Isi
1. Ruang kelas dari bangku siswa, papan besar 〜たら dengan arti Indonesia, Inggris, Vietnam, Khmer, dan Myanmar.
2. Kamu bertanya, Sensei bertanya (percakapan contoh, ditandai contoh).
3. Bahasa bisa diganti: satu kalimat dalam enam bahasa, dan 12 bahasa untuk subtitle, kamus, dan terjemahan. Menu situs tersedia dalam tiga bahasa, dan halamannya menulis itu.
4. Lima langkah papan dengan tangkapan ruang yang asli.
5. コツ dan soal buatan MANABI yang mirip soal ujian.
6. Pembahasan, Kamus, dan Latihan.
7. Kurikulum susunan tim MANABI dengan lima sampul buku dari user.
8. Bangku kosong di dekat jendela. Nomor 2 kini berada setelah nomor 5. Enam pintu kelas dihapus, lihat docs/156.

## Sensei bertanya lebih dulu
Chat kelas punya pilihan "Kamu bertanya" dan "Sensei bertanya". Yang kedua mengirim `mode: "ask"` ke `POST /ai/tutor/messages`: マナビ先生 mengajukan satu pertanyaan tentang papan yang terbuka, menilai jawaban siswa, lalu bertanya lagi. Isi papan dikirim di baris `[Papan: ...]` di akhir pesan, sekali untuk setiap pelajaran, dan tidak ditampilkan di chat kelas maupun AI Tutor. AI tidak dipanggil sebelum siswa menekan tombolnya.

## Video
Tempatnya `classroom-promo` di Kelola Video. Belum ada video bawaan, jadi tombol "Tonton videonya" baru tampil setelah akun official mengunggahnya.

## Belum dikerjakan
- Animasi dan video promosi.
- Percakapan suara tanpa menekan tombol.
- Video panduan kelas masih memperlihatkan halaman depan yang lama (rekam ulang dengan `e2e/record-classroom-guide.mjs`).
- Tulisan Khmer dan Myanmar belum diperiksa penutur aslinya.

## Pengujian
`node e2e/smart-classroom.mjs`: tamu dan siswa, tiga bahasa, 1920 sampai 360 px, dan Sensei yang bertanya lebih dulu. `pytest tests/test_ai.py`.
