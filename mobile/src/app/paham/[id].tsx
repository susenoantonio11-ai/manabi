/** Pahami bacaan: penjelasan AI, latihan dari bacaan itu sendiri, dan kata per paragraf. */
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import type { Question } from "@/lesson/model";
import { mixed, others, weave } from "@/lesson/quiz";
import { reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { ttsClip } from "@/lib/clips";
import { idOf, meanOf, wordsIn, type Entry } from "@/lib/dict";
import { useSay } from "@/lib/i18n";
import { meanAtom, meanLang } from "@/lib/langs";
import type { Token } from "@/lib/ruby";
import { textOf, useRuby, type Text } from "@/lib/texts";
import { Drill } from "@/room/drill";
import { usePresence } from "@/ui/hooks";
import { Explained } from "@/ui/explained";
import { Card, Chips, Label, Row } from "@/ui/kit";
import { Foot, Page } from "@/ui/page";
import { Button, Notice, Sources, T } from "@/ui/parts";
import { C } from "@/ui/theme";
import { WordSheet, type Touched } from "@/ui/word";

type Tab = "why" | "try" | "words";
export default function Understand() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useSay();
  const x = textOf(id);
  const [tab, setTab] = useState<Tab>("why");
  usePresence(tab === "try" ? "practice" : "class");
  if (!x) return <Page title={t("Bacaan tidak ditemukan", "Text not found", "読みものが見つかりません")}><View /></Page>;
  const chips = <Chips testID="un" list={[{ id: "why" as const, label: t("Penjelasan", "Explanation", "解説") }, { id: "try" as const, label: t("Latihan", "Practice", "練習") }, { id: "words" as const, label: t("Kata", "Words", "ことば") }]} value={tab} set={setTab} />;
  const about = x.title;
  if (tab === "try") return <Page still lift={88} title={t("Pahami bacaan", "Understand the text", "内容を理解する")} about={about}><Try x={x} chips={chips} /></Page>;
  return (
    <Page title={t("Pahami bacaan", "Understand the text", "内容を理解する")} about={about}>
      {chips}
      {tab === "why" ? <Explained id={x.id} body={x.body} /> : <Words x={x} />}
      <Sources kind="all" />
    </Page>
  );
}

/** Kata tiap paragraf, diambil dari kamus server. Bacaan kelas dihitung sebagai satu bagian. */
function useWords(x: Text) {
  const lang = meanLang(useAtom(meanAtom));
  const [got, setGot] = useState<{ list: { para: number; words: Entry[] }[]; whole: boolean; error?: unknown }>({ list: [], whole: false });
  const [round, setRound] = useState(0);
  useEffect(() => {
    let alive = true;
    const parts = x.news ? [...new Set(x.lines.map((l) => l.para))].map((p) => x.lines.filter((l) => l.para === p).map((l) => l.ja).join("")) : [x.body];
    setGot({ list: [], whole: false });
    void (async () => {
      const list: { para: number; words: Entry[] }[] = [];
      const seen = new Set<string>();
      for (const [para, text] of parts.entries()) {
        try {
          const words = (await wordsIn(text, lang)).filter((w) => !seen.has(idOf(w)) && seen.add(idOf(w)));
          if (!alive) return;
          list.push({ para, words });
          setGot({ list: [...list], whole: para === parts.length - 1 });
        } catch (error) {
          if (alive) setGot({ list, whole: true, error });
          return;
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [x.id, lang, round]); // eslint-disable-line react-hooks/exhaustive-deps -- isi bacaan ditentukan oleh id
  return { ...got, retry: () => setRound((n) => n + 1) };
}
function Words({ x }: { x: Text }) {
  const { t } = useSay();
  const { list, whole, error, retry } = useWords(x);
  const [word, setWord] = useState<Touched | null>(null);
  return (
    <>
      {list.map(({ para, words }) => words.length > 0 && (
        <View key={para} style={{ gap: 8 }}>
          {x.news && <Label>{t(`Paragraf ${para + 1}`, `Paragraph ${para + 1}`, `第${para + 1}段落`)}</Label>}
          <Card>{words.map((w, i) => <Row key={idOf(w)} first={!i} testID={`un-word-${para}-${i}`} title={w.word} sub={[w.reading !== w.word && w.reading, meanOf(w)].filter(Boolean).join(", ")} onPress={() => setWord({ s: w.word, r: w.reading, near: w.word })} />)}</Card>
        </View>
      ))}
      {!whole && <ActivityIndicator color={C.indigo} />}
      {!!error && <><Notice>{reason(error, t)}</Notice><Button tone="line" label={t("Coba lagi", "Try again", "もう一度")} onPress={retry} /></>}
      <WordSheet word={word} from={x.title} close={() => setWord(null)} />
    </>
  );
}

const MOST = 12;
/** Soal disusun dari isi bacaannya sendiri: cara baca, arti kata, dan kalimat yang terdengar. Tanpa AI. */
function makeQuiz(x: Text, ruby: Token[][] | undefined, words: Entry[], t: ReturnType<typeof useSay>["t"]): Question[] {
  const kanji = [...new Map((ruby ?? []).flat().filter((k) => k.r && k.s.length > 1 && /[一-龯]/.test(k.s)).map((k) => [k.s, k.r!])).entries()].map(([ja, mean]) => ({ ja, mean }));
  const near = (a: string, b: string) => Math.abs(a.length - b.length);
  const read = kanji.flatMap((k) => {
    const pool = kanji.filter((y) => near(y.mean, k.mean) <= 1);
    return mixed({ ask: t("Bagaimana cara bacanya?", "How is it read?", "読み方はどれですか。"), stem: k.ja, options: [k, ...others(k, pool.length > 3 ? pool : kanji, 3)].map((y) => y.mean), answer: 0, full: k.ja, meaning: k.mean });
  });
  const known = words.filter((w) => meanOf(w)).map((w) => ({ ja: w.word, mean: meanOf(w) }));
  const mean = known.flatMap((k) => mixed({ ask: t("Apa artinya di bacaan ini?", "What does it mean in this text?", "意味はどれですか。"), stem: k.ja, options: [k, ...others(k, known, 3)].map((y) => y.mean), answer: 0, full: k.ja, meaning: k.mean }));
  const lines = x.lines.filter((l) => l.ja.length >= 8 && l.ja.length <= 60).map((l) => ({ ja: l.ja, mean: l.ja }));
  const hear = lines.flatMap((l) => mixed({ ask: t("Kalimat mana yang kamu dengar?", "Which sentence do you hear?", "どの文が聞こえますか。"), listen: [ttsClip(l.ja)], options: [l, ...others(l, lines, 2)].map((y) => y.ja), answer: 0, full: l.ja, meaning: "" }));
  return weave([read, mean, hear].filter((k) => k.length), MOST);
}
function Try({ x, chips }: { x: Text; chips: React.ReactNode }) {
  const { t } = useSay();
  const ruby = useRuby(x);
  const { list, whole, error } = useWords(x);
  const [run, setRun] = useState<Question[] | null>(null);
  const [no, setNo] = useState(0);
  const ready = whole && !ruby.wait;
  const quiz = useMemo(() => (ready ? makeQuiz(x, ruby.data, list.flatMap((p) => p.words), t) : []), [ready, no]); // eslint-disable-line react-hooks/exhaustive-deps -- disusun ulang setiap kali diulang
  if (run) return <Drill quiz={run} feedback="each" title={x.title} close={() => { setRun(null); setNo(no + 1); }} />;
  return (
    <>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 90, gap: 14 }}>
        {chips}
        <Card>
          <Row first title={t("Cara baca", "Readings", "読み方")} sub={t("Kanji yang ada di bacaan ini", "Kanji used in this text", "この文章の漢字")} />
          <Row title={t("Arti kata", "Word meanings", "ことばの意味")} sub={t("Kata yang ada di bacaan ini", "Words used in this text", "この文章のことば")} />
          <Row title={t("Dengar dan pilih", "Listen and choose", "聞いて選ぶ")} sub={t("Kalimat mana yang dibacakan", "Which sentence was read", "どの文が読まれたか")} />
        </Card>
        {!!error && <Notice>{reason(error, t)}</Notice>}
        {ready && !quiz.length && <T>{t("Soalnya belum bisa disusun. Periksa internetmu.", "Questions can't be made yet. Check your connection.", "問題を作れません。通信を確認してください。")}</T>}
        <T size={14}>{t("Suara dibuat mesin.", "Machine-made voice.", "音声は機械で作られています。")}</T>
      </ScrollView>
      <Foot><Button testID="un-start" icon="next" busy={!ready} disabled={!quiz.length} label={quiz.length ? t(`Mulai ${quiz.length} soal`, `Start ${quiz.length} questions`, `${quiz.length}問を始める`) : t("Menyusun soal", "Making questions", "問題を準備中")} onPress={() => setRun(quiz)} /></Foot>
    </>
  );
}
