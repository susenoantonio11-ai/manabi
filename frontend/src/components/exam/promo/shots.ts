/** Ukuran tangkapan di public/exam/promo, dibuat e2e/capture-exam-promo.mjs. */
export type ShotName = "nilai" | "nilai-hp" | "analisis";
export const SHOTS: Record<"id" | "en" | "ja", Record<ShotName, [width: number, height: number]>> = {
  id: { nilai: [2464, 618], "nilai-hp": [860, 1373], analisis: [2464, 672] },
  en: { nilai: [2464, 618], "nilai-hp": [860, 1373], analisis: [2464, 672] },
  ja: { nilai: [2464, 693], "nilai-hp": [860, 1444], analisis: [2464, 794] },
};
/** Video ruang ujian, dibuat e2e/record-exam-tour.mjs. marks = detik awal lima bagiannya, urutannya sama dengan X.chapters. */
export const TOUR: Record<"id" | "en" | "ja", { seconds: number; marks: number[] }> = {
  id: { seconds: 40, marks: [0, 5.3, 18.9, 25.7, 29.8] },
  en: { seconds: 40, marks: [0, 5.3, 19, 26, 30.2] },
  ja: { seconds: 40, marks: [0, 5.3, 19.1, 26, 30.1] },
};
