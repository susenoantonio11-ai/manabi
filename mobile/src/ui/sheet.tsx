/** Lembar yang naik dari bawah layar. */
import type { ReactNode } from "react";
import { Modal, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSay } from "@/lib/i18n";
import { T, Tap } from "./parts";
import { C } from "./theme";

export function Sheet({ open, close, title, children }: { open: boolean; close: () => void; title?: string; children: ReactNode }) {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
      <Tap testID="sheet-close" accessibilityLabel={t("Tutup", "Close", "閉じる")} onPress={close} style={{ flex: 1, minHeight: 60, backgroundColor: "#10131c66" }}><View /></Tap>
      <View style={{ backgroundColor: "#10131c66" }}>
        <View style={{ backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden" }} accessibilityViewIsModal>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 20, paddingBottom: inset.bottom + 20, gap: 12 }}>
            {title ? <T jp size={20} accessibilityRole="header">{title}</T> : null}
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
/** Tombol geser nyala atau mati, satu baris di dalam kartu. */
export const Toggle = ({ title, sub, on, set, first, testID }: { title: string; sub?: string; on: boolean; set: (v: boolean) => void; first?: boolean; testID?: string }) => (
  <Tap testID={testID} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={[title, sub].filter(Boolean).join(". ")} onPress={() => set(!on)} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderColor: "#e8eaf1", backgroundColor: C.white }}>
    <View style={{ flex: 1 }}><T bold size={15.5}>{title}</T>{sub ? <T size={13.5}>{sub}</T> : null}</View>
    <View style={{ width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: on ? C.indigo : "#8790a8", alignItems: on ? "flex-end" : "flex-start" }}><View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: C.white }} /></View>
  </Tap>
);
