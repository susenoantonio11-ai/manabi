# 51. Roadmap Kelas per sumber materi

Aturan tetap (user antonio, 2026-12-21) untuk SEMUA halaman kelas yang memiliki Roadmap Kelas.

## Aturan

- Roadmap Kelas tidak menampilkan soal satu per satu sebagai daftar panjang. Setiap **sumber materi** tampil sebagai
  **satu entri** (contoh: file `N1.000001` dari Learning Materials). Entri itu bisa dibuka untuk melihat isinya.
- Isi sumber bertingkat: sumber -> bacaan/pelajaran -> soal. Setiap tingkat bisa dibuka dan ditutup.
- Default hanya sumber dan bacaan yang sedang dipelajari yang terbuka, supaya daftar tidak memanjang ke bawah.
- Entri sumber menampilkan judul sumber dan ringkasan (jumlah bacaan, soal terjawab / total). Semua teks hitam.
- Scroll internal `.mcl-roadmap-body`, kartu sticky setinggi layar, dan Hide/Unhide dari ClassShell tetap berlaku
  (CLAUDE.md rule 16). Halaman tidak menambah wrapper scroll sendiri.
- Soal yang sumbernya tidak diketahui dikumpulkan dalam satu entri "Sumber lain". Judul sumber tidak pernah ditebak.

## Implementasi

- Komponen bersama: `frontend/src/components/class/roadmap-source.tsx` (`RoadmapSource`, `groupBySource`), gaya
  `.mcl-source*` di akhir `globals.css`. Halaman kelas baru wajib memakainya bila roadmapnya berisi soal/bahan dari
  lebih dari satu file atau koleksi.
- Data: setiap item sesi (`GET /practice/sessions/{id}`) membawa `source_id` dan `source_title`
  (`learning_catalog_service.question_sources`). Sumber = Learning Material yang file utama atau file paketnya adalah
  dokumen/audio asal soal (judul sama dengan katalog: judul kurasi admin, selain itu nama file), atau koleksi
  Question Bank yang memuat soal itu. Hanya label, isi tidak disalin.
- Dokkai Practice (`/practice/reading/class`): sumber -> Bacaan N -> Soal N.
- Introduce to Japanese dan JFT Class: sumbernya kurikulum tetap per modul, jadi grup modul (`.mcl-group-toggle`)
  sudah setara satu entri per sumber.
- Uji backend: `tests/test_qb_transfer_fixes.py::test_session_items_carry_source_material_for_class_roadmap`.
