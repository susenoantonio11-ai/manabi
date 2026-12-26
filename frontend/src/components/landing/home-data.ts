// Isi beranda yang sama di semua bahasa (docs/143). Asal dan lisensinya ditampilkan di halaman /sources.

/** Tiga huruf di papan tulis beranda. Goresannya dari KanjiVG (CC BY-SA 3.0). */
export const BOARD_LETTERS: { char: string; strokes: string[] }[] = [
  {
    char: "あ",
    strokes: [
      "M31.01,33c0.88,0.88,2.75,1.82,5.25,1.75c8.62-0.25,20-2.12,29.5-4.25c1.51-0.34,4.62-0.88,6.62-0.5",
      "M49.76,17.62c0.88,1,1.82,3.26,1.38,5.25c-3.75,16.75-6.25,38.13-5.13,53.63c0.41,5.7,1.88,10.88,3.38,13.62",
      "M65.63,44.12c0.75,1.12,1.16,4.39,0.5,6.12c-4.62,12.26-11.24,23.76-25.37,35.76c-6.86,5.83-15.88,3.75-16.25-8.38c-0.34-10.87,13.38-23.12,32.38-26.74c12.42-2.37,27,1.38,30.5,12.75c4.05,13.18-3.76,26.37-20.88,30.49",
    ],
  },
  {
    char: "木",
    strokes: [
      "M19.5,39.86c2.45,0.57,5.23,0.8,8.04,0.57C40.75,39.38,63,36.5,79.78,36.15c2.8-0.06,4.54,0.1,7.34,0.5",
      "M51.75,10.5c1.19,1.19,2,3,2,5c0,8.65,0,55.15-0.14,74.75c-0.03,4.19-0.07,7.15-0.11,8.25",
      "M50.75,39.5c0,1.12-0.61,2.44-1.42,3.95C41.75,57.5,26.7,73.93,15.75,80.25",
      "M54.5,39c4.62,6,23,25.75,31.76,34.61c2.27,2.29,4.61,4.39,7.49,5.64",
    ],
  },
  {
    char: "休",
    strokes: [
      "M35,16.5c0.25,1.75,0.25,4.25-0.88,6.8C28.91,35.01,22.37,46.02,10.5,60.29",
      "M26.28,42.5c0.72,1.25,1.26,3.48,1.26,4.75c0,12.75-0.07,29.88-0.26,42.25c-0.02,1.54-0.04,2.97-0.04,4.25",
      "M37.65,38.83c2.45,0.97,5.18,0.75,7.73,0.54c11.76-0.97,24.94-3.35,37.49-4.01c2.65-0.14,5.39-0.22,7.99,0.39",
      "M61.43,14c0.82,0.75,1.87,2.12,1.87,3.7c0,8.8,0.05,53.72-0.12,72.05c-0.03,2.88-0.06,4.91-0.08,5.75",
      "M62.43,38.32c0,2.18-1.1,4.31-1.9,6.04C54.57,57.4,44.96,71.84,35,78.75",
      "M64.12,38.08c4.45,8.37,16.21,25.33,24.99,33.19c1.96,1.76,4.35,4.18,6.9,5",
    ],
  },
];

/** Contoh kalimat Manabi Sensei, urutannya sama dengan sensei.talks di home-text.ts. */
export const TALK_SENTENCES = ["雨が降っています。", "今、ご飯を食べています。", "先生、おはようございます。"];

/** Video pembuka di layar besar beranda. */
export const OPENING_VIDEO = { src: "/home/opening.mp4", duration: 72.5 };
/** Rekaman layar tanpa suara di bagian Smart Classroom dan Smart Exam Room. */
export const CLASSROOM_CLIP = { src: "/home/classroom-tour.mp4", poster: "/home/classroom-tour.webp" };
export const EXAM_CLIP = { src: "/home/exam-tour.mp4", poster: "/home/exam-tour.webp" };
/** Video animasi Smart Exam Room di /course/jlpt dan /course/jft. Sampul = lambang MANABI tepat di tengah (docs/110). */
export const EXAM_VIDEO = {
  src: "/home/smart-exam-room.mp4",
  poster: "/home/smart-exam-cover.webp",
  duration: 57.6,
};
