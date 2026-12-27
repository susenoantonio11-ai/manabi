import type { Say } from "@/lib/i18n";

export const isDark = (at = new Date()) => at.getHours() >= 18 || at.getHours() < 5;
/** Salam Jepang menurut jam di ponsel, sama dengan web. */
export const greeting = (at = new Date()) => (at.getHours() >= 5 && at.getHours() < 11 ? "おはようございます" : at.getHours() >= 11 && at.getHours() < 18 ? "こんにちは" : "こんばんは");
export const invite = (t: Say, at = new Date()) =>
  isDark(at)
    ? t("Malam ini masih sempat satu pertemuan.", "There's still time for one lesson tonight.", "今夜もひとつ、授業ができます。")
    : at.getHours() < 11
      ? t("Satu pertemuan untuk memulai hari.", "One lesson to start the day.", "朝の授業から始めましょう。")
      : t("Ada waktu untuk satu pertemuan?", "Time for one lesson?", "ひとつ、授業をしませんか。");
