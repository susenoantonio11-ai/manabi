# Batas 1 menit 20 detik dan naskah satu lembar (docs/94)

Permintaan user 2026-12-24 08:06 WIB: naskah AI terlalu panjang sehingga biaya HeyGen mahal, videonya paling lama 1:20. Tambahkan naskah manual yang ditulis utuh seperti di editor HeyGen, bukan per bagian.

## Batas lama video
- `LIMIT` 80 detik mencakup salam pembuka, penutup, dan paling banyak 6 jeda dari gaya. AI mendapat sisa waktunya sebagai batas keras.
- Hasil yang masih terlalu panjang ditulis ulang satu kali, lalu diringkas: points, compare, soal, dan contoh kedua dilepas dulu, kemudian kalimat terakhir di bagian terpanjang. Kalimat tidak pernah terpotong.
- Perkiraan lama dicocokkan dengan satu video HeyGen user: terhitung 73 detik, nyatanya 67 detik. Jadi perkiraannya sedikit lebih panjang.
- Pilihan lama video menjadi 1:00 dan 1:20. Permintaan dari halaman lama yang lebih panjang tetap dibatasi server.
- Naskah lama yang melewati batas mendapat tombol "Ringkas dengan AI".

## Satu lembar
- "Tulis atau tempel naskah utuh" di kartu "Buat otomatis", atau pilihan "Satu lembar" di atas naskah yang sudah ada.
- Disimpan satu bagian per baris dengan tanda `gen.sheet`. Tidak ada salam otomatis. Setelah videonya jadi, semuanya menjadi satu papan yang poinnya dipilih seperti biasa (docs/79).
- Tempelan dari HeyGen: `<break time="0.5s"/>`, huruf besar, dan ikon di dalam tag disesuaikan. Tag yang tidak dikenal diberi tahu.
- Lebih dari 1:20: diperingatkan dengan perkiraan biaya, tidak dipotong.
