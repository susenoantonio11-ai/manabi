/** Baris yang membuka daftar pilihan, misalnya bahasa subtitle. */
import { useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSay } from "@/lib/i18n";
import { Row } from "./kit";
import { Icon, T, Tap } from "./parts";
import { C } from "./theme";

type Item = { id: string; label: string; /** Belum bisa dipilih, dengan alasannya. */ off?: string };
export function Choose({ title, sub, list, value, set, first, testID }: { title: string; sub: string; list: Item[]; value: string; set: (id: string) => void; first?: boolean; testID?: string }) {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Row first={first} testID={testID} title={title} sub={sub} onPress={() => setOpen(true)} />
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Tap accessibilityLabel={t("Tutup", "Close", "閉じる")} onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: "#10131c66" }}><View /></Tap>
        <View style={{ maxHeight: "72%", backgroundColor: C.white, paddingBottom: inset.bottom + 8 }} accessibilityViewIsModal>
          <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 20, paddingRight: 8, minHeight: 58 }}>
            <T jp size={19} style={{ flex: 1 }}>{title}</T>
            <Tap accessibilityLabel={t("Tutup", "Close", "閉じる")} onPress={() => setOpen(false)} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}><Icon name="close" /></Tap>
          </View>
          <ScrollView>
            {list.map((x) => (
              <Row key={x.id} testID={testID && `${testID}-${x.id}`} title={x.label} sub={x.off} now={x.id === value} end={x.id === value ? <Icon name="check" size={20} weight={2.8} /> : <View />} onPress={x.off ? undefined : () => { set(x.id); setOpen(false); }} />
            ))}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
