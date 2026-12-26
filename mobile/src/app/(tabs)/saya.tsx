import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LINE, lineAtom } from "@/lesson/lines";
import { reason, useLoad } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { LOCALE, useSay } from "@/lib/i18n";
import { planAtom } from "@/lib/remind";
import { useSession } from "@/lib/session";
import { Icon, Round, T, Tap } from "@/ui/parts";
import { dayNames, planText } from "@/ui/week";
import { C } from "@/ui/theme";

type Attendance = { today: string; present: number; days: { date: string; status: string; minutes: number }[] };
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export default function Me() {
  const { lang, t } = useSay();
  const inset = useSafeAreaInsets();
  const { user, student } = useSession();
  const line = useAtom(lineAtom);
  const plan = useAtom(planAtom);
  const { data, error } = useLoad<Attendance>("/my-learning/attendance");
  const now = new Date();
  const [back, setBack] = useState(0);
  const month = new Date(now.getFullYear(), now.getMonth() - back, 1);
  const [y, m] = [month.getFullYear(), month.getMonth()];
  const present = new Map(data?.days.filter((d) => d.status === "present").map((d) => [d.date, d.minutes]));
  const size = new Date(y, m + 1, 0).getDate();
  const lead = (month.getDay() + 6) % 7;
  const name = student?.full_name || user?.display_name || "";
  const rows = [
    [t("Rapor", "Report", "成績表"), t("Hasil belajarmu bulan ini", "Your results this month", "今月の学習結果"), "/rapor"],
    [t("Unduhan", "Downloads", "ダウンロード"), t("Pelajaran untuk dipakai tanpa internet", "Lessons to use offline", "オフラインで使う授業"), "/unduhan"],
    [t("Pengingat", "Reminder", "お知らせ"), planText(plan, t, lang), "/pengingat"],
    [t("Akun", "Account", "アカウント"), t("Bahasa aplikasi, keluar, dan hapus akun", "App language, sign out, delete account", "言語、ログアウト、アカウント削除"), "/akun"],
  ] as const;
  return (
    <View style={{ flex: 1, backgroundColor: C.teal, paddingTop: inset.top }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: 14 }} showsVerticalScrollIndicator={false}>
        <StatusBar style="dark" />
        <View style={s.id}>
          <View style={s.face}><T jp size={28} color={C.yellow}>{([...name][0] ?? "学").toUpperCase()}</T></View>
          <View style={{ flex: 1 }}>
            <T jp size={26} numberOfLines={1}>{name}</T>
            <T numberOfLines={1}>{student?.student_id ?? LINE[line].name}</T>
          </View>
        </View>
        <View style={s.card}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <T jp size={22} style={{ flex: 1 }}>{t("Kehadiran", "Attendance", "出席")}</T>
            <Round icon="back" label={t("Bulan sebelumnya", "Previous month", "前の月")} onPress={() => setBack((n) => n + 1)} />
            <T bold size={15}>{month.toLocaleDateString(LOCALE[lang], { month: "long", year: "numeric" })}</T>
            {back > 0 ? <Round icon="more" label={t("Bulan berikutnya", "Next month", "次の月")} onPress={() => setBack((n) => n - 1)} /> : <View style={{ width: 12 }} />}
          </View>
          <View style={s.week}>{dayNames(lang).map((d) => <View key={d} style={[s.cell, { height: 28 }]}><T bold size={14}>{d}</T></View>)}</View>
          {/* Satu baris per minggu: tujuh kolom berukuran persen turun baris di Android karena pembulatan */}
          {Array.from({ length: Math.ceil((lead + size) / 7) }, (_, w) => (
            <View key={w} style={s.week}>
              {Array.from({ length: 7 }, (_, d) => {
                const i = w * 7 + d - lead;
                if (i < 0 || i >= size) return <View key={d} style={s.cell} />;
                const date = iso(y, m, i + 1);
                const here = present.has(date);
                const today = back === 0 && i + 1 === now.getDate();
                return (
                  <View key={date} style={s.cell} accessible accessibilityLabel={here ? t(`Hadir tanggal ${i + 1}, ${present.get(date)} menit`, `Present on the ${i + 1}, ${present.get(date)} minutes`, `${i + 1}日 出席、${present.get(date)}分`) : String(i + 1)}>
                    {here ? <View style={[s.stamp, today && { backgroundColor: C.yellow }]}><T jp size={17} style={{ lineHeight: 22 }}>出</T></View> : <View style={today ? s.today : null}><T size={15}>{i + 1}</T></View>}
                  </View>
                );
              })}
            </View>
          ))}
          <T size={14}>{error && !data ? reason(error, t) : t("Cap 出 berarti kamu belajar di hari itu, di aplikasi atau di web.", "The 出 stamp marks days you studied, in the app or on the web.", "「出」は、アプリかウェブで学習した日です。")}</T>
        </View>
        <View style={s.list}>
          {rows.map(([title, sub, to], i) => (
            <Tap key={to} testID={`me${to.replace("/", "-")}`} accessibilityLabel={`${title}. ${sub}`} onPress={() => router.push(to)} style={[s.row, i < rows.length - 1 && { borderBottomWidth: 1 }]}>
              <View style={{ flex: 1 }}><T bold size={17}>{title}</T><T size={15}>{sub}</T></View>
              <Icon name="more" size={20} />
            </Tap>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  id: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 24, paddingBottom: 18 },
  face: { width: 62, height: 62, borderRadius: 31, backgroundColor: C.indigo, alignItems: "center", justifyContent: "center" },
  card: { marginHorizontal: 20, backgroundColor: C.white, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 14, gap: 6 },
  week: { flexDirection: "row" },
  cell: { flex: 1, height: 40, alignItems: "center", justifyContent: "center" },
  stamp: { width: 34, height: 34, borderRadius: 17, borderWidth: 2.5, borderColor: C.red, alignItems: "center", justifyContent: "center" },
  today: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: C.indigo, alignItems: "center", justifyContent: "center" },
  list: { flex: 1, marginTop: 20, backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingVertical: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 78, borderColor: C.line, paddingVertical: 10 },
});
