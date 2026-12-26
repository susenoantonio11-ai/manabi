/** Angka di halaman hasil dan analisis. Semuanya dari jawaban siswa, yang belum tercatat ditulis jujur. */
import { fill, isJft, minutesSpent, papersOf, type Lang, type Session, textOf } from "./model";

export function headline(s: Session, lang: Lang, t: (id: string, en: string, ja: string) => string): { title: string; sub: string; pass: boolean } {
  const R = textOf(lang).room;
  const right = s.items.filter((i) => i.answer?.is_correct).length;
  const n = minutesSpent(s);
  const time = s.status === "expired" ? R.timeUp : s.status === "abandoned" ? R.stopped : n ? fill(R.spent, { n }) : "";
  const e = s.estimated_result;
  if (s.timer !== null && s.timer !== undefined && e?.version === 2) {
    const gap = (e.pass_total ?? 0) - (e.total_estimate ?? 0);
    const title = e.verdict === "pass" ? t("Melewati batas lulus", "Above the pass mark", "合格ラインを超えました") : e.verdict === "undetermined" || !e.verdict ? t("Belum bisa dinilai lulus", "Pass can't be judged yet", "判定できません") : gap > 0 ? t(`Kurang ${gap} poin dari batas lulus`, `${gap} points below the pass mark`, `合格ラインまで${gap}点`) : t("Ada bagian di bawah batas minimal", "A part is below its minimum", "基準点に届かない部分があります");
    return { title, sub: [t(`Perkiraan ${e.total_estimate ?? 0} dari ${e.total_max ?? 180}.`, `Estimate ${e.total_estimate ?? 0} of ${e.total_max ?? 180}.`, `推定${e.total_estimate ?? 0}／${e.total_max ?? 180}点。`), time, e.verdict === "undetermined" ? R.noVerdict : ""].filter(Boolean).join(" "), pass: e.verdict === "pass" };
  }
  return { title: t(`${right} dari ${s.items.length} benar`, `${right} of ${s.items.length} right`, `${s.items.length}問中${right}問正解`), sub: [time, isJft(s) ? R.jftNote : ""].filter(Boolean).join(" "), pass: false };
}
export type PartRow = { ja: string; right: number; total: number; /** Menit terpakai dan batasnya. null = belum tercatat. */ used: number | null; limit: number | null };
export function partRows(s: Session): PartRow[] {
  return papersOf(s, s.items).filter((p) => p.items.length).map((p) => {
    const ms = p.items.reduce((a, i) => a + (i.answer?.time_spent_ms ?? 0), 0);
    const sec = p.sec ? p.sec.used_s : ms / 1000;
    return { ja: p.ja, right: p.items.filter((i) => i.answer?.is_correct).length, total: p.items.length, used: sec ? Math.max(1, Math.round(sec / 60)) : null, limit: p.sec ? Math.round(p.sec.limit_s / 60) : null };
  });
}
