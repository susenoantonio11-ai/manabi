import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LANGS, langAtom, useSay } from "@/lib/i18n";
import { IMG, Town, Train } from "@/ui/art";
import { useScale, useStill } from "@/ui/hooks";
import { Button, Pic, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

export default function Welcome() {
  const { lang, t } = useSay();
  const inset = useSafeAreaInsets();
  const { width, height, k, short } = useScale();
  const still = useStill();
  const figure = Math.min(width * 0.96, height * 0.42);
  return (
    <View style={{ flex: 1, backgroundColor: C.yellow }}>
      <StatusBar style="dark" />
      <View style={{ paddingTop: inset.top + 12, paddingHorizontal: 24, gap: short ? 12 : 22 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Pic source={IMG.logo} accessibilityLabel="MANABI 日本語のその先へ、もっと広い世界へ。" style={{ width: 190, height: 45.6 }} />
          <View style={{ flexDirection: "row" }}>
            {LANGS.map((l) => (
              <Tap key={l} testID={`lang-${l}`} accessibilityLabel={{ id: "Bahasa Indonesia", en: "English", ja: "日本語" }[l]} accessibilityState={{ selected: l === lang }} onPress={() => langAtom.set(l)} style={{ minWidth: 42, minHeight: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: l === lang ? C.white : "transparent" }}>
                <T bold size={14}>{l.toUpperCase()}</T>
              </Tap>
            ))}
          </View>
        </View>
        <View>
          <T jp size={Math.round((short ? 30 : 36) * k)} style={{ lineHeight: Math.round((short ? 36 : 43) * k) }}>{t("Kelas bahasa Jepang, sekarang di sakumu.", "Japanese class, now in your pocket.", "日本語の授業を、いつもポケットに。")}</T>
          <T size={17} style={{ marginTop: 10, maxWidth: 340 }}>{t("Belajar sepuluh menit di mana pun kamu sedang menunggu.", "Study for ten minutes wherever you happen to be waiting.", "待ち時間の10分で、どこでも学べます。")}</T>
        </View>
      </View>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", overflow: "hidden" }}>
        <View style={{ position: "absolute", bottom: -figure * 0.06, width: figure, height: figure, borderRadius: figure, backgroundColor: C.white }} />
        <Pic source={IMG.greet} resizeMode="contain" accessibilityLabel={t("Manabi Sensei menyapa dengan kedua tangan terbuka", "Manabi Sensei greets you with open arms", "両手を広げてあいさつするマナビ先生")} style={{ position: "absolute", bottom: 0, width: figure * 1.05, height: figure }} />
        <Town height={short ? 84 : 124} from={0.03} style={{ position: "absolute", left: 0, right: 0, bottom: 0 }} />
        <Train width={width} still={still} style={{ position: "absolute", left: 0, bottom: 0 }} />
      </View>
      <View style={{ backgroundColor: C.indigo, padding: 24, paddingBottom: inset.bottom + 20, gap: 12 }}>
        <Button testID="to-register" label={t("Daftar akun baru", "Create an account", "新しく登録する")} onPress={() => router.push("/daftar")} />
        <Button testID="to-login" tone="yellow" label={t("Masuk", "Sign in", "ログイン")} onPress={() => router.push("/masuk")} />
        <T size={15} color={C.white} style={{ textAlign: "center" }}>{t("Pakai akun MANABI yang sama dengan di web.", "Use the same MANABI account as on the web.", "ウェブと同じMANABIアカウントが使えます。")}</T>
      </View>
    </View>
  );
}
