/** Panggung kelas: papan nama stasiun di kota Jepang, dengan hijau papan tulis yang sama dengan web. Semua tampilan papan ada di berkas ini saja, jadi mudah diganti. */
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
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
};

/** Isi tab Smartboard: langkah pelajaran di atas, papan di tengah, kotanya di belakang. */
export function Stage({ steps, board }: { steps?: ReactNode; board: ReactNode }) {
  const { short } = useScale();
  const town = short ? 34 : 74;
  return (
    <View style={{ flex: 1, backgroundColor: C.sky }}>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
        <Town height={118} from={0.012} style={{ height: 118 }} />
      </View>
      <View style={{ paddingHorizontal: 12, paddingTop: 8 }}>{steps}</View>
      <View style={{ flex: 1, marginTop: 6 }}>
        {[0, 1].map((i) => (
          <View key={i} style={[s.post, i ? { right: 60 } : { left: 60 }, { height: town + 20 }]} />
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
    </View>
  );
}
const s = StyleSheet.create({
  sign: { flex: 1, marginHorizontal: 12, borderRadius: 14, backgroundColor: SKIN.green, overflow: "hidden", elevation: 8, shadowColor: "#1b2a3a", shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 10 } },
  band: { height: 14, backgroundColor: C.indigo, alignItems: "center" },
  dot: { width: 26, height: 14, backgroundColor: C.red },
  post: { position: "absolute", bottom: 0, width: 14, backgroundColor: "#5b6675" },
});
