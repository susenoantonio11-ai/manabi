/** Chat Manabi Sensei yang mengambang: ikon kecil berbentuk gelembung di kanan bawah, bisa disembunyikan ke tepi layar, dan membuka panel dari bawah. */
import { useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { ClipPath, Defs, Image as Photo, Path } from "react-native-svg";
import { atom, useAtom } from "@/lib/atom";
import { useSay } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { stop } from "@/lib/sound";
import { IMG } from "./art";
import { Chat } from "./chat";
import { usePlace } from "./lift";
import { Icon, Tap } from "./parts";
import { C } from "./theme";

const hiddenAtom = atom("chat-hidden", false);
const panelAtom = atom<"closed" | "open" | "full">("chat-panel", "closed");
panelAtom.set("closed"); // panel tidak ikut terbuka saat aplikasi dinyalakan lagi
export const openChat = () => {
  stop();
  panelAtom.set("open");
};
const BUBBLE = "M15 3h22a12 12 0 0 1 12 12v17a12 12 0 0 1-12 12l2 8-12-8H15A12 12 0 0 1 3 32V15A12 12 0 0 1 15 3Z";

export function Sensei() {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  const { state } = useSession();
  const { bottom, about, hidden: none } = usePlace();
  const hidden = useAtom(hiddenAtom);
  const panel = useAtom(panelAtom);
  const [height, setHeight] = useState(0);
  const close = () => panelAtom.set("closed");
  useEffect(() => {
    if (panel === "closed") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [panel]);
  const at = inset.bottom + bottom + 14;
  if (panel !== "closed")
    return (
      <View style={{ position: "absolute", inset: 0 }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        <Tap accessibilityLabel={t("Tutup chat", "Close chat", "チャットを閉じる")} onPress={close} style={{ position: "absolute", inset: 0, backgroundColor: "#10131c66" }}><View /></Tap>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: panel === "full" ? height || "100%" : Math.max(420, (height || 700) * 0.74), maxHeight: "100%" }} accessibilityViewIsModal>
          <Chat about={state === "in" ? about : undefined} guest={state !== "in"} full={panel === "full"} grow={() => panelAtom.set(panel === "full" ? "open" : "full")} close={close} />
        </View>
      </View>
    );
  if (none) return null;
  if (hidden)
    return (
      <Tap testID="chat-show" accessibilityLabel={t("Tampilkan chat Sensei", "Show Sensei chat", "先生のチャットを表示")} onPress={() => hiddenAtom.set(false)} style={{ position: "absolute", right: 0, bottom: at, width: 34, height: 60, borderTopLeftRadius: 16, borderBottomLeftRadius: 16, backgroundColor: C.indigo, alignItems: "center", justifyContent: "center" }}>
        <Icon name="back" size={22} color={C.yellow} weight={2.8} />
      </Tap>
    );
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", right: 12, bottom: at, flexDirection: "row", alignItems: "center" }}>
      <Tap testID="chat-hide" accessibilityLabel={t("Sembunyikan chat Sensei", "Hide Sensei chat", "先生のチャットを隠す")} hitSlop={11} onPress={() => hiddenAtom.set(true)} style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.white, alignItems: "center", justifyContent: "center", marginRight: 5, elevation: 2 }}>
        <Icon name="more" size={16} color={C.indigo} weight={2.6} />
      </Tap>
      <Tap testID="chat" accessibilityLabel={t("Chat dengan Manabi Sensei", "Chat with Manabi Sensei", "マナビ先生とチャット")} onPress={openChat}>
        <Svg width={52} height={55} viewBox="0 0 52 55">
          <Defs><ClipPath id="gelembung"><Path d={BUBBLE} /></ClipPath></Defs>
          <Path d={BUBBLE} fill={C.white} />
          <Photo href={IMG.sensei} x={3} y={2} width={46} height={46} clipPath="url(#gelembung)" preserveAspectRatio="xMidYMid slice" />
          <Path d={BUBBLE} fill="none" stroke={C.indigo} strokeWidth={3} strokeLinejoin="round" />
        </Svg>
      </Tap>
    </View>
  );
}
