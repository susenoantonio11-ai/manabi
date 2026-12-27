/** Bongkar soal setelah dijawab. Isinya hanya dari data MANABI dan soal itu sendiri, tidak ada yang dikarang. */
import { useMemo, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { api, load } from "@/lib/api";
import { meanOf, wordsIn, type Entry } from "@/lib/dict";
import { useSay } from "@/lib/i18n";
import { useGot } from "@/lib/texts";
import { Strokes } from "@/ui/art";
import { useStill, useStrokes } from "@/ui/hooks";
import { Card, Label } from "@/ui/kit";
import { Sources, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";
import { textOf, type Item } from "./model";
import { hasKanji, linkOf, orderPieces, shuffled, type SaidLine } from "./study";

type Props = { item: Item; passage: SaidLine[]; stem: SaidLine[]; evidence: number[]; red: boolean };
export function Break(p: Props) {
  const { lang } = useSay();
  const S = textOf(lang).study;
  const kind = p.item.category;
  const answer = p.item.options.find((o) => o.id === p.item.answer?.correct_option_id)?.text_ja ?? "";
  return (
    <>
      <Label>{S.breakTitle[kind]}</Label>
      <Card style={{ padding: 16, gap: 12 }}>{kind === "kanji" ? <Kanji {...p} answer={answer} /> : kind === "vocabulary" ? <Words {...p} /> : kind === "grammar" ? <Pattern {...p} answer={answer} /> : <Flow {...p} />}</Card>
      {(kind === "kanji" || kind === "vocabulary") && <Sources kind="all" />}
    </>
  );
}
/** Lembar merah: arti tertutup sampai ditekan. */
export function Covered({ on, text }: { on: boolean; text: string }) {
  const { lang } = useSay();
  const [open, setOpen] = useState(false);
  if (!on || open) return <T size={15}>{text}</T>;
  return <Tap accessibilityLabel={textOf(lang).study.reveal} onPress={() => setOpen(true)} style={{ alignSelf: "flex-start", minWidth: 120, minHeight: 28, borderRadius: 6, backgroundColor: C.red }}><View /></Tap>;
}
const Entry1 = ({ ja, read, mean, more, red }: { ja: string; read?: string | null; mean: string; more?: string | null; red: boolean }) => (
  <View style={{ gap: 2 }}><T jp size={18}>{ja}</T>{read && read !== ja ? <T size={14}>{read}</T> : null}<Covered on={red} text={mean} />{more ? <T size={15}>{more}</T> : null}</View>
);

type KanjiData = { character: string; meaning_id: string | null; meanings_en: string[]; radical: string | null; on: { reading: string }[]; kun: { reading: string }[]; words: { ja: string; reading?: string | null; id: string | null; en: string | null }[] };
function Kanji({ item, answer, red }: Props & { answer: string }) {
  const { lang } = useSay();
  const S = textOf(lang).study;
  const chars = useMemo(() => [...new Set([...`${item.target_text ?? ""}${answer}`].filter((c) => hasKanji(c) && c !== "々"))].slice(0, 3), [item.target_text, answer]);
  const got = useGot(chars.length ? `bongkar:${chars.join("")}` : null, () => Promise.all(chars.map((c) => load<KanjiData>(`/kanji-library/kanji/${encodeURIComponent(c)}`).catch(() => null))));
  if (!chars.length) return <T>{S.breakNone}</T>;
  const mean = (id: string | null, en: string | null) => (lang === "id" ? id || en : en || id) || S.noMeaning;
  const words = (got.data ?? []).flatMap((k) => k?.words.slice(0, 2) ?? []).filter((w, i, all) => all.findIndex((x) => x.ja === w.ja) === i);
  return (
    <>
      {chars.map((c, i) => {
        const k = got.data?.[i];
        return (
          <View key={c} style={{ flexDirection: "row", gap: 14 }}>
            <Stroke char={c} />
            <View style={{ flex: 1, gap: 2 }}>
              {got.wait ? <ActivityIndicator color={C.indigo} /> : k ? <><T size={15}>{`${S.on}: ${k.on.map((x) => x.reading).join("、") || S.none}`}</T><T size={15}>{`${S.kun}: ${k.kun.slice(0, 4).map((x) => x.reading).join("、") || S.none}`}</T><T size={15}>{`${S.part}: ${k.radical || S.none}`}</T><Covered on={red} text={mean(k.meaning_id, k.meanings_en.slice(0, 3).join(", "))} /></> : <T>{S.breakNone}</T>}
            </View>
          </View>
        );
      })}
      {words.map((w) => <Entry1 key={w.ja} ja={w.ja} read={w.reading} mean={mean(w.id, w.en)} red={red} />)}
    </>
  );
}
function Stroke({ char }: { char: string }) {
  const { t } = useSay();
  const still = useStill();
  const chars = useStrokes(char);
  return <View style={{ width: 92, height: 92, borderRadius: 12, borderWidth: 1, borderColor: C.edge, alignItems: "center", justifyContent: "center" }}>{chars ? <Strokes chars={chars} size={84} ink={C.ink} ghost="#dfe2ea" guide={C.red} still={still} label={t(`Urutan goresan ${char}`, `Stroke order of ${char}`, `${char}の書き順`)} /> : <T jp size={46}>{char}</T>}</View>;
}
function Words({ item, red }: Props) {
  const { lang } = useSay();
  const S = textOf(lang).study;
  const text = item.options.map((o) => o.text_ja).join("\n");
  const got = useGot<Entry[]>(`kata:${lang}:${text}`, () => wordsIn(text, lang));
  if (got.wait) return <ActivityIndicator color={C.indigo} />;
  // Akhiran seperti いく di 連れていく sering tertukar dengan kata lain yang bunyinya sama, jadi kata berkanji didahulukan
  const kanji = got.data?.filter((w) => hasKanji(w.word)) ?? [];
  const words = kanji.length > 1 ? kanji : (got.data ?? []);
  if (!words.length) return <T>{S.breakNone}</T>;
  return words.slice(0, 6).map((w) => <Entry1 key={w.word + w.reading} ja={w.word} read={w.reading} mean={meanOf(w) || S.noMeaning} more={w.example?.ja} red={red} />);
}
type PatternRow = { id: string; pattern: string; meaning_id: string | null; meaning_en?: string | null };
type PatternFull = PatternRow & { formation: string | null; examples: { ja: string }[] };
const bare = (x: string) => x.replace(/[〜～~\s　（）()・/].*?/g, "");
/** Pola di setiap pilihan yang ada di data Grammar, yang benar dulu. */
async function patternsOf(options: string[]) {
  const rows = await Promise.all(options.map(async (o) => {
    const key = bare(o);
    if (key.length < 2 || key.length > 14) return null;
    const list = await api<PatternRow[]>(`/grammar?q=${encodeURIComponent(key)}`).catch(() => []);
    const hit = list.find((x) => bare(x.pattern) === key) ?? list.find((x) => key.startsWith(bare(x.pattern)) && bare(x.pattern).length >= 2);
    return hit ? api<PatternFull>(`/grammar/${hit.id}`).catch(() => null) : null;
  }));
  return rows.filter((x) => x !== null).filter((x, i, all) => all.findIndex((y) => y.id === x.id) === i);
}
function Pattern({ item, stem, answer, red }: Props & { answer: string }) {
  const { lang } = useSay();
  const S = textOf(lang).study;
  const key = item.options.map((o) => o.text_ja).sort((a, b) => Number(b === answer) - Number(a === answer));
  const got = useGot(`pola:${key.join("|")}`, () => patternsOf(key));
  const text = stem.map((l) => l.ja).join("");
  const blank = /[（(][\s　]*[）)]|＿+|_{2,}/.exec(text);
  const around = blank ? [text.slice(0, blank.index).split(/[、。]/).at(-1), answer, text.slice(blank.index + blank[0].length).replace(/^[、。]/, "").split(/[、。]/)[0]] : [];
  const order = orderPieces(stem, answer);
  return (
    <>
      {blank && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{around.map((x, i) => (x ? <View key={i} style={{ borderRadius: 9, borderWidth: 1.5, borderColor: C.indigo, backgroundColor: i === 1 ? C.yellow : C.white, paddingHorizontal: 9, paddingVertical: 4 }}><T jp size={17}>{x}</T></View> : null))}</View>}
      {got.wait ? <ActivityIndicator color={C.indigo} /> : got.data?.length ? got.data.map((g) => <Entry1 key={g.id} ja={g.pattern} read={g.formation} mean={(lang === "en" ? g.meaning_en : null) || g.meaning_id || S.noMeaning} more={g.examples[0]?.ja} red={red} />) : !blank && !order ? <T>{S.breakNone}</T> : null}
      {order && <Order key={item.question_id} seed={item.question_id} {...order} />}
    </>
  );
}
function Order({ seed, head, pieces, tail }: { seed: string; head: string; pieces: string[]; tail: string }) {
  const { lang } = useSay();
  const S = textOf(lang).study;
  const [got, setGot] = useState<number[]>([]);
  const list = useMemo(() => shuffled(seed), [seed]);
  const full = got.length === pieces.length;
  const right = full && got.every((x, i) => x === i);
  const key = (label: string, press: () => void, off: boolean, slot: boolean, id: number, testID?: string) => <Tap key={id} testID={testID} disabled={off} accessibilityLabel={label.trim() || S.orderBox.replace("{n}", String(id + 1))} onPress={press} style={{ minWidth: 52, minHeight: 44, borderRadius: 9, borderWidth: 1.5, borderStyle: slot && off ? "dashed" : "solid", borderColor: C.indigo, backgroundColor: slot && !off ? C.yellow : C.white, paddingHorizontal: 9, justifyContent: "center", opacity: !slot && off ? 0.35 : 1 }}><T jp size={17}>{label}</T></Tap>;
  return (
    <View testID="study-order" style={{ gap: 10 }}>
      <T><T bold>{S.order}</T>{` ${S.orderHow}`}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>{head ? <T jp size={17}>{head}</T> : null}{pieces.map((_, i) => key(got[i] === undefined ? " " : pieces[got[i]], () => setGot((p) => p.filter((_, n) => n !== i)), got[i] === undefined, true, i))}{tail ? <T jp size={17}>{tail}</T> : null}</View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{list.map((i) => key(pieces[i], () => setGot((p) => [...p, i]), got.includes(i), false, i, `order-${i}`))}</View>
      {full && <T bold>{right ? S.orderRight : S.orderWrong}</T>}
    </View>
  );
}
/** Awal, kalimat yang membelok, dan bagian yang paling dekat dengan jawaban. Urut seperti di bacaannya. */
function Flow({ passage, evidence }: Props) {
  const { lang } = useSay();
  const S = textOf(lang).study;
  if (!passage.length) return <T>{S.breakNone}</T>;
  const turns = passage.flatMap((l, i) => (i > 0 && linkOf(l.ja) && !evidence.includes(i) ? [i] : [])).slice(0, 3);
  const at = [...new Set([0, ...turns, ...evidence, ...(evidence.length ? [] : [passage.length - 1])])].sort((a, b) => a - b);
  const name = (i: number) => {
    if (evidence.includes(i)) return S.answerHere;
    if (i === 0) return S.first;
    const link = linkOf(passage[i].ja);
    return link ? S.links[link] : S.last;
  };
  return at.map((i) => <View key={i} style={{ borderRadius: 10, borderWidth: 1.5, borderColor: evidence.includes(i) ? "#1f7a4d" : C.edge, backgroundColor: evidence.includes(i) ? "#cfe9da" : C.white, padding: 11, gap: 3 }}><T bold size={14}>{name(i)}</T><T jp size={17}>{passage[i].ja}</T>{passage[i].translation ? <T size={14.5}>{passage[i].translation}</T> : null}</View>);
}
