# 62. Opening dan penutup tetap, perubahan narasi langsung tampil

Keputusan user 2026-12-22, permanen.

## Opening dan penutup

- Teks ada di `backend/app/services/explainer_frame.py`. Selalu diputar di awal dan akhir setiap video pembahasan, di semua kelas, mode, dan bahasa pengantar.
- Diucapkan dalam bahasa Jepang oleh VOICEVOX. Terjemahan Indonesia/Inggris hanya teks di bawahnya.
- Tidak ditulis AI dan tidak disimpan di naskah, jadi tidak bisa diedit atau terhapus. Di Add Material tampil sebagai kartu terkunci.
- Salam yang terlanjur ada di dalam naskah lama (ditulis AI atau ditempel tangan) dibuang saat dibaca, supaya tidak terucap dua kali. Prompt v5 melarang AI menulis salam.
- Audionya satu untuk semua video.
- 2026-12-23: user mempersingkat opening menjadi 皆さん、こんにちは！マナビ先生です！今日も一緒に日本語を勉強していきましょう。 Penutup tidak berubah. Naskah HeyGen yang belum direkam ikut memakai salam baru, video yang sudah direkam tetap sesuai ucapannya.

## Menyimpan narasi

- Naskah tayang yang disimpan admin tetap tayang dengan isi baru. Penyimpannya adalah admin, yaitu pihak yang berhak menyetujui, jadi tidak ada persetujuan kedua. Nama dan waktunya dicatat. Perubahan yang salah (mis. ucapan kosong atau kunci berbeda dari Question Bank) ditolak dan versi tayang tetap.
- Naskah yang belum tayang tetap menunggu persetujuan. Tombol "Simpan dan tayangkan" menyimpan sekaligus menyetujui.
- Setelah disimpan, hanya ucapan yang berubah yang dibuatkan audio baru. Alamat audio adalah hash isi, jadi audio lama tidak pernah terpakai. Statusnya dibaca dari `GET /admin/explainers/{id}/audio`.
- Pemutar siswa membaca `GET /study/explainers/version` tiap 8 detik dan memuat naskah bila berubah. Adegan yang sedang diputar diulang dengan ucapan baru, adegan berikutnya memakai isi baru.

Tes: `backend/tests/test_explainers.py`, `e2e/explainer.mjs`.
