# Choukai Studio — Workflow diagrams

## 1. Navigasi siswa
```mermaid
flowchart TD
 A[Learning Center] --> B[Choukai Studio]
 B --> C[Choukai Learning]
 B --> D[Choukai Practice]
 C --> E[Filter sumber dan JLPT N5-N1]
 E --> F[Detail materi]
 F --> G[Audio player]
 F --> H[Transkrip / Furigana / Terjemahan]
 F --> I[Manabi-sensei]
 D --> J[Pilih JLPT atau JFT]
 J --> K[Pilih level]
 K --> L[Ruang kelas / Roadmap]
 L --> M[Dengarkan audio soal]
 M --> N[Pilihan jawaban di bawah audio]
 N --> O[Pembahasan dan hasil]
```

## 2. Input dan publikasi materi guru/admin
```mermaid
flowchart TD
 A[Guru / Official / Admin] --> B[Otorisasi RBAC]
 B -->|Diizinkan| C[Form materi Choukai]
 B -->|Ditolak| X[403 - tanpa akses]
 C --> D[Metadata track, level, latihan]
 D --> E[Upload atau rekam/impor audio]
 E --> F[Validasi format, MIME, ukuran, durasi]
 F --> G[Simpan binary ke S3 Awan VPS]
 G --> H[Simpan metadata ke PostgreSQL]
 H --> I[Transkrip manual atau impor PDF/OCR existing]
 I --> J[Review dan koreksi transkrip]
 J --> K[Buat soal, opsi, kunci, pembahasan]
 K --> L[Preview dan validasi]
 L --> M[Draft]
 L --> N[Publish]
 N --> O[Sinkronisasi Media Library]
 N --> P[Sinkronisasi Question Bank]
 O --> Q[Materi tersedia untuk siswa]
 P --> Q
```

## 3. Runtime audio
```mermaid
sequenceDiagram
 participant S as Siswa
 participant UI as Choukai UI
 participant API as MANABI API
 participant O as S3 Awan VPS
 S->>UI: Buka materi
 UI->>API: Minta metadata dan akses
 API->>O: Resolve signed URL
 O-->>UI: URL akses audio terbatas
 UI->>S: Player dan kontrol transkrip
 S->>UI: Play, seek, speed, hide transcript
 UI->>S: Audio dan tampilan sesuai preferensi
 S->>UI: Tanya マナビ先生
 UI->>API: Konteks materi + pertanyaan
 API-->>UI: Penjelasan AI
```

## 4. Sync idempotent
```mermaid
flowchart LR
 A[Draft direview] --> B[Publish]
 B --> C[Catat event/outbox]
 C --> D[Upsert Media Library]
 C --> E[Upsert Question Bank]
 D --> F[Status sinkronisasi]
 E --> F
 F -->|Sukses| G[Published]
 F -->|Gagal sebagian| H[Retry tujuan gagal]
 H --> C
```
