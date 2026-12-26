/** Isi Jelajahi: semua kelas, persiapan ujian, dan fitur. Dipakai menu Jelajahi dan tombol Explore di layar pertama. */
import { View } from "react-native";
import { LINE, LINES } from "@/lesson/lines";
import { go } from "@/lib/go";
import { useSay } from "@/lib/i18n";
import { Label } from "./kit";
import { examName } from "./marquee";
import { T, Tap } from "./parts";
import { C } from "./theme";

export function Programs() {
  const { t } = useSay();
  const pairs = [0, 2, 4].map((i) => LINES.slice(i, i + 2));
  const more = [
    { label: "Flash Card", href: "/lihat/kartu" },
    { label: t("Artikel & Bacaan", "Articles & Reading", "記事と読みもの"), href: "web:/practice/reading/library" },
    { label: t("Kurikulum", "Curriculum", "カリキュラム"), href: "web:/about/kurikulum" },
    { label: "Tsunagu", href: "web:/#filosofi" },
  ];
  return (
    <View style={{ gap: 12 }}>
      <Label>{t("Kelas", "Classes", "授業")}</Label>
      {pairs.map((pair, i) => (
        <View key={i} style={{ flexDirection: "row", gap: 10 }}>
          {pair.map((l) => (
            <Tap key={l} testID={`see-${l}`} accessibilityLabel={`${LINE[l].name}. ${LINE[l].about(t)}`} onPress={() => go(`/lihat/${l}`)} style={{ flex: 1, minHeight: 92, borderRadius: 16, backgroundColor: LINE[l].color, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10 }}>
              <T jp size={34} maxFontSizeMultiplier={1}>{LINE[l].sign}</T>
              <T jp size={15.5} style={{ flex: 1 }} maxFontSizeMultiplier={1.1}>{LINE[l].name}</T>
            </Tap>
          ))}
        </View>
      ))}
      <Label>{t("Persiapan ujian", "Exam preparation", "試験対策")}</Label>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {(["jlpt", "jft"] as const).map((k) => (
          <Tap key={k} testID={`see-${k}`} accessibilityLabel={examName(t, k)} onPress={() => go(`/lihat/${k}`)} style={{ flex: 1, minHeight: 92, borderRadius: 16, backgroundColor: C.indigo, padding: 13, justifyContent: "center", gap: 3 }}>
            <T jp size={15.5} color={C.white} maxFontSizeMultiplier={1.1}>{examName(t, k)}</T>
            <T size={13.5} color={C.white}>{k === "jlpt" ? t("N5 sampai N1", "N5 to N1", "N5〜N1") : t("Empat bagian ujian", "Four exam sections", "4つの部門")}</T>
          </Tap>
        ))}
      </View>
      <Label>{t("Fitur", "Features", "機能")}</Label>
      {[0, 2].map((i) => (
        <View key={i} style={{ flexDirection: "row", gap: 10 }}>
          {more.slice(i, i + 2).map((x) => (
            <Tap key={x.label} testID={`see-${x.href.split("/").pop()}`} accessibilityLabel={x.label} onPress={() => go(x.href)} style={{ flex: 1, minHeight: 50, borderRadius: 14, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.white, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 }}>
              <T bold size={15} style={{ textAlign: "center" }}>{x.label}</T>
            </Tap>
          ))}
        </View>
      ))}
      <T size={14}>{t("Artikel & Bacaan, Kurikulum, dan Tsunagu masih terbuka di web.", "Articles, Curriculum, and Tsunagu still open on the web.", "記事、カリキュラム、Tsunagu はウェブで開きます。")}</T>
    </View>
  );
}
