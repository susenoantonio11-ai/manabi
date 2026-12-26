import { useIsFocused, useLocalSearchParams, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Deck, Segment } from "@/ui/deck";
import { usePresence } from "@/ui/hooks";
import { C } from "@/ui/theme";
import { Write } from "@/ui/write";

export default function Practice() {
  const inset = useSafeAreaInsets();
  const { mode: asked } = useLocalSearchParams<{ mode?: string }>();
  const mode = asked === "tulis" ? "tulis" : "kartu";
  const open = useIsFocused();
  const dark = mode === "kartu";
  usePresence(open ? (dark ? "cards" : "practice") : null);
  return (
    <View style={{ flex: 1, backgroundColor: dark ? C.indigo : C.yellow, paddingTop: inset.top + 10 }}>
      <StatusBar style={dark ? "light" : "dark"} />
      <Segment mode={mode} dark={dark} set={(m) => router.setParams({ mode: m })} />
      {/* Dibuka lagi = kartu yang jatuh tempo dihitung ulang */}
      {open && (dark ? <Deck /> : <Write />)}
    </View>
  );
}
