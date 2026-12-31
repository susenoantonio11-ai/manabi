# 225. Pintu masuk Smart Classroom

Design disetujui user 2026-12-31 21:59 WIB ("kerjakan"), dan halaman promosi lama dihapus atas permintaan user 22:00 WIB.

## Isi `/smart-classroom`

1. Ruang terang dari gambar user, tanpa papan judul di plafon. Di layar melengkung: "Smart Classroom", ようこそ、MANABIのスマート教室へ, lima fitur, pilihan kelas dan level, tombol masuk, tiga keunggulan.
2. Jarak putih 28 px (ponsel 18 px), lalu bangku kosong dekat jendela dengan sinar putih. Tombolnya membuka Introduce to Japanese.

Teks mengikuti bahasa situs. Baris keduanya bahasa Jepang, atau Inggris bila situsnya berbahasa Jepang. Pilihan kelas diingat di perangkat (`manabi.smart-room.pick`), awalnya Grammar N3.

## Kode

- `components/class/smart-room/smart-room-page.tsx`, `smart-door.css`, `smart-door-text.ts`.
- `curve.ts`: rumus lengkung layar. Tulisan dan tombol digambar SVG di atas `public/classroom/door/room.webp`, jadi tetap tajam dan bisa ditekan.
- Di bawah 1100 px isinya tersusun ke bawah dengan bingkai yang tetap melengkung.
- Gambar disiapkan dengan `docs/design/smart-classroom-door/` (acuan: `reference.webp`).

## Yang dihapus

Percakapan enam bahasa, bahasa, lima langkah, trik, tanya jawab, pembahasan, tumpukan buku, dan video promosi, juga dari halaman depan kelas JFT dan Materi dari Sensei. Halaman depan itu tetap punya pelajaran berikutnya, sisa pertemuan, buku catatan, dan tujuan. Tempat `classroom-promo` di Kelola Video dihapus (belum pernah ada videonya).

## Kejujuran isi

"Kelas Video" = video Sensei, "Diskusi" = chat dengan Manabi Sensei. Kelas langsung antar siswa belum ada, jadi wajah dan kamera hanya hiasan.
