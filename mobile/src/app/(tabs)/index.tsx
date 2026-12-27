import { useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LINE, lineAtom, useLine } from "@/lesson/lines";
import { reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { go } from "@/lib/go";
import { useSay } from "@/lib/i18n";
import { useNotices } from "@/lib/notices";
import { nextAtom, schedule } from "@/lib/remind";
import { useStill } from "@/ui/hooks";
import { greeting, invite } from "@/ui/hour";
import { POSTER, TALL } from "@/ui/kereta";
import { Sign } from "@/ui/kit";
import { useLift } from "@/ui/lift";
import { Marquee, programItems } from "@/ui/marquee";
import { Dots } from "@/ui/dots";
import { Button, Icon, Pic, T, Tap, type IconName } from "@/ui/parts";
import { C } from "@/ui/theme";
import { NAV } from "./_layout";

/** Beranda: pengumuman bergerak, sapaan, lalu dua ruang utama dan dua jalan pintas. */
export default function Home() {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const still = useStill();
  const line = useAtom(lineAtom);
  const { stops, at, error, retry } = useLine(line);
  const { items } = useNotices();
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));
  useLift(NAV);
  const stop = stops?.[at];
  const url = stop && `/kelas/${line}/${stop.id}`;
  useEffect(() => {
    if (!stop || !url || nextAtom.get()?.url === url) return;
    nextAtom.set({ title: stop.title, url });
    void schedule().catch(() => undefined);
  }, [stop, url]);
  const scene = Math.min(width, 520);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <View style={{ paddingTop: inset.top, height: inset.top + 50, backgroundColor: C.indigo, flexDirection: "row" }}>
        <Marquee
          label={t("Pengumuman MANABI", "MANABI announcements", "お知らせ")}
          still={still}
          pausable={{ pause: t("Jeda pengumuman", "Pause announcements", "止める"), play: t("Jalankan pengumuman", "Play announcements", "動かす") }}
          items={[...items.map((n) => ({ sign: n.sign, color: n.color, text: `${n.title}, ${n.sub}`, go: t("Buka", "Open", "開く"), href: n.href })), ...programItems(t)]}
          open={go}
        />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 96 }}>
        {/* Langit, Fuji, dan atap Kereta MANABI dari layar pertama */}
        <View style={{ height: scene * 0.45, backgroundColor: "#ffd92f", overflow: "hidden" }}>
          <Pic source={POSTER} style={{ position: "absolute", left: (width - scene) / 2, top: -scene * 0.725, width: scene, height: scene * TALL }} />
          <View style={{ flexDirection: "row", paddingLeft: 20, paddingRight: 10, paddingTop: 10 }}>
            <View style={{ flex: 1 }}>
              <T jp size={29} accessibilityRole="header">{greeting(now)}</T>
              <T size={15}>{invite(t, now)}</T>
            </View>
            <Small icon="find" label={t("Cari", "Search", "検索")} testID="find" onPress={() => go("/cari")} />
            <Small icon="bell" dot={items.length > 0} label={t("Pemberitahuan", "Notifications", "お知らせ")} testID="bell" onPress={() => go("/kabar")} />
          </View>
        </View>
        <View style={{ padding: 20, gap: 14 }}>
          <Sign>
            <T jp size={21}>Smart Classroom</T>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 74 }}>
              <View style={{ flex: 1 }}>
                <T bold size={15}>{LINE[line].name}</T>
                <T size={15} numberOfLines={2}>{error && !stops ? reason(error, t) : (stop?.sub ?? "")}</T>
              </View>
              <T jp size={stop && [...stop.title].length > 7 ? 22 : 38} numberOfLines={2} adjustsFontSizeToFit style={{ maxWidth: "52%", textAlign: "right" }}>{stop?.title ?? "…"}</T>
            </View>
            {error && !stops ? <Button label={t("Coba lagi", "Try again", "もう一度")} onPress={retry} /> : <Button testID="enter" icon="next" disabled={!stop} label={at ? t("Lanjutkan belajar", "Continue learning", "学習を続ける") : t("Mulai belajar", "Start learning", "学習を始める")} onPress={() => go(`/depan/${line}`)} />}
          </Sign>
          <View style={s.exam}>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <T jp size={21}>Smart Exam Room</T>
                <T size={15} style={{ marginTop: 6 }}>{t("Simulasi, ujian kelas, dan kuis. Latihan, bukan ujian resmi.", "Simulations, class exams, and quizzes. Practice, not the official exam.", "模擬試験、授業テスト、クイズ。公式の試験ではありません。")}</T>
              </View>
              <Dots rows={3} style={{ width: 132 }} />
            </View>
            <Button testID="to-exam" tone="indigo" icon="next" label={t("Buka Exam Room", "Open Exam Room", "Exam Room を開く")} onPress={() => go("/exam")} />
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Tile sign="札" color={C.yellow} label="Flash Card" sub={t("Hafalkan kanji dan kotoba", "Learn kanji and words", "漢字とことばを覚える")} onPress={() => go("/kartu")} testID="tile-cards" />
            <Tile sign="書" color={C.white} label={t("Tulis huruf", "Write", "書く練習")} sub={t("Pakai jarimu di layar", "With your finger", "指で画面に書く")} onPress={() => go("/tulis")} testID="tile-write" />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
const Small = ({ icon, label, onPress, dot, testID }: { icon: IconName; label: string; onPress: () => void; dot?: boolean; testID: string }) => (
  <Tap testID={testID} accessibilityLabel={label} onPress={onPress} style={{ width: 42, height: 44, alignItems: "center", justifyContent: "center" }}>
    <Icon name={icon} size={23} weight={2} />
    {dot && <View style={{ position: "absolute", right: 9, top: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: C.red }} />}
  </Tap>
);
const Tile = ({ sign, color, label, sub, onPress, testID }: { sign: string; color: string; label: string; sub: string; onPress: () => void; testID: string }) => (
  <Tap testID={testID} accessibilityLabel={`${label}. ${sub}`} onPress={onPress} style={[s.tile, { backgroundColor: color }]}>
    <T jp size={18}>{label}</T>
    <T size={14} style={{ width: "64%" }}>{sub}</T>
    <T jp size={44} style={{ position: "absolute", right: 12, bottom: 6 }} maxFontSizeMultiplier={1}>{sign}</T>
  </Tap>
);
const s = StyleSheet.create({
  exam: { borderRadius: 18, backgroundColor: C.exam, padding: 18, gap: 14 },
  tile: { flex: 1, minHeight: 112, borderRadius: 18, padding: 14, overflow: "hidden", borderWidth: 1, borderColor: C.soft },
});
