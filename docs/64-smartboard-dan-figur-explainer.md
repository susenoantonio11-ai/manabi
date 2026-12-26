# 64. Smartboard dan figur マナビ先生 di Explainer

> Diperbarui oleh docs/139 (2026-12-26): foto Sensei di papan bersuara dihapus. Figur hanya tersisa di video Sensei.

Keputusan user 2026-12-22, berlaku di semua halaman kelas. Dokumen ini mengalahkan docs/59 dan docs/60 bila berbeda.

| Bagian | Aturan |
| --- | --- |
| Tombol masuk dan keluar | "Masuk Smart Classroom" dan "Keluar Smart Classroom" (EN: Enter / Leave Smart Classroom) |
| Kepala ruang | Tanpa lambang dan tagline MANABI (user 2026-12-22 17:51 WIB). Satu baris: garis merah + "Smart Classroom", judul materi, timer, status AI dan video, Pengaturan, Keluar. Tab aktif hijau penuh |
| Tab pertama | "Smartboard" di semua bahasa, dulu Whiteboard / Papan Tulis |
| Avatar kimono di kiri | Dihapus bersama asetnya. Status mikrofon, sumber suara, dan tombol Hentikan pindah ke baris tipis di atas papan, hanya tampil saat dipakai |
| "Sensei, jelaskan" di Smartboard | Jawaban hanya tulisan di Team Sensei. Pertanyaan tertulis di tab ini juga tidak dibacakan. "Bacakan papan" dan pertanyaan lewat mikrofon tetap bersuara karena diminta siswa |
| Papan Pembahasan | Figur Sensei baru di kanan papan. Hanya mulut yang bergerak |
| Garis play | Satu garis menyambung. Klik garis atau tombol panah = pindah adegan |
| Mode penjelasan | Hanya di Add Material. Siswa mendapat naskah yang terakhir disetujui atau disimpan admin (`published` mengurutkannya) |

## Mulut figur

Pengukur suara di `lib/sensei-voice.ts` tidak diubah dan tetap mengisi `--mouth` (0..1). `SenseiPresenter` menampilkan
7 bingkai mulut, dari tertutup sampai terbuka. Semua bingkai dibuat dari gambar user yang sama dengan menggeser bibir
bawah dan dagu, lihat `docs/design/sensei-presenter/build_assets.py`. Mulut mengikuti keras-pelan suara, jangan disebut
sinkron bibir.

Tes: `e2e/explainer.mjs`, `backend/tests/test_explainers.py`.
