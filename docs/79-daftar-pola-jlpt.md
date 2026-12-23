# 79. Daftar pola kalimat JLPT N5 sampai N1 di Add Material

Permintaan user 2026-12-23 12:43 WIB: petakan pola kalimat per level JLPT, cukup nama polanya, dan daftar itu langsung muncul
saat memilih level dan pola, supaya tidak perlu mengetik ulang.

- Data: `backend/app/data/grammar_catalog.txt`. Sumber, lisensi, dan aturan level: `backend/app/data/NOTICE.md`.
- Loader: `services/grammar_catalog.py`. API: `GET /admin/explainers/patterns?program=&level=` (AdminUser).
- Daftar hanya nama. Tidak ditulis ke `grammar_patterns`, jadi siswa tidak pernah melihat pola kosong. Pola masuk ke database
  saat guru memakainya: diisi AI, diisi sendiri, atau langsung lewat unggah video HeyGen (alur docs/70, tidak berubah).
- Pola yang sudah ada di database dipakai dan tidak digandakan, termasuk bila levelnya berbeda. Level pilihan guru tetap berlaku.
- Pola yang dipilih di satu kartu berlaku juga di kartu lain. Tempat menulis pola baru tetap ada (aturan 41).
- Level selalu disebut perkiraan, karena JLPT tidak menerbitkan daftar resmi sejak 2010.
