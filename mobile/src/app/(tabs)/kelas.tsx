import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { ActivityIndicator, FlatList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { LINE, LINES, lineAtom, minutesAtom, useLine, type Stop } from "@/lesson/lines";
import { reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { useSay } from "@/lib/i18n";
import { Front, Town } from "@/ui/art";
import { useScale } from "@/ui/hooks";
import { Button, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

const [ROW, NOW] = [84, 146];
/** Dua stasiun di kiri, dua di kanan. */
const isLeft = (i: number) => i % 4 < 2;

export default function Classes() {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  const line = useAtom(lineAtom);
  const { stops, at, error, retry } = useLine(line);
  const L = LINE[line];
  const list = useRef<FlatList<Stop>>(null);
  const top = Math.max(0, at - 1) * ROW;
  useEffect(() => {
    list.current?.scrollToOffset({ offset: top, animated: false });
  }, [line, top]);
  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <StatusBar style="dark" />
      <View style={{ backgroundColor: L.color, paddingTop: inset.top + 10 }}>
        <View style={s.lines} accessibilityRole="tablist">
          {LINES.map((k) => (
            <Tap key={k} testID={`line-${k}`} accessibilityRole="tab" accessibilityState={{ selected: k === line }} accessibilityLabel={LINE[k].name} onPress={() => lineAtom.set(k)} style={[s.sign, k === line && s.on]}>
              <T jp size={24} style={{ lineHeight: 32 }} maxFontSizeMultiplier={1}>{LINE[k].sign}</T>
            </Tap>
          ))}
        </View>
        <View style={{ paddingHorizontal: 24, paddingTop: 12, paddingBottom: 8 }}>
          <T jp size={26} accessibilityRole="header">{L.name}</T>
          <T>{L.about(t)}</T>
        </View>
        <Town height={76} from={0.21} />
      </View>
      {!stops ? (
        <View style={{ padding: 28, gap: 18 }}>
          {error ? (<><T size={18}>{reason(error, t)}</T><Button tone="indigo" label={t("Coba lagi", "Try again", "もう一度")} onPress={retry} /></>) : <ActivityIndicator size="large" color={C.indigo} />}
        </View>
      ) : !stops.length ? (
        <T style={{ padding: 28 }}>{t("Belum ada pelajaran di kelas ini.", "There are no lessons in this class yet.", "この授業の内容はまだありません。")}</T>
      ) : (
        <FlatList
          ref={list}
          key={line}
          data={stops}
          keyExtractor={(x) => x.id}
          contentContainerStyle={{ paddingTop: 16 }}
          initialNumToRender={14}
          windowSize={9}
          getItemLayout={(_, i) => ({ length: i === at ? NOW : ROW, offset: 16 + i * ROW + (i > at ? NOW - ROW : 0), index: i })}
          renderItem={({ item, index }) => <Station stop={item} i={index} now={index === at} last={index === stops.length - 1} color={L.color} open={() => router.push({ pathname: "/kelas/[line]/[id]", params: { line, id: item.id, menit: String(minutesAtom.get()) } })} />}
          ListFooterComponent={line === "intro" ? undefined : <T size={14} style={{ textAlign: "center", padding: 18 }}>{t("Level adalah perkiraan.", "Levels are estimates.", "レベルは目安です。")}</T>}
        />
      )}
    </View>
  );
}

function Station({ stop, i, now, last, color, open }: { stop: Stop; i: number; now: boolean; last: boolean; color: string; open: () => void }) {
  const { t } = useSay();
  const { width } = useScale();
  const h = now ? NOW : ROW;
  const [a, b] = [isLeft(i), isLeft(i + 1)].map((l) => (l ? 62 : width - 62));
  const turn = Math.sign(b - a) * 20;
  const track = last ? `M${a} ${i ? 0 : 28}V28` : a === b ? `M${a} ${i ? 0 : 28}V${h}` : `M${a} ${i ? 0 : 28}V${h - 40}Q${a} ${h - 20} ${a + turn} ${h - 20}H${b - turn}Q${b} ${h - 20} ${b} ${h}`;
  const left = isLeft(i);
  const started = i > 0 || stop.done;
  return (
    <View style={{ height: h }}>
      <Svg width={width} height={h} style={StyleSheet.absoluteFill}>
        <Path d={track} stroke={color} strokeWidth={16} fill="none" />
        <Circle cx={a} cy={28} r={16} fill={stop.done ? C.indigo : C.white} stroke={C.indigo} strokeWidth={5} />
        {stop.done && <Path d={`M${a - 8} 28.5L${a - 2} 34L${a + 8} 23`} fill="none" stroke={C.white} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />}
      </Svg>
      {now && <View pointerEvents="none" accessible accessibilityLabel={t("Keretamu ada di sini", "Your train is here", "あなたの電車はここです")} style={{ position: "absolute", left: a - 32, top: -10 }}><Front /></View>}
      <Tap testID={now ? "stop-now" : `stop-${i}`} onPress={open} accessibilityLabel={`${stop.title}. ${stop.sub}. ${stop.done ? t("Sudah selesai", "Finished", "終わりました") : t("Belum dipelajari", "Not studied yet", "まだです")}`} style={{ position: "absolute", top: 0, left: left ? 108 : 20, right: left ? 20 : 108, alignItems: left ? "flex-start" : "flex-end" }}>
        <T jp size={23} numberOfLines={1}>{stop.title}</T>
        <T size={15} numberOfLines={1}>{stop.sub}</T>
        {now && <View style={s.go}><T bold color={C.white}>{stop.done ? t("Ulangi", "Again", "もう一度") : started ? t("Lanjutkan", "Continue", "続ける") : t("Mulai", "Start", "始める")}</T></View>}
      </Tap>
    </View>
  );
}
const s = StyleSheet.create({
  lines: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 20 },
  sign: { width: 52, height: 52, borderRadius: 26, backgroundColor: "#ffffff8c", alignItems: "center", justifyContent: "center" },
  on: { backgroundColor: C.white, borderWidth: 5, borderColor: C.indigo },
  go: { marginTop: 6, minHeight: 46, paddingHorizontal: 24, borderRadius: 14, backgroundColor: C.red, justifyContent: "center" },
});
