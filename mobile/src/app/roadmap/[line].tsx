import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, SectionList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isLine, LINE, useLine, type LineId, type Stop } from "@/lesson/lines";
import { reason } from "@/lib/api";
import { useSay } from "@/lib/i18n";
import { Bar } from "@/ui/kit";
import { useLift } from "@/ui/lift";
import { Foot, goBack } from "@/ui/page";
import { Button, Icon, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

/** Roadmap Kelas: setiap bagian bisa dibuka dan ditutup, yang sekarang terbuka sejak awal. */
export default function Roadmap() {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  const p = useLocalSearchParams<{ line: string; id?: string }>();
  const line: LineId = isLine(p.line) ? p.line : "intro";
  const { stops, at, error, retry } = useLine(line);
  useLift(88);
  const groups = useMemo(() => {
    const list: { title: string; all: { stop: Stop; no: number }[] }[] = [];
    stops?.forEach((stop, i) => {
      const last = list.find((g) => g.title === stop.group);
      if (last) last.all.push({ stop, no: i });
      else list.push({ title: stop.group, all: [{ stop, no: i }] });
    });
    return list;
  }, [stops]);
  const now = stops?.[at];
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const here = stops?.find((x) => x.id === p.id);
  const isOpen = (g: string) => open[g] ?? (g === now?.group || g === here?.group);
  const enter = (id: string) => {
    const to = { pathname: "/kelas/[line]/[id]", params: { line, id } } as const;
    if (p.id) router.dismissTo(to);
    else router.push(to);
  };
  const done = stops?.filter((x) => x.done).length ?? 0;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top + 8 }}>
      <View style={{ paddingHorizontal: 20, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T jp size={22} accessibilityRole="header">Roadmap Kelas</T>
          <T size={14}>{stops ? `${LINE[line].name}, ${t(`${done} dari ${stops.length} selesai`, `${done} of ${stops.length} done`, `${stops.length}回中${done}回`)}` : LINE[line].name}</T>
        </View>
        <Tap testID="roadmap-hide" accessibilityLabel={t("Sembunyikan", "Hide", "隠す")} onPress={goBack} style={s.hide}><T bold size={14.5}>{t("Sembunyikan", "Hide", "隠す")}</T></Tap>
      </View>
      <View style={{ paddingHorizontal: 20, paddingVertical: 12 }}><Bar value={stops?.length ? done / stops.length : 0} /></View>
      {!stops ? (
        <View style={{ flex: 1, padding: 24, gap: 16 }}>{error ? <><T>{reason(error, t)}</T><Button tone="indigo" label={t("Coba lagi", "Try again", "もう一度")} onPress={retry} /></> : <ActivityIndicator size="large" color={C.indigo} />}</View>
      ) : (
        <SectionList
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 90 }}
          sections={groups.map((g) => ({ ...g, data: isOpen(g.title) ? g.all : [] }))}
          keyExtractor={(x) => x.stop.id}
          stickySectionHeadersEnabled={false}
          initialNumToRender={20}
          renderSectionHeader={({ section: g }) => {
            const n = g.all.filter((x) => x.stop.done).length;
            const on = isOpen(g.title);
            return (
              <Tap testID={`group-${groups.findIndex((x) => x.title === g.title)}`} accessibilityState={{ expanded: on }} accessibilityLabel={g.title} onPress={() => setOpen({ ...open, [g.title]: !on })} style={[s.group, on && { backgroundColor: C.now }]}>
                <T jp size={17} style={{ flex: 1 }}>{g.title}</T>
                <T size={14}>{n ? t(`${n} dari ${g.all.length}`, `${n} of ${g.all.length}`, `${g.all.length}中${n}`) : t(`${g.all.length} pelajaran`, `${g.all.length} lessons`, `${g.all.length}回`)}</T>
                <Icon name={on ? "down" : "more"} size={18} />
              </Tap>
            );
          }}
          renderItem={({ item: { stop: x, no } }) => {
            const here = p.id ? x.id === p.id : no === at;
            return (
              <Tap testID={here ? "stop-now" : `stop-${no}`} accessibilityLabel={`${x.title}. ${x.sub}. ${x.done ? t("Selesai", "Done", "終わりました") : t("Belum dipelajari", "Not studied yet", "まだです")}`} onPress={() => enter(x.id)} style={[s.row, here && { backgroundColor: C.yellow }]}>
                <View style={[s.no, x.done && { backgroundColor: C.green, borderColor: C.green }]}>{x.done ? <Icon name="check" size={16} color={C.white} weight={3} /> : <T bold size={no > 98 ? 11 : 13} style={{ lineHeight: 17 }} maxFontSizeMultiplier={1}>{String(no + 1)}</T>}</View>
                <View style={{ flex: 1 }}><T jp size={17} numberOfLines={1}>{x.title}</T><T size={14} numberOfLines={2}>{x.sub}</T></View>
                {(x.mark || here) && <View style={{ alignItems: "flex-end" }}>{here && <T bold size={14}>{t("Sekarang", "Now", "今")}</T>}{x.mark && <T size={14}>{x.mark}</T>}</View>}
              </Tap>
            );
          }}
        />
      )}
      <Foot>{now ? <Button testID="roadmap-go" icon="next" label={t(`Lanjut ke ${now.title}`, `Continue to ${now.title}`, `「${now.title}」へ`)} onPress={() => enter(now.id)} /> : <View />}</Foot>
    </View>
  );
}
const s = StyleSheet.create({
  hide: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.white, justifyContent: "center" },
  group: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 54, paddingHorizontal: 16, backgroundColor: C.white, borderWidth: 1, borderColor: C.soft, borderRadius: 14, marginTop: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.white, borderBottomWidth: 1, borderColor: C.soft },
  no: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: C.indigo, alignItems: "center", justifyContent: "center" },
});
