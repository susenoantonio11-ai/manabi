/** Tab Catatan: halaman buku catatan yang sama dengan di web. */
import { useEffect, useState } from "react";
import { ScrollView, TextInput, View } from "react-native";
import type { LineId } from "@/lesson/lines";
import type { Lesson } from "@/lesson/model";
import { load } from "@/lib/api";
import { useSay } from "@/lib/i18n";
import { queue } from "@/lib/outbox";
import { Card, kit, Label, Sign } from "@/ui/kit";
import { Foot } from "@/ui/page";
import { Button, T } from "@/ui/parts";
import { F } from "@/ui/theme";
import { keyOf } from "./target";

type Page = { sentence?: string; free?: string; wrong?: { q: string; a: string }[] };
export function Note({ line, id, lesson }: { line: LineId; id: string; lesson: Lesson }) {
  const { t } = useSay();
  const key = keyOf(line, id);
  const [sentence, setSentence] = useState("");
  const [free, setFree] = useState("");
  const [wrong, setWrong] = useState<{ q: string; a: string }[]>([]);
  const [saved, setSaved] = useState(true);
  const [kept, setKept] = useState(false);
  useEffect(() => {
    let alive = true;
    load<{ page: Page } | null>(`/study/notes/one?key=${encodeURIComponent(key)}`)
      .then((n) => {
        if (!alive || !n) return;
        setSentence((x) => x || n.page.sentence || "");
        setFree((x) => x || n.page.free || "");
        setWrong(n.page.wrong ?? []);
      })
      .catch(() => undefined); // belum ada catatan yang tersimpan di ponsel ini
    return () => {
      alive = false;
    };
  }, [key]);
  const change = (set: (x: string) => void) => (x: string) => {
    set(x);
    setSaved(false);
  };
  const save = () => {
    queue({ kind: "note", course: line, key, title: lesson.title, href: lesson.href, page: { ...lesson.note }, steps: [], own: { sentence: sentence.trim(), free: free.trim() }, open: true });
    setSaved(true);
    setKept(true);
  };
  const area = [kit.field, { fontFamily: F.r, minHeight: 92, paddingVertical: 12, textAlignVertical: "top" as const }];
  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 90 }} keyboardShouldPersistTaps="handled">
        <Sign style={{ gap: 4 }}><T size={15}>{lesson.title}</T><T jp size={22} numberOfLines={4}>{lesson.note.form || lesson.goal.big}</T></Sign>
        <Label>{t("Kalimat yang kubuat", "My sentence", "自分で作った文")}</Label>
        <TextInput testID="note-sentence" accessibilityLabel={t("Kalimat yang kubuat", "My sentence", "自分で作った文")} value={sentence} onChangeText={change(setSentence)} multiline maxLength={400} style={area} />
        <Label>{t("Catatanku", "My notes", "メモ")}</Label>
        <TextInput testID="note-free" accessibilityLabel={t("Catatanku", "My notes", "メモ")} value={free} onChangeText={change(setFree)} multiline maxLength={2000} style={[area, { minHeight: 130 }]} />
        {wrong.length > 0 && <><Label>{t("Yang tadi salah", "What you got wrong", "間違えた問題")}</Label><Card>{wrong.map((w, i) => <View key={i} style={{ padding: 14, borderTopWidth: i ? 1 : 0, borderColor: "#e8eaf1" }}><T>{w.q}</T><T bold>{w.a}</T></View>)}</Card></>}
        <T size={14}>{t("Catatan ini juga muncul di buku catatanmu di web.", "This note also shows in your notebook on the web.", "このノートはウェブでも見られます。")}</T>
      </ScrollView>
      <Foot><Button testID="note-save" disabled={saved} label={saved && kept ? t("Tersimpan", "Saved", "保存しました") : t("Simpan catatan", "Save note", "ノートを保存")} onPress={save} /></Foot>
    </>
  );
}
