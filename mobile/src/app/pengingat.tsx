import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Linking, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAtom } from "@/lib/atom";
import { useSay } from "@/lib/i18n";
import { allowed, planAtom, schedule, type Plan } from "@/lib/remind";
import { IMG } from "@/ui/art";
import { useScale } from "@/ui/hooks";
import { Button, Notice, Pic, Round, T, Tap } from "@/ui/parts";
import { clock, dayNames } from "@/ui/week";
import { C } from "@/ui/theme";

export default function Reminder() {
  const { lang, t } = useSay();
  const inset = useSafeAreaInsets();
  const { width, short } = useScale();
  const saved = useAtom(planAtom);
  const [p, setP] = useState<Plan>({ ...saved, on: true });
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState<"denied" | "saved" | "off" | null>(null);
  const change = (next: Partial<Plan>) => {
    setSay(null);
    setP((x) => ({ ...x, ...next }));
  };
  const move = (n: number) => change({ at: (p.at + n + 1440) % 1440 });
  const some = p.days.some(Boolean) && (p.lesson || p.cards);
  const save = async (on: boolean) => {
    setBusy(true);
    try {
      if (on && !(await allowed(true))) return setSay("denied");
      planAtom.set({ ...p, on });
      await schedule();
      setSay(on ? "saved" : "off");
    } finally {
      setBusy(false);
    }
  };
  const art = Math.min(width, 520);
  return (
    <View style={{ flex: 1, backgroundColor: C.night }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: inset.top }} showsVerticalScrollIndicator={false}>
        <View style={{ height: short ? 200 : 290, overflow: "hidden", alignItems: "center" }}>
          <Pic source={IMG.night} accessibilityLabel={t("Siswa belajar di atap rumah pada malam hari", "A student studying on a rooftop at night", "夜、屋上で勉強する生徒")} style={{ width: art, height: (art * 1080) / 1160 }} />
        </View>
        <View style={{ position: "absolute", left: 12, top: inset.top }}><Round icon="back" label={t("Kembali", "Back", "もどる")} color={C.white} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} testID="back" /></View>
        <View style={[s.panel, { paddingBottom: inset.bottom + 24 }]}>
          <T jp size={26}>{t("Kapan kamu mau diingatkan?", "When should we remind you?", "いつお知らせしますか。")}</T>
          <View style={s.time}>
            <Tap testID="earlier" accessibilityLabel={t("Lebih awal 15 menit", "15 minutes earlier", "15分早く")} onPress={() => move(-15)} style={s.step}><T bold size={30} style={{ lineHeight: 36 }}>−</T></Tap>
            <T jp size={60} testID="time" accessibilityLiveRegion="polite" maxFontSizeMultiplier={1}>{clock(p.at, lang)}</T>
            <Tap testID="later" accessibilityLabel={t("Lebih lambat 15 menit", "15 minutes later", "15分遅く")} onPress={() => move(15)} style={s.step}><T bold size={30} style={{ lineHeight: 36 }}>+</T></Tap>
          </View>
          <View style={{ flexDirection: "row", gap: 4 }}>
            {dayNames(lang).map((d, i) => (
              <Tap key={d} testID={`day-${i}`} accessibilityRole="checkbox" accessibilityState={{ checked: p.days[i] }} accessibilityLabel={d} onPress={() => change({ days: p.days.map((x, n) => (n === i ? !x : x)) })} style={[s.day, p.days[i] && { backgroundColor: C.indigo }]}><T bold size={15} color={p.days[i] ? C.white : C.ink} maxFontSizeMultiplier={1}>{d}</T></Tap>
            ))}
          </View>
          <View>
            <Switch on={p.lesson} set={(lesson) => change({ lesson })} title={t("Kelas hari ini", "Today's class", "今日の授業")} sub={t("Dengan nama pelajarannya", "With the lesson name", "授業の名前つきで")} />
            <Switch on={p.cards} set={(cards) => change({ cards })} title={t("Kartu yang perlu diulang", "Cards to review", "復習するカード")} sub={t("Hanya kalau memang ada", "Only when there are some", "あるときだけ")} />
          </View>
          {say === "denied" && (
            <>
              <Notice>{Platform.OS === "web" ? t("Pengingat hanya jalan di ponsel.", "Reminders only work on a phone.", "お知らせはスマホでのみ使えます。") : t("Izin notifikasi untuk MANABI masih mati, jadi pengingatnya belum bisa muncul.", "Notifications for MANABI are off, so reminders can't appear.", "MANABIの通知がオフなので、お知らせできません。")}</Notice>
              {Platform.OS !== "web" && <Button tone="line" label={t("Buka pengaturan ponsel", "Open phone settings", "設定を開く")} onPress={() => void Linking.openSettings()} />}
            </>
          )}
          {say === "saved" && <Notice tone="ok">{t("Tersimpan. Sampai jumpa di jam itu.", "Saved. See you then.", "保存しました。その時間に会いましょう。")}</Notice>}
          {say === "off" && <Notice tone="ok">{t("Pengingat dimatikan.", "Reminder switched off.", "お知らせをオフにしました。")}</Notice>}
          {!some && <T size={15}>{t("Pilih paling sedikit satu hari dan satu jenis pengingat.", "Pick at least one day and one kind of reminder.", "曜日とお知らせの種類をひとつ以上選んでください。")}</T>}
          <Button testID="save-reminder" busy={busy} disabled={!some} label={t("Simpan pengingat", "Save reminder", "お知らせを保存")} onPress={() => void save(true)} />
          {saved.on && <Button tone="line" label={t("Matikan pengingat", "Switch off", "オフにする")} onPress={() => void save(false)} />}
        </View>
      </ScrollView>
    </View>
  );
}
const Switch = ({ on, set, title, sub }: { on: boolean; set: (v: boolean) => void; title: string; sub: string }) => (
  <Tap accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={`${title}. ${sub}`} onPress={() => set(!on)} style={s.row}>
    <View style={{ flex: 1 }}><T bold>{title}</T><T size={15}>{sub}</T></View>
    <View style={[s.track, on && { backgroundColor: C.indigo, alignItems: "flex-end" }]}><View style={s.knob} /></View>
  </Tap>
);
const s = StyleSheet.create({
  panel: { flex: 1, backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 26, gap: 16 },
  time: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  step: { width: 60, height: 60, borderRadius: 30, backgroundColor: "#e3e9f8", alignItems: "center", justifyContent: "center" },
  day: { flex: 1, height: 50, borderRadius: 14, backgroundColor: "#eef0f6", alignItems: "center", justifyContent: "center" },
  row: { minHeight: 74, borderTopWidth: 1, borderColor: C.line, flexDirection: "row", alignItems: "center", gap: 16 },
  track: { width: 56, height: 32, borderRadius: 16, backgroundColor: "#8b92a6", padding: 4 },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.white },
});
