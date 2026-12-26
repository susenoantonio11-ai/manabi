/** Penjelasan lengkap sebuah bacaan, ditulis AI sekali lalu dipakai semua siswa. */
import { ActivityIndicator, View } from "react-native";
import { ApiError, reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { useSay } from "@/lib/i18n";
import { meanAtom, meanLang } from "@/lib/langs";
import { useExplained } from "@/lib/texts";
import { Card, Label } from "./kit";
import { Button, Notice, T } from "./parts";
import { C } from "./theme";

export function Explained({ id, body, on = true }: { id: string; body: string; on?: boolean }) {
  const { t } = useSay();
  const lang = meanLang(useAtom(meanAtom));
  const x = useExplained(id, body, lang, on);
  if (!on) return null;
  if (x.error)
    return (
      <>
        <Notice>{x.error instanceof ApiError && x.error.status === 503 ? t("Penjelasan AI belum aktif. Coba lagi nanti.", "AI explanations are off for now. Try again later.", "AIの解説は、今は使えません。") : reason(x.error, t)}</Notice>
        <Button tone="line" label={t("Coba lagi", "Try again", "もう一度")} onPress={x.retry} />
      </>
    );
  if (!x.data) return <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}><ActivityIndicator color={C.indigo} /><T>{t("Menulis penjelasan…", "Writing the explanation…", "解説を書いています…")}</T></View>;
  const e = x.data;
  const pad = { padding: 16, gap: 10 } as const;
  return (
    <>
      <Card style={pad}>
        <T testID="explained" jp size={17}>{t("Ringkasan", "Summary", "まとめ")}</T><T>{e.summary}</T>
        {e.question_type ? <><T bold>{t("Jenis soal yang mirip", "Similar question type", "似ている問題の種類")}</T><T>{e.question_type}</T></> : null}
      </Card>
      {e.grammar.length > 0 && <><Label>{t("Tata bahasa di bacaan ini", "Grammar in this text", "この文章の文法")}</Label><Card style={{ ...pad, gap: 16 }}>{e.grammar.map((g, i) => <View key={i} style={{ gap: 3 }}><T jp size={18}>{g.pattern}</T><T bold>{g.meaning}</T><T jp size={15.5}>{g.in_text}</T><T>{g.explanation}</T></View>)}</Card></>}
      {e.vocabulary.length > 0 && <><Label>{t("Kosakata kunci", "Key vocabulary", "大切なことば")}</Label><Card style={pad}>{e.vocabulary.map((v, i) => <View key={i} style={{ flexDirection: "row", gap: 12 }}><View style={{ flex: 1 }}><T jp size={17}>{v.word}</T><T size={14}>{v.reading}</T></View><T style={{ flex: 1.2 }}>{v.meaning}</T></View>)}</Card></>}
      {e.tips.length > 0 && <><Label>{t("Tips menjawab", "Tips for answering", "答えるコツ")}</Label><Card style={pad}>{e.tips.map((v, i) => <View key={i} style={{ flexDirection: "row", gap: 10 }}><T bold>{String(i + 1)}</T><T style={{ flex: 1 }}>{v}</T></View>)}{e.strategy ? <T>{e.strategy}</T> : null}</Card></>}
      <T size={14}>{t("Penjelasan ditulis AI dan bisa keliru.", "Written by AI and may contain mistakes.", "AIが書いた解説です。間違いがあるかもしれません。")}</T>
    </>
  );
}
