// Isi pelajaran di beranda (docs/107). Asal dan lisensi setiap isi ditampilkan di halaman /sources.

/** Urutan goresan 行, KanjiVG 0884c (CC BY-SA 3.0). */
export const KANJI_STROKES = [
  "M32.49,12c-0.12,1-0.45,1.9-1.1,2.62C28.29,18.06,22.2,22.6,12.5,28",
  "M36.5,31.75c0.07,0.73,0.08,2.28-0.39,3.18C32.12,42.5,23.83,52.5,11,62.75",
  "M25.57,51.75c0.9,0.9,1.23,2.25,1.23,3.26c0,0.72,0.04,24.47-0.07,35.49c-0.02,2.19-0.04,3.87-0.07,4.75",
  "M50.5,18.45c1.44,0.35,3.81,0.52,5.23,0.35c7.14-0.8,16.01-2.43,24.49-3.06c2.38-0.18,3.83-0.06,5.02,0.11",
  "M43.13,41.42c1.5,0.38,4.27,0.58,5.76,0.38c12.86-1.67,28.86-4.05,41.85-5.38c2.49-0.26,4.01,0.18,5.26,0.37",
  "M71.52,41.33c1.26,1.26,1.76,2.79,1.76,5.27c0,14.56-0.26,38.66-0.26,43.62c0,8.03-7.21-0.5-8.71-1.75",
];

/** Subtitle video ないでください: detik mulai, Indonesia, English, Tiếng Việt. */
export const LESSON_CUES: [number, string, string, string][] = [
  [0, "Konnichiwa, saya Manabi Sensei.", "Hello, I'm Manabi Sensei.", "Xin chào, tôi là Manabi Sensei."],
  [3.1, "Hari ini juga, ayo belajar bersama!", "Let's study together again today!", "Hôm nay chúng ta lại cùng học nhé!"],
  [5.5, "Bayangkan, kamu sedang di museum.", "Imagine you are in a museum.", "Hãy tưởng tượng bạn đang ở bảo tàng."],
  [8.1, "Tiba-tiba, temanmu mau menyentuh lukisan mahal.", "Suddenly, your friend is about to touch an expensive painting.", "Bỗng nhiên, bạn của bạn định chạm vào một bức tranh đắt tiền."],
  [11.5, "Apa yang harus kamu katakan?", "What should you say?", "Bạn nên nói gì?"],
  [13.6, "触らないでください！", "触らないでください！", "触らないでください！"],
  [15.3, "Artinya, tolong jangan disentuh.", "It means: please don't touch it.", "Nghĩa là: xin đừng chạm vào."],
  [18.3, "Nah, itulah pola ないでください,", "That is the pattern ないでください,", "Đó chính là mẫu câu ないでください,"],
  [21.4, "untuk meminta orang tidak melakukan sesuatu.", "used to ask someone not to do something.", "dùng để yêu cầu ai đó đừng làm điều gì."],
  [24.5, "Caranya, ubah kata kerja ke bentuk ない,", "Change the verb to its ない form,", "Đổi động từ sang thể ない,"],
  [27.6, "lalu tambahkan でください.", "then add でください.", "rồi thêm でください."],
  [30.2, "Yuk, lihat layar!", "Look at the board!", "Hãy nhìn lên bảng nhé!"],
  [32, "Kelompok satu, bunyi u jadi a, tambah ない.", "Group one: the u sound becomes a, then add ない.", "Nhóm một: âm u đổi thành a, thêm ない."],
  [37.4, "触る jadi 触らない.", "触る becomes 触らない.", "触る thành 触らない."],
  [40.3, "Kelompok dua, ganti る dengan ない.", "Group two: replace る with ない.", "Nhóm hai: thay る bằng ない."],
  [44.1, "食べる jadi 食べない.", "食べる becomes 食べない.", "食べる thành 食べない."],
  [46.4, "Kelompok tiga, する jadi しない.", "Group three: する becomes しない.", "Nhóm ba: する thành しない."],
  [50.3, "来る jadi 来ない.", "来る becomes 来ない.", "来る thành 来ない."],
  [52.3, "Sekarang giliranmu!", "Now it's your turn!", "Bây giờ đến lượt bạn!"],
  [53.8, "Ada yang memotret di area terlarang. Kata kerjanya, 撮る.", "Someone is taking photos in a restricted area. The verb is 撮る.", "Có người chụp ảnh ở khu vực cấm. Động từ là 撮る."],
  [58.2, "Ayo, tegur dia!", "Go on, tell them!", "Nào, hãy nhắc người đó!"],
  [59.8, "ここで写真を撮らないでください。", "ここで写真を撮らないでください。", "ここで写真を撮らないでください。"],
  [62.2, "Tolong jangan mengambil foto di sini.", "Please don't take photos here.", "Xin đừng chụp ảnh ở đây."],
  [64.4, "Berhasil? すごい！", "Did you get it? すごい！", "Bạn làm được chứ? すごい！"],
  [66.3, "Sekarang kamu sudah bisa melarang dengan sopan.", "Now you can politely ask someone to stop.", "Giờ bạn đã biết nhắc nhở một cách lịch sự."],
  [69.1, "Coba buat satu kalimatmu sendiri, ya?", "Try making a sentence of your own.", "Hãy thử tự đặt một câu nhé."],
  [71.5, "Pelajaran hari ini sampai di sini.", "That's all for today's lesson.", "Bài học hôm nay đến đây là hết."],
  [73.6, "Kamu sudah berusaha dengan baik sampai akhir.", "You did well right to the end.", "Bạn đã rất cố gắng đến cuối bài."],
  [75.7, "Sampai jumpa di pelajaran berikutnya!", "See you in the next lesson!", "Hẹn gặp lại ở bài học sau!"],
];

export type HomeWord = { word: string; reading: string; level: string; sentence: string; id: [string, string]; en: [string, string] };
/** Kata, bacaan, level, contoh, dan arti Inggris dari backend/app/data/jlpt_vocab.json (JMdict dan Tatoeba). Arti Indonesia ditulis MANABI. */
export const HOME_WORDS: HomeWord[] = [
  { word: "写真", reading: "しゃしん", level: "N5", sentence: "あなたに何枚かの写真を見せましょう。", id: ["foto", "Saya akan menunjukkan beberapa foto kepadamu."], en: ["photograph", "I will show you some pictures."] },
  { word: "切符", reading: "きっぷ", level: "N5", sentence: "この切符で二人入れるよ。", id: ["tiket", "Dengan tiket ini, dua orang bisa masuk."], en: ["ticket", "The ticket admits two persons."] },
  { word: "旅行", reading: "りょこう", level: "N5", sentence: "いつ旅行においでになりますか。", id: ["perjalanan", "Kapan Anda akan pergi berwisata?"], en: ["travel", "When will you go on a journey?"] },
  { word: "美術館", reading: "びじゅつかん", level: "N4", sentence: "このバスは美術館まで行きますか。", id: ["museum seni", "Apakah bus ini sampai ke museum seni?"], en: ["art museum", "Does this bus go to the museum?"] },
  { word: "会場", reading: "かいじょう", level: "N4", sentence: "私たちは会場の後ろに座った。", id: ["tempat acara", "Kami duduk di bagian belakang tempat acara."], en: ["venue", "We sat at the back of the hall."] },
  { word: "友達", reading: "ともだち", level: "N5", sentence: "犬は人間の最も親しい友達である。", id: ["teman", "Anjing adalah teman terdekat manusia."], en: ["friend", "Dogs are man's closest friends."] },
  { word: "地図", reading: "ちず", level: "N5", sentence: "どこへ行けばヨーロッパの地図が手に入りますか。", id: ["peta", "Di mana saya bisa mendapatkan peta Eropa?"], en: ["map", "Where can I obtain a map of Europe?"] },
  { word: "参加", reading: "さんか", level: "N3", sentence: "あなたは競技に参加しましたか。", id: ["ikut serta", "Apakah kamu ikut dalam pertandingan itu?"], en: ["participation", "Did you take part in the game?"] },
  { word: "世界", reading: "せかい", level: "N4", sentence: "愛の力は世界を動かす。", id: ["dunia", "Kekuatan cinta menggerakkan dunia."], en: ["the world", "Love makes the world go round."] },
  { word: "未来", reading: "みらい", level: "N3", sentence: "あなたの未来に乾杯！", id: ["masa depan", "Bersulang untuk masa depanmu!"], en: ["the future", "To your future!"] },
];

/** Dua kalimat pertama berita Wikinews (content/dokkai-news, CC BY 4.0). parts: [tulisan, hiragana]. */
export const NEWS_LINES: { parts: [string, string?][]; id: string; en: string }[] = [
  {
    parts: [["大阪市", "おおさかし"], ["・"], ["夢洲", "ゆめしま"], ["をメイン"], ["会場", "かいじょう"], ["に"], ["行", "おこな"], ["われる2025"], ["日本", "にほん"], ["国際", "こくさい"], ["博覧会", "はくらんかい"], ["（"], ["大阪", "おおさか"], ["・"], ["関西", "かんさい"], ["万博", "ばんぱく"], ["）が、4"], ["月", "がつ"], ["13"], ["日", "にち"], ["の"], ["正式", "せいしき"], ["開幕", "かいまく"], ["に"], ["先駆", "さきが"], ["けて、4"], ["月", "がつ"], ["12"], ["日", "にち"], ["に"], ["開会式", "かいかいしき"], ["が「シャインハット」で"], ["行", "おこな"], ["われた。"]],
    id: "Menjelang pembukaan resmi pada 13 April, upacara pembukaan Expo Internasional 2025 (Expo Osaka-Kansai), yang berpusat di Yumeshima, Kota Osaka, digelar pada 12 April di “Shining Hat”.",
    en: "Ahead of the official opening on April 13, the opening ceremony of Expo 2025 (Osaka-Kansai), held mainly on Yumeshima in Osaka City, took place on April 12 at the “Shining Hat”.",
  },
  {
    parts: [["今回", "こんかい"], ["の"], ["大阪", "おおさか"], ["・"], ["関西", "かんさい"], ["万博", "ばんぱく"], ["には"], ["世界", "せかい"], ["158か"], ["国", "こく"], ["・"], ["地域", "ちいき"], ["と7つの"], ["国際", "こくさい"], ["機関", "きかん"], ["が"], ["参加", "さんか"], ["し、「いのち"], ["輝", "かがや"], ["く"], ["未来", "みらい"], ["社会", "しゃかい"], ["のデザイン」をテーマとして"], ["開催", "かいさい"], ["される。"]],
    id: "Expo Osaka-Kansai kali ini diikuti 158 negara dan wilayah serta 7 organisasi internasional, dengan tema “Merancang Masyarakat Masa Depan yang Membuat Kehidupan Bersinar”.",
    en: "This Expo brings together 158 countries and regions and 7 international organisations under the theme “Designing Future Society for Our Lives”.",
  },
];

/** Suara berita (Supertonic 3). second = detik mulai kalimat kedua. */
export const NEWS_AUDIO = [
  { src: "/home/news-male.m4a", duration: 32.4, second: 18 },
  { src: "/home/news-female.m4a", duration: 32.3, second: 18 },
];
export const LESSON_VIDEO = { src: "/home/lesson.mp4", poster: "/home/lesson.webp", duration: 78 };
/** Video animasi Smart Exam Room, dipakai di beranda, /course/jlpt, dan /course/jft. Sampul = lambang MANABI tepat di tengah (docs/110). */
export const EXAM_VIDEO = {
  src: "/home/smart-exam-room.mp4",
  poster: "/home/smart-exam-cover.webp",
  posterSet: "/home/smart-exam-cover-960.webp 960w, /home/smart-exam-cover.webp 1920w",
  duration: 57.6,
};
/** Detik mulai tiap bagian video Smart Exam Room, urutannya sama dengan exam.chapters di home-text.ts. */
export const EXAM_CHAPTERS = [0, 7.95, 13.5, 20.35, 25.72];
