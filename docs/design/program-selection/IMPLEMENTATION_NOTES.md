# Catatan Integrasi MANABI

- Halaman landing page dan katalog program dapat dibuka tanpa login.
- Login tidak otomatis memberi akses penuh siswa.
- Akun tanpa enrollment aktif tetap dapat mengelola akun dan memilih program.
- Student ID diterbitkan server-side setelah enrollment pertama sah berstatus aktif.
- Satu akun mempunyai satu Student ID permanen dan dapat memiliki beberapa enrollment.
- Setiap enrollment mempunyai status dan entitlement masing-masing.
- Untuk program berbayar, aktivasi menunggu verifikasi pembayaran server-side.
- Jangan mempercayai user_id, status pembayaran, atau status enrollment yang dikirim browser.
- Otorisasi wajib ditegakkan pada backend/API.
- Harga, durasi, fasilitas, dan bundling harus berasal dari data resmi, bukan hardcode.
- Starter frontend di paket ini belum terhubung ke API dan tidak boleh dianggap siap produksi.
