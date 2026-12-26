import { useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, useWindowDimensions, View } from "react-native";
import { isLine, LINE, lineAtom, minutesAtom, useLine, type LineId } from "@/lesson/lines";
import { SIZE } from "@/lesson/model";
import { reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { go } from "@/lib/go";
import { useSay } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { Card, Chips, Label, Sign } from "@/ui/kit";
import { Page } from "@/ui/page";
import { Button, T } from "@/ui/parts";
import { C } from "@/ui/theme";

/** Halaman depan kelas: papan pembuka, waktu belajar, rencananya, lalu masuk. */
export default function Front() {
  const { t } = useSay();
  const { width } = useWindowDimensions();
  const p = useLocalSearchParams<{ line: string }>();
  const line: LineId = isLine(p.line) ? p.line : "intro";
  useEffect(() => lineAtom.set(line), [line]);
  const minutes = useAtom(minutesAtom);
  const { user, student } = useSession();
  const { stops, at, error, retry } = useLine(line);
  const stop = stops?.[at];
  const name = (student?.full_name || user?.display_name || "").split(" ")[0];
  const { quiz, scene } = SIZE[minutes];
  const plan = [
    t("Baca tujuannya di papan", "Read the goal on the board", "めあてを読む"),
    line === "choukai" ? t("Dengarkan percakapannya", "Listen to the conversation", "会話を聞く") : t("Pelajari bentuknya", "Learn the form", "形を学ぶ"),
    t(`Dengarkan sampai ${scene} kalimat`, `Listen to up to ${scene} sentences`, `文を${scene}つまで聞く`),
    t(`Coba sendiri, sampai ${quiz} soal`, `Try it yourself, up to ${quiz} questions`, `問題を${quiz}問まで解く`),
    t("Rangkum dan simpan kartunya", "Sum up and keep the cards", "まとめとカード"),
  ];
  return (
    <Page title={LINE[line].name} about={stop?.sub} foot={error && !stops ? <Button label={t("Coba lagi", "Try again", "もう一度")} onPress={retry} /> : <Button testID="start" icon="next" disabled={!stop} label={t(`Mulai ${minutes} menit`, `Start ${minutes} minutes`, `${minutes}分で始める`)} onPress={() => stop && go(`/kelas/${line}/${stop.id}`)} />}>
      <Sign style={{ minHeight: 160, flexDirection: "row", gap: 14 }}>
        <View style={{ flex: 1, justifyContent: "center", gap: 6 }}>
          <T size={15}>{t("Pelajaran hari ini", "Today's lesson", "今日の授業")}</T>
          {stop ? <T testID="front-title" jp size={Math.max(28, Math.min(48, Math.floor((width - 150) / [...stop.title].length)))} numberOfLines={2} adjustsFontSizeToFit>{stop.title}</T> : error ? <T>{reason(error, t)}</T> : <ActivityIndicator color={C.white} />}
          {stops && <T size={15}>{t(`${stops.filter((x) => x.done).length} dari ${stops.length} pelajaran selesai`, `${stops.filter((x) => x.done).length} of ${stops.length} lessons done`, `${stops.length}回中${stops.filter((x) => x.done).length}回終わりました`)}</T>}
        </View>
        {!!name && (
          <View accessible accessibilityLabel={t(`Piket hari ini ${name}`, `On duty today: ${name}`, `日直 ${name}`)} style={{ borderLeftWidth: 1, borderColor: "#ffffff66", paddingLeft: 14, alignItems: "center", justifyContent: "center", gap: 6, maxWidth: 90 }}>
            <T jp size={20} style={{ lineHeight: 26 }}>{"日\n直"}</T>
            <T bold size={14} numberOfLines={2} style={{ textAlign: "center" }}>{name}</T>
          </View>
        )}
      </Sign>
      <Label>{t("Punya berapa menit?", "How many minutes do you have?", "何分ありますか")}</Label>
      <Chips testID="min" list={([10, 25, 45] as const).map((m) => ({ id: m, label: t(`${m} menit`, `${m} minutes`, `${m}分`) }))} value={minutes} set={(m) => minutesAtom.set(m)} />
      <Card>
        {plan.map((x, i) => (
          <View key={x} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 50, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderColor: C.soft }}>
            <View style={{ width: 27, height: 27, borderRadius: 14, borderWidth: 2, borderColor: C.indigo, alignItems: "center", justifyContent: "center" }}><T bold size={13.5} style={{ lineHeight: 18 }} maxFontSizeMultiplier={1}>{String(i + 1)}</T></View>
            <T style={{ flex: 1 }}>{x}</T>
          </View>
        ))}
      </Card>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button testID="to-roadmap" tone="line" style={{ flex: 1 }} label="Roadmap Kelas" onPress={() => go(`/roadmap/${line}`)} />
        <Button testID="to-notes" tone="line" style={{ flex: 1 }} label={t("Buku catatan", "Notebook", "ノート")} onPress={() => go(`/buku/${line}`)} />
      </View>
      {line !== "intro" && <T size={14}>{t("Level adalah perkiraan.", "Levels are estimates.", "レベルは目安です。")}</T>}
    </Page>
  );
}
