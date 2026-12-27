import { LOCALE, type Lang, type Say } from "@/lib/i18n";
import type { Plan } from "@/lib/remind";

/** Senin sampai Minggu. 5 Januari 2026 hari Senin. */
const names = (lang: Lang, weekday: "short" | "long") => Array.from({ length: 7 }, (_, i) => new Date(2026, 0, 5 + i).toLocaleDateString(LOCALE[lang], { weekday }));
export const dayNames = (lang: Lang) => (lang === "id" ? ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] : names(lang, "short"));
export const clock = (at: number, lang: Lang) => `${String(Math.floor(at / 60)).padStart(2, "0")}${lang === "id" ? "." : ":"}${String(at % 60).padStart(2, "0")}`;
export function planText(p: Plan, t: Say, lang: Lang): string {
  if (!p.on) return t("Belum dinyalakan", "Not switched on", "まだ設定していません");
  const [on, off] = [true, false].map((v) => p.days.flatMap((d, i) => (d === v ? [names(lang, on7(p) >= 5 ? "long" : "short")[i]] : [])));
  const days = !off.length ? t("Setiap hari", "Every day", "毎日") : on.length >= 5 ? t(`Setiap hari kecuali ${off.join(", ")}`, `Every day except ${off.join(", ")}`, `${off.join("、")}以外の毎日`) : on.join(", ");
  return `${days}, ${clock(p.at, lang)}`;
}
const on7 = (p: Plan) => p.days.filter(Boolean).length;
