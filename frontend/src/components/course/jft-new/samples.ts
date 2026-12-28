/** Contoh soal buatan MANABI, satu per bagian ujian. */
export type Sample = { ja: string; name: string; tests: string; before: string; ask: string; options: string[]; right: number; why: string; learn: [string, string][] };
export const SAMPLES: Sample[] = [
  {
    ja: "文字と語彙", name: "Huruf dan kosakata", tests: "Arti kata, pemakaian kata, dan cara baca kanji dasar.",
    before: "", ask: "部屋が暗いので、電気を（　　）ください。", options: ["あけて", "つけて", "とって", "のって"], right: 1,
    why: "Lampu dinyalakan dengan つける. あける dipakai untuk membuka pintu atau jendela.",
    learn: [["Kotoba", "/course/jft/vocabulary"], ["Kanji", "/course/jft/kanji"]],
  },
  {
    ja: "会話と表現", name: "Percakapan dan ungkapan", tests: "Tata bahasa dan ungkapan yang pas di dalam percakapan.",
    before: "「この資料、コピーしましょうか。」", ask: "「（　　）。3枚お願いします。」", options: ["いただきます", "おだいじに", "ありがとうございます", "ごめんください"], right: 2,
    why: "Temanmu menawarkan bantuan, jadi jawab dengan terima kasih, lalu sebutkan jumlahnya.",
    learn: [["Bunpou", "/course/jft/grammar"]],
  },
  {
    ja: "聴解", name: "Mendengar", tests: "Percakapan, instruksi, dan pengumuman di tempat umum.",
    before: "audio", ask: "電車は何番線に来ますか。", options: ["1番線", "2番線", "3番線", "4番線"], right: 1,
    why: "Yang diucapkan: まもなく、2番線に電車がまいります。まいります adalah bentuk sopan dari 来ます.",
    learn: [["Choukai", "/course/jft/choukai"]],
  },
  {
    ja: "読解", name: "Membaca", tests: "Pesan singkat, pengumuman, jadwal, dan papan informasi.",
    before: "営業時間　10:00～20:00\n本日は17時に閉店します。", ask: "今日は何時まで開いていますか。", options: ["10時", "12時", "17時", "20時"], right: 2,
    why: "Jam biasanya sampai 20.00, tetapi 本日 (hari ini) tokonya tutup jam 17.00.",
    learn: [["Dokkai", "/course/jft/reading"]],
  },
];
