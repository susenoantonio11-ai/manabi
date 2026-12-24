# Perubahan langsung terlihat (docs/93)

Laporan user 2026-12-24 07:58 WIB: perubahan docs/92 belum tampil, padahal situs sudah menyajikan versi barunya.

## Sebab yang ditemukan di kode
- Di log server, user menekan "Pakai gaya ini" 8 kali pada ～がる dengan pilihan "Tanpa gaya", jadi tidak ada yang berubah dan halaman tidak menjelaskan alasannya. Naskah AI barunya juga ditolak sekali karena naskah lama sudah ada.
- Suara penuh ～がる dan ～がする masih rekaman HeyGen Voice dari sebelum docs/92.
- Tab yang tetap terbuka memakai kode lama sampai dimuat ulang, dan tidak ada pemberitahuan.
- Naskah lama tetap memakai gaya yang sudah disimpan, jadi yang berubah hanya satu pilihan tambahan di panel.
- Naskah AI yang ditulis ulang masih tercatat memakai gaya lama walau tagnya sudah hilang, jadi suaranya dibuat tanpa nada.

## Sekarang
- `UpdateNotice` membandingkan versi tab dengan `/build.json` saat halaman dibuka, tab dilihat lagi, dan tiap 2 menit, lalu menawarkan "Muat ulang". Tidak memuat ulang sendiri supaya tulisan yang belum disimpan aman.
- Kartu "Samakan dengan video HeyGen saya" tampil di atas naskah yang belum memakai gaya itu: pasang gayanya saja, atau tulis ulang naskahnya juga (ditekan dua kali karena naskah lama diganti).
- "Tulis naskah dengan AI" langsung memasang gaya itu, jadi tag nada dan gestur terlihat tanpa menekan tombol lain.
- Menulis ulang naskah menghapus catatan gaya lama.
- "Pakai gaya ini" mati dengan alasan tertulis bila gayanya "Tanpa gaya" dan naskahnya memang belum bertag. Mengatur kekuatan atau gestur dari "Tanpa gaya" langsung memilih gaya video HeyGen.
