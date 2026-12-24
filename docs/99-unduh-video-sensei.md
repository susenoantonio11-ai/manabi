# 99. Unduh video Sensei

Permintaan user 2026-12-24 19:00 WIB: hasil video Sensei yang dibuat di MANABI dapat diunduh.

## Cara memakai
Add Material > buka satu video > **Unduh video** (di samping Setujui, Tolak, Hapus). Hanya guru/official/admin, siswa tidak melihatnya. Berlaku untuk video yang dibuat di MANABI maupun yang diunggah.

## Yang diunduh
| Video | Berkas |
|---|---|
| Rekaman aslinya masih ada | Rekaman asli dari HeyGen, tanpa diolah lagi |
| Versi perbaikan kalimat, atau rekaman aslinya sudah dihapus | Video biasa berlatar putih yang dibuat AI Worker saat pertama kali diminta |

Berkas papan tidak bisa langsung diunduh, karena isinya dua gambar bertumpuk (gambar dan topeng transparansi). Nama berkas mengikuti judul materi, huruf Jepangnya tetap utuh. Papan tulis tidak ikut, dan halaman menulisnya dengan jelas.

## Kode
- `services/video_download.py`: `GET /admin/explainer-videos/{id}/download` menjawab `ready` dengan alamat bertanda tangan, atau `making`.
- `sensei_video.plain` dan tugas `manabi.plain_video` di antrean ringan (aturan 47). Tidak ada kolom database baru: berkas disimpan di samping berkas papan (`...-unduh.mp4`) dan ikut terhapus.
- `components/class/video-download.tsx`, `e2e/video-download.mjs`.

## Versi lengkap dengan papan (belum dibuat)
Percobaan 2026-12-24: papan bisa disalin menjadi gambar di Chromium, jadi video papan + Sensei bisa direkam di browser. Perekaman berjalan selama durasi videonya dan tab harus tetap terbuka. Safari belum diuji. Sebaiknya dikerjakan setelah format papan yang baru selesai.
