/** Lembar jawaban krem bertitik timbul, motif yang sama dengan web. */
import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, Pattern, Rect } from "react-native-svg";
import { T } from "./parts";
import { C } from "./theme";

export const Paper = ({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ backgroundColor: "#f7ead0", borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: "#e3cfa4" }, style]}>
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
      <Defs>
        <Pattern id="titik" width={7} height={7} patternUnits="userSpaceOnUse">
          <Circle cx={3.5} cy={4} r={1.5} fill="#dfc596" />
          <Circle cx={3.5} cy={3.4} r={1.4} fill="#fff6e2" />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#titik)" />
    </Svg>
    {children}
  </View>
);
/** Hiasan: lembar kecil dengan pilihan 1 sampai 4, belum dijawab. */
export const Dots = ({ rows, style }: { rows: number; style?: StyleProp<ViewStyle> }) => (
  <Paper style={[{ padding: 8, gap: 6, alignSelf: "flex-start" }, style]}>
    {Array.from({ length: rows }, (_, r) => (
      <View key={r} style={{ flexDirection: "row", alignItems: "center", gap: 5 }} accessible={false} importantForAccessibility="no-hide-descendants">
        <T bold size={11} style={{ width: 12 }} maxFontSizeMultiplier={1}>{String(r + 1)}</T>
        {[1, 2, 3, 4].map((n) => (
          <View key={n} style={{ width: 18, height: 23, borderRadius: 11, borderWidth: 1.5, borderColor: C.red, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
            <T size={10} style={{ lineHeight: 13 }} maxFontSizeMultiplier={1}>{String(n)}</T>
          </View>
        ))}
      </View>
    ))}
  </Paper>
);
