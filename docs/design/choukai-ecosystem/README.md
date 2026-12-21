# MANABI Choukai Studio — End-to-End Design & Implementation Pack

Paket ini mendefinisikan ekosistem Choukai (聴解) dari halaman siswa sampai workflow guru/admin.

## Isi
- `01_MOCKUPS/`: overview dan referensi visual halaman satu per satu.
- `02_DESIGN_CODE/`: design tokens, CSS, komponen React/TypeScript referensi, dan kontrak interaksi.
- `03_WORKFLOW_DIAGRAMS/`: diagram Mermaid untuk navigasi, audio, upload, storage, dan publikasi.
- `04_FEATURE_SPEC/`: spesifikasi fitur, role, data lifecycle, acceptance behaviour.
- `05_MASTER_PROMPT/`: master prompt Claude Code end-to-end.
- `06_QA/`: checklist QA dan regression.

## Aturan implementasi
1. Audit repo MANABI aktual terlebih dahulu. Jangan mengasumsikan path, schema, endpoint, role, bucket, atau nama service.
2. Gunakan kembali fitur yang sudah berjalan: audio upload/recording, PDF scan/extraction, OCR, transcript editor, S3 Awan VPS, Media Library, Question Bank, auth/RBAC, Manabi-sensei, language switcher, dan komponen Hiragana.
3. Jangan mengganti atau menduplikasi pipeline yang sudah ada.
4. File binary disimpan di object storage S3 Awan VPS. PostgreSQL menyimpan metadata, relasi, status, dan audit trail; bukan blob audio/PDF/gambar.
5. Semua upload oleh guru/admin harus melalui backend terautentikasi, validasi, dan signed upload/download flow. Browser tidak pernah menerima secret S3.
6. Publikasi mengirim metadata dan relasi ke Media Library serta soal terstruktur ke Question Bank melalui integrasi existing, idempotent dan dapat diretry.
7. Jangan hapus atau mengubah data existing. Jangan menjalankan perintah destruktif.

Mockup merupakan referensi desain, bukan bukti bahwa endpoint/backend sudah tersedia. Sesuaikan implementasi dengan hasil audit kode aktual.
