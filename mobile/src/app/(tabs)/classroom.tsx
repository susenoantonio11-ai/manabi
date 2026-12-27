import { StatusBar } from "expo-status-bar";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LINE, LINES, lineAtom, useLine } from "@/lesson/lines";
import { useAtom } from "@/lib/atom";
import { go } from "@/lib/go";
import { useSay } from "@/lib/i18n";
import { Card, Row } from "@/ui/kit";
import { useLift } from "@/ui/lift";
import { Head } from "@/ui/page";
import { Button, T } from "@/ui/parts";
import { C } from "@/ui/theme";
import { NAV } from "./_layout";

export default function Classroom() {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  const line = useAtom(lineAtom);
  const { stops, at } = useLine(line);
  const stop = stops?.[at];
  useLift(NAV);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top }}>
      <StatusBar style="dark" />
      <Head title="Smart Classroom" about={t("Pilih kelasmu.", "Choose your class.", "授業を選びましょう。")} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 96, gap: 14 }} showsVerticalScrollIndicator={false}>
        <Card style={{ backgroundColor: C.now, borderColor: "#ecd48a", padding: 16, gap: 4 }}>
          <T size={14}>{at ? t("Terakhir dibuka", "Last opened", "前回の授業") : t("Pelajaran pertamamu", "Your first lesson", "最初の授業")}</T>
          <T jp size={18}>{[LINE[line].name, stop?.title].filter(Boolean).join(", ")}</T>
          <Button testID="continue" icon="next" disabled={!stop} style={{ marginTop: 8 }} label={at ? t("Lanjutkan", "Continue", "続ける") : t("Mulai", "Start", "始める")} onPress={() => stop && go(`/kelas/${line}/${stop.id}`)} />
        </Card>
        <Card>
          {LINES.map((l, i) => (
            <Row key={l} first={!i} testID={`class-${l}`} sign={LINE[l].sign} color={LINE[l].color} title={LINE[l].name} sub={l === line ? t("Sedang dipelajari", "Learning now", "学習中") : LINE[l].about(t)} onPress={() => go(`/depan/${l}`)} />
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}
