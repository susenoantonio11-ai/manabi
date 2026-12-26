import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LINE, lineAtom, minutesAtom, useLine } from "@/lesson/lines";
import { reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { cardsAtom, dueCards } from "@/lib/cards";
import { useSay } from "@/lib/i18n";
import { nextAtom, schedule } from "@/lib/remind";
import { IMG } from "@/ui/art";
import { useScale } from "@/ui/hooks";
import { greeting, invite, isDark } from "@/ui/hour";
import { Button, Pic, Round, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

export default function Today() {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  const { k, width } = useScale();
  const line = useAtom(lineAtom);
  const minutes = useAtom(minutesAtom);
  const cards = useAtom(cardsAtom);
  const { stops, at, error, retry } = useLine(line);
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));
  const dark = isDark(now);
  const ink = dark ? C.white : C.ink;
  const stop = stops?.[at];
  const [before, after] = [stops?.[at - 1], stops?.[at + 1]];
  const due = dueCards(cards, now.getTime()).length;
  const url = stop && `/kelas/${line}/${stop.id}?menit=${minutes}`;
  useEffect(() => {
    if (!stop || !url || nextAtom.get()?.url === url) return;
    nextAtom.set({ title: stop.title, url });
    void schedule().catch(() => undefined);
  }, [stop, url]);
  const art = Math.min(width, 520);
  return (
    <View style={{ flex: 1, backgroundColor: dark ? C.night : "#f3cdbc" }}>
      <StatusBar style={dark ? "light" : "dark"} />
      <ScrollView style={{ marginTop: inset.top }} contentContainerStyle={{ paddingTop: 10, flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        <View style={s.head}>
          <View style={{ flex: 1 }}>
            <T jp size={30} color={ink}>{greeting(now)}</T>
            <T color={ink}>{invite(t, now)}</T>
          </View>
          <Round icon="bell" label={t("Pengingat belajar", "Study reminder", "学習のお知らせ")} onPress={() => router.push("/pengingat")} color={ink} bg={dark ? "#ffffff24" : C.white} testID="bell" />
        </View>
        <View style={{ height: 232 * k, overflow: "hidden", alignItems: "center" }}>
          <Pic source={dark ? IMG.night : IMG.morning} accessibilityLabel={dark ? t("Siswa belajar dengan ponselnya di atap rumah pada malam hari", "A student studying on a rooftop at night", "夜、屋上で勉強する生徒") : t("Siswa belajar dengan ponselnya di kamar", "A student studying in their room", "部屋で勉強する生徒")} style={{ width: art, height: (art * 1080) / (dark ? 1160 : 1120) }} />
        </View>
        <View style={{ flex: 1, backgroundColor: dark ? C.dusk : C.white, paddingHorizontal: 20, paddingBottom: 22, gap: 14 }}>
          <Tap testID="today-sign" accessibilityLabel={t("Pilih kelas lain", "Choose another class", "ほかの授業を選ぶ")} onPress={() => router.navigate("/kelas")} style={s.sign}>
            <T bold size={15} style={{ textAlign: "center", paddingTop: 14, paddingHorizontal: 12 }} numberOfLines={1}>{[LINE[line].name, stop?.sub].filter(Boolean).join(", ")}</T>
            {error && !stops ? <T style={{ textAlign: "center", padding: 14 }}>{reason(error, t)}</T> : <T jp size={stop && [...stop.title].length > 8 ? 34 : 52} style={{ textAlign: "center", minHeight: 68, textAlignVertical: "center", paddingHorizontal: 10 }} numberOfLines={1} adjustsFontSizeToFit>{stop?.title ?? "…"}</T>}
            <View style={s.band}>
              <View style={s.dot} />
              <View style={s.arrow} />
            </View>
            <View style={s.near}>
              <View style={{ flex: 1 }}>
                {before && (<><T jp size={18} numberOfLines={1}>{before.title}</T><T size={14}>{before.done ? t("Sudah selesai", "Finished", "終わりました") : t("Sebelumnya", "Previous", "前の授業")}</T></>)}
              </View>
              <View style={{ flex: 1, alignItems: "flex-end" }}>
                {after && (<><T jp size={18} numberOfLines={1}>{after.title}</T><T size={14}>{t("Berikutnya", "Next", "次の授業")}</T></>)}
              </View>
            </View>
          </Tap>
          <View style={{ flexDirection: "row", gap: 10 }} accessibilityRole="radiogroup">
            {([10, 25, 45] as const).map((m) => {
              const on = m === minutes;
              return (
                <Tap key={m} testID={`min-${m}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={t(`${m} menit`, `${m} minutes`, `${m}分`)} onPress={() => minutesAtom.set(m)} style={[s.min, { borderColor: dark ? "#6674b8" : C.edge }, on && { backgroundColor: dark ? C.yellow : C.indigo, borderColor: dark ? C.yellow : C.indigo }]}>
                  <T bold color={on ? (dark ? C.ink : C.white) : ink}>{t(`${m} menit`, `${m} min`, `${m}分`)}</T>
                </Tap>
              );
            })}
          </View>
          {error && !stops ? <Button label={t("Coba lagi", "Try again", "もう一度")} onPress={retry} /> : <Button testID="enter" icon="next" disabled={!url} label={t(`Masuk kelas ${minutes} menit`, `Enter a ${minutes}-minute class`, `${minutes}分の授業に入る`)} onPress={() => url && router.push(url as "/")} />}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Tile sign="語" color={C.teal} label={t("Kartu kata", "Word cards", "単語カード")} sub={due ? t(`${due} kartu perlu diulang`, `${due} cards to review`, `復習 ${due}枚`) : t("Ulangi kata dari kelas", "Review words from class", "授業のことばを復習")} onPress={() => router.navigate("/latihan")} testID="tile-cards" />
            <Tile sign="書" color={C.yellow} label={t("Tulis huruf", "Write", "書く練習")} sub={t("Pakai jarimu di layar", "With your finger", "指で画面に書く")} onPress={() => router.navigate("/latihan?mode=tulis")} testID="tile-write" />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
const Tile = ({ sign, color, label, sub, onPress, testID }: { sign: string; color: string; label: string; sub: string; onPress: () => void; testID: string }) => (
  <Tap testID={testID} accessibilityLabel={`${label}. ${sub}`} onPress={onPress} style={[s.tile, { backgroundColor: color }]}>
    <T bold>{label}</T>
    <T size={14} style={{ width: "62%" }}>{sub}</T>
    <T jp size={54} style={s.tileSign}>{sign}</T>
  </Tap>
);
const s = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "flex-start", paddingLeft: 24, paddingRight: 20, gap: 12, zIndex: 1 },
  sign: { marginTop: -28, backgroundColor: C.white, borderRadius: 10, overflow: "hidden", elevation: 8, shadowColor: "#0b1033", shadowOpacity: 0.24, shadowRadius: 13, shadowOffset: { width: 0, height: 10 } },
  band: { height: 18, backgroundColor: C.indigo, alignItems: "center", marginTop: 6 },
  dot: { width: 18, height: 18, backgroundColor: C.red },
  arrow: { position: "absolute", right: 0, top: 0, borderWidth: 9, borderColor: C.white, borderLeftColor: C.indigo },
  near: { flexDirection: "row", gap: 12, paddingHorizontal: 18, paddingTop: 7, paddingBottom: 12, minHeight: 58 },
  min: { flex: 1, minHeight: 50, borderRadius: 14, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  tile: { flex: 1, minHeight: 108, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14, overflow: "hidden" },
  tileSign: { position: "absolute", right: 10, bottom: 6 },
});
