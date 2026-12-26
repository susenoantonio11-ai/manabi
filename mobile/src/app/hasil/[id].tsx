import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, type ScrollViewInstance, View } from "react-native";
import { fill, isWrong, lessonsOf, meaning, papersOf, picked, rulesIn, textOf, type Item, type Session } from "@/exam/model";
import { fixedAtom } from "@/exam/notes";
import { Ja, Options, Passage, Player, Prompt, stemTokens } from "@/exam/question";
import { openLesson, Reasons } from "@/exam/reasons";
import { headline } from "@/exam/result";
import { useResult } from "@/exam/room";
import { retry } from "@/exam/run";
import { Sheet } from "@/exam/sheet";
import { reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { useSay } from "@/lib/i18n";
import { Card, Label, Row } from "@/ui/kit";
import { Foot, Page } from "@/ui/page";
import { Button, Notice, Sources, T } from "@/ui/parts";
import { C } from "@/ui/theme";

/** Hasil ujian: lembar yang sama dengan kunci yang terbuka, lalu alasan untuk nomor yang ditekan. */
export default function Result() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { lang, t } = useSay();
  const { s, error, retry: again } = useResult(id);
  const title = textOf(lang).room.simResult;
  if (!s) return <Page title={t("Hasil ujian", "Exam result", "試験の結果")}>{error ? <><Notice>{reason(error, t)}</Notice><Button tone="line" label={t("Coba lagi", "Try again", "もう一度")} onPress={again} /></> : <ActivityIndicator color={C.indigo} />}</Page>;
  return <Done s={s} title={s.timer ? title : t("Hasil ujian", "Exam result", "試験の結果")} />;
}
function Done({ s, title }: { s: Session; title: string }) {
  const { lang, t } = useSay();
  const { room: R, setup: S } = textOf(lang);
  const fixed = useAtom(fixedAtom)[s.id] ?? [];
  const wrong = useMemo(() => s.items.filter(isWrong), [s]);
  const papers = useMemo(() => papersOf(s, s.items), [s]);
  const tags = useMemo(() => new Map(papers.flatMap((p) => p.blocks.flatMap((b) => b.rows.map((r) => [r.item.question_id, r.tag] as const)))), [papers]);
  const [at, setAt] = useState<string | null>(wrong[0]?.question_id ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const y = useRef(0);
  const item = s.items.find((i) => i.question_id === at);
  const h = headline(s, lang, t);
  const aids = rulesIn(s)?.aids ?? [];
  const quiz = s.mode === "random" && fixed.length > 0;
  const open = (i: Item) => {
    setAt(i.question_id);
    requestAnimationFrame(() => scroll.current?.scrollTo({ y: Math.max(0, y.current - 12), animated: true }));
  };
  const redo = async () => {
    setBusy(true);
    setError(null);
    await retry(wrong.map((i) => i.question_id)).catch(setError);
    setBusy(false);
  };
  const lessons = lessonsOf(s.items).slice(0, 5);
  return (
    <Page title={title} about={[s.level && s.source !== "jft" ? `N${s.level}` : "", t("Latihan, bukan ujian resmi", "Practice, not the official exam", "公式の試験ではありません")].filter(Boolean).join(", ")} still lift={wrong.length ? 88 : 12}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 20, paddingTop: 6, paddingBottom: 90, gap: 14 }}>
        <View style={{ gap: 4 }}>
          <T testID="result-score" jp size={26}>{h.title}</T>
          <T>{h.sub}</T>
          {quiz && <T>{fill(R.quizFirst, { a: s.items.length - wrong.length, b: wrong.filter((i) => fixed.includes(i.question_id)).length })}</T>}
          {aids.length > 0 && <T size={14}>{fill(S.aidedNote, { x: aids.map((a) => S.aid[a]).join(", ") })}</T>}
        </View>
        <Sheet papers={papers} now={at ?? undefined} open={open} stamp={h.pass} tone={(i) => (isWrong(i) ? (fixed.includes(i.question_id) || i.recovered ? "green" : "yellow") : undefined)} />
        <T size={14.5}>{wrong.length ? t("Tekan nomornya untuk membuka alasannya.", "Tap a number to see why.", "番号を押すと理由が見られます。") : R.allRight}</T>
        <View onLayout={(e) => (y.current = e.nativeEvent.layout.y)}>
          {item && (
            <Card style={{ backgroundColor: isWrong(item) ? C.now : C.white, borderColor: isWrong(item) ? "#e9cf85" : C.soft, padding: 16, gap: 10 }}>
              <T testID="reason" jp size={20}>{t(`Nomor ${tags.get(item.question_id)}`, `Number ${tags.get(item.question_id)}`, `${tags.get(item.question_id)}番`)}</T>
              <Prompt item={item} size={20} />
              {item.category === "listening" && <Player item={item} />}
              {item.stem_ja.trim() ? <Ja text={item.stem_ja} tokens={stemTokens(item)} size={20} target={item.target_text} /> : null}
              <Reasons item={item} />
              <Detail key={item.question_id} item={item} />
              <Button testID="open-lesson" tone="line" label={R.openLesson} onPress={() => void openLesson(item)} />
            </Card>
          )}
        </View>
        <Card>
          <Row first testID="to-analysis" sign="析" color={C.sky} title={t("Analisis Hasil Ujian", "Exam result analysis", "結果の分析")} sub={t("Benar dan waktu per bagian", "Right answers and time by part", "部ごとの正解と時間")} onPress={() => router.push({ pathname: "/analisis/[id]", params: { id: s.id } })} />
        </Card>
        {lessons.length > 0 && <><Label>{R.lessons}</Label><Card>{lessons.map(([name, list], i) => <Row key={name} first={!i} title={name} sub={[meaning(name.split("　").at(-1)!, lang), t(`${list.length} jawaban salah`, `${list.length} wrong`, `${list.length}問まちがい`)].filter(Boolean).join(", ")} onPress={() => void openLesson(list[0])} />)}</Card></>}
        {!!error && <Notice>{reason(error, t)}</Notice>}
        <Sources kind="all" />
      </ScrollView>
      <Foot>{wrong.length ? <Button testID="redo-wrong" busy={busy} label={fill(R.redo, { n: wrong.length })} onPress={() => void redo()} /> : <Button testID="result-more" label={R.another} onPress={() => router.navigate("/exam")} />}</Foot>
    </Page>
  );
}
/** Soal lengkapnya dibuka kalau diminta, supaya halamannya tetap pendek. */
function Detail({ item }: { item: Item }) {
  const { t } = useSay();
  const [open, setOpen] = useState(false);
  if (!open) return <Button testID="full-question" tone="line" label={t("Lihat soal lengkap", "See the full question", "問題を全部見る")} onPress={() => setOpen(true)} />;
  return <><Passage item={item} size={19} /><Options item={item} size={19} locked onPick={() => undefined} markOf={(o) => (o === item.answer?.correct_option_id ? "key" : o === picked(item) ? "wrong" : undefined)} /></>;
}
