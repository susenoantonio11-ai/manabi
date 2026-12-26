/** Teks Introduce to Japanese (docs/117) dalam tiga bahasa. Isi Jepangnya di intro-data.ts. */
import type { AuthLocale } from "@/lib/i18n/auth-i18n";
import type { PairId } from "./intro-data";
import type { NameKind } from "./name-kana";

export const LEARN = ["write", "sound", "words", "beats", "greet"] as const;
export const PRACTICE = ["quiz", "listen", "arrange", "cards"] as const;
export type LearnAct = (typeof LEARN)[number];
export type PracticeAct = (typeof PRACTICE)[number];

export type IntroText = {
  title: [string, string];
  lead: string;
  doorBody: string;
  enter: string;
  look: string;
  next: string;
  first: string;
  allDone: string;
  nextLesson: string;
  firstLesson: string;
  hiragana: string;
  katakana: string;
  play: string;
  stop: string;
  failed: string;
  nameTitle: string;
  nameBody: string;
  nameLabel: string;
  nameSamples: string;
  nameEmpty: string;
  nameCell: string;
  pause: string;
  nameWhy: Record<NameKind, string>;
  nameFar: string;
  firstSentence: string;
  iAm: string;
  hearName: string;
  rewrite: string;
  nameNote: string;
  streetTitle: string;
  streetBody: string;
  afterLesson: string;
  reads: string[];
  pickLesson: string;
  lessonN: string;
  shopOpen: string;
  shopShut: string;
  shopUnread: string;
  shopMissing: string;
  shopCount: string;
  shops: [meaning: string, note: string][];
  startLesson: string;
  streetNote: string;
  roomTitle: string;
  roomBody: string;
  learn: string;
  practice: string;
  act: Record<LearnAct | PracticeAct, string>;
  actNote: Record<PracticeAct, string>;
  toClass: Record<PracticeAct, string>;
  pickLetter: string;
  letterN: string;
  model: string;
  modelN: string;
  yourTurn: string;
  writeOver: string;
  modelAlt: string;
  paperAlt: string;
  replay: string;
  hear: string;
  erase: string;
  useFinger: string;
  strokeOf: string;
  strokeRight: string;
  strokeMany: string;
  addK: string;
  tapLetter: string;
  firstWords: string;
  lessonWords: string;
  beatAsk: string;
  pickPair: string;
  beatPairs: string[];
  beats: [string, string][];
  greetAsk: string;
  greetings: string[];
  quizAsk: string;
  pickOne: string;
  quizRight: string;
  quizWrong: string;
  nextLetter: string;
  listenAsk: string;
  playSound: string;
  listenHint: string;
  listenRight: string;
  listenWrong: string;
  nextSound: string;
  arrangeAsk: string;
  arrangeHint: string;
  arrangeMore: string;
  arrangeRight: string;
  arrangeWrong: string;
  yourWord: string;
  empty: string;
  nextWord: string;
  cardAsk: string;
  cardFlip: string;
  grades: string[];
  cardSource: string;
  cardSources: { lesson: string; due: string; missed: string };
  cardOf: string;
  cardsDone: string;
  cardsNone: { lesson: string; due: string; missed: string };
  again: string;
  drillModes: string;
  boardTitle: string;
  boardSteps: string;
  nextStep: string;
  nextLessonBtn: string;
  explainPrompt: string;
  kanaDesc: { hiragana: string; katakana: string };
  twinTitle: string;
  twinBody: string;
  table: { hiragana: string; katakana: string };
  tableBody: string;
  pickScript: string;
  legend: { known: string; review: string; new: string };
  legendN: string;
  resume: string;
  repeatToday: string;
  repeatSample: string;
  repeatOwn: string;
  repeatNone: string;
  alsoRepeat: string;
  repeatN: string;
  pairLabel: string;
  pairs: Record<PairId, string>;
  reviewSample: string;
  reviewOwn: string;
  goalTitle: string;
  goalPace: string;
  letters: string;
  goalTarget: string;
  targets: [string, string];
  goalBy: string;
  goalDays: string;
  goalOr: string;
  goalEnd: string;
  plan: string;
};

const id: IntroText = {
  title: ["Introduce", "to Japanese"],
  lead: "Untuk kamu yang belum mengenal satu huruf Jepang pun. Mulai dari menulis namamu sendiri, lalu membaca papan nama toko, sampai menyapa orang.",
  doorBody: "Semua pelajaran dasar berlangsung di kelas ini: mengenal huruf, menulisnya, mendengar bunyinya, lalu berlatih.",
  enter: "Masuk Smart Classroom",
  look: "Lihat isi kelasnya",
  next: "Pelajaranmu berikutnya",
  first: "Coba dengar dulu",
  allDone: "Semua huruf sudah kamu pelajari. Lanjutkan ke hari berikutnya di kelas, atau tekan hurufnya untuk mengulang.",
  nextLesson: "{s} pertemuan {n}, {a} sampai {b}. Tekan untuk mendengar.",
  firstLesson: "Hiragana pertemuan 1, lima vokal. Tekan untuk mendengar.",
  hiragana: "Hiragana",
  katakana: "Katakana",
  play: "Dengarkan",
  stop: "Hentikan",
  failed: "Suaranya tidak bisa diputar. Coba tekan sekali lagi.",
  nameTitle: "Huruf pertamamu adalah namamu",
  nameBody: "Orang Jepang menulis nama dari luar negeri dengan katakana. Ketik nama panggilanmu, lalu lihat hurufnya ditulis satu per satu.",
  nameLabel: "Nama panggilan",
  nameSamples: "Contoh nama",
  nameEmpty: "Ketik namamu dengan huruf Latin.",
  nameCell: "Huruf {k}, dibaca {r}",
  pause: "jeda",
  nameWhy: {
    v: "Vokal Jepang ada lima: a, i, u, e, o. Bunyinya dekat dengan vokal Indonesia, jadi kamu sudah punya modalnya.",
    p: "{k} dibaca {r}. Satu huruf Jepang biasanya langsung memuat konsonan dan vokalnya.",
    l: "Bahasa Jepang tidak membedakan l dan r. Jadi {s} ditulis {k} dan dibaca {r}.",
    x: "Huruf Jepang hampir selalu membawa vokal, dan l ditulis seperti r. Jadi l di sini menjadi {k}, dibaca {r}.",
    e: "Huruf Jepang hampir selalu membawa vokal. Jadi {s} di sini menjadi {k}, dibaca {r}.",
    n: "ン adalah satu-satunya huruf yang tidak membawa vokal. Bunyinya seperti n atau ng.",
    q: "ッ kecil tidak berbunyi. Artinya berhenti satu ketukan sebelum huruf berikutnya.",
  },
  nameFar: "{s} ditulis {k} dan dibaca {r}, bunyi yang paling dekat dalam bahasa Jepang.",
  firstSentence: "Kalimat pertamamu",
  iAm: "Saya {n}.",
  hearName: "Dengar namanya",
  rewrite: "Tulis ulang",
  nameNote: "Tulisan nama ini perkiraan dari bunyinya. Untuk dokumen resmi, ikuti ejaan yang sudah kamu pakai di dokumenmu.",
  streetTitle: "Satu jalan, delapan papan nama",
  streetBody: "Setiap toko terbuka begitu kamu bisa membaca namanya. Pilih pertemuannya, lalu tekan satu toko.",
  afterLesson: "Setelah pertemuan {n}",
  reads: ["あ sampai お", "あ sampai こ", "あ sampai そ", "あ sampai と", "あ sampai の", "あ sampai ほ", "あ sampai も", "あ sampai よ", "あ sampai ろ", "semua 46 huruf dasar", "huruf dasar dan が sampai ご", "huruf dasar dan が sampai ぞ", "huruf dasar dan が sampai ど", "huruf dasar dan が sampai ぼ", "huruf dasar, が sampai ぼ, dan ぱ sampai ぽ", "きゃ sampai ちょ juga", "きゃ sampai りょ juga", "semua huruf gabungan, sampai ぴょ", "semua hiragana, termasuk っ dan bunyi panjang"].map((x) => `, kamu bisa membaca ${x}.`),
  pickLesson: "Pilih pertemuan",
  lessonN: "Pertemuan {n}",
  shopOpen: "Toko {w}, sudah terbuka",
  shopShut: "Toko {w}, belum terbuka",
  shopUnread: "Belum terbaca",
  shopMissing: "Kurang huruf {k}. Toko ini terbuka di pertemuan {n}.",
  shopCount: "{n} dari 8 toko sudah terbuka.",
  shops: [
    ["sushi", "Dua huruf dari baris さ."],
    ["ikan", "Tulisan ini biasanya dipasang di toko ikan."],
    ["toko bunga", "はな artinya bunga, dan や di belakangnya berarti toko."],
    ["obat", "Cari tulisan ini waktu kamu butuh apotek."],
    ["buku", "ん menutup kata ini. Bunyinya satu ketukan penuh."],
    ["mi soba", "は diberi dua garis kecil menjadi ば."],
    ["tempura", "ふ diberi lingkaran kecil menjadi ぷ."],
    ["teh", "ち bertemu ゃ kecil, lalu dibaca satu ketukan: cha."],
  ],
  startLesson: "Mulai pertemuan {n}",
  streetNote: "Banyak toko di Jepang juga menulis namanya dengan kanji, dan itu mulai kamu pelajari pada hari 16.",
  roomTitle: "Belajar dan latihan di satu kelas",
  roomBody: "Setiap baris huruf kamu tulis dan dengar dulu, lalu kamu latih sampai hafal. Coba baris か dari pertemuan 2 di sini.",
  learn: "Belajar",
  practice: "Latihan",
  act: { write: "Tulis", sound: "Bunyi", words: "Kata pertama", beats: "Ketukan", greet: "Salam", quiz: "Tebak huruf", listen: "Dengar dan pilih", arrange: "Susun kata", cards: "Flashcard" },
  actNote: { quiz: "Lihat hurufnya, pilih bacaannya", listen: "Dengar bunyinya, pilih hurufnya", arrange: "Rangkai huruf menjadi kata", cards: "Kartu huruf yang muncul lagi pada harinya" },
  toClass: { quiz: "Lanjut tebak huruf di Smart Classroom", listen: "Lanjut dengar dan pilih di Smart Classroom", arrange: "Susun kata lain di Smart Classroom", cards: "Buka flashcard di Smart Classroom" },
  pickLetter: "Pilih huruf",
  letterN: "Huruf {r}",
  model: "Contoh",
  modelN: "{n} goresan",
  yourTurn: "Giliranmu",
  writeOver: "tulis di atas huruf abu-abu",
  modelAlt: "Urutan goresan {k}",
  paperAlt: "Kertas menulis {k}",
  replay: "Putar ulang",
  hear: "Dengar",
  erase: "Hapus",
  useFinger: "Pakai jari atau tetikus.",
  strokeOf: "Goresan {a} dari {n}.",
  strokeRight: "Pas, {n} goresan.",
  strokeMany: "Terlalu banyak. Huruf ini hanya {n} goresan.",
  addK: "Tambahkan k di depan vokal, jadilah baris か. Tekan setiap huruf untuk mendengarnya.",
  tapLetter: "Tekan setiap huruf untuk mendengarnya, lalu tirukan.",
  firstWords: "Baru sepuluh huruf, tetapi sudah bisa membaca lima kata ini.",
  lessonWords: "Kata yang memakai huruf pertemuan ini. Tekan untuk mendengarnya.",
  beatAsk: "Satu kotak adalah satu ketukan. Kurang satu ketukan, artinya berubah.",
  pickPair: "Pilih pasangan",
  beatPairs: ["Bibi dan nenek", "Datang dan prangko", "Salju dan keberanian"],
  beats: [["bibi", "nenek"], ["kemarilah", "prangko"], ["salju", "keberanian"]],
  greetAsk: "Lima ucapan yang langsung terpakai di hari pertama.",
  greetings: ["Selamat pagi, ke guru atau atasan", "Salam kenal, saat pertama bertemu", "Permisi, atau maaf", "Terima kasih", "Diucapkan sebelum makan"],
  quizAsk: "Huruf ini dibaca apa?",
  pickOne: "Pilih satu jawaban.",
  quizRight: "Benar, {k} dibaca {r}.",
  quizWrong: "Belum tepat. {k} dibaca {r}.",
  nextLetter: "Huruf berikutnya",
  listenAsk: "Dengarkan, lalu pilih hurufnya.",
  playSound: "Putar bunyinya",
  listenHint: "Boleh diputar berapa kali pun.",
  listenRight: "Benar, itu {k}, dibaca {r}.",
  listenWrong: "Yang kamu pilih {k}, dibaca {r}. Dengarkan lagi.",
  nextSound: "Bunyi lain",
  arrangeAsk: "Susun kata yang artinya",
  arrangeHint: "Tekan hurufnya berurutan.",
  arrangeMore: "Masih kurang {n} huruf.",
  arrangeRight: "Benar, {k} artinya {m}.",
  arrangeWrong: "Belum tepat. Tekan huruf di atas untuk mengembalikannya.",
  yourWord: "Susunanmu: {k}",
  empty: "kosong",
  nextWord: "Kata lain",
  cardAsk: "Baca hurufnya, lalu balik kartunya.",
  cardFlip: "Balik kartu {k}",
  grades: ["Lupa", "Sulit", "Ingat", "Mudah"],
  cardSource: "Pilih kartu",
  cardSources: { lesson: "Pertemuan ini", due: "Jadwal hari ini", missed: "Yang masih salah" },
  cardOf: "Kartu {n} dari {total}",
  cardsDone: "Selesai, {n} kartu sudah kamu nilai.",
  cardsNone: { lesson: "Belum ada kartu.", due: "Tidak ada kartu yang dijadwalkan hari ini.", missed: "Tidak ada huruf yang masih salah." },
  again: "Ulangi",
  drillModes: "Jenis latihan",
  boardTitle: "Huruf Interaktif",
  boardSteps: "Langkah belajar huruf",
  nextStep: "Lanjut",
  nextLessonBtn: "Pertemuan berikutnya",
  explainPrompt: "Jelaskan huruf {s} {a} sampai {b} dalam bahasa Indonesia untuk pemula: bunyinya, urutan goresannya, dan huruf mana yang mudah tertukar.",
  kanaDesc: {
    hiragana: "Hiragana dipakai untuk menulis kata-kata asli Jepang dan akhiran tata bahasa.",
    katakana: "Katakana dipakai untuk kata serapan dan nama dari luar negeri. Bunyinya sama dengan hiragana, dan garis ー memanjangkan bunyi sebelumnya.",
  },
  twinTitle: "Huruf kembar yang tidak lagi tertukar",
  twinBody: "Setiap huruf yang salah kamu baca dicatat, lalu dipasangkan dengan huruf yang mirip supaya kelihatan bedanya.",
  table: { hiragana: "Tabel hiraganamu", katakana: "Tabel katakanamu" },
  tableBody: "46 huruf dasar. Tekan untuk mendengar.",
  pickScript: "Pilih tabel huruf",
  legend: { known: "sudah hafal", review: "perlu diulang", new: "belum dipelajari" },
  legendN: "{a} hafal|{b} diulang|{c} belum",
  resume: "Lanjut di Smart Classroom",
  repeatToday: "Perlu diulang hari ini",
  repeatSample: "Empat pasang yang sering tertukar.",
  repeatOwn: "Diambil dari huruf yang terakhir kamu jawab salah.",
  repeatNone: "Belum ada huruf yang salah. Ini pasangan yang sering tertukar.",
  alsoRepeat: "Huruf lain yang perlu diulang:",
  repeatN: "Ulangi {n} huruf",
  pairLabel: "{a} dan {b}",
  pairs: {
    "sa-ki": "き punya dua garis mendatar, さ hanya satu.",
    "me-nu": "Ekor ぬ berputar membentuk lingkaran kecil, め tidak.",
    "ha-ho": "ほ punya garis tambahan di atas, dan garis tegaknya tidak menembus.",
    "a-o": "お punya satu titik di kanan atas, あ tidak.",
    "wa-ne": "Ekor ね berputar membentuk lingkaran kecil, わ berhenti terbuka.",
    "ro-ru": "る ditutup lingkaran kecil di bawah, ろ berhenti terbuka.",
    "chi-sa": "Perut ち menghadap ke kanan, perut さ menghadap ke kiri.",
    "i-ri": "Garis kiri い lebih panjang, garis kanan り yang lebih panjang.",
    "shi-tsu": "Dua garis pendek シ berjajar ke bawah, garis pendek ツ berjajar ke samping.",
    "so-n": "Garis panjang ソ ditarik dari atas ke bawah, garis panjang ン dari bawah ke atas.",
    "ku-ta": "タ punya satu garis kecil di tengah, ク tidak.",
    "u-wa": "ウ punya garis tegak kecil di atasnya, ワ tidak.",
  },
  reviewSample: "Contoh siswa. Setelah kamu berlatih di kelas, yang tampil adalah catatan belajarmu sendiri.",
  reviewOwn: "Catatanmu tersimpan di perangkat ini.",
  goalTitle: "Berapa huruf sehari yang kamu sanggup?",
  goalPace: "Huruf baru setiap hari",
  letters: "{n} huruf",
  goalTarget: "Yang ingin kamu kuasai",
  targets: ["Hiragana", "Hiragana dan katakana"],
  goalBy: "Kalau mulai hari ini, {n} huruf dasar selesai",
  goalDays: "{n} hari belajar. Setelah itu kamu siap masuk",
  goalOr: "atau",
  goalEnd: ".",
  plan: "Buat rencana belajar",
};

const en: IntroText = {
  title: ["Introduce", "to Japanese"],
  lead: "For anyone who does not know a single Japanese letter yet. Start by writing your own name, then read shop signs, and end up greeting people.",
  doorBody: "Every beginner lesson takes place in this classroom: meet the letters, write them, hear them, then practise.",
  enter: "Enter Smart Classroom",
  look: "See what is inside",
  next: "Your next lesson",
  first: "Have a listen first",
  allDone: "You have learned every letter. Go on to the next day in the class, or press a letter to review it.",
  nextLesson: "{s} lesson {n}, {a} to {b}. Press to listen.",
  firstLesson: "Hiragana lesson 1, the five vowels. Press to listen.",
  hiragana: "Hiragana",
  katakana: "Katakana",
  play: "Listen to",
  stop: "Stop",
  failed: "The audio could not be played. Please press it once more.",
  nameTitle: "Your first letters are your name",
  nameBody: "In Japan, names from other countries are written in katakana. Type what people call you and watch each letter being written.",
  nameLabel: "Your name",
  nameSamples: "Sample names",
  nameEmpty: "Type your name in Latin letters.",
  nameCell: "Letter {k}, read {r}",
  pause: "pause",
  nameWhy: {
    v: "Japanese has five vowels: a, i, u, e, o. They are short and clear, and they never change.",
    p: "{k} is read {r}. One Japanese letter usually holds a consonant and its vowel together.",
    l: "Japanese does not separate l and r. So {s} is written {k} and read {r}.",
    x: "Japanese letters almost always carry a vowel, and l is written like r. So l becomes {k} here, read {r}.",
    e: "Japanese letters almost always carry a vowel. So {s} becomes {k} here, read {r}.",
    n: "ン is the only letter without a vowel. It sounds like n or ng.",
    q: "The small ッ has no sound of its own. It means a one-beat stop before the next letter.",
  },
  nameFar: "{s} is written {k} and read {r}, the closest sound in Japanese.",
  firstSentence: "Your first sentence",
  iAm: "I am {n}.",
  hearName: "Hear the name",
  rewrite: "Write it again",
  nameNote: "This spelling is an estimate based on how Indonesian names sound. For official papers, keep the spelling already in your documents.",
  streetTitle: "One street, eight signs",
  streetBody: "A shop opens as soon as you can read its name. Choose a lesson, then press a shop.",
  afterLesson: "After lesson {n}",
  reads: ["あ to お", "あ to こ", "あ to そ", "あ to と", "あ to の", "あ to ほ", "あ to も", "あ to よ", "あ to ろ", "all 46 basic letters", "the basic letters and が to ご", "the basic letters and が to ぞ", "the basic letters and が to ど", "the basic letters and が to ぼ", "the basic letters, が to ぼ, and ぱ to ぽ", "きゃ to ちょ as well", "きゃ to りょ as well", "every combined letter, up to ぴょ", "all hiragana, including っ and long vowels"].map((x) => `, you can read ${x}.`),
  pickLesson: "Choose a lesson",
  lessonN: "Lesson {n}",
  shopOpen: "Shop {w}, open",
  shopShut: "Shop {w}, still closed",
  shopUnread: "Not readable yet",
  shopMissing: "You still need {k}. This shop opens at lesson {n}.",
  shopCount: "{n} of 8 shops are open.",
  shops: [
    ["sushi", "Two letters from the さ row."],
    ["fish", "You usually see this sign at a fishmonger."],
    ["flower shop", "はな means flower, and や after it means shop."],
    ["medicine", "Look for this sign when you need a pharmacy."],
    ["book", "ん closes this word. It takes one full beat."],
    ["soba noodles", "は with two small strokes becomes ば."],
    ["tempura", "ふ with a small circle becomes ぷ."],
    ["tea", "ち meets a small ゃ and is read in one beat: cha."],
  ],
  startLesson: "Start lesson {n}",
  streetNote: "Many shops in Japan also write their names in kanji. You start learning those on day 16.",
  roomTitle: "Learn and practise in one class",
  roomBody: "You write and hear every row first, then practise until you know it. Try the か row from lesson 2 here.",
  learn: "Learn",
  practice: "Practise",
  act: { write: "Write", sound: "Sounds", words: "First words", beats: "Beats", greet: "Greetings", quiz: "Name the letter", listen: "Listen and choose", arrange: "Build a word", cards: "Flashcards" },
  actNote: { quiz: "See the letter, choose its reading", listen: "Hear the sound, choose the letter", arrange: "Put letters together into a word", cards: "Letter cards that return on the right day" },
  toClass: { quiz: "Keep naming letters in Smart Classroom", listen: "Keep listening in Smart Classroom", arrange: "Build more words in Smart Classroom", cards: "Open flashcards in Smart Classroom" },
  pickLetter: "Choose a letter",
  letterN: "Letter {r}",
  model: "Model",
  modelN: "{n} strokes",
  yourTurn: "Your turn",
  writeOver: "write over the grey letter",
  modelAlt: "Stroke order of {k}",
  paperAlt: "Writing paper for {k}",
  replay: "Play again",
  hear: "Listen",
  erase: "Clear",
  useFinger: "Use a finger or a mouse.",
  strokeOf: "Stroke {a} of {n}.",
  strokeRight: "Exactly {n} strokes.",
  strokeMany: "Too many. This letter has only {n} strokes.",
  addK: "Put k before a vowel and you get the か row. Press each letter to hear it.",
  tapLetter: "Press each letter to hear it, then say it yourself.",
  firstWords: "Only ten letters, and you can already read these five words.",
  lessonWords: "Words that use the letters of this lesson. Press to hear them.",
  beatAsk: "One box is one beat. Miss a beat and the meaning changes.",
  pickPair: "Choose a pair",
  beatPairs: ["Aunt and grandmother", "Come and stamp", "Snow and courage"],
  beats: [["aunt", "grandmother"], ["come here", "postage stamp"], ["snow", "courage"]],
  greetAsk: "Five phrases you can use on your first day.",
  greetings: ["Good morning, to a teacher or boss", "Nice to meet you, at a first meeting", "Excuse me, or sorry", "Thank you", "Said before a meal"],
  quizAsk: "How do you read this letter?",
  pickOne: "Choose one answer.",
  quizRight: "Correct, {k} is read {r}.",
  quizWrong: "Not quite. {k} is read {r}.",
  nextLetter: "Next letter",
  listenAsk: "Listen, then choose the letter.",
  playSound: "Play the sound",
  listenHint: "Play it as often as you like.",
  listenRight: "Correct, that is {k}, read {r}.",
  listenWrong: "You chose {k}, read {r}. Listen again.",
  nextSound: "Another sound",
  arrangeAsk: "Build the word that means",
  arrangeHint: "Press the letters in order.",
  arrangeMore: "{n} more to go.",
  arrangeRight: "Correct, {k} means {m}.",
  arrangeWrong: "Not quite. Press a letter above to put it back.",
  yourWord: "Your word: {k}",
  empty: "empty",
  nextWord: "Another word",
  cardAsk: "Read the letter, then flip the card.",
  cardFlip: "Flip the card {k}",
  grades: ["Forgot", "Hard", "Good", "Easy"],
  cardSource: "Choose cards",
  cardSources: { lesson: "This lesson", due: "Due today", missed: "Still wrong" },
  cardOf: "Card {n} of {total}",
  cardsDone: "Done, you graded {n} cards.",
  cardsNone: { lesson: "No cards yet.", due: "No cards are due today.", missed: "No letters are wrong at the moment." },
  again: "Start again",
  drillModes: "Practice types",
  boardTitle: "Interactive Letters",
  boardSteps: "Letter lesson steps",
  nextStep: "Next",
  nextLessonBtn: "Next lesson",
  explainPrompt: "Explain the {s} letters {a} to {b} in English to a beginner: their sounds, their stroke order, and which letters are easy to mix up.",
  kanaDesc: {
    hiragana: "Hiragana is used for native Japanese words and grammatical endings.",
    katakana: "Katakana is used for loanwords and names from other countries. It sounds the same as hiragana, and the line ー makes the sound before it longer.",
  },
  twinTitle: "Look-alike letters, never mixed up again",
  twinBody: "Every letter you misread is noted, then placed next to its look-alike so you can see the difference.",
  table: { hiragana: "Your hiragana table", katakana: "Your katakana table" },
  tableBody: "46 basic letters. Press to listen.",
  pickScript: "Choose a letter table",
  legend: { known: "known", review: "needs review", new: "not learned yet" },
  legendN: "{a} known|{b} to review|{c} to learn",
  resume: "Continue in Smart Classroom",
  repeatToday: "To review today",
  repeatSample: "Four pairs that are often mixed up.",
  repeatOwn: "Taken from the letters you last answered wrong.",
  repeatNone: "No wrong letters so far. These pairs are often mixed up.",
  alsoRepeat: "Other letters to review:",
  repeatN: "Review {n} letters",
  pairLabel: "{a} and {b}",
  pairs: {
    "sa-ki": "き has two horizontal lines, さ has only one.",
    "me-nu": "The tail of ぬ curls into a small loop, め does not.",
    "ha-ho": "ほ has an extra line on top, and its vertical line does not cross it.",
    "a-o": "お has a dot at the top right, あ does not.",
    "wa-ne": "The tail of ね curls into a small loop, わ stays open.",
    "ro-ru": "る closes with a small loop at the bottom, ろ stays open.",
    "chi-sa": "The belly of ち faces right, the belly of さ faces left.",
    "i-ri": "In い the left line is longer, in り the right line is longer.",
    "shi-tsu": "The two short strokes of シ are stacked downwards, those of ツ sit side by side.",
    "so-n": "The long stroke of ソ goes from top to bottom, that of ン from bottom to top.",
    "ku-ta": "タ has a small line in the middle, ク does not.",
    "u-wa": "ウ has a short vertical line on top, ワ does not.",
  },
  reviewSample: "This is a sample student. After you practise in class, your own notes appear here.",
  reviewOwn: "Your notes are stored on this device.",
  goalTitle: "How many letters a day can you manage?",
  goalPace: "New letters every day",
  letters: "{n} letters",
  goalTarget: "What you want to master",
  targets: ["Hiragana", "Hiragana and katakana"],
  goalBy: "Start today and you finish {n} basic letters on",
  goalDays: "{n} days of study. After that you are ready for",
  goalOr: "or",
  goalEnd: ".",
  plan: "Make a study plan",
};

const ja: IntroText = {
  title: ["Introduce", "to Japanese"],
  lead: "日本語の文字をまだ一つも知らない人のためのコースです。自分の名前を書くことから始めて、お店の看板を読み、あいさつができるようになります。",
  doorBody: "入門の授業は、すべてこの教室で行います。文字を知り、書き、音を聞いて、練習します。",
  enter: "Smart Classroomに入る",
  look: "教室の内容を見る",
  next: "次のレッスン",
  first: "まず聞いてみましょう",
  allDone: "すべての文字を学びました。クラスで次の日へ進むか、文字を押して復習しましょう。",
  nextLesson: "{s} 第{n}課、{a}から{b}まで。押すと聞けます。",
  firstLesson: "ひらがな 第1課、五つの母音。押すと聞けます。",
  hiragana: "ひらがな",
  katakana: "カタカナ",
  play: "再生",
  stop: "停止",
  failed: "音声を再生できませんでした。もう一度押してください。",
  nameTitle: "最初の文字は、自分の名前",
  nameBody: "外国の名前は、カタカナで書きます。呼ばれている名前を入力して、一文字ずつ書かれる様子を見ましょう。",
  nameLabel: "呼び名",
  nameSamples: "名前の例",
  nameEmpty: "名前をローマ字で入力してください。",
  nameCell: "文字 {k}、読み方は{r}",
  pause: "休み",
  nameWhy: {
    v: "日本語の母音は a、i、u、e、o の五つです。短く、はっきり発音します。",
    p: "{k}は{r}と読みます。日本語の文字は、多くの場合、子音と母音を一文字で表します。",
    l: "日本語では l と r を区別しません。そのため、{s}は{k}と書き、{r}と読みます。",
    x: "日本語の文字には、ほとんどいつも母音がつきます。l は r と同じように書くので、ここでは{k}になり、{r}と読みます。",
    e: "日本語の文字には、ほとんどいつも母音がつきます。そのため、ここの{s}は{k}になり、{r}と読みます。",
    n: "ンは、母音がつかないただ一つの文字です。n や ng のように聞こえます。",
    q: "小さいッは音を出しません。次の文字の前で一拍休みます。",
  },
  nameFar: "{s}は{k}と書き、{r}と読みます。日本語で一番近い音です。",
  firstSentence: "最初の文",
  iAm: "",
  hearName: "名前を聞く",
  rewrite: "もう一度書く",
  nameNote: "この書き方は、インドネシアの名前の音から推定したものです。公的な書類では、すでに使っている表記に合わせてください。",
  streetTitle: "一つの通り、八つの看板",
  streetBody: "看板が読めるようになると、お店が開きます。課を選んで、お店を押してください。",
  afterLesson: "第{n}課が終わると",
  reads: ["あからおまで", "あからこまで", "あからそまで", "あからとまで", "あからのまで", "あからほまで", "あからもまで", "あからよまで", "あからろまで", "基本の46文字すべて", "基本の文字と、がからごまで", "基本の文字と、がからぞまで", "基本の文字と、がからどまで", "基本の文字と、がからぼまで", "基本の文字と、がからぼ、ぱからぽまで", "きゃからちょまでも", "きゃからりょまでも", "ぴょまでの拗音すべて", "っと長い音を含む、すべてのひらがな"].map((x) => `、${x}読めます。`),
  pickLesson: "課を選ぶ",
  lessonN: "第{n}課",
  shopOpen: "お店 {w}、開いています",
  shopShut: "お店 {w}、まだ開いていません",
  shopUnread: "まだ読めません",
  shopMissing: "{k}がまだです。このお店は第{n}課で開きます。",
  shopCount: "八つのうち{n}軒が開いています。",
  shops: [
    ["お寿司", "さ行の二文字です。"],
    ["魚", "魚屋でよく見る看板です。"],
    ["花を売る店", "「はな」の後ろの「や」は、お店という意味です。"],
    ["薬", "薬局を探すときの目印です。"],
    ["本", "最後の「ん」も、一拍分の長さで読みます。"],
    ["そば", "「は」に点を二つつけると「ば」になります。"],
    ["天ぷら", "「ふ」に小さい丸をつけると「ぷ」になります。"],
    ["お茶", "「ち」と小さい「ゃ」で、一拍の「ちゃ」になります。"],
  ],
  startLesson: "第{n}課を始める",
  streetNote: "漢字で書かれた看板もたくさんあります。漢字は16日目から学びます。",
  roomTitle: "学ぶことも練習も、一つの教室で",
  roomBody: "一行ずつ書いて聞いてから、覚えるまで練習します。ここでは第2課のか行を試せます。",
  learn: "学ぶ",
  practice: "練習",
  act: { write: "書く", sound: "音", words: "最初の言葉", beats: "拍", greet: "あいさつ", quiz: "文字あて", listen: "聞いて選ぶ", arrange: "言葉を作る", cards: "フラッシュカード" },
  actNote: { quiz: "文字を見て、読み方を選ぶ", listen: "音を聞いて、文字を選ぶ", arrange: "文字を並べて言葉にする", cards: "復習の日にまた出てくる文字カード" },
  toClass: { quiz: "Smart Classroomで文字あてを続ける", listen: "Smart Classroomで聞く練習を続ける", arrange: "Smart Classroomで他の言葉を作る", cards: "Smart Classroomでカードを開く" },
  pickLetter: "文字を選ぶ",
  letterN: "文字 {r}",
  model: "お手本",
  modelN: "{n}画",
  yourTurn: "あなたの番",
  writeOver: "灰色の文字をなぞりましょう",
  modelAlt: "{k}の書き順",
  paperAlt: "{k}を書く紙",
  replay: "もう一度見る",
  hear: "聞く",
  erase: "消す",
  useFinger: "指かマウスで書いてください。",
  strokeOf: "{n}画のうち{a}画目です。",
  strokeRight: "ぴったり{n}画です。",
  strokeMany: "多すぎます。この文字は{n}画です。",
  addK: "母音の前に k をつけると、か行になります。文字を押して聞きましょう。",
  tapLetter: "文字を押して聞き、まねして言いましょう。",
  firstWords: "まだ十文字ですが、もう五つの言葉が読めます。",
  lessonWords: "この課の文字を使う言葉です。押すと聞けます。",
  beatAsk: "一つの箱が一拍です。一拍足りないと、意味が変わります。",
  pickPair: "組を選ぶ",
  beatPairs: ["おばさんとおばあさん", "きてときって", "ゆきとゆうき"],
  beats: [["親の姉や妹", "親の母"], ["こちらへ来て", "手紙に貼る切手"], ["冬に降る雪", "勇ましい気持ち"]],
  greetAsk: "最初の日からすぐに使える五つの言葉です。",
  greetings: ["朝、先生や上司に", "初めて会ったとき", "声をかけるとき、謝るとき", "お礼を言うとき", "食べる前に"],
  quizAsk: "この文字は何と読みますか。",
  pickOne: "一つ選んでください。",
  quizRight: "正解です。{k}は{r}と読みます。",
  quizWrong: "惜しいです。{k}は{r}と読みます。",
  nextLetter: "次の文字",
  listenAsk: "聞いて、文字を選んでください。",
  playSound: "音を再生",
  listenHint: "何度でも聞けます。",
  listenRight: "正解です。{k}、読み方は{r}です。",
  listenWrong: "選んだのは{k}、読み方は{r}です。もう一度聞きましょう。",
  nextSound: "別の音",
  arrangeAsk: "この意味の言葉を作りましょう：",
  arrangeHint: "順番に文字を押してください。",
  arrangeMore: "あと{n}文字です。",
  arrangeRight: "正解です。{k}（{m}）。",
  arrangeWrong: "惜しいです。上の文字を押すと戻せます。",
  yourWord: "作った言葉：{k}",
  empty: "なし",
  nextWord: "別の言葉",
  cardAsk: "文字を読んでから、カードを裏返しましょう。",
  cardFlip: "カードを裏返す {k}",
  grades: ["忘れた", "難しい", "覚えた", "簡単"],
  cardSource: "カードを選ぶ",
  cardSources: { lesson: "この課", due: "今日の復習", missed: "まだ間違える文字" },
  cardOf: "{total}枚のうち{n}枚目",
  cardsDone: "{n}枚終わりました。",
  cardsNone: { lesson: "カードはまだありません。", due: "今日復習するカードはありません。", missed: "間違えたままの文字はありません。" },
  again: "もう一度",
  drillModes: "練習の種類",
  boardTitle: "文字インタラクティブ",
  boardSteps: "文字の学習ステップ",
  nextStep: "次へ",
  nextLessonBtn: "次の課",
  explainPrompt: "{s}の{a}から{b}までを、初心者向けにやさしい日本語で説明してください。音、書き順、間違えやすい文字を教えてください。",
  kanaDesc: {
    hiragana: "ひらがなは、日本語の固有の言葉や文法の部分を書くための文字です。",
    katakana: "カタカナは、外来語や外国の名前を書くための文字です。音はひらがなと同じで、「ー」は前の音を伸ばします。",
  },
  twinTitle: "似ている文字を、もう間違えない",
  twinBody: "読み間違えた文字を記録し、似ている文字と並べて違いを見せます。",
  table: { hiragana: "あなたのひらがな表", katakana: "あなたのカタカナ表" },
  tableBody: "基本の46文字。押すと聞けます。",
  pickScript: "文字表を選ぶ",
  legend: { known: "覚えた", review: "復習が必要", new: "まだ" },
  legendN: "覚えた {a}|復習 {b}|まだ {c}",
  resume: "Smart Classroomで続ける",
  repeatToday: "今日復習する文字",
  repeatSample: "よく間違える四組です。",
  repeatOwn: "最後に間違えた文字から選びました。",
  repeatNone: "間違えた文字はまだありません。よく間違える組はこちらです。",
  alsoRepeat: "ほかに復習する文字：",
  repeatN: "{n}文字を復習する",
  pairLabel: "{a}と{b}",
  pairs: {
    "sa-ki": "きは横の線が二本、さは一本です。",
    "me-nu": "ぬの終わりは小さく丸まりますが、めは丸まりません。",
    "ha-ho": "ほは上に線が一本多く、縦の線は上に出ません。",
    "a-o": "おは右上に点がありますが、あにはありません。",
    "wa-ne": "ねの終わりは小さく丸まりますが、わは開いたままです。",
    "ro-ru": "るは下で小さく丸まりますが、ろは開いたままです。",
    "chi-sa": "ちのふくらみは右向き、さは左向きです。",
    "i-ri": "いは左の線が長く、りは右の線が長いです。",
    "shi-tsu": "シの短い二本は縦に並び、ツの短い二本は横に並びます。",
    "so-n": "ソの長い線は上から下へ、ンは下から上へ書きます。",
    "ku-ta": "タは真ん中に短い線がありますが、クにはありません。",
    "u-wa": "ウは上に短い縦の線がありますが、ワにはありません。",
  },
  reviewSample: "これは例です。教室で練習すると、あなたの記録が表示されます。",
  reviewOwn: "記録はこの端末に保存されています。",
  goalTitle: "一日に何文字、覚えられますか。",
  goalPace: "毎日の新しい文字",
  letters: "{n}文字",
  goalTarget: "覚えたい文字",
  targets: ["ひらがな", "ひらがなとカタカナ"],
  goalBy: "今日から始めると、基本の{n}文字が終わる日は",
  goalDays: "学習日数は{n}日。その後は、次の準備に進めます：",
  goalOr: "または",
  goalEnd: "。",
  plan: "学習計画を作る",
};

export const INTRO_TEXT: Record<AuthLocale, IntroText> = { id, en, ja };
