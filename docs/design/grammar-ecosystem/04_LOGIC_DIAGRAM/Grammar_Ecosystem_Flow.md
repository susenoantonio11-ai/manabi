
# MANABI Grammar — alur logika

```mermaid
flowchart TD
  A[Learning Center] --> B[Grammar Hub]
  B --> C[Grammar Learning]
  B --> D[Grammar Practice]
  C --> E[Filter JLPT level / tema / jadwal]
  E --> F[Class Grammar]
  F --> G[Roadmap hide / unhide]
  F --> H[Class / Slide / Materi / Latihan / Pembahasan]
  H --> I[Hiragana toggle + Language Switcher + Audio Reader]
  F --> J[Panel kanan + Manabi Sensei]
  D --> K[Pilih JLPT atau JFT]
  K --> L[Filter bank soal sesuai metadata program]
  L --> M[Roadmap Latihan 1..n]
  M --> N[Kerjakan soal]
  N --> O[Submit]
  O --> P[Question Bank engine: nilai, pembahasan, attempt, progress]
  Q[Guru / Official / Admin] --> R[Tambah Materi Grammar]
  R --> S[Input manual atau impor PDF + ekstraksi]
  S --> T[Review/edit hasil ekstraksi]
  T --> U[Tambah contoh, soal, gambar/audio]
  U --> V[Simpan Draft atau Publikasikan]
  V --> W[RBAC + backend validation]
  W --> X[Existing S3 storage]
  X --> Y[Metadata/relasi PostgreSQL]
  Y --> Z[Resources Studio Media Library]
  Y --> AA[Existing Question Bank]
  Z --> AB[Status sinkronisasi dikonfirmasi backend]
  AA --> AB
```

## Alur ringkas
1. Siswa masuk Grammar Hub dan memilih Learning atau Practice.
2. Learning: pilih program/level/tema; sistem membuka kelas dan pertemuan aktif.
3. Roadmap bisa disembunyikan untuk memperbesar kanvas, lalu dimunculkan kembali tanpa kehilangan posisi.
4. Materi memanggil fitur hiragana, Language Switcher, Audio Reader, dan Manabi Sensei yang sudah ada.
5. Practice: pilih JLPT/JFT terlebih dahulu; filter soal berdasarkan metadata yang benar; submit menggunakan engine Question Bank eksisting.
6. Guru/admin membuat materi melalui halaman khusus; teks manual atau PDF extraction; tambah contoh, soal dan media.
7. Backend memeriksa role dan validasi; file disimpan melalui S3 service eksisting, metadata di PostgreSQL.
8. Publish meneruskan materi ke Media Library dan soal ke Question Bank; retry harus idempotent.
9. UI hanya menampilkan sukses setelah menerima konfirmasi backend.
