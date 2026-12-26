/** Kerangka layar yang dibuka dari layar lain: satu tombol kembali, judul, lalu isinya. */
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSay } from "@/lib/i18n";
import { Round, T } from "./parts";
import { C } from "./theme";

export function Page({ title, about, color, back = true, children }: { title: string; about?: string; color: string; back?: boolean; children: ReactNode }) {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: color, paddingTop: inset.top }}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: 4 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ minHeight: 48, paddingHorizontal: 12 }}>{back && <Round icon="back" label={t("Kembali", "Back", "もどる")} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} testID="back" />}</View>
        <View style={{ paddingHorizontal: 24, paddingBottom: 22, gap: 4 }}>
          <T jp size={30} accessibilityRole="header">{title}</T>
          {about && <T size={17}>{about}</T>}
        </View>
        <View style={{ flex: 1, backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 26, paddingBottom: inset.bottom + 28, gap: 16 }}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
