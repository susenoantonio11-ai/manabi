# Bacaan yang digulung, satu tombol Dengar, dan ukuran huruf (user 2027-01-01 11:11 dan 11:12 WIB)

Berlaku di semua halaman persiapan: Ruang Belajar (`/exam/study`, semua kelas JLPT dan bagian JFT) dan pembahasan soal yang salah (`/exam/prep`).

1. **Bacaan di dalam kotak.** Bacaan Dokkai memakai kotak yang sama dengan naskah Choukai (`.rb-script`): digulung naik turun, halamannya tidak memanjang, dan ikon layar penuh ada di pojok kotaknya. Kotaknya mengikuti baris yang sedang dibacakan dan kalimat bukti sesudah soalnya dijawab.
2. **Tanpa ikon suara per baris.** Suara cukup lewat tombol Dengar di panel atas di samping Hiragana. Tombol itu membaca bacaan, soal, lalu pilihan. Naskah Choukai ikut dibaca hanya bila sedang terbuka.
3. **Ukuran huruf.** Dulu tombolnya menyala tanpa efek karena aturannya kalah dari gaya ruang neon. Sekarang besarnya dari satu pengali, `--fz` di `prep-neon.css`: 100%, 125%, 150%, lalu kembali. Bacaan, soal, pilihan, terjemahan, dan penjelasannya ikut membesar. Pilihannya diingat di perangkat (`SIZES` di `use-prefs.ts`), dan tombol yang sama ada di `/exam/prep` (`FontButton`).

Dijaga `e2e/study-room.mjs` dan `e2e/prep-page.mjs` sampai 360 px.
