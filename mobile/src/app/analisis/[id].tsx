import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { fill, lessonsOf, meaning, textOf, type Session } from "@/exam/model";
import { headline, partRows } from "@/exam/result";
import { useResult } from "@/exam/room";
import { openLesson } from "@/exam/reasons";
import { api, reason } from "@/lib/api";
import { useSay } from "@/lib/i18n";
import { Bar, Card, Label, Row } from "@/ui/kit";
import { Page } from "@/ui/page";
import { Button, Notice, T } from "@/ui/parts";
import { C } from "@/ui/theme";

export default function Analysis() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { lang, t } = useSay();
  const { s, error, set, retry } = useResult(id);
  const R = textOf(lang).room;
  const title = t("Analisis Hasil Ujian", "Exam result analysis", "結果の分析");
  if (!s) return <Page title={title}>{error ? <><Notice>{reason(error, t)}</Notice><Button tone="line" label={t("Coba lagi", "Try again", "もう一度")} onPress={retry} /></> : <ActivityIndicator color={C.indigo} />}</Page>;
  const parts = partRows(s);
  const lessons = lessonsOf(s.items).slice(0, 5);
  const e = s.estimated_result;
  return (
    <Page title={title} about={headline(s, lang, t).title}>
      <Label>{t("Benar per bagian", "Right answers by part", "部ごとの正解")}</Label>
      <Card style={{ padding: 16, gap: 14 }}>
        {parts.map((p, i) => (
          <View key={i} style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}><T jp size={16} style={{ flex: 1 }}>{p.ja || t("Semua soal", "All questions", "全部の問題")}</T><T bold>{fill(R.count, { a: p.right, b: p.total })}</T></View>
            <Bar value={p.right / p.total} />
          </View>
        ))}
        {e?.version === 2 && e.sections.map((x) => x.tested !== false && x.scaled_estimate !== null && <T key={x.section} size={14}>{`${x.section}: ${t("perkiraan", "estimate", "推定")} ${x.scaled_estimate} / ${x.max ?? e.max_per_section}`}</T>)}
      </Card>
      <Label>{R.partTime}</Label>
      <Card>
        {parts.map((p, i) => <Row key={i} first={!i} title={p.ja || t("Semua soal", "All questions", "全部の問題")} end={<T bold size={15}>{p.used === null ? R.noTime : p.limit ? fill(R.usedOf, { a: p.used, b: p.limit }) : fill(textOf(lang).setup.minutes, { n: p.used })}</T>} />)}
      </Card>
      <Written s={s} set={set} />
      <Label>{R.lessons}</Label>
      {lessons.length ? <Card>{lessons.map(([name, list], i) => <Row key={name} first={!i} title={name} sub={[meaning(name.split("　").at(-1)!, lang), t(`${list.length} jawaban salah`, `${list.length} wrong`, `${list.length}問まちがい`)].filter(Boolean).join(", ")} onPress={() => void openLesson(list[0])} />)}</Card> : <T>{R.noLessons}</T>}
    </Page>
  );
}
/** Tulisan analisis dibuat server sekali untuk setiap simulasi. */
function Written({ s, set }: { s: Session; set: (r: Session) => void }) {
  const { lang, t } = useSay();
  const a = s.analysis ?? s.estimated_result?.ai;
  const [error, setError] = useState<unknown>(null);
  const asked = useRef(false);
  const want = !a && (!!s.timer || s.source === "jft") && s.config.ai_analysis !== false;
  useEffect(() => {
    if (!want || asked.current) return;
    asked.current = true;
    api<Session>(`/practice/sessions/${s.id}/analysis`, { method: "POST", body: { lang } }).then(set).catch(setError);
  }, [want, s.id, lang, set]);
  if (!a) return want ? (error ? <T size={15}>{t("Tulisan analisisnya belum bisa dibuat. Angka di atas tetap dari jawabanmu.", "The written analysis isn't available yet. The numbers above are from your answers.", "分析の文章はまだ作れません。上の数字はあなたの答えから出しています。")}</T> : <ActivityIndicator color={C.indigo} />) : null;
  return (
    <>
      <Card style={{ padding: 16, gap: 8 }}>
        <T>{a.summary}</T>
        {a.strengths.length > 0 && <T bold>{t("Sudah kuat", "Strong", "できていること")}</T>}
        {a.strengths.map((x) => <T key={x}>{x}</T>)}
        {a.weaknesses.length > 0 && <T bold>{t("Perlu dilatih", "To practise", "練習が必要なこと")}</T>}
        {a.weaknesses.map((x) => <T key={x}>{x}</T>)}
      </Card>
      {a.recommendations.length > 0 && <><Label>{t("Langkah belajarmu", "Your next steps", "次の学習")}</Label><Card>{a.recommendations.map((r, i) => <Row key={r.title} first={!i} title={r.title} sub={r.detail} />)}</Card></>}
    </>
  );
}
