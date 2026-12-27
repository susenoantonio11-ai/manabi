import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { isLine, LINE, useLine, type LineId } from "@/lesson/lines";
import { reason, useLoad } from "@/lib/api";
import { go } from "@/lib/go";
import { useSay } from "@/lib/i18n";
import { day } from "@/lib/notices";
import { Card, Row } from "@/ui/kit";
import { Page } from "@/ui/page";
import { Button, Notice, T } from "@/ui/parts";
import { C } from "@/ui/theme";

type Note = { lesson_key: string; title: string; finished_at: string | null; updated_at?: string };
/** Buku catatan satu kelas: halaman yang sama dengan buku catatan di web. */
export default function Notebook() {
  const { lang, t } = useSay();
  const p = useLocalSearchParams<{ line: string }>();
  const line: LineId = isLine(p.line) ? p.line : "intro";
  const { data, error, reload } = useLoad<Note[]>(`/study/notes?course=${line}&limit=100`);
  const { stops } = useLine(line);
  return (
    <Page title={t("Buku catatan", "Notebook", "ノート")} about={LINE[line].name}>
      {!data && (error ? <><Notice>{reason(error, t)}</Notice><Button tone="indigo" label={t("Coba lagi", "Try again", "もう一度")} onPress={reload} /></> : <ActivityIndicator size="large" color={C.indigo} />)}
      {data && !data.length && <T>{t("Belum ada catatan. Halamannya terisi setelah satu pelajaran selesai atau saat kamu menulis di tab Catatan.", "No notes yet. A page fills in when you finish a lesson or write in the Notes tab.", "ノートはまだありません。授業を終えるか、ノートタブに書くと増えます。")}</T>}
      {!!data?.length && (
        <Card>
          {data.map((n, i) => {
            const stop = stops?.find((x) => x.key === n.lesson_key);
            return <Row key={n.lesson_key} first={!i} title={n.title} sub={n.finished_at ? t(`Selesai ${day(n.finished_at, lang)}`, `Finished ${day(n.finished_at, lang)}`, `${day(n.finished_at, lang)}に終わりました`) : t("Belum selesai", "Not finished", "途中です")} onPress={stop && (() => go(`/kelas/${line}/${stop.id}?tab=note`))} end={stop ? undefined : <View />} />;
          })}
        </Card>
      )}
    </Page>
  );
}
