/** 解答用紙, lembar jawaban krem bertitik timbul. Motif, urutan, dan warnanya sama dengan web. */
import { useState } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import EXAM from "@/content/exam.json";
import { useSay } from "@/lib/i18n";
import { Paper } from "@/ui/dots";
import { T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";
import { fill, keyOf, picked, placeIn, textOf, type Block, type Item, type PaperOf, type Tone } from "./model";

const GREEN = "#1f7a4d";
export function Sheet({ papers, now, open, tone, stamp, off }: { papers: PaperOf[]; now?: string; open: (i: Item) => void; tone?: (i: Item) => Tone; /** Cap 合格, hanya kalau perkiraannya memang lulus. */ stamp?: boolean; /** Kertas yang belum atau tidak bisa dibuka lagi. */ off?: (p: PaperOf) => string | null }) {
  const { lang } = useSay();
  return (
    <Paper style={{ padding: 14, gap: 16 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <T jp size={23}>解答用紙</T>
        {stamp && <View accessible accessibilityLabel="合格" style={{ transform: [{ rotate: "-6deg" }] }}><Svg width={118} height={53} viewBox="0 0 1000 450"><Path d={EXAM.goukaku} stroke={C.red} strokeWidth={9} strokeLinecap="round" /></Svg></View>}
      </View>
      {papers.map((p, n) => {
        const closed = off?.(p);
        return (
          <View key={p.ja || n} style={{ gap: 12 }}>
            {p.ja ? (
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: C.ink, borderRadius: 7, paddingHorizontal: 12, paddingVertical: 6 }}>
                <T jp size={16} color={C.white}>{p.ja}</T>
                <T bold size={14} color={C.white}>{fill(textOf(lang).room.count, { a: p.items.filter(picked).length, b: p.items.length })}</T>
              </View>
            ) : null}
            {closed ? <T size={14.5}>{closed}</T> : <Blocks blocks={p.blocks} now={now} open={open} tone={tone} />}
          </View>
        );
      })}
    </Paper>
  );
}
/** Dua lajur seimbang di layar biasa, satu lajur di layar yang sangat sempit. */
function Blocks({ blocks, now, open, tone }: { blocks: Block[]; now?: string; open: (i: Item) => void; tone?: (i: Item) => Tone }) {
  const [w, setW] = useState(0);
  const two = w >= 290 && (blocks.length > 1 || (blocks[0]?.rows.length ?? 0) > 5);
  const cut = two && blocks.length === 1 ? [{ ...blocks[0], rows: blocks[0].rows.slice(0, Math.ceil(blocks[0].rows.length / 2)) }, { ...blocks[0], ja: "", rows: blocks[0].rows.slice(Math.ceil(blocks[0].rows.length / 2)) }] : blocks;
  const cols: Block[][] = [[], []];
  const half = cut.reduce((a, b) => a + b.rows.length + 1.4, 0) / 2;
  let seen = 0;
  for (const b of cut) {
    const size = b.rows.length + 1.4;
    cols[two && seen + size / 2 > half ? 1 : 0].push(b);
    seen += size;
  }
  const lists = cols.filter((c) => c.length);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: "row", gap: 12 }}>
      {w > 0 && lists.map((list, c) => (
        <View key={c} style={{ flex: 1, gap: 12 }}>
          {list.map((b, n) => (
            <View key={n} style={{ gap: 2 }}>
              <View style={{ borderBottomWidth: 2, borderColor: C.red, paddingBottom: 2, marginBottom: 2, minHeight: 25 }}><T jp size={14} numberOfLines={2} maxFontSizeMultiplier={1.05}>{b.ja || " "}</T></View>
              {b.rows.map((r) => <Answer key={r.item.question_id} item={r.item} tag={r.tag} now={r.item.question_id === now} open={() => open(r.item)} tone={tone?.(r.item)} />)}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
function Answer({ item, tag, now, open, tone }: { item: Item; tag: string; now: boolean; open: () => void; tone: Tone }) {
  const { lang, t } = useSay();
  const R = textOf(lang).room;
  const mine = placeIn(item, picked(item));
  const key = item.revealed ? placeIn(item, keyOf(item)?.id) : 0;
  const n = Math.max(3, item.options.length);
  return (
    <Tap testID={`sheet-${tag}`} accessibilityLabel={[mine ? fill(R.row, { n: tag, a: mine }) : fill(R.rowEmpty, { n: tag }), key ? `${R.key}: ${key}` : "", item.marked ? R.later : ""].filter(Boolean).join(". ")} onPress={open} style={{ flexDirection: "row", alignItems: "center", minHeight: 36, borderRadius: 7, borderWidth: 1.5, borderColor: now ? C.ink : "transparent", backgroundColor: tone === "yellow" ? "#ffd45eb0" : tone === "green" ? "#7fc79f99" : undefined, paddingHorizontal: 3 }}>
      <View style={{ width: 30 }}><T bold size={14} maxFontSizeMultiplier={1}>{tag}</T></View>
      <View style={{ flex: 1, flexDirection: "row", justifyContent: "space-around" }}>
        {Array.from({ length: n }, (_, i) => {
          const on = mine === i + 1;
          const right = key === i + 1 && !!tone;
          return (
            <View key={i} style={{ width: 20, height: 27, borderRadius: 11, borderWidth: right && !on ? 3 : 1.5, borderColor: right && !on ? GREEN : on ? C.ink : C.red, backgroundColor: on ? C.ink : "#fffaf0", alignItems: "center", justifyContent: "center" }}>
              <T bold size={11} color={on ? C.white : C.ink} style={{ lineHeight: 14 }} maxFontSizeMultiplier={1}>{String(i + 1)}</T>
            </View>
          );
        })}
      </View>
      {item.marked && <View accessibilityLabel={t("Ditandai", "Marked", "見直し")} style={{ position: "absolute", left: 21, top: 5, width: 8, height: 8, borderRadius: 4, backgroundColor: C.indigo }} />}
    </Tap>
  );
}
