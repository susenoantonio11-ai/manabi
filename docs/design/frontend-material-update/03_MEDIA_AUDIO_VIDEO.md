# Media Support — Document, Audio, Video

## Prinsip utama

Frontend baru menjadi antarmuka untuk kemampuan ekstraksi yang sudah ada. Semua pemrosesan tetap dijalankan oleh backend/AI Worker yang telah dibangun. Claude harus menemukan pipeline aktual sebelum menyambungkan UI.

## Document
- Upload dokumen melalui endpoint yang sudah ada.
- Tampilkan status upload/extraction.
- Tampilkan hasil ekstraksi di editor.
- Pertahankan struktur halaman/teks/tabel semaksimal yang didukung pipeline.
- Jangan mengganti parser atau endpoint yang sudah ada.

## Audio
Pengalaman frontend yang diharapkan:
- Audio player.
- Waveform jika data/komponen tersedia.
- Transcript tersinkronisasi dengan timestamp jika tersedia.
- Pilihan bahasa transcript/translation jika didukung.
- Segment/topic list.
- Edit transcript dan label segmen jika API mendukung.
- Regenerate segmen hanya jika backend memiliki endpoint tersebut.
- Progress job, status, error, retry, dan resume sesuai kemampuan API aktual.

## Video
Pengalaman frontend yang diharapkan:
- Video player di editor dan preview.
- Subtitle/transcript bila dihasilkan pipeline.
- Pilihan bahasa subtitle bila tersedia.
- Content outline/segment list bila tersedia.
- Timestamp/topic markers bila tersedia.
- Pertanyaan/latihan yang terkait dengan materi video.
- Private/authorized playback sesuai kontrol akses yang sudah ada.

## Long-running jobs
- Jangan menahan request upload sampai seluruh transkripsi selesai bila sistem saat ini menggunakan asynchronous job.
- Tampilkan job ID/status/progress berdasarkan API aktual.
- Polling, websocket, SSE, atau callback harus mengikuti pola yang sudah ada.
- Jangan mengarang progress percentage jika backend tidak menyediakannya.
- Error per segmen harus ditampilkan sesuai data backend; jangan mengulang seluruh file secara otomatis jika worker mendukung retry parsial.

## Security
- Sumber media harus tetap berada pada storage privat sesuai arsitektur saat ini.
- Siswa hanya dapat memutar materi yang sudah dipublikasikan dan diizinkan.
- Jangan expose direct original-file download URL kepada Student.
- Gunakan endpoint streaming/authorization yang telah tersedia.
- Jangan membuat public bucket atau permanent public URL sebagai workaround.
