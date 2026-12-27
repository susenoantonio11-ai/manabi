import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { reason, useLoad } from "@/lib/api";
import { brief, type Word } from "@/lib/cards";
import { ttsClip } from "@/lib/clips";
import { useSay } from "@/lib/i18n";
import { useSound } from "@/lib/sound";
import { Card, Chips, Row } from "@/ui/kit";
import { Page } from "@/ui/page";
import { Button, Icon, Notice, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

type Kanji = { character: string; meaning_id: string | null; meanings_en: string[]; onyomi: string[]; kunyomi: string[] };
export default function Favorites() {
  const { lang, t } = useSay();
  const [kind, setKind] = useState<"kanji" | "kotoba">("kotoba");
  const sound = useSound();
  const words = useLoad<{ items: Word[] }>(kind === "kotoba" ? "/vocab/my?bookmarked=true&limit=200" : null);
  const kanji = useLoad<{ items: Kanji[] }>(kind === "kanji" ? "/kanji-library/kanji?level=-1&bookmarked=true&page_size=240" : null);
  const st = kind === "kanji" ? kanji : words;
  const rows = kind === "kanji"
    ? kanji.data?.items.map((k) => ({ ja: k.character, read: [...k.kunyomi.slice(0, 1), ...k.onyomi.slice(0, 1)].join("、"), mean: (lang === "id" && k.meaning_id) || brief(k.meanings_en), say: k.kunyomi[0]?.replace(/[.\-]/g, "") || k.onyomi[0] || k.character }))
    : words.data?.items.map((w) => ({ ja: w.term, read: w.reading, mean: (lang === "id" && w.meaning_id) || brief(w.meanings_en) || w.meaning_id || "", say: w.reading || w.term }));
  return (
    <Page title={t("Favorit", "Favorites", "お気に入り")} about={t("Yang kamu simpan saat belajar", "What you saved while studying", "学習中に保存したもの")} foot={!!rows?.length && <Button testID="fav-cards" icon="next" label={t("Jadikan Flash Card", "Study as Flash Card", "フラッシュカードにする")} onPress={() => router.push({ pathname: "/kartu", params: { jenis: kind, dari: "favorit" } })} />}>
      <Chips testID="fav" list={[{ id: "kanji" as const, label: "Kanji" }, { id: "kotoba" as const, label: "Kotoba" }]} value={kind} set={setKind} />
      {!rows && (st.error ? <Notice>{reason(st.error, t)}</Notice> : <ActivityIndicator size="large" color={C.indigo} />)}
      {rows && !rows.length && <T>{t("Belum ada. Tekan tanda bintang di Flash Card atau Simpan ke Favorit di Kamus kelas.", "Nothing yet. Tap the star on a Flash Card or save from the class dictionary.", "まだありません。フラッシュカードの星か、授業の辞書から保存できます。")}</T>}
      {!!rows?.length && <Card>{rows.map((r, i) => <Row key={r.ja + i} first={!i} title={r.ja} sub={[r.read !== r.ja && r.read, r.mean].filter(Boolean).join(", ")} end={<Tap accessibilityLabel={t(`Dengarkan ${r.ja}`, `Listen to ${r.ja}`, `「${r.ja}」を聞く`)} onPress={() => sound.toggle(`fav${i}`, [ttsClip(r.say)])} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon name={sound.now === `fav${i}` ? "stop" : "sound"} size={21} /></Tap>} />)}</Card>}
      <View><T size={14}>{t("Pola kalimat dan kalimat favorit masih terbuka di web.", "Favorite patterns and sentences still open on the web.", "文型と文のお気に入りはウェブで見られます。")}</T></View>
    </Page>
  );
}
