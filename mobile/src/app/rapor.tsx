import * as WebBrowser from "expo-web-browser";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import PROGRAMS from "@/content/programs.json";
import { reason, SITE, useLoad } from "@/lib/api";
import { LOCALE, pick, useSay } from "@/lib/i18n";
import { Page } from "@/ui/page";
import { Button, Notice, T } from "@/ui/parts";
import { C } from "@/ui/theme";

type Counter = { month: number; month_of: number | null; rate: number | null };
type Report = { month: string; subjects: { category: string; lessons: number; answered: number; now: number | null }[]; attendance: Counter; tasks: Counter; quizzes: Counter; simulations: Counter; minutes: number; streak: number; programs: { program: string; level: string | null; done: number; total: number }[] };
const SUBJECT: Record<string, [string, string, string]> = { kanji: ["Kanji", "Kanji", "漢字"], vocabulary: ["Kosakata", "Vocabulary", "語彙"], grammar: ["Grammar", "Grammar", "文法"], reading: ["Membaca", "Reading", "読解"], listening: ["Mendengar", "Listening", "聴解"] };

export default function ReportScreen() {
  const { lang, t } = useSay();
  const now = new Date();
  const { data: r, error, reload } = useLoad<Report>(`/my-learning/report?month=${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const month = r && new Date(`${r.month}-01T12:00`).toLocaleDateString(LOCALE[lang], { month: "long", year: "numeric" });
  const none = t("Belum ada", "None yet", "まだありません");
  const rows = r && ([
    [t("Hari belajar", "Study days", "学習した日"), String(r.attendance.month)],
    [t("Menit belajar", "Minutes studied", "学習時間（分）"), String(r.minutes)],
    [t("Hari berturut-turut", "Days in a row", "連続日数"), String(r.streak)],
    [t("Ujian kelas dan kuis", "Class exams and quizzes", "テストとクイズ"), String(r.quizzes.month)],
    [t("Simulasi", "Simulations", "模擬試験"), String(r.simulations.month)],
  ] as const);
  return (
    <Page color={C.lilac} title={t("Rapor", "Report", "成績表")} about={month}>
      {!r && (error ? (<><Notice>{reason(error, t)}</Notice><Button tone="indigo" label={t("Coba lagi", "Try again", "もう一度")} onPress={reload} /></>) : <ActivityIndicator size="large" color={C.indigo} />)}
      {r && rows && (
        <>
          <View>{rows.map(([a, b]) => <View key={a} style={s.row}><T style={{ flex: 1 }}>{a}</T><T jp size={24}>{b}</T></View>)}</View>
          <T jp size={20}>{t("Jawaban benar bulan ini", "Right answers this month", "今月の正答率")}</T>
          <View>
            {r.subjects.filter((x) => SUBJECT[x.category]).map((x) => (
              <View key={x.category} style={s.row}>
                <T style={{ flex: 1 }}>{pick(lang, SUBJECT[x.category])}</T>
                {x.now === null ? <T size={15}>{none}</T> : <><View style={s.track}><View style={{ width: `${x.now}%`, height: "100%", backgroundColor: C.indigo, borderRadius: 6 }} /></View><T bold style={{ width: 52, textAlign: "right" }}>{`${x.now}%`}</T></>}
              </View>
            ))}
          </View>
          {r.programs.length > 0 && <T jp size={20}>{t("Program", "Programs", "プログラム")}</T>}
          {r.programs.map((p) => (
            <View key={p.program + p.level} style={{ gap: 2 }}>
              <T bold>{[pick(lang, PROGRAMS[p.program as keyof typeof PROGRAMS]?.name ?? [p.program]), p.level].filter(Boolean).join(", ")}</T>
              <T size={15}>{t(`${p.done} dari ${p.total} pelajaran selesai`, `${p.done} of ${p.total} lessons finished`, `${p.total}のうち${p.done}が終わりました`)}</T>
            </View>
          ))}
          <T size={15}>{t("Rapor lengkap dan sertifikat ada di My Learning di web.", "The full report and certificate are in My Learning on the web.", "くわしい成績表と修了証書は、ウェブの My Learning にあります。")}</T>
          <Button tone="indigo" label={t("Buka My Learning di web", "Open My Learning on the web", "ウェブで開く")} onPress={() => void WebBrowser.openBrowserAsync(`${SITE}/my-learning`)} />
        </>
      )}
    </Page>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, borderBottomWidth: 1, borderColor: C.line },
  track: { width: 110, height: 12, borderRadius: 6, backgroundColor: "#e3e9f8", overflow: "hidden" },
});
