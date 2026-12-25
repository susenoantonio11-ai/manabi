/** Isi pelajaran 10, 25, dan 45 menit (docs/121). Dipakai halaman depan Smart Classroom dan kartu Persiapan di Smart Exam Room. */
export type PlanKey = "goal" | "video" | "form" | "scene" | "try" | "ask" | "close";
export const PLAN_LENGTHS = [10, 25, 45] as const;
export type PlanLength = (typeof PLAN_LENGTHS)[number];
export const PLAN_JA: Record<PlanKey, string> = { goal: "めあて", video: "先生", form: "形", scene: "場面", try: "練習", ask: "質問", close: "まとめ" };
export const PLAN_COLOR: Record<PlanKey, [fill: string, ink: string]> = {
  goal: ["#f3d27a", "#111"],
  video: ["#c71925", "#fff"],
  form: ["#1c3f73", "#fff"],
  scene: ["#7fb2dd", "#111"],
  try: ["#1f5f46", "#fff"],
  ask: ["#111111", "#fff"],
  close: ["#e8a27c", "#111"],
};
export const PLANS: Record<PlanLength, [PlanKey, number][]> = {
  10: [["goal", 1], ["form", 3], ["try", 4], ["close", 2]],
  25: [["goal", 1], ["video", 2], ["form", 5], ["scene", 5], ["try", 9], ["close", 3]],
  45: [["goal", 2], ["video", 3], ["form", 8], ["scene", 7], ["try", 15], ["ask", 5], ["close", 5]],
};
/** ?minutes= di alamat kelas. Selain 10, 25, dan 45 memakai 25. */
export const planLength = (asked: string | null): PlanLength => PLAN_LENGTHS.find((n) => String(n) === asked) ?? 25;
