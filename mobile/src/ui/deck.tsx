/** Kartu kata. Sentuh untuk membalik, geser ke kanan bila ingat, ke kiri bila belum. Semuanya jalan tanpa internet. */
import { useMemo, useRef, useState } from "react";
import { Animated, PanResponder, StyleSheet, View } from "react-native";
import { answer, cardsAtom, dueCards } from "@/lib/cards";
import { kanaClip, ttsClip } from "@/lib/clips";
import { useAtom } from "@/lib/atom";
import { useSay } from "@/lib/i18n";
import { isJa } from "@/lib/ruby";
import { useSound } from "@/lib/sound";
import { useScale } from "./hooks";
import { Button, Icon, Notice, Round, T, Tap } from "./parts";
import { C, DECK } from "./theme";
import { router } from "expo-router";

/** Sekali buka paling banyak sekian kartu, sisanya menunggu putaran berikutnya. */
const ROUND = 20;

export function Deck() {
  const { t } = useSay();
  const all = useAtom(cardsAtom);
  const [ids, setIds] = useState(() => dueCards(all).slice(0, ROUND).map((c) => c.id));
  const [at, setAt] = useState(0);
  const [back, setBack] = useState(false);
  const x = useRef(new Animated.Value(0)).current;
  const sound = useSound();
  const { k, height } = useScale();
  const total = Object.keys(all).length;
  const card = all[ids[at]];
  const live = useRef({ card, flip: () => {}, grade: (_: boolean) => {} });
  const grade = (known: boolean) => {
    if (!card) return;
    answer(card.id, known);
    // Yang belum ingat muncul lagi di akhir putaran ini
    if (!known) setIds((l) => [...l, card.id]);
    setBack(false);
    x.setValue(0);
    setAt((n) => n + 1);
  };
  live.current = { card, flip: () => setBack((b) => !b), grade };
  const fly = (known: boolean) => Animated.timing(x, { toValue: known ? 480 : -480, duration: 160, useNativeDriver: true }).start(() => live.current.grade(known));
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6,
        onPanResponderMove: (_, g) => x.setValue(g.dx),
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > 90) return Animated.timing(x, { toValue: g.dx > 0 ? 480 : -480, duration: 140, useNativeDriver: true }).start(() => live.current.grade(g.dx > 0));
          if (Math.abs(g.dx) < 6 && Math.abs(g.dy) < 6) live.current.flip();
          Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
        },
        onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [x],
  );
  const again = (cards: string[]) => {
    setIds(cards);
    setAt(0);
    setBack(false);
  };
  if (!card) {
    const due = dueCards(all);
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 18 }}>
        <T jp size={64} color={C.yellow} style={{ textAlign: "center" }}>{total ? "済" : "語"}</T>
        <T jp size={24} color={C.white} style={{ textAlign: "center" }}>{total ? t("Semua kartu hari ini selesai.", "All cards are done for today.", "今日のカードは終わりました。") : t("Belum ada kartu.", "No cards yet.", "カードはまだありません。")}</T>
        <T size={17} color={C.white} style={{ textAlign: "center" }}>{total ? t(`Ada ${total} kartu di ponselmu. Kartunya muncul lagi saat waktunya diulang.`, `You have ${total} cards on this phone. They come back when it's time.`, `カードは全部で${total}枚です。復習の日にまた出ます。`) : t("Kartu terisi sendiri dari kata di pelajaran yang kamu selesaikan.", "Cards fill up from the lessons you finish.", "授業を終えると、ことばがカードになります。")}</T>
        {due.length > 0 && <Button testID="more-cards" tone="yellow" label={t(`Lanjut ${Math.min(due.length, ROUND)} kartu`, `Continue with ${Math.min(due.length, ROUND)}`, `あと${Math.min(due.length, ROUND)}枚`)} onPress={() => again(due.slice(0, ROUND).map((c) => c.id))} />}
        {total > 0 && !due.length && <Button testID="all-cards" tone="white" label={t("Ulangi semuanya sekarang", "Review everything now", "今すぐ全部復習する")} onPress={() => again(Object.keys(all).slice(0, ROUND))} />}
        {!total && <Button tone="yellow" label={t("Masuk kelas", "Go to class", "授業に入る")} onPress={() => router.navigate("/")} />}
      </View>
    );
  }
  const tone = (i: number) => DECK[(at + i) % DECK.length];
  const h = Math.min(470 * k, height * 0.5);
  const len = [...card.ja].length;
  const size = len <= 2 ? 104 : len <= 4 ? 76 : len <= 7 ? 46 : 28;
  return (
    <View style={{ flex: 1 }}>
      <View style={s.info}>
        <T size={15} color={C.white} numberOfLines={1} style={{ flex: 1 }}>{t(`Dari ${card.from}`, `From ${card.from}`, card.from)}</T>
        <Icon name="save" size={18} color={C.white} />
        <T size={15} color={C.white}>{t("Siap tanpa internet", "Works offline", "オフラインで使えます")}</T>
      </View>
      <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 36 }}>
        <View style={{ height: h }}>
          {[2, 1].map((i) => at + i < ids.length && <View key={i} style={[s.under, { backgroundColor: tone(i), height: h - 30, top: i === 2 ? 34 : 18, transform: [{ rotate: i === 2 ? "4deg" : "-3.5deg" }] }]} />)}
          <Animated.View {...pan.panHandlers} testID="card" accessible accessibilityRole="button" accessibilityLabel={back ? `${card.mean}, ${card.ja}, ${card.read}` : card.ja} accessibilityHint={t("Sentuh dua kali untuk membalik kartu", "Double tap to flip", "ダブルタップで裏返す")} accessibilityActions={[{ name: "activate" }]} onAccessibilityAction={() => setBack((b) => !b)} style={[s.card, { height: h, backgroundColor: tone(0), transform: [{ translateX: x }, { rotate: x.interpolate({ inputRange: [-480, 480], outputRange: ["-22deg", "22deg"] }) }] }]}>
            <T jp size={220} color="#ffffff59" style={s.ghost} allowFontScaling={false}>{[...card.ja][0]}</T>
            {back ? (
              <>
                <T jp size={[...card.mean].length > 14 ? 28 : 44} style={{ textAlign: "center" }}>{card.mean}</T>
                <T jp size={30} style={{ textAlign: "center" }}>{card.ja}</T>
                {card.read !== card.ja && <T size={19} style={{ textAlign: "center" }}>{card.read}</T>}
              </>
            ) : (
              <T jp size={size} style={{ textAlign: "center" }}>{card.ja}</T>
            )}
            <T size={15} style={s.hint}>{back ? t("Sentuh untuk melihat katanya", "Tap to see the word", "タップでことばへ") : t("Sentuh untuk melihat artinya", "Tap to see the meaning", "タップで意味を見る")}</T>
          </Animated.View>
          {isJa(card.ja) && (
            <View style={{ position: "absolute", right: 12, bottom: 12 }}>
              <Round icon={sound.now === card.id ? "stop" : "sound"} label={t("Dengarkan", "Listen", "聞く")} color={C.white} bg={C.indigo} onPress={() => sound.toggle(card.id, [(card.clip && kanaClip(card.clip)) || ttsClip(card.id.startsWith("kanji:") ? card.read.split("、")[0].replace(/[.\-]/g, "") || card.ja : isJa(card.read) && !card.id.startsWith("grammar:") ? card.read : card.ja)])} />
            </View>
          )}
        </View>
      </View>
      {sound.failed && <View style={{ paddingHorizontal: 20 }}><Notice>{t("Suaranya perlu internet saat pertama kali diputar.", "This audio needs internet the first time.", "初めて聞くときは通信が必要です。")}</Notice></View>}
      <View style={s.buttons}>
        <Button testID="forgot" style={{ flex: 1 }} tone="white" label={t("Belum ingat", "Not yet", "まだ")} onPress={() => fly(false)} />
        <Button testID="known" style={{ flex: 1 }} tone="yellow" label={t("Sudah ingat", "Got it", "覚えた")} onPress={() => fly(true)} />
      </View>
      <T size={15} color={C.white} style={{ textAlign: "center", paddingBottom: 14 }}>{t(`Kartu ${at + 1} dari ${ids.length}. Geser juga bisa.`, `Card ${at + 1} of ${ids.length}. Swiping works too.`, `${ids.length}枚中${at + 1}枚目。スワイプもできます。`)}</T>
    </View>
  );
}
export const Segment = ({ mode, set, dark }: { mode: "kartu" | "tulis"; set: (m: "kartu" | "tulis") => void; dark: boolean }) => {
  const { t } = useSay();
  return (
    <View accessibilityRole="tablist" style={[s.segment, { backgroundColor: dark ? "#ffffff24" : "#ffffffa6" }]}>
      {(["kartu", "tulis"] as const).map((m) => {
        const on = m === mode;
        return (
          <Tap key={m} testID={`mode-${m}`} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => set(m)} style={[s.seg, on && { backgroundColor: dark ? C.yellow : C.indigo }]}>
            <T bold color={on ? (dark ? C.ink : C.white) : dark ? C.white : C.ink}>{m === "kartu" ? t("Kartu", "Cards", "カード") : t("Tulis", "Write", "書く")}</T>
          </Tap>
        );
      })}
    </View>
  );
};
const s = StyleSheet.create({
  info: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 24, paddingTop: 16 },
  under: { position: "absolute", left: 10, right: 10, borderRadius: 28 },
  card: { position: "absolute", left: 0, right: 0, top: 0, borderRadius: 28, overflow: "hidden", alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  ghost: { position: "absolute", right: -30, top: -50 },
  hint: { position: "absolute", left: 70, right: 70, bottom: 22, textAlign: "center" },
  buttons: { flexDirection: "row", gap: 12, paddingHorizontal: 20, paddingVertical: 12 },
  segment: { flexDirection: "row", height: 52, marginHorizontal: 20, borderRadius: 16, padding: 4 },
  seg: { flex: 1, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
