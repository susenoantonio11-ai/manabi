/**
 * Pengingat belajar. Dijadwalkan di ponsel untuk empat minggu ke depan dan disusun ulang setiap aplikasi dibuka, supaya nama
 * pelajaran dan jumlah kartunya selalu yang sebenarnya.
 */
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";
import { atom } from "./atom";
import { cardsAtom, dueCards } from "./cards";
import { langAtom, say } from "./i18n";

export type Plan = { on: boolean; /** Menit sejak tengah malam. */ at: number; /** Senin sampai Minggu. */ days: boolean[]; lesson: boolean; cards: boolean };
export const planAtom = atom<Plan>("reminder", { on: false, at: 19 * 60 + 30, days: [true, true, true, true, true, true, false], lesson: true, cards: true });
/** Pertemuan berikutnya, diisi oleh layar Hari ini. */
export const nextAtom = atom<{ title: string; url: string } | null>("next", null, true);

const CHANNEL = "belajar";
const CATEGORY = "kelas";
export const LATER = "nanti";
const TASK = "manabi-pengingat";
const WEEKS = 4;
const native = Platform.OS !== "web";
type Content = Notifications.NotificationContentInput;

/** Tanggal pengingat mulai sekarang. */
export function dates(plan: Pick<Plan, "at" | "days">, now: Date, weeks = WEEKS): Date[] {
  return Array.from({ length: weeks * 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, Math.floor(plan.at / 60), plan.at % 60)).filter((d) => d > now && plan.days[(d.getDay() + 6) % 7]);
}

/** Id-nya tetap, jadi menekan dua kali tidak menjadwalkan dua pengingat. */
export const snooze = async (content: Notifications.NotificationContent) =>
  void (await Notifications.scheduleNotificationAsync({
    identifier: LATER,
    content: { title: content.title, body: content.body, data: content.data, categoryIdentifier: CATEGORY },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 30 * 60, channelId: CHANNEL },
  }));

if (native) {
  Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }) });
  // "30 menit lagi" ditekan saat aplikasi tertutup: dijadwalkan ulang tanpa membuka aplikasi
  TaskManager.defineTask<Notifications.NotificationTaskPayload>(TASK, async ({ data }) => {
    if (data && "actionIdentifier" in data && data.actionIdentifier === LATER) {
      await snooze(data.notification.request.content);
      await Notifications.dismissNotificationAsync(data.notification.request.identifier);
    }
  });
}

/** Meminta izin. false = siswa menolak, dan layarnya harus mengatakannya. */
export async function allowed(ask: boolean): Promise<boolean> {
  if (!native) return false;
  if ((await Notifications.getPermissionsAsync()).granted) return true;
  return ask && (await Notifications.requestPermissionsAsync()).granted;
}

export async function schedule() {
  if (!native) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  const plan = planAtom.get();
  if (!plan.on || !(plan.lesson || plan.cards) || !(await allowed(false))) return;
  const t = say(langAtom.get());
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: t("Pengingat belajar", "Study reminders", "学習のお知らせ"), importance: Notifications.AndroidImportance.HIGH });
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: LATER, buttonTitle: t("30 menit lagi", "In 30 minutes", "30分後に"), options: { opensAppToForeground: false } },
    { identifier: "masuk", buttonTitle: t("Masuk kelas", "Enter class", "授業に入る"), options: { opensAppToForeground: true } },
  ]);
  await Notifications.registerTaskAsync(TASK).catch(() => undefined);
  const next = nextAtom.get();
  for (const date of dates(plan, new Date())) {
    const due = plan.cards ? dueCards(cardsAtom.get(), date.getTime()).length : 0;
    const waiting = due ? t(`${due} kartu perlu diulang.`, `${due} cards to review.`, `復習するカードが${due}枚あります。`) : "";
    let content: Content;
    if (plan.lesson)
      content = {
        title: next ? t(`Waktunya kelas ${next.title}`, `Time for ${next.title}`, `「${next.title}」の時間です`) : t("Waktunya kelas", "Time for class", "授業の時間です"),
        body: [t("Sepuluh menit saja sudah cukup.", "Ten minutes is enough.", "10分だけでも大丈夫です。"), waiting].filter(Boolean).join(" "),
        data: { url: next?.url ?? "/" },
      };
    else if (due) content = { title: t("Waktunya mengulang kartu", "Time to review your cards", "カードの復習の時間です"), body: waiting, data: { url: "/latihan" } };
    else continue;
    await Notifications.scheduleNotificationAsync({ content: { ...content, categoryIdentifier: CATEGORY }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL } });
  }
}
export const cancelReminders = async () => {
  planAtom.set((p) => ({ ...p, on: false }));
  if (native) await Notifications.cancelAllScheduledNotificationsAsync();
};
export const urlOf = (r: Notifications.NotificationResponse | null | undefined) => {
  const url = r && r.actionIdentifier !== LATER ? r.notification.request.content.data?.url : null;
  return typeof url === "string" ? url : null;
};
