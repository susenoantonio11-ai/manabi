# 50. Add Material universal (kelas)

Paket: `docs/design/frontend-material-update/` (salinan MANABI_Frontend_Material_Update_Package, mockup `mockup-add-material.webp`).
Rute: `/course/add-material?program=&course=&class=&module=&lesson=[&item=]`, dibuka dari tombol **Tambah Materi / Add Material**
di setiap ClassShell (Introduce to Japanese, kelas JFT, Dokkai Practice, Dokkai Articles). Komponen
`frontend/src/components/class/add-material.tsx`, tujuan `lib/material-destinations.ts`, template `lib/material-templates.ts`,
gaya `.mam-*` di globals.css, e2e `e2e/add-material.mjs`.

Hanya frontend. Tidak ada endpoint, migrasi, worker, atau env baru.

## Kontrak integrasi (hasil audit repo)

| Kemampuan | Panggilan frontend | Backend yang sudah ada | Worker/service |
|---|---|---|---|
| Upload dokumen (PDF, DOCX, DOC, PPTX, XLSX, TXT, maks 25 MB) | `uploadDocument` (lib/document-upload.ts) | `POST /uploads/presign` + `POST /imports/documents/blob` (S3) atau `POST /imports/documents` (direct) | storage S3 Garage |
| Upload audio (MP3, M4A, WAV, OGG, 150 MB) / video (MP4, WEBM, MOV, 250 MB) | `uploadMedia` (lib/media-schemas.ts) | `POST /media/assets/blob` / `/media/assets/upload` | storage S3 |
| Item materi | `GET /content-studio/by-file/{source}/{id}` | content_studio.by_file | - |
| Metadata (judul, level, subjek, deskripsi, folder) | `PATCH /content-studio/items/{id}` | StudioPatch | - |
| Mulai ekstraksi/transkripsi | `POST /content-studio/items/{id}/process` (rights, extraction_mode local/ai, consent) | ProcessIn | ekstraksi dokumen (OCR lokal / AI), transkripsi Whisper di AI Worker |
| Status job, checklist, can_publish | `GET /content-studio/items/{id}` tiap 4 detik selama `uploaded/processing` | StudioDetail.jobs (progress dari backend) | - |
| Retry | `POST /content-studio/items/{id}/retry` | - | - |
| Publish | `POST /content-studio/items/{id}/publish` = Save ke Question Bank + transfer Learning Material, idempotent, 422 `publish_gate` berisi `checks` | qb.on_material_published | - |
| Media Library | otomatis dari Question Bank (PR 103) | sync_media_library | - |
| Tujuan Program/Course/Class/Module/Lesson | `GET/POST /media/folders` (path "Program / Course / Class / Module / Lesson", maks 5 tingkat) | media_service.create_folder | - |

## Aturan
- Create manually: blok editor template dijadikan file `.txt` dan lewat pipeline dokumen yang sama. Soal direview di
  Content Studio sebelum masuk Question Bank.
- Template materi hanya mengatur subjek awal dan blok editor. Classroom Layout Template belum ada di backend (gap), jadi tidak
  dibuat dan Add Material tidak pernah mengubah layout kelas.
- Preview memakai file lokal guru (object URL) dan data item asli. Tidak ada soal contoh atau progres karangan.
- Sukses publish hanya setelah respons backend: `publish_status=published` + `question_bank_id`. Tanpa record QB = status
  parsial "belum terkonfirmasi".
- Akses: halaman dibungkus AdminGate (Student Portal gate juga berlaku). Semua endpoint di atas memakai `AdminUser`,
  jadi learner mendapat 403 dari API (diuji e2e). Role sistem saat ini hanya learner/admin: label "Teacher & Official"
  = akun admin. Pembatasan Teacher per kelas belum ada (gap backend: tidak ada tabel penugasan kelas).
- Materi tampil ke siswa lewat katalog Learning Materials (level + subjek). Halaman kelas Introduce/JFT memakai kurikulum di kode,
  jadi materi baru tampil di drawer Materi kelas yang membaca katalog itu, bukan sebagai pertemuan baru di roadmap (gap).
