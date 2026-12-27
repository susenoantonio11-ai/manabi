/** Kehadiran dari My Learning: cap 出 di hari siswa belajar. */
import { StyleSheet, View } from "react-native";
import { useSay } from "@/lib/i18n";
import { T, Tap } from "./parts";
import { dayNames } from "./week";
import { C } from "./theme";

export type Visit = { start: string; end: string; minutes: number; activities: string[] };
export type Attendance = { today: string; present: number; days: { date: string; status: string; minutes: number; visits: Visit[] }[] };
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const monday = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export const DayNames = () => {
  const { lang } = useSay();
  return <View style={{ flexDirection: "row" }}>{dayNames(lang).map((d) => <View key={d} style={s.cell}><T bold size={13}>{d}</T></View>)}</View>;
};
export function Week({ from, data, month, picked, pick }: { from: Date; data: Attendance | undefined; /** Hanya hari di bulan ini yang ditulis. */ month?: number; picked?: string; pick?: (date: string) => void }) {
  const { t } = useSay();
  const today = iso(new Date());
  return (
    <View style={{ flexDirection: "row" }}>
      {Array.from({ length: 7 }, (_, i) => {
        const d = addDays(from, i);
        const date = iso(d);
        if (month !== undefined && d.getMonth() !== month) return <View key={date} style={s.cell} />;
        const here = data?.days.find((x) => x.date === date && x.status === "present");
        const n = d.getDate();
        return (
          <Tap key={date} disabled={!pick} onPress={() => pick?.(date)} accessibilityRole={pick ? "button" : "text"} accessibilityLabel={here ? t(`Hadir tanggal ${n}, ${here.minutes} menit`, `Present on the ${n}, ${here.minutes} minutes`, `${n}日 出席、${here.minutes}分`) : String(n)} style={s.cell}>
            <View style={[s.day, here && s.stamp, date === today && { backgroundColor: C.yellow, borderColor: here ? C.red : C.yellow }, date === picked && { borderColor: C.indigo, borderWidth: 2.5 }]}>
              {here ? <T jp size={16} style={{ lineHeight: 21 }} maxFontSizeMultiplier={1}>出</T> : <T size={14} style={{ lineHeight: 19 }} maxFontSizeMultiplier={1}>{String(n)}</T>}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}
const s = StyleSheet.create({
  cell: { flex: 1, minHeight: 42, alignItems: "center", justifyContent: "center" },
  day: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: C.soft, alignItems: "center", justifyContent: "center" },
  stamp: { borderWidth: 2.5, borderColor: C.red, backgroundColor: "#fbeed3" },
});
