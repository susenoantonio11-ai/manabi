/** Kenapa jawabannya salah, hanya dari penjelasan yang tersimpan. Belum ada = ditulis jujur. */
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { useSay } from "@/lib/i18n";
import { lineData } from "@/lesson/lines";
import { Button, T, Tap } from "@/ui/parts";
import { fill, keyOf, picked, placeIn, reasonsOf, textOf, type Item } from "./model";

export function Reasons({ item, own = true }: { item: Item; /** Pilihan siswa ikut ditulis. */ own?: boolean }) {
  const { lang } = useSay();
  const R = textOf(lang).room;
  const [open, setOpen] = useState(false);
  const { list, more, written } = reasonsOf(item, lang);
  const key = keyOf(item);
  const mine = placeIn(item, picked(item));
  return (
    <View style={{ gap: 6 }}>
      {own && !item.answer?.is_correct && <T size={15}>{mine ? fill(R.picked, { x: mine }) : R.skipped}</T>}
      {key && <T bold>{`${R.key}: ${placeIn(item, key.id)}${key.text_ja.trim() === String(key.position) ? "" : `. ${key.text_ja}`}`}</T>}
      {list.map((x) => <T key={x}>{x}</T>)}
      {!written && <T>{R.noWhy}</T>}
      {item.answer_origin === "ai_suggested" && <T size={14}>{R.aiKey}</T>}
      {more.length > 0 && (open ? more.map((x) => <T key={x}>{x}</T>) : <Tap testID="deeper" onPress={() => setOpen(true)} style={{ minHeight: 40, justifyContent: "center" }}><T bold size={15} style={{ textDecorationLine: "underline" }}>{R.deeper}</T></Tap>)}
    </View>
  );
}
/** Pelajaran untuk soal ini. Kembali dari sana selalu pulang ke soal yang sama. */
export async function openLesson(item: Item) {
  if (item.grammar_id) return router.push({ pathname: "/kelas/[line]/[id]", params: { line: "grammar", id: item.grammar_id } });
  const line = ({ kanji: "kanji", vocabulary: "vocabulary", grammar: "grammar", reading: "reading", listening: "choukai" } as const)[item.category];
  const char = item.category === "kanji" ? [...(item.target_text ?? "")].find((c) => /[一-龯]/.test(c)) : undefined;
  if (char) {
    const { modules = [] } = await lineData("kanji").catch((): Awaited<ReturnType<typeof lineData>> => ({}));
    for (const m of modules) {
      const i = [...m.chars].indexOf(char);
      if (i >= 0) return router.push({ pathname: "/kelas/[line]/[id]", params: { line: "kanji", id: `${m.number}.${Math.floor(i / 10) + 1}` } });
    }
  }
  router.push({ pathname: "/depan/[line]", params: { line } });
}
export const LessonButton = ({ item }: { item: Item }) => {
  const { lang } = useSay();
  return <Button testID="open-lesson" tone="line" label={textOf(lang).room.openLesson} onPress={() => void openLesson(item)} />;
};
