import { Tabs, router, type Href } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSay } from "@/lib/i18n";
import { Icon, T, Tap, type IconName } from "@/ui/parts";
import { C } from "@/ui/theme";

/** Lima menu bawah. Profil memakai huruf 私 (saya), yang lain ikon. */
const TABS: Record<string, IconName | null> = { index: "home", jelajahi: "look", classroom: "board", exam: "exam", profil: null };
export const NAV = 74;

export default function TabsLayout() {
  const { t } = useSay();
  const { bottom } = useSafeAreaInsets();
  const name: Record<string, string> = { index: t("Beranda", "Home", "ホーム"), jelajahi: t("Jelajahi", "Explore", "見る"), classroom: "Classroom", exam: "Exam Room", profil: t("Profil", "Profile", "私") };
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state }) => (
        <View accessibilityRole="tablist" style={[s.bar, { height: NAV + bottom, paddingBottom: bottom }]}>
          {state.routes.map((r, i) => {
            const on = i === state.index;
            const icon = TABS[r.name];
            return (
              <Tap key={r.key} testID={`tab-${r.name}`} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={name[r.name]} onPress={() => router.navigate((r.name === "index" ? "/" : `/${r.name}`) as Href)} style={s.item}>
                <View style={[s.pill, on && { backgroundColor: C.indigo }]}>
                  {icon ? <Icon name={icon} size={23} weight={2} color={on ? C.yellow : C.ink} /> : <T jp size={21} color={on ? C.yellow : C.ink} style={{ lineHeight: 28 }} maxFontSizeMultiplier={1}>私</T>}
                </View>
                <T bold={on} size={12.5} maxFontSizeMultiplier={1.1} numberOfLines={1} adjustsFontSizeToFit>{name[r.name]}</T>
              </Tap>
            );
          })}
        </View>
      )}
    >
      {Object.keys(TABS).map((n) => <Tabs.Screen key={n} name={n} />)}
    </Tabs>
  );
}
const s = StyleSheet.create({
  bar: { flexDirection: "row", backgroundColor: C.white, borderTopWidth: 1, borderColor: C.line, paddingTop: 8, paddingHorizontal: 4 },
  item: { flex: 1, alignItems: "center", gap: 2 },
  pill: { width: 58, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
});
