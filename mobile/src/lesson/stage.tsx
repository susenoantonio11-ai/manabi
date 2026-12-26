/** Panggung kelas: papan nama stasiun di kota Jepang, dengan hijau papan tulis yang sama dengan web. Semua tampilan papan ada di berkas ini saja, jadi mudah diganti. */
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IMG, Town } from "@/ui/art";
import { useScale } from "@/ui/hooks";
import { Ink, Pic } from "@/ui/parts";
import { C } from "@/ui/theme";

export const SKIN = {
  /** Tulisan di luar papan. */
  ink: C.ink,
  bar: { done: C.indigo, now: C.red, rest: "#10131c2e" },
  /** Tulisan kapur di papan, dan yang ditekankan. */
  chalk: "#fbfaf4",
  strong: "#ffe27a",
  green: "#1d4d38",
  /** Garis tepi tombol dan pemisah di atas hijau. */
  edge: "#fbfaf480",
  soft: "#ffffff17",
  chip: { on: C.yellow, onInk: C.ink },
  pad: "#0000001f",
  hear: { rest: C.yellow, restInk: C.ink, now: C.red, nowInk: C.white },
  stroke: { ink: "#fbfaf4", ghost: "#ffffff30", guide: "#ffe27a99" },
  bubble: C.yellow,
  pick: C.yellow,
  go: "yellow" as const,
};

export function Stage({ head, board, foot }: { head: ReactNode; board: ReactNode; foot: ReactNode }) {
  const inset = useSafeAreaInsets();
  const { short } = useScale();
  const town = short ? 56 : 92;
  return (
    <View style={{ flex: 1, backgroundColor: C.sky }}>
      <View style={{ paddingTop: inset.top + 4 }}>{head}</View>
      <View style={{ flex: 1, marginTop: 8 }}>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
          <Town height={132} from={0.012} style={{ height: 132 }} />
        </View>
        {[0, 1].map((i) => (
          <View key={i} style={[s.post, i ? { right: 70 } : { left: 70 }, { height: town + 30 }]} />
        ))}
        <View style={[s.sign, { marginBottom: town }]}>
          <Pic source={IMG.board} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "#0426183d" }]} />
          <Ink.Provider value={SKIN.chalk}>
            <View style={{ flex: 1 }}>{board}</View>
          </Ink.Provider>
          <View style={s.band}>
            <View style={s.dot} />
          </View>
        </View>
      </View>
      <View style={[s.road, { paddingBottom: Math.max(inset.bottom, 12) + 8 }]}>
        <View style={s.kerb} />
        {foot}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  sign: { flex: 1, marginHorizontal: 14, borderRadius: 14, backgroundColor: SKIN.green, overflow: "hidden", elevation: 8, shadowColor: "#1b2a3a", shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 10 } },
  band: { height: 20, backgroundColor: C.indigo, alignItems: "center" },
  dot: { width: 28, height: 20, backgroundColor: C.red },
  post: { position: "absolute", bottom: 0, width: 14, backgroundColor: "#5b6675" },
  road: { backgroundColor: C.road, paddingTop: 18, paddingHorizontal: 12 },
  kerb: { position: "absolute", left: 0, right: 0, top: 0, height: 6, backgroundColor: "#5b6675" },
});
