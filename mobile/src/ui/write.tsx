/** Menulis huruf dengan jari. Setiap goresan dinilai dari jalur KanjiVG, langsung di ponsel. */
import { useMemo, useRef, useState } from "react";
import { PanResponder, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Circle, Path, Text as Label } from "react-native-svg";
import INTRO from "@/content/intro.json";
import { doneAtom } from "@/lesson/lines";
import { useAtom } from "@/lib/atom";
import { cardsAtom } from "@/lib/cards";
import { useSay } from "@/lib/i18n";
import { BOX, matches, trace, type Point } from "@/lib/strokes";
import { useScale, useStrokes } from "./hooks";
import { Button, Sources, T, Tap } from "./parts";
import { C, F } from "./theme";

type Item = { c: string; read: string; from: string };
type Row = { kind: string; id: string; was?: string; range?: string; rows?: { kana: string; romaji: string }[][] };

/** Huruf dari pertemuan yang sudah selesai, satu pertemuan berikutnya, dan kanji di kartu siswa. */
function useItems(): Item[] {
  const done = useAtom(doneAtom);
  const cards = useAtom(cardsAtom);
  return useMemo(() => {
    const letters = (INTRO.lessons as Row[]).filter((l) => l.kind === "letters");
    const isDone = (l: Row) => done.includes(`lesson:intro-${l.id}`) || (!!l.was && done.includes(`lesson:intro-${l.was}`));
    const next = letters.find((l) => !isDone(l));
    const kana = [...(next ? [next] : []), ...letters.filter(isDone).reverse()].flatMap((l) => l.rows!.flat().filter((x) => [...x.kana].length === 1).map((x) => ({ c: x.kana, read: x.romaji === "-" ? x.kana : x.romaji, from: l.range! })));
    const kanji = Object.values(cards).filter((k) => k.id.startsWith("kanji:")).map((k) => ({ c: k.ja, read: k.mean, from: k.read }));
    return [...kanji.slice(-20).reverse(), ...kana];
  }, [done, cards]);
}

export function Write({ only }: { /** Hanya huruf ini, misalnya kanji dari Flash Card yang baru selesai. */ only?: string }) {
  const { t } = useSay();
  const own = useItems();
  const cards = useAtom(cardsAtom);
  const items = useMemo(() => (only ? [...only].map((c): Item => ({ c, read: cards[`kanji:${c}`]?.mean ?? c, from: cards[`kanji:${c}`]?.read ?? "" })) : own), [only, own, cards]);
  const [at, setAt] = useState(0);
  const item = items[Math.min(at, items.length - 1)];
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 90 }} scrollEnabled showsVerticalScrollIndicator={false}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingVertical: 14 }}>
        {items.map((x, i) => (
          <Tap key={`${x.c}${i}`} testID={`write-${i}`} accessibilityLabel={x.c} accessibilityState={{ selected: i === at }} onPress={() => setAt(i)} style={[s.pick, i === at && { backgroundColor: C.indigo }]}>
            <T jp size={27} color={i === at ? C.white : C.ink} style={{ lineHeight: 34 }}>{x.c}</T>
          </Tap>
        ))}
      </ScrollView>
      <Pad key={item.c} item={item} next={() => setAt((n) => (n + 1) % items.length)} label={t("Huruf berikutnya", "Next letter", "次の文字")} />
      <Sources kind="all" />
    </ScrollView>
  );
}

function Pad({ item, next, label }: { item: Item; next: () => void; label: string }) {
  const { t } = useSay();
  const { width, height } = useScale();
  const size = Math.min(width - 40, height * 0.46);
  const chars = useStrokes(item.c);
  const lines = chars?.[0];
  const [ok, setOk] = useState(0);
  const [ink, setInk] = useState<Point[]>([]);
  const [bad, setBad] = useState(false);
  const live = useRef({ ok, lines, size });
  live.current = { ok, lines, size };
  const line = useRef<Point[]>([]);
  const pan = useMemo(() => {
    const at = (e: { nativeEvent: { locationX: number; locationY: number } }): Point => [(e.nativeEvent.locationX / live.current.size) * BOX, (e.nativeEvent.locationY / live.current.size) * BOX];
    const can = () => !!live.current.lines && live.current.ok < live.current.lines.length;
    const end = () => {
      const [drawn, now] = [line.current, live.current];
      line.current = [];
      setInk([]);
      if (!can() || !drawn.length) return;
      const good = matches(now.lines![now.ok], drawn);
      setBad(!good);
      if (good) setOk(now.ok + 1);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: can,
      onStartShouldSetPanResponderCapture: can,
      onMoveShouldSetPanResponder: can,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: (e) => {
        setBad(false);
        line.current = [at(e)];
      },
      onPanResponderMove: (e) => {
        line.current = [...line.current, at(e)];
        setInk(line.current);
      },
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  }, []);
  const n = lines?.length ?? 0;
  const done = !!lines && ok >= n;
  const start = lines && !done && !ink.length ? trace(lines[ok])[0] : null;
  const say = chars === null
    ? t("Goresan huruf ini belum bisa dibuka. Huruf ini perlu internet saat pertama kali.", "These strokes can't be opened yet. They need internet the first time.", "この文字の書き順は、初めは通信が必要です。")
    : !lines
      ? ""
      : done
        ? t(`Pas! Kamu baru saja menulis ${item.c}.`, `Well done! You just wrote ${item.c}.`, `よくできました。「${item.c}」が書けました。`)
        : bad
          ? t(`Belum pas. Mulai dari titik ${ok + 1} dan ikuti garis kuningnya.`, `Not quite. Start at dot ${ok + 1} and follow the yellow line.`, `もう一度。${ok + 1}の点から黄色い線をなぞりましょう。`)
          : ok
            ? t(`Bagus. Lanjut ke goresan ${ok + 1} dari ${n}.`, `Good. On to stroke ${ok + 1} of ${n}.`, `いいですね。次は${n}画中${ok + 1}画目です。`)
            : t(`Mulai dari titik 1. Semuanya ada ${n} goresan.`, `Start at dot 1. There are ${n} strokes.`, `1の点から始めましょう。全部で${n}画です。`);
  const pen = { fill: "none", strokeWidth: 6.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <>
      <View style={{ paddingHorizontal: 24, paddingBottom: 12, flexDirection: "row", alignItems: "baseline", gap: 12 }}>
        <T jp size={26}>{item.read}</T>
        <T style={{ flex: 1 }} numberOfLines={1}>{item.from}</T>
      </View>
      <View testID="pad" accessible accessibilityLabel={t(`Kertas untuk menulis ${item.c}`, `Paper for writing ${item.c}`, `「${item.c}」を書く紙`)} {...pan.panHandlers} style={[s.paper, { width: size, height: size }]}>
        <Svg width={size} height={size} viewBox={`0 0 ${BOX} ${BOX}`} pointerEvents="none">
          <Path d={`M${BOX / 2} 4V105M4 ${BOX / 2}H105`} stroke="#e2574f" strokeWidth={0.7} strokeDasharray="3 3" />
          {lines?.map((d, i) => <Path key={i} d={d} {...pen} stroke={i < ok ? C.ink : i === ok ? "#f6c33c" : "#e3e5ec"} />)}
          {ink.length > 1 && <Path d={`M${ink.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L")}`} {...pen} stroke={C.ink} />}
          {start && <Circle cx={start[0]} cy={start[1]} r={4.6} fill={C.red} />}
          {start && <Label x={start[0]} y={start[1] + 2.1} textAnchor="middle" fill={C.white} fontSize={6} fontFamily={F.b}>{ok + 1}</Label>}
        </Svg>
      </View>
      <View accessibilityLiveRegion="polite" style={{ paddingHorizontal: 24, paddingTop: 24, minHeight: 88 }}>
        <T size={18} testID="write-say">{say}</T>
      </View>
      <View style={{ flexDirection: "row", gap: 12, paddingHorizontal: 20 }}>
        <Button testID="redo" style={{ flex: 1, paddingHorizontal: 10 }} tone="white" label={t("Ulangi", "Again", "もう一度")} onPress={() => { setOk(0); setBad(false); }} />
        <Button testID="next-letter" style={{ flex: 1.5, paddingHorizontal: 10 }} tone="indigo" label={label} onPress={next} />
      </View>
    </>
  );
}
const s = StyleSheet.create({
  pick: { width: 54, height: 54, borderRadius: 14, backgroundColor: "#ffffffa6", alignItems: "center", justifyContent: "center" },
  paper: { alignSelf: "center", backgroundColor: C.white, borderRadius: 20, overflow: "hidden" },
});
