/** Kepala ruang kelas yang tipis: judul, tiga alat kecil, Roadmap Kelas, dan lima tab. */
import { View } from "react-native";
import { LINE, useLine, type LineId } from "@/lesson/lines";
import { go } from "@/lib/go";
import { useSay } from "@/lib/i18n";
import { Bar } from "@/ui/kit";
import { goBack } from "@/ui/page";
import { Icon, T, Tap, type IconName } from "@/ui/parts";
import { C } from "@/ui/theme";

export const TABS = ["board", "explain", "practice", "material", "note"] as const;
export type Tab = (typeof TABS)[number];
export const TOOLS = ["dict", "team", "task"] as const;
export type Tool = (typeof TOOLS)[number];
export const toolNames = (t: (id: string, en: string, ja: string) => string): Record<Tool, string> => ({ dict: t("Kamus", "Dictionary", "辞書"), team: t("Peserta", "Members", "参加者"), task: t("Tugas", "Tasks", "課題") });
const ICONS: Record<Tool, IconName> = { dict: "book", team: "team", task: "task" };

export function RoomHead({ title, line, id, tab, onTab, onTool }: { title: string; line: LineId; id: string; tab?: Tab; onTab?: (t: Tab) => void; onTool?: (t: Tool) => void }) {
  const { t } = useSay();
  const { stops } = useLine(line);
  const no = stops ? stops.findIndex((s) => s.id === id) + 1 : 0;
  const done = stops?.filter((s) => s.done).length ?? 0;
  const tools = toolNames(t);
  const names: Record<Tab, string> = { board: "Smartboard", explain: t("Pembahasan", "Explanation", "解説"), practice: t("Latihan", "Practice", "練習"), material: t("Materi", "Material", "教材"), note: t("Catatan", "Notes", "ノート") };
  return (
    <View style={{ backgroundColor: C.white, borderBottomWidth: 1, borderColor: C.line }}>
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 50, paddingLeft: 4, paddingRight: 8 }}>
        <Tap testID="leave" accessibilityLabel={t("Keluar dari kelas", "Leave class", "授業を出る")} onPress={goBack} style={{ width: 42, height: 46, alignItems: "center", justifyContent: "center" }}><Icon name="back" size={23} /></Tap>
        <View style={{ flex: 1 }}>
          <T jp size={18} numberOfLines={1} accessibilityRole="header">{title}</T>
          <T size={12} style={{ lineHeight: 16 }} numberOfLines={1}>{LINE[line].name}</T>
        </View>
        {onTool && TOOLS.map((x) => (
          <Tap key={x} testID={`tool-${x}`} accessibilityLabel={tools[x]} onPress={() => onTool(x)} style={{ minWidth: 48, height: 46, alignItems: "center", justifyContent: "center", gap: 1 }}>
            <Icon name={ICONS[x]} size={21} weight={1.9} />
            <T size={11} style={{ lineHeight: 14 }} maxFontSizeMultiplier={1.1}>{tools[x]}</T>
          </Tap>
        ))}
      </View>
      {onTab && (
        <>
          <Tap testID="roadmap" accessibilityLabel={t("Buka Roadmap Kelas", "Open the class roadmap", "ロードマップを開く")} onPress={() => go(`/roadmap/${line}?id=${encodeURIComponent(id)}`)} style={{ flexDirection: "row", alignItems: "center", gap: 9, minHeight: 34, paddingHorizontal: 14 }}>
            <Icon name="list" size={17} />
            <T bold size={13}>Roadmap Kelas</T>
            <View style={{ flex: 1 }}><Bar thin value={stops?.length ? done / stops.length : 0} /></View>
            {!!no && <T size={13}>{t(`${no} dari ${stops!.length}`, `${no} of ${stops!.length}`, `${stops!.length}中${no}`)}</T>}
            <Icon name="down" size={16} />
          </Tap>
          <View accessibilityRole="tablist" style={{ flexDirection: "row", paddingHorizontal: 4 }}>
            {TABS.map((x) => (
              <Tap key={x} testID={`room-${x}`} accessibilityRole="tab" accessibilityState={{ selected: x === tab }} accessibilityLabel={names[x]} onPress={() => onTab(x)} style={{ flexGrow: 1, minHeight: 42, paddingHorizontal: 4, alignItems: "center", justifyContent: "center", borderBottomWidth: 3, borderColor: x === tab ? C.indigo : "transparent" }}>
                <T bold={x === tab} size={13} style={{ lineHeight: 18 }} numberOfLines={1} maxFontSizeMultiplier={1.05}>{names[x]}</T>
              </Tap>
            ))}
          </View>
        </>
      )}
    </View>
  );
}
