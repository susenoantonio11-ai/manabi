# 151. Suara jawaban マナビ先生 di chat Smart Classroom

Laporan user 2026-12-27 12:02 WIB: suara jawabannya tidak jelas, masih suara perangkat yang berbeda di setiap laptop, dan jawaban Indonesia atau Inggris terdengar seperti orang Jepang.

## Penyebab
Chat selalu meminta suara Jepang (`ja-JP`) apa pun bahasa jawabannya. Jawaban Indonesia dan Inggris tidak cocok untuk mesin Jepang di server, jadi jatuh ke suara Jepang bawaan laptop. Mikrofonnya juga mendengarkan bahasa Jepang.

## Sekarang
- Bahasa suara dibaca dari jawabannya sendiri (`answerLang` di `lib/sensei-voice.ts`), bukan dari pengaturan.
- Jawaban chat hanya memakai suara server (`answer` di `class-voice.ts`): Indonesia dan Inggris Supertonic 3, contoh Jepang di dalamnya VOICEVOX. Suara perangkat tidak dipakai. Mesin suara mati = ditulis jujur di chat, jawabannya tetap bisa dibaca.
- **Bahasa jawaban** bisa dipilih di chat kelas: 12 bahasa dari `lib/translate-langs.ts`, awalnya bahasa situs, diingat di perangkat (diminta user 12:04 WIB).
- Punya suara di server: Indonesia, Inggris, Jepang, Korea, Vietnam, Spanyol (`speech.MULTI_LANGS`). China, Thailand, Filipina, Myanmar, Khmer, dan Nepal baru tertulis, dan chat menuliskannya dengan jujur.
- Mikrofon mengikuti bahasa jawaban, sampai siswa memilih sendiri di Pengaturan ruang ("Bahasa mikrofon"). Pengenal suara browser belum tentu mendukung semua bahasa.
- Setelah dibacakan, chat menulis "Suara dibuat mesin." dengan tautan sumber (aturan 87).

## Pengujian
`node e2e/sensei-voice.mjs`: Indonesia, Inggris, Jepang, jawaban yang bahasanya berbeda dari situs, Vietnam, Myanmar (hanya tertulis), mesin suara mati, sampai 360 px.

## Mesin untuk enam bahasa yang belum bersuara (diperiksa 2026-12-27, belum diputuskan user)
- Supertonic 3 tidak mendukung China, Thailand, Filipina, Myanmar, Khmer, dan Nepal.
- Gemini 3.8 Flash TTS mendukung keenamnya. Harga resmi per 1 juta token suara: 9 dolar sampai 31 Desember 2026, 18 dolar mulai 1 Januari 2027, 25 token per detik suara. Ada tingkat gratis dengan batas pemakaian.
- VoxCPM2 (kode dan model Apache 2.0, boleh komersial) mendukung lima di antaranya, tanpa Nepal, tetapi membutuhkan kartu grafis sekitar 8 GB.
- Model MMS berlisensi CC BY-NC 4.0, jadi tidak boleh dipakai di situs komersial.
