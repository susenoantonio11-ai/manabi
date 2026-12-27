/** Ukuran tangkapan di public/exam/promo, dibuat e2e/capture-exam-promo.mjs. */
export type ShotName = "ruang" | "ruang-hp" | "nilai" | "nilai-hp" | "analisis" | "analisis-hp" | "belajar";
export const SHOTS: Record<"id" | "en" | "ja", Record<ShotName, [width: number, height: number]>> = {
  id: { ruang: [2000, 1456], "ruang-hp": [640, 1224], nilai: [2464, 618], "nilai-hp": [860, 1373], analisis: [2464, 672], "analisis-hp": [860, 1774], belajar: [1588, 1960] },
  en: { ruang: [2000, 1456], "ruang-hp": [640, 1224], nilai: [2464, 618], "nilai-hp": [860, 1373], analisis: [2464, 672], "analisis-hp": [860, 1774], belajar: [1588, 1960] },
  ja: { ruang: [2000, 1478], "ruang-hp": [640, 1224], nilai: [2464, 693], "nilai-hp": [860, 1444], analisis: [2464, 794], "analisis-hp": [860, 2027], belajar: [1588, 1875] },
};
