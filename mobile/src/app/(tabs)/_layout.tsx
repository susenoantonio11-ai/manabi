import { Tabs, router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSay } from "@/lib/i18n";
import { IMG } from "@/ui/art";
import { isDark } from "@/ui/hour";
import { Pic, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

const SIGN: Record<string, string> = { index: "今", kelas: "路", latihan: "練", saya: "私" };

export default function TabsLayout() {
  const { t } = useSay();
  const name: Record<string, string> = { index: t("Hari ini", "Today", "今日"), kelas: t("Kelas", "Classes", "授業"), latihan: t("Latihan", "Practice", "練習"), sensei: "Sensei", saya: t("Saya", "Me", "マイページ") };
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={({ state }) => <Bar at={state.index} items={state.routes.map((r) => ({ key: r.key, name: r.name, label: name[r.name] }))} go={(i) => router.navigate(state.routes[i].name === "index" ? "/" : `/${state.routes[i].name as "kelas"}`)} />}>
      {["index", "kelas", "latihan", "sensei", "saya"].map((n) => (
        <Tabs.Screen key={n} name={n} />
      ))}
    </Tabs>
  );
}
/** Menu bawah. Di malam hari layar Hari ini gelap, menunya ikut gelap. */
function Bar({ at, items, go }: { at: number; items: { key: string; name: string; label: string }[]; go: (i: number) => void }) {
  const { bottom } = useSafeAreaInsets();
  const dark = items[at].name === "index" && isDark();
  return (
    <View accessibilityRole="tablist" style={[s.bar, { paddingBottom: Math.max(bottom, 10) }, dark && { backgroundColor: "#0f1840", borderColor: "#2c3a7d" }]}>
      {items.map((x, i) => {
        const on = i === at;
        return (
          <Tap key={x.key} testID={`tab-${x.name}`} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={x.label} onPress={() => go(i)} style={s.item}>
            <View style={[s.pill, on && { backgroundColor: dark ? C.yellow : C.indigo }]}>
              {SIGN[x.name] ? <T jp size={22} color={on ? (dark ? C.ink : C.yellow) : dark ? C.white : C.ink} style={{ lineHeight: 30 }}>{SIGN[x.name]}</T> : <Pic source={IMG.sensei} style={{ width: 34, height: 34, borderRadius: 17 }} />}
            </View>
            <T bold={on} size={13} color={dark ? C.white : C.ink} maxFontSizeMultiplier={1.1}>{x.label}</T>
          </Tap>
        );
      })}
    </View>
  );
}
const s = StyleSheet.create({
  bar: { flexDirection: "row", backgroundColor: C.white, borderTopWidth: 1, borderColor: C.line, paddingTop: 9, paddingHorizontal: 6 },
  item: { flex: 1, alignItems: "center", gap: 2 },
  pill: { width: 58, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
