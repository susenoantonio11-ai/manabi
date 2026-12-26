/** Kerangka semua layar: latar abu muda, kepala tipis, isi, dan satu tombol utama di bawah. */
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSay } from "@/lib/i18n";
import { useNotices } from "@/lib/notices";
import { useLift } from "./lift";
import { Icon, T, Tap, type IconName } from "./parts";
import { C } from "./theme";

export const goBack = () => (router.canGoBack() ? router.back() : router.replace("/"));

export function Page({ title, about, back = true, foot, side, still, lift, children }: { title: string; about?: string; /** Isinya punya gulungan sendiri. */ still?: boolean; /** Tinggi tombol milik isinya sendiri, supaya ikon chat tidak menutupinya. */ lift?: number; back?: boolean; /** Tombol utama, selalu terlihat di bawah. */ foot?: ReactNode; side?: ReactNode; children: ReactNode }) {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  useLift(lift ?? (foot ? 88 : 12));
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top }}>
      <StatusBar style="dark" />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 60, paddingLeft: back ? 8 : 20, paddingRight: 20, paddingVertical: 6 }}>
        {back && (
          <Tap testID="back" accessibilityLabel={t("Kembali", "Back", "もどる")} onPress={goBack} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <Icon name="back" size={24} />
          </Tap>
        )}
        <View style={{ flex: 1 }}>
          <T jp size={22} accessibilityRole="header" numberOfLines={2}>{title}</T>
          {about ? <T size={14}>{about}</T> : null}
        </View>
        {side}
      </View>
      {still ? <View style={{ flex: 1 }}>{children}</View> : <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 8, paddingBottom: (foot ? 24 : inset.bottom + 28) + 60, gap: 14 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>}
      {foot && <Foot>{foot}</Foot>}
    </KeyboardAvoidingView>
  );
}
export function Foot({ children }: { children: ReactNode }) {
  const inset = useSafeAreaInsets();
  return <View style={{ backgroundColor: C.white, borderTopWidth: 1, borderColor: C.line, paddingHorizontal: 20, paddingTop: 12, paddingBottom: Math.max(inset.bottom, 8) + 8 }}>{children}</View>;
}

/** Kepala lima menu utama: judul besar, cari, dan pemberitahuan. */
export function Head({ title, about }: { title: string; about: string }) {
  const { t } = useSay();
  const { items } = useNotices();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14 }}>
      <View style={{ flex: 1 }}>
        <T jp size={29} accessibilityRole="header">{title}</T>
        <T size={15}>{about}</T>
      </View>
      <Small icon="find" label={t("Cari", "Search", "検索")} onPress={() => router.push("/cari")} testID="find" />
      <Small icon="bell" dot={items.length > 0} label={items.length ? t(`${items.length} pemberitahuan`, `${items.length} notifications`, `お知らせ${items.length}件`) : t("Pemberitahuan", "Notifications", "お知らせ")} onPress={() => router.push("/kabar")} testID="bell" />
    </View>
  );
}
const Small = ({ icon, label, onPress, dot, testID }: { icon: IconName; label: string; onPress: () => void; dot?: boolean; testID: string }) => (
  <Tap testID={testID} accessibilityLabel={label} onPress={onPress} style={{ width: 42, height: 44, alignItems: "center", justifyContent: "center" }}>
    <Icon name={icon} size={23} weight={2} />
    {dot && <View style={{ position: "absolute", right: 9, top: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: C.red, borderWidth: 1.5, borderColor: C.bg }} />}
  </Tap>
);
