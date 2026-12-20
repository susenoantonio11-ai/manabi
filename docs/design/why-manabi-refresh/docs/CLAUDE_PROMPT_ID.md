# PROMPT CLAUDE — MANABI “WHY MANABI” CARD REFRESH

Lakukan redesign pada card/banner “Why MANABI” sesuai `assets/why_manabi_banner_mockup.png` dan gunakan tiga aset terpisah di folder `assets/`.

## Target visual
- Pertahankan komposisi banner horizontal: area aisatsu di kiri, headline di tengah, maskot Manabi Sensei di kanan atas, lima poin keunggulan di bagian bawah, serta ornamen gelombang seigaiha.
- Palet: putih bersih sebagai dasar, merah MANABI/momiji sebagai aksen utama, navy untuk headline, emas lembut sebagai garis pemisah. Jaga kontras tetap nyaman dan profesional.
- Manabi Sensei WAJIB memakai aset `manabi_sensei_holding_book.png`: pose memegang buku MANABI dengan kedua tangan. Jangan gunakan pose lama yang hanya mengangkat telunjuk.
- Gunakan `five_book_stack.png` sebagai ilustrasi tumpukan lima buku yang pendek/ramping. Tidak boleh ada toga atau mortarboard di atas tumpukan buku.
- Gunakan `aisatsu_people.png` untuk adegan orang-orang yang saling membungkuk memberi salam di kantor Jepang. Jangan mengganti adegan dengan karakter/stock lain.
- Urutan label buku: 文法, 読解, 聴解, 漢字, 語彙. Pastikan ejaan Jepang tepat.
- Hapus seluruh ikon/dekorasi bunga sakura (🌸, cherry blossom, sakura glyph/icon/asset) dari semua canvas, card, banner, dan variasi desain MANABI yang disentuh. Jika perlu ornamen daun, gunakan momiji/maple leaf (🍁) saja.

## Scope dan aturan implementasi
1. Perbarui card “Why MANABI” dan seluruh penggunaan ikon/avatar Manabi Sensei yang merujuk pada ikon lama agar memakai aset baru `manabi_sensei_holding_book.png`.
2. Jangan mengubah identitas global, navigasi, layout halaman lain, atau fitur aplikasi di luar scope ini.
3. Pertahankan rasio, posisi, ukuran, dan fungsi card yang sudah ada; sesuaikan responsif untuk desktop/tablet/mobile tanpa menambah whitespace yang tidak perlu.
4. Gunakan aset lokal dari folder `assets/`, bukan URL eksternal atau gambar stok.
5. Pertahankan alt text aksesibel, optimasi ukuran gambar, dan nama file yang konsisten.
6. Cari semua referensi ikon Manabi Sensei lama di project (avatar, header, chat entry, floating button, card, empty state) dan ganti hanya yang memang memakai identitas maskot tersebut. Jangan mengganti ikon generik yang bukan maskot.
7. Cari semua referensi sakura/cherry blossom di seluruh canvas yang termasuk dalam project. Hapus atau ganti dengan momiji; jangan menghapus daun momiji yang sudah benar.
8. Jangan menghapus konten fitur atau teks yang sudah ada selain ornamen bunga sakura yang diminta.

## Acceptance criteria
- Maskot memegang buku terlihat jelas dan menjadi ikon resmi Manabi Sensei yang baru.
- Tumpukan buku terdiri dari lima buku tipis/ramping dan tidak memiliki toga.
- Adegan aisatsu tetap terlihat jelas.
- Tidak ada ikon/bunga sakura tersisa pada canvas yang diperbarui; momiji boleh dipertahankan.
- Tidak ada layout pecah, overflow, atau jarak kosong berlebihan.
- Semua pemakaian ikon Manabi Sensei yang relevan konsisten menggunakan aset baru.
- Jalankan pemeriksaan build/lint yang tersedia dan laporkan file yang diubah.

Sebelum coding, audit struktur project dan temukan komponen card “Why MANABI”, sumber ikon Manabi Sensei, serta seluruh referensi sakura. Setelah itu implementasikan perubahan, jangan membuat ulang fitur yang sudah ada.
