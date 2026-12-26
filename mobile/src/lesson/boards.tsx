/** Lima papan bacaan di langkah Bentuk, sama dengan papan Bacaan Interaktif di web: 読む, ことば, 指示語, 順番, 要点. */
import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useAtom } from "@/lib/atom";
import { ttsClip } from "@/lib/clips";
import { pick, useSay, type Say } from "@/lib/i18n";
import { glyphs } from "@/lib/ruby";
import { useSound } from "@/lib/sound";
import { BOARDS, boardsAtom, clearBoard, order, segments, textOf, useRuby, type Board, type Lesson } from "@/lib/texts";
import { Icon, Ink, Notice, Ruby, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";
import { SKIN } from "./stage";

const SIGN: Record<Board, string> = { read: "読む", words: "ことば", point: "指示語", order: "順番", gist: "要点" };
export const boardName = (t: Say): Record<Board, string> => ({ read: t("Baca", "Read", "読む"), words: t("Kata kunci", "Key words", "ことば"), point: t("Kata tunjuk", "What it refers to", "指示語"), order: t("Urutan", "Order", "順番"), gist: t("Inti", "Main point", "要点") });

export function Boards({ text, at, set }: { text: Lesson; at: Board; set: (b: Board) => void }) {
  const { t } = useSay();
  const names = boardName(t);
  const clear = useAtom(boardsAtom)[text.id] ?? [];
  const props = { text, done: () => clearBoard(text.id, at) };
  return (
    <ScrollView key={at} contentContainerStyle={{ padding: 14, paddingBottom: 22, gap: 12 }} showsVerticalScrollIndicator={false}>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {BOARDS.map((b) => {
          const on = b === at;
          const ok = clear.includes(b);
          return (
            <Tap key={b} testID={`read-board-${b}`} accessibilityLabel={`${SIGN[b]}, ${names[b]}${ok ? `, ${t("selesai", "done", "終わりました")}` : ""}`} accessibilityState={{ selected: on }} onPress={() => set(b)} style={{ flex: 1, minHeight: 46, borderRadius: 10, borderWidth: 1.5, borderColor: on ? SKIN.pick : SKIN.edge, backgroundColor: on ? SKIN.pick : SKIN.soft, alignItems: "center", justifyContent: "center" }}>
              <T jp size={14} color={on ? C.ink : SKIN.chalk} maxFontSizeMultiplier={1}>{SIGN[b]}</T>
              <View style={{ width: 18, height: 3, borderRadius: 2, marginTop: 2, backgroundColor: ok ? (on ? C.ink : SKIN.pick) : "transparent" }} />
            </Tap>
          );
        })}
      </View>
      {at === "read" ? <ReadBoard {...props} /> : at === "words" ? <WordBoard {...props} /> : at === "point" ? <PointBoard {...props} /> : at === "order" ? <OrderBoard {...props} /> : <GistBoard {...props} />}
    </ScrollView>
  );
}
type Props = { text: Lesson; done: () => void };
const Ask = ({ children }: { children: ReactNode }) => <T bold size={16}>{children}</T>;
const Told = ({ children, testID }: { children: ReactNode; testID: string }) => <View accessibilityLiveRegion="polite" style={{ borderWidth: 1.5, borderColor: SKIN.edge, borderRadius: 11, padding: 12 }}><T testID={testID} size={15}>{children}</T></View>;
const Switch = ({ on, label, press, testID }: { on: boolean; label: string; press: () => void; testID: string }) => (
  <Tap testID={testID} accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={press} style={{ flex: 1, minHeight: 40, borderRadius: 20, borderWidth: 1.5, borderColor: on ? SKIN.pick : SKIN.edge, backgroundColor: on ? SKIN.pick : "transparent", alignItems: "center", justifyContent: "center" }}><T bold size={13.5} color={on ? C.ink : SKIN.chalk} maxFontSizeMultiplier={1.1}>{label}</T></Tap>
);
const Choice = ({ on, bad, children, press, testID, label }: { on: boolean; bad?: boolean; children: ReactNode; press: () => void; testID: string; label: string }) => (
  <Tap testID={testID} accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={press} style={{ minHeight: 54, flexDirection: "row", alignItems: "center", gap: 11, borderRadius: 12, borderWidth: 1.5, borderStyle: bad ? "dashed" : "solid", borderColor: on ? SKIN.pick : SKIN.edge, backgroundColor: on ? SKIN.pick : SKIN.soft, paddingHorizontal: 13, paddingVertical: 9 }}>
    <Ink.Provider value={on ? C.ink : SKIN.chalk}>{children}</Ink.Provider>
  </Tap>
);

/** Selesai setelah semua kalimatnya dibuka, didengar sampai habis, atau terjemahannya ditampilkan. */
function ReadBoard({ text, done }: Props) {
  const { lang, t } = useSay();
  const sound = useSound();
  const ruby = useRuby(textOf(text.id));
  const [kana, setKana] = useState(true);
  const [all, setAll] = useState(false);
  const [at, setAt] = useState(0);
  const [seen, setSeen] = useState([0]);
  const open = (i: number) => {
    setAt(i);
    const next = seen.includes(i) ? seen : [...seen, i];
    setSeen(next);
    if (next.length === text.lines.length) done();
  };
  return (
    <>
      <View style={{ flexDirection: "row", gap: 7 }}>
        <Switch testID="rb-kana" on={kana} label="Hiragana" press={() => setKana(!kana)} />
        <Switch testID="rb-hear" on={sound.now === "text"} label={sound.now === "text" ? t("Hentikan", "Stop", "止める") : t("Dengar", "Listen", "聞く")} press={() => sound.toggle("text", text.lines.map((l) => ttsClip(l[0])))} />
        <Switch testID="rb-mean" on={all} label={t("Terjemahan", "Translation", "翻訳")} press={() => { if (!all) done(); setAll(!all); }} />
      </View>
      {sound.failed && <Notice>{t("Suaranya belum bisa diputar. Periksa internetmu.", "This audio can't play yet. Check your connection.", "音声を再生できません。通信を確認してください。")}</Notice>}
      <T size={14}>{t("Tekan satu kalimat untuk melihat artinya.", "Tap a sentence to see its meaning.", "文を押すと意味が出ます。")}</T>
      <View style={{ gap: 5 }}>
        {text.lines.map(([ja, ...tr], i) => {
          const on = i === at;
          const r = kana ? ruby.data?.[i] : undefined;
          return (
            <Tap key={i} testID={`rb-line-${i}`} accessibilityLabel={ja} accessibilityState={{ selected: on }} onPress={() => open(i)} style={{ borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: on ? SKIN.pick : "transparent" }}>
              <Ink.Provider value={on ? C.ink : SKIN.chalk}>
                {r ? <Ruby ruby={r} size={18} /> : <T jp size={18} style={{ lineHeight: 29 }}>{ja}</T>}
                {on || all ? <T testID={on ? "rb-meaning" : undefined} size={14.5} style={{ marginTop: 3 }}>{lang === "ja" ? tr[1] : pick(lang, tr)}</T> : null}
              </Ink.Provider>
            </Tap>
          );
        })}
      </View>
    </>
  );
}
function WordBoard({ text, done }: Props) {
  const { lang, t } = useSay();
  const [got, setGot] = useState<number[]>([]);
  const [now, setNow] = useState<number | null>(null);
  const [wrong, setWrong] = useState(0);
  const total = text.words.length;
  const right = order(total, text.id);
  const match = (i: number) => {
    if (now === null || got.includes(i)) return;
    if (i !== now) return setWrong(wrong + 1);
    setGot([...got, i]);
    setNow(null);
    if (got.length + 1 === total) done();
  };
  const Box = ({ i, on, off, press, id, children, label }: { i: number; on: boolean; off: boolean; press: () => void; id: string; children: ReactNode; label: string }) => (
    <Tap testID={`${id}-${i}`} accessibilityLabel={label} disabled={off} accessibilityState={{ selected: on, disabled: off }} onPress={press} style={{ minHeight: 60, borderRadius: 11, borderWidth: 1.5, borderColor: on ? SKIN.pick : SKIN.edge, backgroundColor: on ? SKIN.pick : SKIN.soft, alignItems: "center", justifyContent: "center", padding: 6 }}><Ink.Provider value={on ? C.ink : SKIN.chalk}>{children}</Ink.Provider></Tap>
  );
  return (
    <>
      <Ask>{t("Ketuk satu kata, lalu ketuk artinya.", "Tap a word, then its meaning.", "ことばを押してから、意味を押しましょう。")}</Ask>
      <View style={{ flexDirection: "row", gap: 9 }}>
        <View style={{ flex: 1, gap: 8 }}>
          {text.words.map(([ja, read], i) => <Box key={ja} i={i} id="wb-ja" label={ja} on={now === i || got.includes(i)} off={got.includes(i)} press={() => setNow(i)}><T jp size={19} style={{ textAlign: "center" }}>{ja}</T>{read !== ja ? <T size={13}>{read}</T> : null}</Box>)}
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          {right.map((i) => { const m = lang === "ja" ? text.words[i][3] : pick(lang, text.words[i].slice(2)); return <Box key={i} i={i} id="wb-mean" label={m} on={got.includes(i)} off={got.includes(i)} press={() => match(i)}><T bold size={14.5} style={{ textAlign: "center" }}>{m}</T></Box>; })}
        </View>
      </View>
      <Told testID="wb-say">{got.length === total ? t(`Semua cocok, salah ${wrong} kali. Sekarang bacaannya lebih mudah.`, `All matched, ${wrong} wrong. The text is easier now.`, `全部できました。間違いは${wrong}回です。`) : t(`Benar ${got.length}, salah ${wrong}.`, `${got.length} right, ${wrong} wrong.`, `正解${got.length}、間違い${wrong}`)}</Told>
    </>
  );
}
function PointBoard({ text, done }: Props) {
  const { lang, t } = useSay();
  const [at, setAt] = useState<string | null>(null);
  const lines = text.marked.map(segments);
  const all = lines.flat().filter((s) => s.kind === "pick");
  const right = all.find((s) => s.right)?.text;
  return (
    <>
      <Ask>{pick(lang, text.point.ask)}</Ask>
      <View style={{ gap: 8 }}>
        {lines.map((l, i) => (
          <View key={i} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", rowGap: 4 }}>
            {l.flatMap((s, j) => {
              const on = s.kind === "pick" && at === s.text;
              if (s.kind === "pick") return [<Tap key={j} testID={s.right ? "pb-right" : "pb-word"} accessibilityLabel={s.text} accessibilityState={{ selected: on }} hitSlop={6} onPress={() => { setAt(s.text); if (s.right) done(); }} style={{ borderRadius: 8, borderWidth: 1.5, borderStyle: on && !s.right ? "dashed" : "solid", borderColor: on ? SKIN.pick : SKIN.edge, backgroundColor: on && s.right ? SKIN.pick : SKIN.soft, paddingHorizontal: 6, marginHorizontal: 2, minHeight: 34, justifyContent: "center" }}><T jp size={18} color={on && s.right ? C.ink : SKIN.chalk}>{s.text}</T></Tap>];
              return glyphs([{ s: s.text }]).map((c, n) => <T key={`${j}.${n}`} jp size={18} style={[{ lineHeight: 30 }, s.kind === "asked" && { borderBottomWidth: 3, borderColor: SKIN.pick }]}>{c.s + c.tail}</T>);
            })}
          </View>
        ))}
      </View>
      <Told testID="pb-say">{at === null ? t(`Ada ${all.length} kata yang bisa kamu tekan.`, `There are ${all.length} words you can tap.`, `押せることばは${all.length}つあります。`) : pick(lang, at === right ? text.point.why : text.point.hint)}</Told>
    </>
  );
}
function OrderBoard({ text, done }: Props) {
  const { lang, t } = useSay();
  const [n, setN] = useState(0);
  const [wrong, setWrong] = useState(false);
  const total = text.events.length;
  const press = (i: number) => {
    if (i < n) return;
    if (i !== n) return setWrong(true);
    setWrong(false);
    setN(n + 1);
    if (n + 1 === total) done();
  };
  return (
    <>
      <Ask>{t("Tekan isinya sesuai urutan bacaan.", "Tap these in the order they appear.", "文章の順番に押しましょう。")}</Ask>
      <View style={{ gap: 8 }}>
        {order(total, text.id).map((i) => {
          const on = i < n;
          const label = pick(lang, text.events[i]);
          return <Choice key={i} testID={`ob-${i}`} label={label} on={on} press={() => press(i)}><View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: on ? C.ink : SKIN.chalk, alignItems: "center", justifyContent: "center" }}>{on && <T bold size={13.5} style={{ lineHeight: 18 }} maxFontSizeMultiplier={1}>{String(i + 1)}</T>}</View><T bold size={15} style={{ flex: 1 }}>{label}</T></Choice>;
        })}
      </View>
      <Told testID="ob-say">{n === total ? t("Urutannya sudah benar.", "The order is right.", "順番が正しいです。") : wrong ? t("Belum tepat. Cari bagian berikutnya di dalam bacaan.", "Not yet. Look for the next part in the text.", "ちがいます。次の部分を文章から探しましょう。") : n ? t("Benar. Lanjutkan ke bagian berikutnya.", "Right. Go on to the next part.", "正解です。次へ進みましょう。") : t("Mulai dari yang pertama ditulis.", "Start with what comes first.", "はじめに書いてあることから始めましょう。")}</Told>
    </>
  );
}
function GistBoard({ text, done }: Props) {
  const { lang, t } = useSay();
  const [at, setAt] = useState<number | null>(null);
  return (
    <>
      <Ask>{t("Judul mana yang paling pas untuk bacaan ini?", "Which title fits this text best?", "この文章に一番合う題名はどれですか。")}</Ask>
      <View style={{ gap: 8 }}>
        {order(text.titles.length, text.title).map((i) => {
          const [ja, ...tr] = text.titles[i];
          return <Choice key={i} testID={`gb-${i}`} label={ja} on={at === i && !i} bad={at === i && i > 0} press={() => { setAt(i); if (!i) done(); }}><View style={{ flex: 1 }}><T jp size={18}>{ja}</T>{lang !== "ja" && <T size={14}>{pick(lang, tr)}</T>}</View>{at === i && !i && <Icon name="check" weight={3} />}</Choice>;
        })}
      </View>
      <Told testID="gb-say">{at === null ? t("Judul yang pas mewakili seluruh bacaan.", "The right title covers the whole text.", "合う題名は、文章全体を表しています。") : at ? t("Belum pas. Judul itu tidak mewakili seluruh bacaan.", "Not quite. That title doesn't cover the whole text.", "その題名は、文章全体を表していません。") : pick(lang, text.gist)}</Told>
    </>
  );
}
