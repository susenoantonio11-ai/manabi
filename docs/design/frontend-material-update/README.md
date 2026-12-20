# MANABI — Frontend Material Experience Update

Paket ini adalah dokumen kerja untuk memperbarui pengalaman **Add Material** dan tampilan Classroom MANABI agar konsisten dengan desain MANABI yang sudah berjalan.

## Tujuan

- Mengganti tampilan dan alur frontend lama untuk import dokumen/audio/video.
- Menggunakan satu halaman Add Material universal untuk seluruh program dan kelas.
- Memisahkan **Classroom Layout Template** dari **Learning Material Template**.
- Mendukung dokumen, audio, dan video melalui kemampuan backend/AI Worker yang sudah tersedia.
- Menyediakan editor, preview kelas, draft, dan publish.
- Mendistribusikan hasil publikasi ke Question Bank dan Media Library melalui mekanisme backend yang sudah ada.

## ATURAN NON-NEGOTIABLE

**Yang diperbarui hanya frontend dan alur logic interaksi frontend.**

DILARANG:
- Menghapus, mengganti, menonaktifkan, atau membangun ulang backend yang sudah ada.
- Menghapus atau mengganti API endpoint yang sudah digunakan.
- Menghapus AI Worker, worker queue, callback, token, pipeline ekstraksi, transkripsi, segmentasi, atau penyimpanan hasil.
- Menghapus fitur ekstraksi dokumen/audio/video yang sudah dibangun.
- Mengubah skema database atau migrasi tanpa audit dan persetujuan terpisah.
- Membuat implementasi backend duplikat hanya karena frontend baru membutuhkan UI berbeda.
- Mengubah kontrak API secara sepihak.

Boleh:
- Menghapus/mengganti komponen UI import lama setelah seluruh perilaku yang diperlukan sudah dipetakan.
- Mengubah routing/navigasi frontend bila diperlukan dan aman.
- Membuat komponen frontend baru, state management, validasi UI, progress UI, editor, preview, dan template selector.
- Menghubungkan UI baru ke endpoint dan job processing yang sudah ada.
- Menambahkan adapter frontend untuk menyesuaikan respons API yang sudah ada tanpa mengubah API.

## Isi paket

- `specifications/`: spesifikasi fitur, layout, template, role dan alur.
- `diagrams/`: diagram Mermaid untuk alur pengguna, arsitektur, dan audio/video.
- `implementation/`: urutan implementasi frontend dan kontrak integrasi.
- `testing/`: acceptance test dan regression checklist.
- `claude_prompts/`: prompt utama dan prompt audit bertahap untuk Claude.

## Cara menggunakan

1. Berikan repository MANABI yang terbaru kepada Claude.
2. Berikan seluruh folder paket ini atau buka `claude_prompts/MASTER_PROMPT_CLAUDE.md`.
3. Minta Claude melakukan audit terlebih dahulu, bukan langsung mengubah kode.
4. Pastikan Claude melaporkan endpoint, komponen, worker, dan pipeline yang ditemukan.
5. Minta implementasi frontend bertahap dengan regression test.
6. Review perubahan sebelum deploy ke VPS.

Dokumen ini adalah spesifikasi dan instruksi kerja, bukan klaim bahwa fitur sudah diterapkan di repository.
