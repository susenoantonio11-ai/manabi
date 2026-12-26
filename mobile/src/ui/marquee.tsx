/** Pita yang bergerak terus ke kiri. Isinya program MANABI yang sebenarnya, dan setiap isinya bisa ditekan. */
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { LINE, LINES } from "@/lesson/lines";
import type { Say } from "@/lib/i18n";
import { Icon, T, Tap } from "./parts";
import { C, F } from "./theme";

export type Item = { sign: string; color: string; text: string; go: string; href: string };
const SPEED = 38; // titik per detik

export const examName = (t: Say, kind: "jlpt" | "jft") => t(`Persiapan & Simulasi Ujian ${kind.toUpperCase()}`, `${kind.toUpperCase()} Preparation & Simulation`, `${kind.toUpperCase()} 試験対策・模擬試験`);
/** Semua program MANABI untuk pita bergerak. */
export const programItems = (t: Say): Item[] => [
  { sign: "始", color: C.sky, text: examName(t, "jlpt"), go: t("Lihat", "View", "見る"), href: "/lihat/jlpt" },
  ...LINES.map((l) => ({ sign: LINE[l].sign, color: LINE[l].color, text: LINE[l].name, go: t("Lihat", "View", "見る"), href: `/lihat/${l}` })),
  { sign: "着", color: C.coral, text: examName(t, "jft"), go: t("Lihat", "View", "見る"), href: "/lihat/jft" },
  { sign: "札", color: C.yellow, text: t("Hafal kanji dan kotoba dengan Flash Card", "Learn kanji and words with Flash Card", "フラッシュカードで覚える"), go: t("Lihat", "View", "見る"), href: "/lihat/kartu" },
];

export function Marquee({ items, still, open, pausable, label }: { items: Item[]; still: boolean; open: (href: string) => void; pausable?: { pause: string; play: string }; label: string }) {
  const x = useRef(new Animated.Value(0)).current;
  const at = useRef(0);
  const [wide, setWide] = useState(0);
  const [run, setRun] = useState(true);
  const go = run && !still && wide > 0;
  useEffect(() => {
    if (!go) return;
    let live = true;
    const lap = (from: number) => {
      x.setValue(-from);
      Animated.timing(x, { toValue: -wide, duration: ((wide - from) / SPEED) * 1000, easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => finished && live && lap(0));
    };
    lap(at.current % wide);
    return () => {
      live = false;
      x.stopAnimation((v) => {
        at.current = Math.abs(v);
      });
    };
  }, [go, wide, x]);
  const set = (copy: number) => (
    <View key={copy} style={{ flexDirection: "row" }} onLayout={copy ? undefined : (e) => setWide(e.nativeEvent.layout.width)} importantForAccessibility={copy ? "no-hide-descendants" : "auto"}>
      {items.map((m) => (
        <Tap key={m.href + m.text} testID={copy ? undefined : `strip-${m.href.split("/").pop()}`} accessibilityLabel={`${m.text}. ${m.go}`} onPress={() => open(m.href)} style={s.item}>
          <View style={[s.sign, { backgroundColor: m.color }]}><T jp size={15} maxFontSizeMultiplier={1} style={{ lineHeight: 20 }}>{m.sign}</T></View>
          <T size={14} color={C.white} style={{ fontFamily: F.pb }} maxFontSizeMultiplier={1.1}>{m.text}</T>
          <View style={s.go}><T size={13} color={C.ink} style={{ fontFamily: F.pb }} maxFontSizeMultiplier={1.1}>{m.go}</T></View>
        </Tap>
      ))}
    </View>
  );
  return (
    <View style={{ flex: 1, height: 50, flexDirection: "row", overflow: "hidden" }} accessibilityLabel={label}>
      <View style={{ flex: 1, overflow: "hidden" }}>
        <Animated.View style={{ position: "absolute", flexDirection: "row", height: 50, transform: [{ translateX: x }] }}>{[0, 1].map(set)}</Animated.View>
      </View>
      {pausable && !still && (
        <Tap testID="strip-pause" accessibilityLabel={run ? pausable.pause : pausable.play} onPress={() => setRun(!run)} style={{ width: 46, height: 50, alignItems: "center", justifyContent: "center", backgroundColor: C.indigo }}>
          <Icon name={run ? "pause" : "play"} size={20} color={C.white} weight={2.6} />
        </Tap>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  item: { flexDirection: "row", alignItems: "center", gap: 9, height: 50, paddingLeft: 18 },
  sign: { width: 28, height: 28, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  go: { backgroundColor: C.yellow, borderRadius: 15, paddingHorizontal: 12, paddingVertical: 4 },
});
