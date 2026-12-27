/** Alat bantu kecil di atas soal. */
import { Icon, T, Tap, type IconName } from "@/ui/parts";
import { C } from "@/ui/theme";

export const Aid = ({ icon, label, on, press, testID }: { icon: IconName; label: string; on: boolean; press: () => void; testID?: string }) => (
  <Tap testID={testID} accessibilityState={{ selected: on }} onPress={press} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40, borderRadius: 11, borderWidth: 1.5, borderColor: on ? C.indigo : C.edge, backgroundColor: on ? C.indigo : C.white, paddingHorizontal: 11 }}>
    <Icon name={icon} size={17} color={on ? C.white : C.ink} /><T bold size={14} color={on ? C.white : C.ink} maxFontSizeMultiplier={1.1}>{label}</T>
  </Tap>
);
