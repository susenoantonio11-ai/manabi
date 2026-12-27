/** Kartu, baris, pilihan, dan penanda yang sama di semua layar. */
import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { IMG } from "./art";
import { Icon, Ink, Pic, T, Tap } from "./parts";
import { C } from "./theme";

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
export const Label = ({ children }: { children: ReactNode }) => <T bold size={15}>{children}</T>;
export const Tag = ({ children }: { children: string }) => (
  <View style={s.tag}><T bold size={13} color={C.ink}>{children}</T></View>
);
export const Bar = ({ value, thin }: { /** 0 sampai 1 */ value: number; thin?: boolean }) => (
  <View style={{ height: thin ? 4 : 8, borderRadius: 4, backgroundColor: thin ? "#d5dae6" : C.soft, overflow: "hidden" }}>
    <View style={{ height: "100%", borderRadius: 4, width: `${Math.max(0, Math.min(1, value)) * 100}%`, backgroundColor: C.indigo }} />
  </View>
);

type RowProps = { sign?: string; color?: string; title: string; sub?: string; onPress?: () => void; end?: ReactNode; now?: boolean; first?: boolean; testID?: string };
/** Satu baris daftar. Berhuruf Jepang besar bila diberi sign. */
export const Row = ({ sign, color, title, sub, onPress, end, now, first, testID }: RowProps) => (
  <Tap testID={testID} disabled={!onPress} accessibilityRole={onPress ? "button" : "text"} accessibilityLabel={[title, sub].filter(Boolean).join(". ")} onPress={onPress} style={[s.row, !first && s.line, now && { backgroundColor: C.now }]}>
    {sign && <View style={[s.sign, { backgroundColor: color ?? C.yellow }]}><T jp size={[...sign].length > 1 ? 18 : 25} maxFontSizeMultiplier={1}>{sign}</T></View>}
    <View style={{ flex: 1 }}>
      <T jp size={17} numberOfLines={3}>{title}</T>
      {sub ? <T size={14}>{sub}</T> : null}
    </View>
    {end ?? (onPress && <Icon name="more" size={20} />)}
  </Tap>
);

type Choice<V> = { id: V; label: string };
/** Pilihan sejajar. per = banyaknya dalam satu baris. */
export function Chips<V extends string | number>({ list, value, set, per, testID, disabled }: { list: readonly Choice<V>[]; value: V | null; set: (v: V) => void; per?: number; testID?: string; disabled?: boolean }) {
  const n = per ?? list.length;
  const rows = Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, (i + 1) * n));
  return (
    <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: "row", gap: 8 }}>
          {row.map((x) => {
            const on = x.id === value;
            return (
              <Tap key={x.id} testID={testID && `${testID}-${x.id}`} disabled={disabled} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={x.label} onPress={() => set(x.id)} style={[s.chip, on && s.on]}>
                <T bold size={14.5} color={on ? C.white : C.ink} style={{ textAlign: "center" }} maxFontSizeMultiplier={1.1}>{x.label}</T>
              </Tap>
            );
          })}
          {row.length < n && Array.from({ length: n - row.length }, (_, i) => <View key={i} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}

/** Papan nama stasiun hijau, versi kartu. */
export const Sign = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={{ borderRadius: 16, overflow: "hidden", backgroundColor: "#1d4d38" }}>
    <Pic source={IMG.board} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} />
    <View style={[StyleSheet.absoluteFill, { backgroundColor: "#04261833" }]} />
    <Ink.Provider value="#fbfaf4"><View style={[{ padding: 18 }, style]}>{children}</View></Ink.Provider>
    <View style={{ height: 13, backgroundColor: C.indigo, alignItems: "center" }}><View style={{ width: 24, height: 13, backgroundColor: C.red }} /></View>
  </View>
);

export const kit = StyleSheet.create({
  field: { minHeight: 54, borderWidth: 1.5, borderColor: C.indigo, borderRadius: 13, backgroundColor: C.white, paddingHorizontal: 16, fontSize: 17, color: C.ink },
});
const s = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.soft, overflow: "hidden" },
  tag: { alignSelf: "flex-start", backgroundColor: C.yellow, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: C.white },
  line: { borderTopWidth: 1, borderColor: "#e8eaf1" },
  sign: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  chip: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.white, alignItems: "center", justifyContent: "center", paddingHorizontal: 6, paddingVertical: 6 },
  on: { backgroundColor: C.indigo, borderColor: C.indigo },
});
