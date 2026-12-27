import { StatusBar } from "expo-status-bar";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSay } from "@/lib/i18n";
import { Programs } from "@/ui/explore";
import { useLift } from "@/ui/lift";
import { Head } from "@/ui/page";
import { C } from "@/ui/theme";
import { NAV } from "./_layout";

export default function Explore() {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  useLift(NAV);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top }}>
      <StatusBar style="dark" />
      <Head title={t("Jelajahi", "Explore", "見る")} about={t("Semua program di MANABI.", "Every program in MANABI.", "MANABIのすべてのプログラム。")} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 96 }} showsVerticalScrollIndicator={false}><Programs /></ScrollView>
    </View>
  );
}
