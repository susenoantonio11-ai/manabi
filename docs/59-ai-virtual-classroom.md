# 59. AI Virtual Classroom di semua halaman kelas

Permintaan user 2026-12-21: tambahkan environment AI Virtual Class yang terintegrasi di SEMUA halaman kelas, hanya
menambah desain (tidak mengubah atau menghapus fitur lain), memakai avatar live マナビ先生. Acuan: `docs/design/ai-virtual-class/`
(banner, mockup integrasi, gambar "Live Virtual Teacher Greeting").

## Yang ditambahkan (sekali di ClassShell, otomatis di semua kelas)
- Banner kartu **AI Virtual Classroom** di antara judul kelas dan area kelas: avatar live, judul, deskripsi, tiga
  fitur (Papan Tulis Interaktif, Dialog AI Sensei, Latihan Interaktif) dan tombol **Masuk Kelas Virtual**.
- Tab **AI Virtual Classroom** bertanda *New* di ujung baris tab Class/Slide/Materi/Latihan.
- Ruang kelas virtual (isi tab itu):
  - Panggung avatar + sapaan Jepang (dibacakan Text-to-Speech perangkat, suara laki-laki bila ada).
  - Papan Tulis Interaktif: teks Jepang dari materi yang sedang dibuka (baris yang sebagian besar kana/kanji) ditulis
    di papan memakai SlideReader (furigana tanpa AI, audio, terjemahan di bawah kalimat, Comprehensive Explanation AI).
    Teks papan bisa diubah. Mode "Coret bebas" = canvas untuk latihan menulis, hanya di perangkat, tidak disimpan.
  - Dialog AI Sensei membuka Chat マナビ先生 kelas (API tutor yang sudah ada). Latihan Interaktif pindah ke tab Latihan.
- Halaman Tambah Materi (admin) memakai `virtualClass={false}`.

## Aturan
- Data nyata saja. AI mati = pesan jujur dari SlideReader/Chat. Jawaban AI butuh login Student ID (gerbang backend).
- Avatar: `MANABI_SENSEI_LIVE` di `lib/brand-assets.ts`. Atas permintaan user, tangan yang menyapa dihilangkan:
  aset = bingkai potret kiri (x 0-940 dari 1448 px) dari gambar asli, LIVE dan name tag tetap. srcset native + setengah.
- Teks hitam, merah hanya aksen. Label ikut language switcher (`virtualClass.*` di locales).
- Komponen: `components/class/ai-virtual-class.tsx`, gaya `.avc-*` dan `.mcl-tab-virtual` di globals.css.
