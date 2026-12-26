import { StatusBar } from "expo-status-bar";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { web } from "@/lib/go";
import { useSay } from "@/lib/i18n";
import { Dots } from "@/ui/dots";
import { Card, Row } from "@/ui/kit";
import { useLift } from "@/ui/lift";
import { Head } from "@/ui/page";
import { Button, T } from "@/ui/parts";
import { C } from "@/ui/theme";
import { NAV } from "./_layout";

/** Smart Exam Room. Ruang ujian di dalam aplikasi dikerjakan di tahap 3, sampai saat itu setiap kartu membuka ruang yang sama di web. */
export default function Exam() {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  useLift(NAV);
  const rows = [
    ["備", C.yellow, t("Persiapan", "Preparation", "準備"), t("Semua soal per kategori", "All questions by category", "分野ごとの問題"), "/exam/prep"],
    ["験", C.sky, t("Simulasi Ujian JLPT", "JLPT Simulation", "JLPT 模擬試験"), t("N5 sampai N1", "N5 to N1", "N5〜N1"), "/exam?type=jlpt"],
    ["着", C.coral, t("Simulasi Ujian JFT", "JFT Simulation", "JFT 模擬試験"), t("Empat bagian ujian", "Four exam sections", "4つの部門"), "/exam?type=jft"],
    ["級", "#c3bdf8", t("Ujian kelas dan kuis", "Class exams and quizzes", "授業テストとクイズ"), t("Dari kelas yang kamu pelajari", "From the classes you study", "学習中の授業から"), "/exam"],
  ] as const;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top }}>
      <StatusBar style="dark" />
      <Head title="Smart Exam Room" about={t("Latihan, bukan ujian resmi.", "Practice, not the official exam.", "公式の試験ではありません。")} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 96, gap: 14 }} showsVerticalScrollIndicator={false}>
        <Card style={{ backgroundColor: C.exam, borderColor: "#b4d3ea", padding: 18, gap: 14 }}>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <T size={16} style={{ flex: 1 }}>{t("Ruang ujian di dalam aplikasi sedang dikerjakan. Sekarang ujiannya terbuka di web, dengan akun dan nilai yang sama.", "The exam room inside the app is being built. For now exams open on the web, with the same account and scores.", "アプリ内の試験室は準備中です。今はウェブで開きます。アカウントと成績は同じです。")}</T>
            <Dots rows={4} style={{ width: 132 }} />
          </View>
          <Button testID="exam-web" tone="indigo" icon="next" label={t("Buka di web", "Open on the web", "ウェブで開く")} onPress={() => web("/exam")} />
        </Card>
        <Card>{rows.map(([sign, color, title, sub, href], i) => <Row key={title} first={!i} sign={sign} color={color} title={title} sub={sub} onPress={() => web(href)} />)}</Card>
      </ScrollView>
    </View>
  );
}
