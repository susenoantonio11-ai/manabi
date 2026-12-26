import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, BackHandler, Modal, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Aid } from "@/exam/aid";
import { Break, Covered } from "@/exam/break";
import { fill, isJft, ordered, picked, placeIn, rulesIn, textOf, typeOf, type Aid as AidName, type Cat, type Item, type Session } from "@/exam/model";
import { atomAlone, kanaAtom, PX, redAtom, sizeAtom, type Size } from "@/exam/notes";
import { Ja, Options, Player, Prompt, splits, type Mark } from "@/exam/question";
import { openLesson, Reasons } from "@/exam/reasons";
import { useResult } from "@/exam/room";
import { ticketAtom } from "@/exam/run";
import { clsName, coveredWord, evidenceOf, prepOf, readAloud, readyAt, stateOf, studyOf, useKeywords, useLines } from "@/exam/study";
import { api, reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { ttsClip } from "@/lib/clips";
import { useSay } from "@/lib/i18n";
import { langName, LANGS, meanAtom, meanLang } from "@/lib/langs";
import { queue } from "@/lib/outbox";
import { stop, useSound } from "@/lib/sound";
import { Picture } from "@/room/drill";
import { Dictionary } from "@/room/tools";
import { Chat } from "@/ui/chat";
import { Choose } from "@/ui/choose";
import { usePresence } from "@/ui/hooks";
import { Bar, Card, Chips, kit, Label, Row, Sign } from "@/ui/kit";
import { useLift } from "@/ui/lift";
import { Line } from "@/ui/lines";
import { Foot, goBack } from "@/ui/page";
import { Button, Icon, Notice, T, Tap } from "@/ui/parts";
import { Sheet, Toggle } from "@/ui/sheet";
import { C } from "@/ui/theme";
import { WordSheet, type Touched } from "@/ui/word";

/** Ruang Belajar 自習室: soal boleh dikerjakan dengan bantuan. Benar karena bantuan tidak pernah dihitung bisa sendiri. */
export default function Study() {
  const { id, exam = "jlpt", cat = "all" } = useLocalSearchParams<{ id: string; exam?: string; cat?: string }>();
  const { t } = useSay();
  const { s, error, set, retry } = useResult(id);
  useLift(88, undefined, true);
  usePresence("practice");
  if (s) return <Room s={s} set={set} exam={isJft(s) ? "jft" : exam} cat={cat} />;
  return <Frame><View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 }}>{error ? <><Notice>{reason(error, t)}</Notice><Button tone="line" label={t("Coba lagi", "Try again", "もう一度")} onPress={retry} /><Button tone="line" label={t("Kembali", "Back", "もどる")} onPress={goBack} /></> : <ActivityIndicator color={C.indigo} size="large" />}</View></Frame>;
}
const Frame = ({ children }: { children: ReactNode }) => {
  const inset = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top }}><StatusBar style="dark" />{children}</View>;
};

function Room({ s, set, exam, cat }: { s: Session; set: (r: Session) => void; exam: string; cat: string }) {
  const { lang, t } = useSay();
  const { study: S } = textOf(lang);
  const alone = useAtom(atomAlone);
  const [qid, setQid] = useState(() => (s.items.find((i) => !picked(i)) ?? s.items[0])?.question_id);
  /** Soal yang dikerjakan lagi di layar ini: pilihan barunya, null = belum dipilih. */
  const [redo, setRedo] = useState<Record<string, string | null>>({});
  const [turn, setTurn] = useState(0);
  const [view, setView] = useState<"ask" | "list" | "done">(() => (s.items.every(picked) ? "done" : "ask"));
  const [wide, setWide] = useState(false);
  const index = Math.max(0, s.items.findIndex((i) => i.question_id === qid));
  const item = s.items[index];
  const back = () => {
    stop();
    if (view !== "ask" && !(view === "done" && s.items.every(picked))) return setView("ask");
    if (wide) return setWide(false);
    goBack();
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => sub.remove();
  });
  const open = (q: string) => {
    stop();
    setQid(q);
    setView("ask");
  };
  const again = (list: Item[]) => {
    setRedo((r) => ({ ...r, ...Object.fromEntries(list.map((i) => [i.question_id, null])) }));
    setTurn((n) => n + 1);
    open(list[0].question_id);
  };
  if (!item) return <Frame><Notice>{t("Soalnya belum ada.", "No questions here.", "問題がありません。")}</Notice></Frame>;
  // Yang masih harus dikerjakan sesudah soal ini
  const left = [...s.items.slice(index + 1), ...s.items.slice(0, index)].find((i) => (i.question_id in redo ? redo[i.question_id] === null : !picked(i)));
  const next = () => (left ? open(left.question_id) : (stop(), setView("done")));
  const kind = prepOf(s)?.mondai[item.question_id];
  return (
    <Frame>
      {!wide && (
        <View style={{ flexDirection: "row", alignItems: "center", minHeight: 58, paddingHorizontal: 8 }}>
          <Tap testID="study-out" accessibilityLabel={S.back} onPress={back} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon name="back" size={23} /></Tap>
          <View style={{ flex: 1 }}><T jp size={19} accessibilityRole="header">{view === "done" ? S.doneTitle : S.room}</T>{view !== "done" && <T size={13.5}>{fill(S.questionN, { n: index + 1, m: s.items.length })}</T>}</View>
          <Tap testID="study-list" accessibilityLabel={fill(S.score, { n: s.items.length })} onPress={() => setView(view === "list" ? "ask" : "list")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon name="list" size={22} /></Tap>
        </View>
      )}
      {view === "done" ? <Done s={s} exam={exam} cat={cat} back={() => setView("ask")} again={again} /> : view === "list" ? <Numbers s={s} now={item.question_id} open={open} done={() => setView("done")} /> : (
        <Question key={`${item.question_id}:${turn}`} s={s} item={item} set={set} index={index} exam={exam} alone={alone} name={(kind && kind !== "その他" && kind) || typeOf(item)} redo={item.question_id in redo ? { pick: redo[item.question_id] } : null} onRedo={(pick) => setRedo((r) => ({ ...r, [item.question_id]: pick }))} restart={() => again([item])} next={next} last={!left} wide={wide} setWide={setWide} />
      )}
    </Frame>
  );
}

type Hints = { hints: { kind: "look" | "point" | "strike"; text: string | null; option_id: string | null }[]; total: number };
type Panel = "dict" | "notes" | "more" | "ask" | null;
function Question({ s, item, set, index, exam, alone, name, redo, onRedo, restart, next, last, wide, setWide }: { s: Session; item: Item; set: (r: Session) => void; index: number; exam: string; alone: boolean; name: string; redo: { pick: string | null } | null; onRedo: (pick: string) => void; restart: () => void; next: () => void; last: boolean; wide: boolean; setWide: (v: boolean) => void }) {
  const { lang, t } = useSay();
  const { study: S } = textOf(lang);
  const id = item.question_id;
  const base = `/practice/sessions/${s.id}`;
  const listening = item.category === "listening";
  const revealed = redo ? !!redo.pick : item.revealed && !!picked(item);
  /** Soal yang dikerjakan lagi kembali tertutup sampai dipilih. */
  const shown: Item = redo ? { ...item, revealed, answer: redo.pick ? { ...item.answer!, selected_option_id: redo.pick, is_correct: redo.pick === item.answer?.correct_option_id } : null } : item;
  const closed = alone && !revealed;
  const aids = rulesIn(s)?.aids;
  const allow = (x: AidName) => !aids || aids.includes(x);
  const size = useAtom(sizeAtom);
  const kana = useAtom(kanaAtom);
  const red = useAtom(redAtom);
  const own = useAtom(meanAtom);
  const to = meanLang(own);
  const sound = useSound();
  const [choice, setChoice] = useState<string | null>(null);
  const [tr, setTr] = useState(false);
  const [hints, setHints] = useState<Hints | null>(null);
  const [heard, setHeard] = useState(0);
  const [ladder, setLadder] = useState(0);
  const [script, setScript] = useState<{ text: string | null } | null>(null);
  const [word, setWord] = useState<Touched | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState<"hint" | "answer" | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [side, setSide] = useState<"read" | "ask">(splits(item) && !revealed ? "read" : "ask");
  const helped = useRef(false);
  const helping = useRef<Promise<unknown>>(Promise.resolve());
  const opened = useRef(Date.now()).current;
  const px = PX[size];

  /** Bantuan sebelum menjawab dicatat sekali per soal. Sesudah dijawab tidak dihitung lagi. */
  const help = () => {
    if (revealed || helped.current) return;
    helped.current = true;
    if (redo || studyOf(s)[id]?.help) return;
    helping.current = api<Session>(`${base}/study/help`, { method: "POST", body: { question_id: id } }).then(put).catch(() => {
      helped.current = false;
    });
  };
  const put = (r: Session) => set({ ...r, items: ordered(r) });
  const passage = listening ? (revealed ? (item.transcript_ja ?? item.passage_ja) : ladder >= 2 ? (script?.text ?? null) : null) : item.passage_ja;
  const kanaOn = kana && !closed && allow("furigana");
  const trOn = !closed && allow("translation") && (tr || ladder === 3);
  // Hiragana dan kata yang bisa ditekan memakai pemisah kata yang sama
  const said = useLines(item, passage, to, { kana: !closed || revealed, tr: trOn });
  const cover = revealed ? null : coveredWord(item);
  const evidence = evidenceOf(shown, said.lines.passage);
  const target = item.category === "kanji" || item.category === "vocabulary" ? item.target_text : null;
  useEffect(() => {
    // Hiragana yang sudah menyala ikut dihitung sebagai bantuan
    if (kanaOn && !revealed) help();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kanaOn, revealed]);

  const hint = async () => {
    setBusy("hint");
    setError(null);
    try {
      helped.current = true;
      setHints(await api<Hints>(`${base}/study/hint`, { method: "POST", body: { question_id: id, step: Math.min(3, (hints?.hints.length ?? 0) + 1) } }));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  };
  const climb = async (n: number) => {
    setLadder(n);
    if (!n || script) return;
    helped.current = true;
    setScript(await api<{ text: string | null }>(`${base}/study/script`, { method: "POST", body: { question_id: id } }).catch(() => ({ text: null })));
  };
  const check = async () => {
    if (!choice || busy) return;
    setBusy("answer");
    setError(null);
    stop();
    try {
      await helping.current;
      const [path, body] = redo ? ["study/retry", { question_id: id, option_id: choice, helped: helped.current }] : ["answers", { question_id: id, option_id: choice, time_spent_ms: Date.now() - opened, ...(listening && heard > 0 && { heard: Math.min(heard, 99) }) }];
      put(await api<Session>(`${base}/${path}`, { method: "POST", body }));
      if (redo) onRedo(choice);
      setSide("ask");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  };
  const markOf = (o: string): Mark => {
    if (revealed) return o === item.answer?.correct_option_id ? "key" : o === picked(shown) ? "wrong" : undefined;
    return hints?.hints.some((h) => h.option_id === o) ? "off" : o === choice ? "mine" : undefined;
  };
  const state = revealed ? stateOf(s, item) : null;
  const say = !shown.answer?.is_correct ? [S.wrong, S.wrongNote] : state === "alone" ? [S.rightAlone, S.rightAloneNote] : redo ? [S.rightAgain, S.rightAgainNote] : [S.rightHelped, S.rightHelpedNote];
  const dictText = [item.passage_ja && !listening ? item.passage_ja : passage, cover ? item.stem_ja.replaceAll(cover, "　") : item.stem_ja].filter(Boolean).join("\n");
  const point = (h: Hints["hints"][number]) => (h.kind === "look" ? S.look[item.category] : h.kind === "strike" ? fill(S.strike, { n: placeIn(item, h.option_id) }) : h.text);
  const read = splits(item) && side === "read";
  const mean = (list: { translation: string | null }[]) => (trOn && list.some((x) => x.translation) ? <Covered on={red} text={list.map((x) => x.translation).filter(Boolean).join(" ")} /> : null);
  const lines = said.lines.passage.map((l, i) => (
    <View key={i} style={evidence.includes(i) && { backgroundColor: "#cfe9da", borderRadius: 10, paddingHorizontal: 8 }}>
      <Line no={i} ja={l.ja} tokens={closed || !allow("dictionary") ? undefined : l.tokens} kana={kanaOn} size={px - 1} mean={trOn && !red ? (l.translation ?? undefined) : undefined} onWord={(_, __, w) => { help(); setWord(w); }} />
      {trOn && red && l.translation ? <Covered on text={l.translation} /> : null}
    </View>
  ));
  return (
    <>
      <Bar thin value={(index + 1) / s.items.length} />
      <View style={{ backgroundColor: C.yellow, paddingLeft: 20, paddingRight: 10, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 6 }}>
        <T jp size={17} style={{ flex: 1 }}>{name}</T>
        <Tap testID="study-flag" accessibilityRole="switch" accessibilityState={{ checked: item.marked }} accessibilityLabel={item.marked ? S.flagged : S.flag} onPress={() => void api<Session>(`${base}/mark`, { method: "POST", body: { question_id: id, marked: !item.marked } }).then(put).catch(setError)} style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center" }}><Icon name="flag" size={20} fill={item.marked ? C.red : "none"} /></Tap>
        <Tap testID="study-full" accessibilityLabel={wide ? t("Tutup layar penuh", "Leave full screen", "全画面をやめる") : t("Layar penuh", "Full screen", "全画面")} onPress={() => setWide(!wide)} style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center" }}><Icon name="full" size={19} /></Tap>
      </View>
      <ScrollView key={side} contentContainerStyle={{ padding: 20, paddingTop: 14, paddingBottom: 40, gap: 14 }} keyboardShouldPersistTaps="handled">
        {!revealed && !redo && <Chips testID="study-way" list={[{ id: "help", label: S.withHelp }, { id: "alone", label: S.noHelp }]} value={alone ? "alone" : "help"} set={(v) => atomAlone.set(v === "alone")} />}
        {closed ? <T size={14.5}>{S.closedText}</T> : (
          <View testID="study-tools" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {allow("furigana") && <Aid testID="aid-kana" label={S.hiragana} icon="lang" on={kana} press={() => kanaAtom.set(!kana)} />}
            {allow("reader") && !listening && <Aid testID="aid-hear" label={sound.now === "baca" ? S.stop : S.listen} icon={sound.now === "baca" ? "stop" : "sound"} on={sound.now === "baca"} press={() => { help(); sound.toggle("baca", readAloud(shown, passage).map(ttsClip)); }} />}
            {allow("translation") && <Aid testID="aid-tr" label={said.translating ? S.translating : S.translation} icon="book" on={tr} press={() => { help(); setTr(!tr); }} />}
            {allow("dictionary") && <Aid testID="aid-dict" label={S.dictionary} icon="find" on={panel === "dict"} press={() => { help(); setPanel("dict"); }} />}
            <Aid testID="aid-ask" label={S.ask} icon="mic" on={panel === "ask"} press={() => { help(); setPanel("ask"); }} />
            <Aid testID="aid-more" label={S.more} icon="tune" on={panel === "more"} press={() => setPanel("more")} />
          </View>
        )}
        {trOn && !!said.trError && <Notice>{S.aiOff}</Notice>}
        {splits(item) && <Chips testID="study-side" list={[{ id: "read", label: t("Bacaan", "Text", "文章") }, { id: "ask", label: t("Soal", "Question", "問題") }]} value={side} set={setSide} />}
        {(!splits(item) || read) && (
          <>
            <Prompt item={item} kana={kanaOn} size={px} />
            {listening && <Player item={item} onDone={() => setHeard((n) => n + 1)} note={heard ? t(`Sudah didengar ${heard} kali`, `Heard ${heard} times`, `${heard}回聞きました`) : undefined} />}
            {item.image_asset_id ? <Picture id={item.image_asset_id} /> : null}
            {listening && !revealed && !closed && <Ladder at={ladder} heard={heard} set={(n) => void climb(n)} words={ladder === 1 ? script : null} missing={ladder >= 2 && !!script && !script.text} />}
            {passage ? <Card style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 4 }}>{lines}</Card> : null}
            {revealed && evidence.length > 0 && <T size={14}>{S.evidence}</T>}
          </>
        )}
        {read ? <Button testID="to-ask" tone="indigo" icon="next" label={t("Ke soalnya", "To the question", "問題へ")} onPress={() => setSide("ask")} /> : (
          <>
            {item.stem_ja.trim() ? <Ja testID="q-stem" text={item.stem_ja} tokens={said.lines.stem.length === 1 ? said.lines.stem[0].tokens : undefined} kana={kanaOn} size={px + 1} target={target} cover={cover} /> : null}
            {mean(said.lines.stem)}
            <Options item={shown} kana={kanaOn && !cover} size={px} markOf={markOf} locked={revealed} onPick={setChoice} tokens={(n) => said.lines.options[n]?.tokens} below={(o, n) => <>{trOn && !cover && said.lines.options[n]?.translation ? <Covered on={red} text={said.lines.options[n].translation} /> : null}{revealed && item.why_options?.[o] ? <T size={14.5}>{item.why_options[o]}</T> : null}</>} />
            {trOn && !said.translating && !said.trError && <T size={13}>{`${S.machineTr} ${langName(to)}.`}</T>}
            {hints && !revealed && (
              <Card style={{ backgroundColor: C.now, borderColor: "#ecd48c", padding: 16, gap: 8 }}>
                <T testID="study-hint" jp size={17}>{fill(S.hintN, { n: hints.hints.length, m: hints.total })}</T>
                {hints.hints.map((h, i) => { const x = point(h); return x ? <T key={i}>{x}</T> : null; })}
              </Card>
            )}
            {!revealed && !closed && <T size={14}>{t("Jawaban dengan bantuan tidak dihitung bisa sendiri.", "Answers with help don't count as done on your own.", "ヒントを使った答えは「自力」に入りません。")}</T>}
            {!!error && <Notice>{reason(error, t)}</Notice>}
            {revealed && (
              <>
                <Card style={{ padding: 16, gap: 8, backgroundColor: shown.answer?.is_correct ? "#e4f1ea" : C.now, borderColor: shown.answer?.is_correct ? "#a9cfb9" : "#ecd48c" }}>
                  <T testID="study-say" jp size={19}>{say[0]}</T><T size={15}>{say[1]}</T>
                  <Reasons item={shown} own={false} />
                  {!shown.answer?.is_correct && <Button testID="study-redo" tone="line" label={S.redo} onPress={restart} />}
                </Card>
                <Break item={shown} passage={said.lines.passage} stem={said.lines.stem} evidence={evidence} red={red} />
                <Sign style={{ gap: 8 }}><T jp size={18}>{S.board}</T><T size={15}>{S.boardBack}</T><Button testID="study-lesson" tone="yellow" label={S.openLesson} onPress={() => void openLesson(item)} /></Sign>
              </>
            )}
          </>
        )}
      </ScrollView>
      {!read && (
        <Foot>
          <View style={{ flexDirection: "row", gap: 9 }}>
            {revealed ? <Button testID="study-next" style={{ flex: 1 }} label={last ? S.finish : S.next} onPress={next} /> : (
              <>
                {!closed && <Button testID="study-hint-next" tone="line" style={{ flex: 1, paddingHorizontal: 6 }} busy={busy === "hint"} disabled={!!hints && hints.hints.length >= hints.total} label={!hints ? S.hintGive : hints.hints.length >= hints.total ? S.hintAll : S.hintNext} onPress={() => void hint()} />}
                <Button testID="study-check" style={{ flex: 1, paddingHorizontal: 6 }} busy={busy === "answer"} disabled={!choice} label={t("Periksa", "Check", "答え合わせ")} onPress={() => void check()} />
              </>
            )}
          </View>
        </Foot>
      )}
      <WordSheet word={word} from={S.room} close={() => setWord(null)} />
      <Sheet open={panel === "dict"} close={() => setPanel(null)} title={S.dictionary}><Dictionary text={dictText} from={S.room} /></Sheet>
      <Sheet open={panel === "more"} close={() => setPanel(null)} title={S.tools}>
        <Card>
          <Toggle first testID="more-red" title={S.redSheet} sub={t("Arti tertutup sampai ditekan", "Meanings stay hidden until tapped", "意味を隠します")} on={red} set={(v) => redAtom.set(v)} />
          <Choose title={S.translateTo} sub={langName(to)} list={LANGS.map((l) => ({ id: l.code, label: l.label }))} value={to} set={(c) => meanAtom.set(c === lang ? null : c)} />
          <Row testID="more-fav" title={S.marked} sub={t("Kata yang kamu simpan ke Favorit", "Words you saved to Favorites", "お気に入りに入れたことば")} onPress={() => { setPanel(null); router.push("/favorit"); }} />
        </Card>
        <Label>{S.font}</Label>
        <Chips list={(["s", "m", "l"] as Size[]).map((x) => ({ id: x, label: { s: t("Kecil", "Small", "小"), m: t("Sedang", "Medium", "中"), l: t("Besar", "Large", "大") }[x] }))} value={size} set={(v) => sizeAtom.set(v)} />
        <Notes s={s} item={item} exam={exam} label={`${name}, ${fill(S.questionN, { n: index + 1, m: s.items.length })}`} />
      </Sheet>
      <Modal visible={panel === "ask"} animationType="slide" onRequestClose={() => setPanel(null)}><Chat guest={false} full grow={() => setPanel(null)} close={() => setPanel(null)} question={{ id, rule: revealed ? undefined : S.askRule, quick: revealed ? [S.ask1, S.ask2, S.ask3] : [S.askBefore] }} /></Modal>
    </>
  );
}
/** Tangga bantuan soal mendengar: dengar dulu, lalu kata kunci, naskah, dan arti. */
function Ladder({ at, heard, set, words, missing }: { at: number; heard: number; set: (n: number) => void; words: { text: string | null } | null; missing: boolean }) {
  const { lang } = useSay();
  const S = textOf(lang).study;
  const need = [0, 1, 2, 2];
  return (
    <View style={{ gap: 8 }}>
      <Label>{S.ladder}</Label>
      <View style={{ flexDirection: "row", gap: 7 }}>
        {S.ladderSteps.map(([a, b], n) => {
          const off = heard < need[n];
          const on = at === n;
          return <Tap key={a} testID={`ladder-${n}`} disabled={off} accessibilityState={{ selected: on, disabled: off }} onPress={() => set(n)} style={{ flex: 1, minHeight: 58, borderRadius: 11, borderWidth: 1.5, borderColor: on ? C.indigo : C.edge, backgroundColor: on ? C.indigo : C.white, alignItems: "center", justifyContent: "center", padding: 4, opacity: off ? 0.5 : 1 }}><T bold size={13.5} color={on ? C.white : C.ink} style={{ textAlign: "center" }} maxFontSizeMultiplier={1}>{a}</T><T size={11.5} color={on ? C.white : C.ink} style={{ textAlign: "center" }} maxFontSizeMultiplier={1}>{b}</T></Tap>;
        })}
      </View>
      {words && (words.text ? <Keywords text={words.text} /> : <T>{S.noScript}</T>)}
      {missing && <T>{S.noScript}</T>}
    </View>
  );
}
function Keywords({ text }: { text: string }) {
  const { lang } = useSay();
  const S = textOf(lang).study;
  const got = useKeywords(text, lang);
  if (got.wait) return <ActivityIndicator color={C.indigo} />;
  if (!got.data?.length) return <T>{S.noWords}</T>;
  return <Card>{got.data.map((w, i) => <Row key={w.word + w.reading} first={!i} title={w.word} sub={[w.reading !== w.word && w.reading, w.mean].filter(Boolean).join(", ")} />)}</Card>;
}
/** Tersimpan di akun, sama dengan catatan di web. Tanpa internet dikirim belakangan. */
function Notes({ s, item, exam, label }: { s: Session; item: Item; exam: string; label: string }) {
  const { lang, t } = useSay();
  const S = textOf(lang).study;
  const key = `study:${item.question_id}`;
  const [text, setText] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    let alive = true;
    api<{ page?: { free?: string } } | null>(`/study/notes/one?key=${encodeURIComponent(key)}`).then((n) => alive && setText((x) => x ?? n?.page?.free ?? "")).catch(() => alive && setText((x) => x ?? ""));
    return () => {
      alive = false;
    };
  }, [key]);
  const save = () => {
    queue({ kind: "note", course: S.room, key, title: label, href: `/exam/study?exam=${exam}&s=${s.id}&q=${item.question_id}`, page: {}, steps: [], own: { free: (text ?? "").trim() }, open: true });
    setSaved(true);
  };
  return (
    <>
      <Label>{S.noteLabel}</Label>
      <TextInput testID="study-note" multiline editable={text !== null} accessibilityLabel={S.noteLabel} value={text ?? ""} onChangeText={(x) => { setText(x); setSaved(false); }} style={[kit.field, { minHeight: 90, paddingTop: 13, textAlignVertical: "top" }]} />
      <Button testID="study-note-save" tone="line" disabled={text === null || saved} label={saved ? t("Tersimpan", "Saved", "保存しました") : t("Simpan catatan", "Save the note", "メモを保存")} onPress={save} />
    </>
  );
}
const TONE = { alone: "#8fd0ab", helped: "#d5ecdf", again: C.yellow };
function Numbers({ s, now, open, done }: { s: Session; now: string; open: (q: string) => void; done: () => void }) {
  const { lang } = useSay();
  const S = textOf(lang).study;
  const of = (k: "alone" | "helped" | "again") => s.items.filter((i) => stateOf(s, i) === k).length;
  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
        <Label>{fill(S.score, { n: s.items.length })}</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{s.items.map((i, n) => { const k = stateOf(s, i); return <Tap key={i.question_id} testID={`no-${n + 1}`} accessibilityLabel={`${n + 1}. ${k ? S[k] : ""}`} onPress={() => open(i.question_id)} style={{ width: 46, height: 46, borderRadius: 12, borderWidth: i.question_id === now ? 2.5 : 1.5, borderColor: i.question_id === now ? C.ink : C.edge, backgroundColor: k ? TONE[k] : C.white, alignItems: "center", justifyContent: "center" }}><T bold maxFontSizeMultiplier={1.1}>{String(n + 1)}</T></Tap>; })}</View>
        <Card>{(["alone", "helped", "again"] as const).map((k, i) => <Row key={k} first={!i} title={S[k]} end={<View style={{ flexDirection: "row", gap: 9, alignItems: "center" }}><View style={{ width: 16, height: 16, borderRadius: 5, backgroundColor: TONE[k], borderWidth: 1, borderColor: "#00000022" }} /><T bold>{String(of(k))}</T></View>} />)}</Card>
      </ScrollView>
      <Foot><Button testID="study-result" label={S.seeResult} onPress={done} /></Foot>
    </>
  );
}
function Done({ s, exam, cat, back, again }: { s: Session; exam: string; cat: string; back: () => void; again: (list: Item[]) => void }) {
  const { lang, t } = useSay();
  const { study: S } = textOf(lang);
  const of = (k: "alone" | "helped" | "again" | null) => s.items.filter((i) => stateOf(s, i) === k);
  const [alone, helped, wrong, empty] = [of("alone"), of("helped"), of("again"), of(null)];
  const need = readyAt(s.items.length);
  const jft = exam === "jft";
  const name = cat === "all" ? textOf(lang).prep.allName : clsName(S, exam, cat as Cat);
  const label = (x: string[], v: Record<string, string | number>) => ({ title: fill(x[0], v), sub: fill(x[1], v) });
  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 14 }}>
        <View style={{ flexDirection: "row", gap: 9 }}>{([[alone, S.doneAlone, "alone"], [helped, S.doneHelped, "helped"], [wrong, S.doneAgain, "again"]] as const).map(([list, text, k]) => <View key={k} style={{ flex: 1, borderRadius: 15, backgroundColor: TONE[k], padding: 12 }}><T testID={`done-${k}`} jp size={28}>{String(list.length)}</T><T size={13.5}>{text}</T></View>)}</View>
        <T jp size={20}>{alone.length >= need ? (jft ? S.readyJft : S.readyTitle) : fill(jft ? S.almostJft : S.almost, { n: need - alone.length })}</T>
        {empty.length > 0 && <><T>{fill(S.notAll, { n: empty.length })}</T><Button tone="line" label={S.backToRoom} onPress={back} /></>}
        <Card>
          {wrong.length > 0 && <Row first testID="step-again" {...label(S.steps.again, { n: wrong.length })} onPress={() => again(wrong)} />}
          {helped.length > 0 && <Row first={!wrong.length} testID="step-alone" {...label(S.steps.helped, { n: helped.length })} onPress={() => { atomAlone.set(true); again(helped); }} />}
          {wrong.length > 0 && <Row title={t("Buka pelajarannya", "Open the lesson", "授業を開く")} sub={wrong[0].grammar_ja ?? typeOf(wrong[0])} onPress={() => void openLesson(wrong[0])} />}
          <Row first={!wrong.length && !helped.length} title={S.marked} onPress={() => router.push("/favorit")} />
          <Row {...label(jft ? S.steps.examJft : S.steps.exam, { x: name, n: need, m: s.items.length })} onPress={() => { ticketAtom.set((x) => ({ ...x, act: jft ? "sim" : "class", exam: jft ? "jft" : "jlpt", ...(!jft && { cat: cat === "all" ? null : (cat as Cat) }) })); router.dismissTo("/exam"); }} />
        </Card>
      </ScrollView>
      <Foot><Button testID="done-prep" label={t("Kembali ke Persiapan", "Back to Preparation", "準備にもどる")} onPress={() => { ticketAtom.set((x) => ({ ...x, act: "prep" })); router.dismissTo("/persiapan"); }} /></Foot>
    </>
  );
}
