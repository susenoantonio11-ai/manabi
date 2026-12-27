import { useState } from "react";
import { View } from "react-native";
import { reason, useLoad } from "@/lib/api";
import { LOCALE, useSay } from "@/lib/i18n";
import { addDays, DayNames, iso, monday, Week, type Attendance } from "@/ui/attendance";
import { Card, Label, Row } from "@/ui/kit";
import { Page } from "@/ui/page";
import { Notice, Round, T } from "@/ui/parts";

export default function AttendanceScreen() {
  const { lang, t } = useSay();
  const { data, error } = useLoad<Attendance>("/my-learning/attendance");
  const now = new Date();
  const [back, setBack] = useState(0);
  const [picked, setPicked] = useState(iso(now));
  const month = new Date(now.getFullYear(), now.getMonth() - back, 1);
  const first = monday(month);
  const weeks = Array.from({ length: 6 }, (_, i) => addDays(first, i * 7)).filter((d, i) => !i || d.getMonth() === month.getMonth());
  const day = data?.days.find((d) => d.date === picked);
  const act: Record<string, string> = { class: "Smart Classroom", practice: t("Latihan", "Practice", "練習"), exam: "Smart Exam Room", listening: t("Mendengar", "Listening", "聴解"), cards: "Flash Card" };
  const time = (x: string) => new Date(x).toLocaleTimeString(LOCALE[lang], { hour: "2-digit", minute: "2-digit" });
  return (
    <Page title={t("Kehadiran", "Attendance", "出席")}>
      {error && !data && <Notice>{reason(error, t)}</Notice>}
      <Card style={{ padding: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Round icon="back" label={t("Bulan sebelumnya", "Previous month", "前の月")} onPress={() => setBack((n) => n + 1)} />
          <T bold style={{ flex: 1, textAlign: "center" }}>{month.toLocaleDateString(LOCALE[lang], { month: "long", year: "numeric" })}</T>
          {back > 0 ? <Round icon="more" label={t("Bulan berikutnya", "Next month", "次の月")} onPress={() => setBack((n) => n - 1)} /> : <View style={{ width: 48 }} />}
        </View>
        <DayNames />{weeks.map((w) => <Week key={iso(w)} from={w} data={data} month={month.getMonth()} picked={picked} pick={setPicked} />)}
      </Card>
      <T size={14}>{t("Cap 出 berarti kamu belajar di hari itu, di aplikasi atau di web. Tekan tanggal untuk melihat jamnya.", "The 出 stamp marks days you studied, in the app or on the web. Tap a date to see the times.", "「出」は学習した日です。日付を押すと時間が見られます。")}</T>
      <Label>{new Date(`${picked}T12:00`).toLocaleDateString(LOCALE[lang], { weekday: "long", day: "numeric", month: "long" })}</Label>
      {day?.visits.length ? <Card>{day.visits.map((v, i) => <Row key={v.start} first={!i} title={t(`${time(v.start)} sampai ${time(v.end)}`, `${time(v.start)} to ${time(v.end)}`, `${time(v.start)}〜${time(v.end)}`)} sub={v.activities.map((a) => act[a] ?? a).join(", ")} end={<T bold>{t(`${v.minutes} menit`, `${v.minutes} min`, `${v.minutes}分`)}</T>} />)}</Card> : <T>{t("Belum ada catatan belajar di hari ini.", "No study recorded on this day.", "この日の学習記録はありません。")}</T>}
    </Page>
  );
}
