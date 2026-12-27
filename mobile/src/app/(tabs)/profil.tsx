import { StatusBar } from "expo-status-bar";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLoad } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { go } from "@/lib/go";
import { useSay } from "@/lib/i18n";
import { planAtom } from "@/lib/remind";
import { useSession } from "@/lib/session";
import { DayNames, monday, Week, type Attendance } from "@/ui/attendance";
import { Card, Row } from "@/ui/kit";
import { useLift } from "@/ui/lift";
import { Head } from "@/ui/page";
import { Icon, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";
import { planText } from "@/ui/week";
import { NAV } from "./_layout";

export default function Profile() {
  const { lang, t } = useSay();
  const inset = useSafeAreaInsets();
  const { user, student } = useSession();
  const plan = useAtom(planAtom);
  const { data } = useLoad<Attendance>("/my-learning/attendance");
  useLift(NAV);
  const name = student?.full_name || user?.display_name || "";
  const rows = [
    ["/rapor", t("Rapor dan sertifikat", "Report and certificate", "成績表と修了証書"), t("Hasil belajarmu bulan ini", "Your results this month", "今月の学習結果")],
    ["/favorit", t("Favorit", "Favorites", "お気に入り"), t("Kanji dan kotoba yang kamu simpan", "Kanji and words you saved", "保存した漢字とことば")],
    ["web:/analytics", t("Analitik belajar", "Learning analytics", "学習分析"), t("Terbuka di web", "Opens on the web", "ウェブで開く")],
    ["web:/planner", "Study Planner", t("Terbuka di web", "Opens on the web", "ウェブで開く")],
    ["/programku", t("Program saya", "My programs", "受講中のプログラム"), t("Program aktif dan ID Siswa", "Active programs and Student ID", "プログラムと学生ID")],
    ["/pengingat", t("Pengingat", "Reminder", "お知らせ"), planText(plan, t, lang)],
    ["/unduhan", t("Unduhan", "Downloads", "ダウンロード"), t("Pelajaran untuk dipakai tanpa internet", "Lessons to use offline", "オフラインで使う授業")],
    ["/akun", t("Akun dan bahasa", "Account and language", "アカウントと言語"), t("Bahasa aplikasi, keluar, dan hapus akun", "App language, sign out, delete account", "言語、ログアウト、アカウント削除")],
  ] as const;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top }}>
      <StatusBar style="dark" />
      <Head title={t("Profil", "Profile", "私")} about={t("Data dan hasil belajarmu.", "Your details and results.", "あなたの学習データ。")} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 96, gap: 14 }} showsVerticalScrollIndicator={false}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 16 }}>
          <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: C.indigo, alignItems: "center", justifyContent: "center" }}><T jp size={25} color={C.yellow} maxFontSizeMultiplier={1}>{([...name][0] ?? "学").toUpperCase()}</T></View>
          <View style={{ flex: 1 }}>
            <T jp size={20} numberOfLines={2}>{name}</T>
            {student && <T size={15}>{t(`ID Siswa ${student.student_id}`, `Student ID ${student.student_id}`, `学生ID ${student.student_id}`)}</T>}
          </View>
        </Card>
        <Card>
          <Tap testID="me-kehadiran" accessibilityLabel={t("Kehadiran minggu ini", "This week's attendance", "今週の出席")} onPress={() => go("/kehadiran")} style={{ padding: 12, gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 6 }}><T bold size={16} style={{ flex: 1 }}>{t("Kehadiran minggu ini", "This week's attendance", "今週の出席")}</T><Icon name="more" size={20} /></View>
            <DayNames />
            <Week from={monday(new Date())} data={data} />
          </Tap>
        </Card>
        <Card>{rows.map(([href, title, sub], i) => <Row key={href} first={!i} testID={`me-${href.split("/").pop()}`} title={title} sub={sub} onPress={() => go(href)} />)}</Card>
      </ScrollView>
    </View>
  );
}
