/** Bagian soal yang dipakai ruang ujian, hasil, dan Ruang Belajar: tulisan Jepang, pemutar suara, dan pilihan jawaban. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { useSay } from "@/lib/i18n";
import { glyphs, type Token } from "@/lib/ruby";
import { progress, useSound } from "@/lib/sound";
import type { Clip } from "@/lib/clips";
import { media, Picture } from "@/room/drill";
import { Icon, Ink, Notice, T, Tap } from "@/ui/parts";
import { C, F } from "@/ui/theme";
import { spokenOnly, tokensIn, type Item } from "./model";

export type Marked = Token & { target?: boolean };
/** Potong di batas kata yang diuji, supaya garis bawahnya tepat. */
export function markTarget(tokens: Token[], target: string | null): Marked[] {
  const from = target ? tokens.map((x) => x.s).join("").indexOf(target) : -1;
  if (!target || from < 0) return tokens;
  const to = from + target.length;
  let at = 0;
  return tokens.flatMap((x): Marked[] => {
    const a = at;
    at += x.s.length;
    if (at <= from || a >= to) return [x];
    if (x.r) return [{ ...x, target: true }];
    const cut = (p: number, q: number, on: boolean) => (q > p ? [{ s: x.s.slice(p - a, q - a), target: on }] : []);
    return [...cut(a, Math.max(a, from), false), ...cut(Math.max(a, from), Math.min(at, to), true), ...cut(Math.min(at, to), at, false)];
  });
}
/** Baris baru di dalam teks menjadi alinea sendiri. */
function rowsOf(list: Marked[]): Marked[][] {
  const out: Marked[][] = [[]];
  for (const k of list) k.s.split(/\r?\n/).forEach((s, i) => {
    if (i) out.push([]);
    if (s) out.at(-1)!.push({ ...k, s });
  });
  return out.filter((r) => r.some((k) => k.s.trim()));
}
/** cover = kata yang bacaannya belum boleh terlihat, karena itulah yang diuji. */
export function Ja({ text, tokens, kana, size = 21, target = null, cover = null, center, testID }: { text: string; tokens?: Token[]; kana?: boolean; size?: number; target?: string | null; cover?: string | null; center?: boolean; testID?: string }) {
  const rows = rowsOf(markTarget(tokens ?? [{ s: text }], target));
  const line = { textDecorationLine: "underline" as const, textDecorationColor: C.red };
  return (
    <View testID={testID} style={{ gap: Math.round(size * 0.35) }}>
      {rows.map((row, n) =>
        kana && row.some((k) => k.r) ? (
          <View key={n} accessible accessibilityLabel={row.map((k) => k.s).join("")} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", justifyContent: center ? "center" : "flex-start" }}>
            {glyphs(row).map((k, i) => {
              const on = row[k.at].target;
              const hide = on || (!!cover && cover.includes(k.s));
              return (
                <View key={i} style={{ flexDirection: "row", alignItems: "flex-end" }}>
                  <View style={{ alignItems: "center" }}>
                    {k.r && !(hide && cover) ? <T size={Math.max(10, size * 0.46)} style={{ fontFamily: F.y, lineHeight: Math.max(14, Math.round(size * 0.62)) }} maxFontSizeMultiplier={1.1}>{k.r}</T> : null}
                    <T jp size={size} style={[{ lineHeight: Math.round(size * 1.35) }, on && line]} maxFontSizeMultiplier={1.1}>{k.s}</T>
                  </View>
                  {k.tail ? <T jp size={size} style={{ lineHeight: Math.round(size * 1.35) }} maxFontSizeMultiplier={1.1}>{k.tail}</T> : null}
                </View>
              );
            })}
          </View>
        ) : (
          <T key={n} jp size={size} style={{ lineHeight: Math.round(size * 1.65), textAlign: center ? "center" : "left" }} maxFontSizeMultiplier={1.1}>
            {row.map((k, i) => (k.target ? <T key={i} jp size={size} style={[{ lineHeight: Math.round(size * 1.65) }, line]} maxFontSizeMultiplier={1.1}>{k.s}</T> : k.s))}
          </T>
        ),
      )}
    </View>
  );
}

type Ruby = { prompt?: unknown; passage?: unknown; tokens?: unknown; options?: unknown[] };
const rubyOf = (i: Item) => (i.furigana ?? {}) as Ruby;
export const optionTokens = (i: Item, n: number) => tokensIn(rubyOf(i).options?.[n]);
export const passageTokens = (i: Item) => tokensIn(rubyOf(i).passage);
export const stemTokens = (i: Item) => tokensIn(rubyOf(i).tokens);
/** Naskah soal mendengar tidak boleh terlihat sebelum jawabannya dibuka. */
export const passageOf = (i: Item) => (i.category === "listening" ? (i.revealed ? (i.transcript_ja ?? i.passage_ja) : null) : i.passage_ja);
/** Bacaan panjang dibuka bergantian dengan soalnya. */
export const splits = (i: Item) => !!i.passage_ja && i.category !== "listening" && [...i.passage_ja].length > 60;
export const clipOf = (i: Item): Clip[] | null => (i.audio_asset_id ? [{ file: media(i.audio_asset_id), name: `soal-${i.audio_asset_id}`, from: i.audio_start_ms == null ? undefined : i.audio_start_ms / 1000, to: i.audio_end_ms == null ? undefined : i.audio_end_ms / 1000 }] : null);

export function Prompt({ item, kana, size }: { item: Item; kana?: boolean; size: number }) {
  return item.prompt_ja ? <Ja text={item.prompt_ja} tokens={tokensIn(rubyOf(item).prompt)} kana={kana} size={Math.max(15, size - 5)} /> : null;
}
export function Passage({ item, kana, size }: { item: Item; kana?: boolean; size: number }) {
  const text = passageOf(item);
  return (
    <>
      {item.image_asset_id ? <Picture id={item.image_asset_id} /> : null}
      {text ? <View style={{ backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.soft, padding: 16 }}><Ja testID="q-passage" text={text} tokens={item.category === "listening" && item.transcript_ja ? undefined : passageTokens(item)} kana={kana} size={size - 1} /></View> : null}
    </>
  );
}

/** Pemutar soal mendengar. used = sudah diputar dan tidak boleh diulang, seperti di ujian. */
export function Player({ item, used, onDone, note }: { item: Item; used?: boolean; onDone?: () => void; note?: string }) {
  const { t } = useSay();
  const sound = useSound();
  const id = `ujian-${item.question_id}`;
  const on = sound.now === id;
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!on) return setAt(0);
    const timer = setInterval(() => setAt(progress()), 200);
    return () => clearInterval(timer);
  }, [on]);
  const over = sound.done === id;
  const was = useRef(over);
  useEffect(() => {
    if (over && !was.current) onDone?.();
    was.current = over;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dihitung sekali setiap kali suaranya selesai
  }, [over]);
  const clip = clipOf(item);
  if (!clip) return <Notice>{t("Audio soal ini belum ada.", "This question has no audio yet.", "この問題の音声はまだありません。")}</Notice>;
  return (
    <View style={{ gap: 10 }}>
      <Ink.Provider value={C.white}>
        <View style={{ backgroundColor: C.indigo, borderRadius: 18, padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Tap testID="q-play" disabled={used && !on} accessibilityLabel={on ? t("Hentikan", "Stop", "止める") : t("Putar suara", "Play the audio", "音声を聞く")} onPress={() => sound.toggle(id, clip)} style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: used && !on ? "#8b95b5" : C.yellow, alignItems: "center", justifyContent: "center" }}>
            <Icon name={on ? "stop" : "play"} size={24} fill={C.ink} color={C.ink} />
          </Tap>
          <View style={{ flex: 1, gap: 7 }}>
            <T bold size={15.5}>{used && !on ? t("Sudah diputar", "Already played", "再生済み") : on ? t("Dengarkan", "Listen", "聞いてください") : t("Tekan untuk mendengar", "Tap to listen", "押して聞く")}</T>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: "#ffffff40", overflow: "hidden" }}><View style={{ height: 6, width: `${(used && !on ? 1 : at) * 100}%`, backgroundColor: C.yellow }} /></View>
            {note ? <T size={13}>{note}</T> : null}
          </View>
        </View>
      </Ink.Provider>
      {sound.failed === id && <Notice>{t("Suaranya belum bisa diputar. Periksa internetmu.", "This audio can't play yet. Check your connection.", "音声を再生できません。通信を確認してください。")}</Notice>}
    </View>
  );
}

export type Mark = "mine" | "key" | "wrong" | "off" | undefined;
/** Pilihan jawaban. Dipilih = lingkaran biru nila, jawaban benar = hijau, pilihan yang salah = kuning bergaris putus. */
export function Options({ item, kana, size, markOf, onPick, locked, below, tokens }: { item: Item; kana?: boolean; size: number; markOf: (id: string) => Mark; onPick: (id: string) => void; locked?: boolean; below?: (id: string, n: number) => ReactNode; tokens?: (n: number) => Token[] | undefined }) {
  const { t } = useSay();
  return (
    <View accessibilityRole="radiogroup" style={{ gap: 9 }}>
      {item.options.map((o, i) => {
        const mark = markOf(o.id);
        const spoken = spokenOnly(o);
        const fill = mark === "mine" ? C.exam : mark === "key" ? "#cfe9da" : mark === "wrong" ? C.now : C.white;
        const edge = mark === "mine" ? C.indigo : mark === "key" ? "#1f7a4d" : mark === "wrong" ? C.ink : C.edge;
        const dark = mark === "mine" || mark === "key";
        return (
          <Tap key={o.id} testID={`answer-${i}`} disabled={locked || mark === "off"} accessibilityRole="radio" accessibilityState={{ checked: mark === "mine", disabled: locked || mark === "off" }} accessibilityLabel={`${i + 1}. ${spoken ? "" : o.text_ja}`} onPress={() => onPick(o.id)} style={{ minHeight: 58, flexDirection: "row", alignItems: "center", gap: 13, borderRadius: 14, borderWidth: mark && mark !== "off" ? 2 : 1.5, borderStyle: mark === "wrong" ? "dashed" : "solid", borderColor: edge, backgroundColor: fill, paddingHorizontal: 13, paddingVertical: 9, opacity: mark === "off" ? 0.5 : 1 }}>
            <View style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderColor: dark ? edge : C.ink, backgroundColor: dark ? edge : C.white, alignItems: "center", justifyContent: "center" }}><T bold size={15} color={dark ? C.white : C.ink} maxFontSizeMultiplier={1}>{String(i + 1)}</T></View>
            <View style={{ flex: 1, gap: 3 }}>
              {spoken ? <T size={15}>{t("Dengarkan di suaranya", "Listen to the audio", "音声で聞いてください")}</T> : <Ja text={o.text_ja} tokens={tokens?.(i) ?? optionTokens(item, i)} kana={kana} size={size - 1} />}
              {below?.(o.id, i)}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}
