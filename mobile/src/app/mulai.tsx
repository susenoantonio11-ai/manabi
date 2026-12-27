import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LANGS, LANG_NAME, langAtom, useSay } from "@/lib/i18n";
import { IMG } from "@/ui/art";
import { openChat } from "@/ui/float";
import { useStill } from "@/ui/hooks";
import { Band, Kereta } from "@/ui/kereta";
import { useLift } from "@/ui/lift";
import { Marquee, programItems } from "@/ui/marquee";
import { Icon, Pic, T, Tap } from "@/ui/parts";
import { C, F } from "@/ui/theme";

/** Layar pertama: Kereta MANABI yang selalu bergerak, pita semua program, Explore, dan sapaan Sensei yang membuka chat. */
export default function Welcome() {
  const { lang, t } = useSay();
  const inset = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useStill();
  useLift(0, undefined, true);
  const k = Math.min(1.2, width / 412, height / 780);
  const strip = inset.top + 54;
  const foot = 104 + Math.max(inset.bottom, 12);
  const side = 22 * Math.min(1, k);
  return (
    <View style={{ flex: 1, backgroundColor: "#ffd92f" }}>
      <StatusBar style="light" />
      <Kereta width={width} height={height} still={still} />
      <View style={{ height: strip, paddingTop: inset.top, backgroundColor: C.indigo, flexDirection: "row", alignItems: "center" }}>
        <View style={{ marginLeft: 14, height: 32, borderRadius: 9, paddingHorizontal: 11, backgroundColor: C.red, justifyContent: "center" }}><T size={13} color={C.white} style={{ fontFamily: F.pb, letterSpacing: 0.8 }} maxFontSizeMultiplier={1}>PROMO</T></View>
        <Marquee label={t("Program MANABI", "MANABI programs", "MANABIのプログラム")} items={programItems(t)} still={still} open={(href) => router.push(href as "/")} />
      </View>
      <View style={{ paddingHorizontal: side, paddingTop: 10 * k }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ backgroundColor: C.white, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7 }}>
            <Pic source={IMG.logo} accessibilityLabel="MANABI 日本語のその先へ、もっと広い世界へ。" style={{ width: 142, height: 34 }} />
          </View>
          <Tap testID="explore" accessibilityLabel={t("Explore, lihat semua program", "Explore all programs", "Explore、プログラムを見る")} onPress={() => router.push("/explore")} style={{ height: 48, borderRadius: 14, backgroundColor: C.yellow, borderWidth: 2, borderColor: C.ink, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 13 }}>
            <Icon name="look" size={21} />
            <T size={16} style={{ fontFamily: F.pb }} maxFontSizeMultiplier={1.1}>Explore</T>
          </Tap>
        </View>
        <T accessibilityRole="header" size={39 * k} maxFontSizeMultiplier={1} style={{ fontFamily: lang === "ja" ? F.z : F.p, lineHeight: 46 * k, letterSpacing: -1 * k, marginTop: 9 * k }}>{t("Naik. Kita ke\nJepang hari ini.", "Hop on. We're off\nto Japan today.", "乗って。今日は\n日本へ行こう。")}</T>
        <T size={16 * Math.min(1, k)} style={{ fontFamily: F.pm, marginTop: 5 * k }} maxFontSizeMultiplier={1.1}>{t("Dari huruf pertama sampai siap ujian.", "From your first letter to exam day.", "はじめての文字から、試験の日まで。")}</T>
        <Tap testID="greet" accessibilityLabel={t("Chat dengan Manabi Sensei", "Chat with Manabi Sensei", "マナビ先生とチャット")} onPress={openChat} style={{ alignSelf: "flex-start", maxWidth: "100%", marginTop: 11 * k, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 18, backgroundColor: "#ffffffe0", padding: 7, paddingRight: 13 }}>
          <Pic source={IMG.sensei} style={{ width: 46, height: 46, borderRadius: 13 }} />
          <T size={15 * Math.min(1, k)} style={{ fontFamily: F.y, flexShrink: 1 }} maxFontSizeMultiplier={1}>みんな、一緒に日本語勉強しよや！</T>
          <Icon name="more" size={18} weight={2.6} />
        </Tap>
      </View>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: foot + 32 }}>
        <Band width={width} height={foot + 32} />
        <View style={{ position: "absolute", left: 18, right: 18, bottom: Math.max(inset.bottom, 12) + 2 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Tap testID="to-register" accessibilityLabel={t("Mulai belajar", "Start learning", "学習を始める")} onPress={() => router.push("/daftar")} style={{ flex: 1.6, height: 58, borderRadius: 18, backgroundColor: C.red, alignItems: "center", justifyContent: "center" }}>
              <T size={17} color={C.white} style={{ fontFamily: F.pb }}>{t("Mulai belajar", "Start learning", "学習を始める")}</T>
            </Tap>
            <Tap testID="to-login" accessibilityLabel={t("Masuk", "Sign in", "ログイン")} onPress={() => router.push("/masuk")} style={{ flex: 1, height: 58, borderRadius: 18, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
              <T size={17} style={{ fontFamily: F.pb }}>{t("Masuk", "Sign in", "ログイン")}</T>
            </Tap>
          </View>
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 4, marginTop: 4 }} accessibilityRole="radiogroup">
            {LANGS.map((l) => (
              <Tap key={l} testID={`lang-${l}`} accessibilityRole="radio" accessibilityLabel={LANG_NAME[l]} accessibilityState={{ checked: l === lang }} onPress={() => langAtom.set(l)} style={{ minWidth: 76, height: 34, alignItems: "center", justifyContent: "center" }}>
                <T size={13} color={C.white} style={{ fontFamily: l === lang ? F.pb : F.pm, textDecorationLine: l === lang ? "underline" : "none" }} maxFontSizeMultiplier={1}>{{ id: "Indonesia", en: "English", ja: "日本語" }[l]}</T>
              </Tap>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}
