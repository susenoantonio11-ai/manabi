/** Bagian kecil yang dipakai semua layar. */
import { createContext, useContext, type ReactNode } from "react";
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, Text as Raw, TextInput, View, type ImageProps, type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SITE } from "@/lib/api";
import { useSay } from "@/lib/i18n";
import type { Token } from "@/lib/ruby";
import { C, F } from "./theme";

/** Warna tulisan di dalam satu bidang. Papan hijau memakai putih kapur, selain itu hitam. */
export const Ink = createContext<string>(C.ink);

/** jp = huruf Zen Kaku Gothic New yang tebal, untuk judul dan tulisan Jepang. */
const KANA = /([ぁ-ヿ一-鿿々〆～。、「」？！]+)/;
export function T({ jp, bold, size = 16, color, style, children, ...p }: TextProps & { jp?: boolean; bold?: boolean; size?: number; color?: string }) {
  const ink = useContext(Ink);
  // Inter tidak punya huruf Jepang: di tulisan tebal, bagian Jepangnya ikut tebal dengan Zen Kaku Gothic New
  const body = bold && typeof children === "string" && KANA.test(children) ? children.split(KANA).map((x, i) => (i % 2 ? <Raw key={i} style={{ fontFamily: F.y }}>{x}</Raw> : x)) : children;
  return <Raw maxFontSizeMultiplier={1.25} {...p} style={[{ fontFamily: jp ? F.z : bold ? F.b : F.r, fontSize: size, lineHeight: Math.round(size * (jp ? 1.28 : 1.45)), color: color ?? ink, includeFontPadding: false }, style]}>{body}</Raw>;
}

export const ICON = {
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4ZM10 21h4",
  back: "M15 5l-7 7 7 7",
  close: "M6 6l12 12M18 6L6 18",
  next: "M5 12h14M13 6l6 6-6 6",
  more: "M9 5l7 7-7 7",
  sound: "M4 10v4h4l5 4V6L8 10ZM17 9q2 3 0 6M19.5 6q4 6 0 12",
  stop: "M7 7h10v10H7Z",
  save: "M12 4v11M7 11l5 5 5-5M5 20h14",
  mic: "M12 4a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3ZM6 12a6 6 0 0 0 12 0M12 18v3",
  send: "M12 20V5M6 11l6-6 6 6",
  check: "M5 13l5 5L19 7",
} as const;
export const Icon = ({ name, size = 22, color = C.ink }: { name: keyof typeof ICON; size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d={ICON[name]} stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

/** Gambar hiasan. Yang bermakna diberi accessibilityLabel. */
export const Pic = (p: ImageProps) => <Image accessible={!!p.accessibilityLabel} fadeDuration={0} {...p} />;

/** Semua yang bisa ditekan: menyusut sedikit saat disentuh, dan mudah dikenai jari. */
export function Tap({ style, disabled, ...p }: Omit<PressableProps, "style"> & { style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" hitSlop={4} disabled={disabled} {...p} style={({ pressed }) => [style, pressed && { opacity: 0.78, transform: [{ scale: 0.985 }] }]} />;
}
type ButtonProps = { label: string; onPress: () => void; icon?: keyof typeof ICON; tone?: "red" | "yellow" | "indigo" | "white" | "line"; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string };
const TONE = { red: [C.red, C.white], yellow: [C.yellow, C.ink], indigo: [C.indigo, C.white], white: [C.white, C.ink], line: ["transparent", C.ink] } as const;
export function Button({ label, onPress, icon, tone = "red", busy, disabled, style, testID }: ButtonProps) {
  const [bg, ink] = TONE[tone];
  return (
    <Tap testID={testID} accessibilityLabel={label} accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }} disabled={disabled || busy} onPress={onPress} style={[s.button, { backgroundColor: disabled ? "#d5d9e3" : bg }, tone === "line" && { borderWidth: 2, borderColor: C.edge }, style]}>
      {busy ? <ActivityIndicator color={ink} /> : <T bold size={18} color={disabled ? C.ink : ink} style={{ flexShrink: 1, textAlign: "center" }}>{label}</T>}
      {icon && !busy && <Icon name={icon} color={disabled ? C.ink : ink} />}
    </Tap>
  );
}
export const Round = ({ icon, label, onPress, color = C.ink, bg, testID }: { icon: keyof typeof ICON; label: string; onPress: () => void; color?: string; bg?: string; testID?: string }) => (
  <Tap testID={testID} accessibilityLabel={label} onPress={onPress} style={[s.round, bg ? { backgroundColor: bg } : null]}>
    <Icon name={icon} size={26} color={color} />
  </Tap>
);

export const Field = ({ label, style, ...p }: TextInputProps & { label: string }) => (
  <View style={{ gap: 6 }}>
    <T bold size={15}>{label}</T>
    <TextInput accessibilityLabel={label} placeholderTextColor="#4b5563" maxFontSizeMultiplier={1.25} {...p} style={[s.field, style as StyleProp<TextStyle>]} />
  </View>
);

/** Pesan salah atau kabar penting. */
export const Notice = ({ children, tone = "warn" }: { children: ReactNode; tone?: "warn" | "ok" }) => (
  <View accessibilityLiveRegion="polite" style={[s.notice, { backgroundColor: tone === "ok" ? "#dff3ee" : "#fff0c4" }]}>
    <T size={15} color={C.ink}>{children}</T>
  </View>
);

/** Huruf Jepang dengan cara baca di atasnya. */
export function Ruby({ ruby, size = 28, color, align = "flex-start" }: { ruby: Token[]; size?: number; color?: string; align?: "flex-start" | "center" }) {
  // Tanpa kanji dipotong per huruf, supaya kalimat panjang bisa turun baris
  const parts = ruby.flatMap((k): Token[] => (k.r ? [k] : [...k.s].map((x) => ({ s: x }))));
  return (
    <View accessible accessibilityLabel={ruby.map((k) => k.s).join("")} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", justifyContent: align }}>
      {parts.map((k, i) => (
        <View key={i} style={{ alignItems: "center" }}>
          {k.r ? <T size={Math.max(11, size * 0.42)} color={color} style={{ fontFamily: F.y, lineHeight: Math.max(15, size * 0.55) }}>{k.r}</T> : null}
          <T jp size={size} color={color}>{k.s}</T>
        </View>
      ))}
    </View>
  );
}

/** Aturan MANABI: pemilik dan lisensi isi pihak lain hanya ditulis di satu halaman, layar lain menautkannya. */
export function Sources({ kind, color }: { kind: "all" | "voice"; color?: string }) {
  const { t } = useSay();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 16, justifyContent: "center" }}>
      {kind === "all" && <Link label={t("Sumber dan lisensi", "Sources and licences", "出典とライセンス")} color={color} href="/sources" />}
      <Link label={t("Sumber dan lisensi suara", "Voice sources and licences", "音声の出典とライセンス")} color={color} href="/sources#suara" />
    </View>
  );
}
const Link = ({ label, color, href }: { label: string; color?: string; href: string }) => (
  <Pressable accessibilityRole="link" hitSlop={6} onPress={() => void Linking.openURL(SITE + href)} style={{ minHeight: 40, justifyContent: "center" }}>
    <T size={14} color={color} style={{ textDecorationLine: "underline" }}>{label}</T>
  </Pressable>
);

const s = StyleSheet.create({
  button: { minHeight: 60, borderRadius: 16, paddingHorizontal: 22, paddingVertical: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  field: { minHeight: 56, borderRadius: 16, borderWidth: 2, borderColor: C.edge, backgroundColor: C.white, paddingHorizontal: 18, fontFamily: F.r, fontSize: 17, color: C.ink },
  notice: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12 },
});
