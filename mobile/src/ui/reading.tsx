/** Halaman Reading Master Class: bacaan berikutnya, lalu bagian yang sama dengan halamannya di web. */
import { router } from "expo-router";
import { View } from "react-native";
import { currentOf, LINE, lineAtom, useLine } from "@/lesson/lines";
import { go } from "@/lib/go";
import { pick, useSay } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { flat, lessonOf } from "@/lib/texts";
import { Enter } from "./enter";
import { Card, Row, Sign } from "./kit";
import { Page } from "./page";
import { Sources, T } from "./parts";

export function Reading() {
  const { lang, t } = useSay();
  const { state } = useSession();
  const { stops } = useLine("reading");
  const r = lessonOf(stops![currentOf(stops!)].id)!;
  const all = stops!.every((s) => s.done);
  const rows = [
    ["kalimat", t("Kalimat panjang, intinya satu", "Long sentence, one core", "長い文も、中心はひとつ"), t("Lepas keterangannya, sisakan intinya", "Remove the details, keep the core", "説明を外して、中心を残す")],
    ["kertas", t("Jawabannya ada di satu baris", "The answer is on one line", "答えは一行にある"), t("Lima bacaan, N5 sampai N1", "Five texts, N5 to N1", "N5〜N1の五つの文章")],
    ["berita", t("Berita Jepang asli", "Real Japanese news", "本物の日本語ニュース"), t("Lanjutkan dari menit terakhir", "Pick up where you left off", "続きから読む")],
    ["target", t("Target 90 hari", "90 day goal", "90日の目標"), t("Hitung dari kecepatanmu", "Worked out from your speed", "読む速さから計算")],
  ];
  return (
    <Page title={LINE.reading.name} about={t("Dari jadwal sampah sampai berita koran", "From rubbish day notices to the news", "ごみの日のお知らせからニュースまで")} foot={<Enter label={t("Masuk Smart Classroom", "Enter Smart Classroom", "Smart Classroom に入る")} to={() => { lineAtom.set("reading"); go("/depan/reading"); }} />}>
      <Sign style={{ gap: 10 }}>
        <T size={14}>{all ? t("Semua bacaan sudah kamu selesaikan", "You finished every text", "全部読み終わりました") : t(`Bacaan berikutnya, N${r.level}`, `Next text, N${r.level}`, `次の文章、N${r.level}`)}</T>
        <T testID="reading-next" jp size={26}>{flat(r.title)}</T>
        {[0, 2].map((i) => (
          <View key={i} style={{ flexDirection: "row", gap: 8 }}>
            {r.words.slice(i, i + 2).map(([ja, , ...m]) => (
              <View key={ja} style={{ flex: 1, minHeight: 58, borderWidth: 1.5, borderColor: "#fbfaf480", borderRadius: 11, paddingHorizontal: 10, paddingVertical: 6, justifyContent: "center" }}><T jp size={18}>{ja}</T>{lang !== "ja" && <T size={13}>{pick(lang, m)}</T>}</View>
            ))}
          </View>
        ))}
      </Sign>
      <Card>
        {rows.map(([part, title, sub], i) => <Row key={part} first={!i} testID={`reading-${part}`} title={title} sub={sub} onPress={() => router.push({ pathname: "/membaca/[part]", params: { part } })} />)}
        {state === "in" && <Row testID="reading-saved" title={t("Kata yang kamu simpan", "Words you saved", "保存したことば")} sub={t("Ulangi sebelum lupa", "Review before you forget", "忘れる前に復習")} onPress={() => go("/favorit")} />}
      </Card>
      <T size={14}>{t("Bacaan kelas ditulis MANABI dengan bantuan AI. Level adalah perkiraan.", "Class texts are written by MANABI with the help of AI. Levels are estimates.", "授業の文章はAIの助けを借りてMANABIが書きました。レベルは目安です。")}</T>
      <Sources kind="all" />
    </Page>
  );
}
