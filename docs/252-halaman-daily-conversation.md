# 252. Halaman utama Daily Conversation Class

Diminta user 2027-01-02 12:15 WIB, disuruh kerjakan 12:48 WIB ("rampingkan lagi designnya, buat tampilannya menarik dan professional"). Menggantikan pintu yang langsung mengarahkan di docs/160 untuk `/practice/choukai`.

## Isi halaman

1. **Lima tempat**: minimarket N5, klinik gigi N4, rumah N3, kantor N2, radio N1. Percakapannya diputar di dalam gambar, mulut yang sedang berbicara bergerak, kalimat dan artinya tampil di bawahnya, lalu siswa menjawab satu pertanyaan.
2. **Satu percakapan, lima langkah**: 聞く, 答える, 読む, まねる, 話す dalam satu baris tipis.
3. **Kelas bicara bersama Sensei**: awal kelas 話す (docs/249) yang benar-benar berjalan. Rekaman, cabang jawaban, dan pencocokan ucapannya sama dengan di kelas (`speak-data.ts`), bisa dijawab dengan mikrofon atau pilihan, dan berhenti sebelum menelepon アンディさん.
4. **Bentuk lengkap dan bentuk ucap**, berdampingan dengan **jawab cepat** tanpa tulisan.
5. **Satu kelas**: isi dan harga dari `program_packages`, belum ada = "Harga segera diumumkan".

## Keputusan user

- Bagian "Lima simpul" dan buku 会話 tidak dipasang karena kurikulumnya belum lengkap (12:28 WIB).
- Kelas bicara tampil dengan audio dan gerakan seperti benaran (12:29 dan 12:30 WIB).

## Kode

- `frontend/src/components/landing/conversation/`. Gambar tempat di `scenes.json`, dibuat `docs/design/conversation-landing/make.py`, gambar vektor buatan MANABI.
- Di luar shell aplikasi seperti `/kanji-vocabulary`, kerangkanya `landing-frame.tsx`.
- Tautan yang membawa level atau isi (`/practice/choukai?level=3`) tetap langsung ke ruang kelas, dijaga `proxy.ts` dan `doorTarget()`.
- Ruang kelas menerima `step=form&do=speak` untuk langsung membuka 話す di percakapan N5 "Di toko".
- Hanya satu suara berbunyi di halaman ini: memutar contoh lain menjeda kelas bicara.

## Uji

`e2e/conversation-landing.mjs` (juga bisa diarahkan ke situs asli dengan `BASE_URL`), `e2e/class-entry.mjs`, `e2e/guest-room.mjs`, `e2e/top-menu.mjs`.
