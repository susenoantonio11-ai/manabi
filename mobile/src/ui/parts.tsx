/** Bagian kecil yang dipakai semua layar. */
import { createContext, useContext, type ReactNode } from "react";
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, Text as Raw, TextInput, View, type ImageProps, type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";
import { SITE } from "@/lib/api";
import { useSay } from "@/lib/i18n";
import { glyphs, type Token } from "@/lib/ruby";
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
  home: "M4 11.5L12 5l8 6.5V20h-5.5v-5h-5v5H4Z",
  look: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18ZM15.5 8.500l-2 5-5 2 2-5Z",
  board: "M4.500 4.500h15a1.500 1.500 0 0 1 1.500 1.500v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 15V6a1.500 1.500 0 0 1 1.500-1.500ZM7 9.500h6M7 12.500h3.500M9 16.500L7 21M15 16.500l2 4.500",
  exam: "M5 3.500h10v17H5ZM8 8h4M8 12h4M8 16h2M18.500 6.500v9l1.200 3 1.300-3v-9Z",
  find: "M10.500 4a6.500 6.500 0 1 0 0 13a6.500 6.500 0 1 0 0-13ZM15.500 15.500L20 20",
  list: "M9 6h11M9 12h11M9 18h11M4.500 6h.1M4.500 12h.1M4.500 18h.1",
  team: "M9 4.500a3.500 3.500 0 1 0 0 7a3.500 3.500 0 1 0 0-7ZM2.500 19.500a6.500 5.500 0 0 1 13 0M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500a6 5 0 0 1 3.500 5",
  task: "M7 4h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM9 3h6v3H9ZM8.500 13l2.500 2.500 4.500-5",
  book: "M5 4.500h11.500A1.500 1.500 0 0 1 18 6v14H6.500A1.500 1.500 0 0 1 5 18.500ZM5 18.500A1.500 1.500 0 0 1 6.500 17H18M8.500 8.500h6",
  down: "M5 9l7 7 7-7",
  play: "M8 5l11 7-11 7Z",
  pause: "M9 6v12M15 6v12",
  star: "M12 4l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8Z",
  big: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7",
  ear: "M4.500 14.500V12a7.500 7.500 0 0 1 15 0v2.500M4.500 14h3v5.500H6A1.500 1.500 0 0 1 4.500 18ZM19.500 14h-3v5.500H18a1.500 1.500 0 0 0 1.500-1.500Z",
  lang: "M3 5.500h10M8 3.500v2M11 5.500q-1.500 5.500-7.500 8.500M5.500 8.500q2 4 6 5.500M11.500 20.500l4.500-10.500 4.500 10.500M13 17h6",
  full: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  before: "M11.500 6l-6 6 6 6M18.500 6l-6 6 6 6",
  after: "M5.500 6l6 6-6 6M12.500 6l6 6-6 6",
  flag: "M6 21V4.500M6 5h11.500l-2.500 4 2.500 4H6",
  clock: "M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 1 0 0-17ZM12 7.500V12l3 2",
  tune: "M4 8h9M18 8h2M15.500 5.500v5M4 16h2M11 16h9M8.500 13.500v5",
} as const;
export type IconName = keyof typeof ICON;
export const Icon = ({ name, size = 22, color = C.ink, weight = 2.2, fill = "none" }: { name: IconName; size?: number; color?: string; weight?: number; fill?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d={ICON[name]} stroke={color} strokeWidth={weight} fill={fill} strokeLinecap="round" strokeLinejoin="round" />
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
    <Tap testID={testID} accessibilityLabel={label} accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }} disabled={disabled || busy} onPress={onPress} style={[s.button, { backgroundColor: disabled ? "#d5d9e3" : bg }, tone === "line" && { borderWidth: 1.5, borderColor: C.indigo, backgroundColor: C.white }, style]}>
      {busy ? <ActivityIndicator color={ink} /> : <T bold size={17} color={disabled ? C.ink : ink} style={{ flexShrink: 1, textAlign: "center" }}>{label}</T>}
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
  return (
    <View accessible accessibilityLabel={ruby.map((k) => k.s).join("")} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", justifyContent: align }}>
      {glyphs(ruby).map((k, i) =>
        k.r ? (
          <View key={i} style={{ flexDirection: "row", alignItems: "flex-end" }}>
            <View style={{ alignItems: "center" }}>
              <T size={Math.max(11, size * 0.42)} color={color} style={{ fontFamily: F.y, lineHeight: Math.max(15, size * 0.55) }}>{k.r}</T>
              <T jp size={size} color={color}>{k.s}</T>
            </View>
            {k.tail ? <T jp size={size} color={color}>{k.tail}</T> : null}
          </View>
        ) : (
          <T key={i} jp size={size} color={color}>{k.s + k.tail}</T>
        ),
      )}
    </View>
  );
}

/** Tautan bergaris bawah ke halaman web MANABI. */
export const WebLink = ({ label, href, color }: { label: string; href: string; color?: string }) => <Link label={label} href={href} color={color} />;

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
  button: { minHeight: 56, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  field: { minHeight: 54, borderRadius: 13, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.white, paddingHorizontal: 16, fontFamily: F.r, fontSize: 17, color: C.ink },
  notice: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12 },
});
