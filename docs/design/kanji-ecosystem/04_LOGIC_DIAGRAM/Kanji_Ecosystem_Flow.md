# MANABI Kanji Ecosystem — Logic Flow

```mermaid
flowchart TD
  A[Learning Center] --> B[Kanji Hub]
  B --> C[Kanji Learning]
  B --> D[Kanji Practice]
  C --> E[Kanji Class Shared Layout]
  D --> E
  E --> F[Roadmap Hide / Unhide]
  E --> G[Class / Slide / Materi / Latihan / Pembahasan]
  E --> H[Right Panel: Peserta, Chat, Materi, Tugas, Catatan]
  E --> I[Manabi-sensei]
  E --> J[Language Switcher + Furigana Toggle + Audio Reader]
  E --> K[Existing Kanji Stroke Order Video]
  E --> L{Role Guru / Official / Admin?}
  L -->|Ya| M[Tambah Materi]
  L -->|Tidak| N[Siswa: tombol tidak dirender]
  M --> O[Input Manual / Import PDF / Pilih Asset]
  O --> P[Validasi & Draft]
  P --> Q[Upload melalui S3 Awan VPS]
  Q --> R[Metadata & Relasi di Database]
  R --> S[Review / Jadwalkan / Publikasi]
  S --> T[Resources Studio Media Library]
  S --> U[Question Bank]
  D --> V[Question Bank Existing]
  V --> W[Jawaban, Pembahasan, Skor, Progress]
  M --> X[Backend RBAC]
  X -->|Siswa| Y[403 Forbidden]
```

## Alur penting
1. User memilih Kanji Hub lalu Learning atau Practice.
2. Kedua kelas menggunakan shared class layout dan fitur inti yang sama.
3. Roadmap dapat disembunyikan untuk memperluas area materi.
4. Video stroke-order menggunakan player dan data existing.
5. Guru/Official/Admin melihat tombol Tambah Materi di kedua kelas.
6. Siswa tidak melihat tombol; backend tetap memvalidasi semua endpoint.
7. File binary disimpan melalui S3 Awan VPS; database menyimpan metadata dan relasi.
8. Materi terbit disinkronkan ke Media Library; soal menggunakan Question Bank existing.
