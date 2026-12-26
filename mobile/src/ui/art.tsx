/** Gambar MANABI di dalam aplikasi: kota di tepi rel, kereta, dan papan goresan. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { BOX, lengthOf, trace } from "@/lib/strokes";
import { Pic } from "./parts";
import { C } from "./theme";

/* eslint-disable @typescript-eslint/no-require-imports -- Metro membaca gambar lewat require */
export const IMG = {
  logo: require("../../assets/img/logo.png") as number,
  sensei: require("../../assets/img/sen.webp") as number,
  greet: require("../../assets/img/sapa.webp") as number,
  explain: require("../../assets/img/tanya.webp") as number,
  morning: require("../../assets/img/kamar.webp") as number,
  night: require("../../assets/img/malam.webp") as number,
  town: require("../../assets/img/kota.webp") as number,
  train: require("../../assets/img/kreta.webp") as number,
  board: require("../../assets/img/papan.webp") as number,
  sushi: require("../../assets/img/sushi.webp") as number,
};

/** Deretan rumah dan toko, dimulai dari titik tertentu di gambarnya. Gambar aslinya 3200 x 440. */
export const Town = ({ height, from = 0, style }: { height: number; from?: number; style?: StyleProp<ViewStyle> }) => {
  const wide = (height * 3200) / 440;
  return (
    <View style={[{ height, overflow: "hidden" }, style]} pointerEvents="none">
      {[0, 1].map((i) => (
        <Pic key={i} source={IMG.town} style={{ position: "absolute", top: 0, left: i * wide - from * wide, width: wide, height }} />
      ))}
    </View>
  );
};

/** Kereta yang lewat pelan di atas rel. Diam bila ponsel meminta gerakan dikurangi. */
export function Train({ width, still, style }: { width: number; still: boolean; style?: StyleProp<ViewStyle> }) {
  const x = useRef(new Animated.Value(0)).current;
  const long = 340;
  useEffect(() => {
    if (still) return;
    const run = Animated.loop(Animated.timing(x, { toValue: 1, duration: 14000, easing: Easing.linear, useNativeDriver: true }));
    run.start();
    return () => run.stop();
  }, [still, x]);
  return (
    <Animated.View pointerEvents="none" style={[{ width: long, height: 41, transform: [{ translateX: still ? 36 : x.interpolate({ inputRange: [0, 1], outputRange: [-long - 20, width + 20] }) }] }, style]}>
      <Pic source={IMG.train} style={{ width: long, height: 41 }} />
    </Animated.View>
  );
}

/** Kereta siswa di jalur Kelas, dilihat dari depan. */
export const Front = () => (
  <Svg width={64} height={74} viewBox="0 0 64 74">
    <Path d="M14 66L6 74M50 66L58 74" stroke={C.road} strokeWidth={5} />
    <Rect x={4} y={2} width={56} height={64} rx={14} fill="#fffdf7" stroke={C.indigo} strokeWidth={4} />
    <Path d="M6 44H58V54Q58 64 46 64H18Q6 64 6 54Z" fill={C.red} />
    <Rect x={11} y={13} width={42} height={24} rx={6} fill="#2c3a63" />
    <Circle cx={17} cy={54} r={4} fill="#ffe27a" />
    <Circle cx={47} cy={54} r={4} fill="#ffe27a" />
    <Circle cx={32} cy={27} r={7} fill="#e0a57e" />
    <Path d="M25 26Q25 17 32 17T39 26Q32 21 25 26Z" fill="#231a24" />
  </Svg>
);

const Line = Animated.createAnimatedComponent(Path);
const PEN = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
type Ink = { ink: string; ghost: string; guide: string };
/** Goresan huruf diputar satu per satu, berulang. chars = goresan setiap huruf (きゃ punya dua huruf). */
export function Strokes({ chars, size, ink, ghost, guide, still, label }: Ink & { chars: string[][]; size: number; still: boolean; label: string }) {
  const lines = useMemo(() => chars.flatMap((list, c) => list.map((d) => ({ d, c, len: lengthOf(trace(d)) + 1 }))), [chars]);
  const [at, setAt] = useState(0);
  const run = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    setAt(0);
  }, [lines]);
  useEffect(() => {
    if (still || !lines.length) return;
    run.setValue(0);
    if (at >= lines.length) {
      const rest = setTimeout(() => setAt(0), 1800);
      return () => clearTimeout(rest);
    }
    const go = Animated.timing(run, { toValue: 1, duration: 260 + lines[at].len * 9, easing: Easing.inOut(Easing.quad), useNativeDriver: false });
    const rest = setTimeout(() => go.start(({ finished }) => finished && setAt((n) => n + 1)), 220);
    return () => {
      clearTimeout(rest);
      go.stop();
    };
  }, [at, lines, run, still]);
  const n = Math.max(1, chars.length);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={size} height={size} viewBox={`0 ${-((n - 1) * BOX) / 2} ${n * BOX} ${n * BOX}`}>
        {chars.map((_, c) => (
          <Path key={c} d={`M${c * BOX + BOX / 2} 4V105M${c * BOX + 4} ${BOX / 2}H${c * BOX + 105}`} stroke={guide} strokeWidth={0.6} strokeDasharray="3 3" />
        ))}
        {lines.map((l, i) => (
          <Path key={`g${i}`} d={l.d} x={l.c * BOX} stroke={ghost} strokeWidth={7} {...PEN} />
        ))}
        {lines.map((l, i) =>
          still || i < at ? <Path key={i} d={l.d} x={l.c * BOX} stroke={ink} strokeWidth={7} {...PEN} /> : i === at ? <Line key={i} d={l.d} x={l.c * BOX} stroke={ink} strokeWidth={7} {...PEN} strokeDasharray={`${l.len} ${l.len}`} strokeDashoffset={run.interpolate({ inputRange: [0, 1], outputRange: [l.len, 0] })} /> : null,
        )}
      </Svg>
    </View>
  );
}
