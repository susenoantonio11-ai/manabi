# 122. Bahasa jawaban マナビ先生

Laporan user 2026-12-25 20:10 WIB: situs memakai English, tetapi マナビ先生 menjawab dalam bahasa Indonesia.

- Penyebab: instruksi AI menulis "Jawab dalam Bahasa Indonesia" dan halaman tidak pernah mengirim bahasa yang dipilih.
- Chat Sensei di semua kelas dan halaman AI Tutor mengirim `lang` (bahasa situs: id, en, ja) ke `POST /ai/tutor/messages`.
  Seluruh jawaban, termasuk label dan arti contoh, memakai bahasa itu, juga bila bahasanya diganti di tengah percakapan.
- Bahasa lain hanya dipakai bila siswa memintanya dengan jelas di pesannya.
- Tanda `**` tampil sebagai huruf tebal (`components/tutor/safe-text.tsx`), dan tidak ikut ke papan, catatan, atau suara.
- Jawaban lama yang sudah tersimpan tidak diterjemahkan ulang.
