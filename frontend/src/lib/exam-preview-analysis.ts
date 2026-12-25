/** Analisis Hasil Ujian di ruang contoh (docs/125): dihitung dari jawaban di ruang itu tanpa AI, dan halamannya selalu menandainya sebagai contoh. */
import { CLASS_MASTER } from "@/components/exam/exam-format";
import { EXAM_CENTER_TEXT } from "@/components/exam/exam-center-text";
import type { RuntimeLocale } from "@/lib/i18n/runtime";
import type { AiAnalysis, SessionItem } from "@/lib/practice-schemas";
import type { Category } from "@/lib/schemas";

type Row = { name: string; right: number; total: number };
type Text = { sum: (a: number, b: number, best: string, worst: string | null) => string; good: (r: Row) => string; bad: (r: Row, nos: string) => string; learn: (x: string) => string; learnBody: (nos: string) => string; full: string; fullBody: string };

const TEXT: Record<RuntimeLocale, Text> = {
  id: {
    sum: (a, b, best, worst) => `Kamu menjawab benar ${a} dari ${b} soal. Bagian terkuatmu ${best}.${worst ? ` Yang paling perlu dilatih adalah ${worst}.` : " Tidak ada bagian yang tertinggal."}`,
    good: (r) => `${r.name}: ${r.right} dari ${r.total} benar.`,
    bad: (r, nos) => `${r.name}: ${r.right} dari ${r.total} benar, yang belum benar nomor ${nos}.`,
    learn: (x) => `Buka ${x}`,
    learnBody: (nos) => `Baca alasan singkat nomor ${nos}, buka pelajarannya, lalu jawab lagi soalnya.`,
    full: "Coba simulasi berikutnya",
    fullBody: "Jaga kecepatanmu dengan simulasi penuh dan batas waktu.",
  },
  en: {
    sum: (a, b, best, worst) => `You answered ${a} of ${b} questions correctly. Your strongest area is ${best}.${worst ? ` The one to practise most is ${worst}.` : " No area is falling behind."}`,
    good: (r) => `${r.name}: ${r.right} of ${r.total} correct.`,
    bad: (r, nos) => `${r.name}: ${r.right} of ${r.total} correct, not right yet: ${nos}.`,
    learn: (x) => `Open ${x}`,
    learnBody: (nos) => `Read the short reason for number ${nos}, open its lesson, then answer it again.`,
    full: "Try the next simulation",
    fullBody: "Keep your pace with a full simulation against the clock.",
  },
  ja: {
    sum: (a, b, best, worst) => `${b}問中${a}問正解です。いちばん強いのは${best}です。${worst ? `いちばん練習したいのは${worst}です。` : "遅れている部分はありません。"}`,
    good: (r) => `${r.name}：${r.total}問中${r.right}問正解。`,
    bad: (r, nos) => `${r.name}：${r.total}問中${r.right}問正解。まだ正解でないのは${nos}番です。`,
    learn: (x) => `${x}を開く`,
    learnBody: (nos) => `${nos}番の理由を読み、レッスンを開いてから、もう一度答えましょう。`,
    full: "次の模擬試験に挑戦",
    fullBody: "時間を計って、全部の部分を通して解きましょう。",
  },
};

/** tagOf = nomor soal seperti yang tertulis di lembar jawaban. */
export function previewAnalysis(items: SessionItem[], l: RuntimeLocale, tagOf: (x: SessionItem) => string): AiAnalysis | null {
  if (!items.length) return null;
  const T = TEXT[l];
  const rows = [...new Set(items.map((x) => x.category))].map((cat) => {
    const of = items.filter((x) => x.category === cat);
    const wrong = of.filter((x) => !x.answer?.is_correct);
    return { cat: cat as Category, name: EXAM_CENTER_TEXT[l].cls[cat], total: of.length, right: of.length - wrong.length, nos: wrong.map(tagOf).join(", ") };
  });
  const sorted = [...rows].sort((a, b) => b.right / b.total - a.right / a.total);
  const weak = sorted.filter((r) => r.right < r.total).reverse();
  return {
    summary: T.sum(rows.reduce((a, r) => a + r.right, 0), items.length, sorted[0].name, weak[0]?.name ?? null),
    strengths: sorted.filter((r) => r.right / r.total >= 0.75).slice(0, 3).map(T.good),
    weaknesses: weak.slice(0, 4).map((r) => T.bad(r, r.nos)),
    recommendations: weak.length ? weak.slice(0, 3).map((r) => ({ title: T.learn(CLASS_MASTER[r.cat]), detail: T.learnBody(r.nos), category: r.cat })) : [{ title: T.full, detail: T.fullBody, category: "general" }],
  };
}
