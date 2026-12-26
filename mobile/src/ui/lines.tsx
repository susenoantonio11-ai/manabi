/** Satu kalimat bacaan: furigana di atas kanji, setiap kata bisa ditekan, dan artinya di bawah kalimat. */
import { memo } from "react";
import { View } from "react-native";
import { glyphs, type Token } from "@/lib/ruby";
import { T } from "./parts";
import { C, F } from "./theme";
import type { Touched } from "./word";

/** Partikel satu huruf, angka, dan tanda baca tidak punya kartu kata. */
const real = (s: string) => /[ァ-ヺー一-龯々]/.test(s) || (s.length > 1 && /^[ぁ-ゟ]+$/.test(s));
type Props = { no: number; ja: string; tokens?: Token[]; kana: boolean; size: number; on?: boolean; mean?: string; /** Kata yang sedang dibuka. */ picked?: number; onWord: (no: number, i: number, w: Touched) => void; onHold?: (no: number) => void };
export const Line = memo(function Line({ no, ja, tokens, kana, size, on, mean, picked, onWord, onHold }: Props) {
  const list = tokens ?? [{ s: ja }];
  const press = (i: number) => {
    if (!tokens || !real(list[i].s)) return undefined;
    // Sampai tiga kata sesudahnya ikut dikirim, supaya bentuk kamusnya ketemu
    const near = list.slice(i, i + 4).map((x) => x.s).join("").split(/[、。「」（）\s]/)[0] || list[i].s;
    return () => onWord(no, i, { s: list[i].s, r: list[i].r, near });
  };
  const hold = onHold && (() => onHold(no));
  const high = Math.round(size * 1.3);
  return (
    <View style={{ borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, marginHorizontal: -8, backgroundColor: on ? "#ffeeb8" : undefined }}>
      {kana && tokens ? (
        <View accessible accessibilityLabel={ja} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end" }}>
          {glyphs(list).map((k, n) => {
            const go = press(k.at);
            const glyph = { lineHeight: high, backgroundColor: picked === k.at ? C.yellow : undefined };
            const props = { jp: true, size, onPress: go, onLongPress: hold, maxFontSizeMultiplier: 1.1 };
            if (!k.r) return <T key={n} {...props} style={glyph}>{k.s + k.tail}</T>;
            return (
              <View key={n} style={{ flexDirection: "row", alignItems: "flex-end" }}>
                <View style={{ alignItems: "center" }}>
                  <T size={Math.max(10, size * 0.46)} onPress={go} onLongPress={hold} style={{ fontFamily: F.y, lineHeight: Math.max(14, Math.round(size * 0.62)) }} maxFontSizeMultiplier={1.1}>{k.r}</T>
                  <T {...props} style={glyph}>{k.s}</T>
                </View>
                {k.tail ? <T {...props} onPress={undefined} style={{ lineHeight: high }}>{k.tail}</T> : null}
              </View>
            );
          })}
        </View>
      ) : (
        <T jp size={size} style={{ lineHeight: Math.round(size * 1.75) }} onLongPress={hold} maxFontSizeMultiplier={1.1}>
          {tokens ? list.map((k, i) => <T key={i} jp size={size} onPress={press(i)} style={{ lineHeight: Math.round(size * 1.75), backgroundColor: picked === i ? C.yellow : undefined }} maxFontSizeMultiplier={1.1}>{k.s}</T>) : ja}
        </T>
      )}
      {mean ? <T size={Math.max(14, size - 5)} style={{ marginTop: 3, marginBottom: 4 }}>{mean}</T> : null}
    </View>
  );
});
