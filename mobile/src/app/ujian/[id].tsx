import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, BackHandler, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Aid } from "@/exam/aid";
import { clock, fill, isWrong, meaning, papersOf, partOf, picked, rulesIn, textOf, type Item } from "@/exam/model";
import { add, fixedAtom, heardAtom, kanaAtom, notesAtom, PX, sizeAtom, type Size } from "@/exam/notes";
import { optionTokens, Options, Passage, Player, Prompt, splits, stemTokens, Ja, type Mark } from "@/exam/question";
import { Reasons, LessonButton } from "@/exam/reasons";
import { useRoom, type RoomData } from "@/exam/room";
import { Sheet as AnswerSheet } from "@/exam/sheet";
import { coveredWord, readAloud, useLines } from "@/exam/study";
import { api, reason, useLoad } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { ttsClip } from "@/lib/clips";
import { useSay } from "@/lib/i18n";
import { langName, meanAtom, meanLang } from "@/lib/langs";
import { stop, useSound } from "@/lib/sound";
import { Dictionary } from "@/room/tools";
import { usePresence } from "@/ui/hooks";
import { Bar, Card, Chips, kit, Label, Row } from "@/ui/kit";
import { useLift } from "@/ui/lift";
import { Foot, goBack } from "@/ui/page";
import { Button, Icon, Notice, T, Tap } from "@/ui/parts";
import { Sheet, Toggle } from "@/ui/sheet";
import { C } from "@/ui/theme";

type View3 = "ask" | "tools" | "sheet";
type Ask = "out" | "section" | "submit" | "report" | "dict" | { part: string; ja: string } | null;

/** Satu ruang untuk simulasi JLPT, simulasi JFT, ujian kelas, kuis, dan soal yang diulang. */
export default function ExamRoom() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useSay();
  const room = useRoom(id);
  const { s, error } = room;
  useLift(88, undefined, true); // chat tidak tampil selama ujian
  usePresence(s ? (s.timer ? "exam" : "practice") : null);
  const done = !!s && s.status !== "in_progress";
  useEffect(() => {
    if (!done) return;
    stop();
    router.replace({ pathname: "/hasil/[id]", params: { id } });
  }, [done, id]);
  if (s && !done && room.item) return <Room room={room} item={room.item} id={id} />;
  return (
    <Frame>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
        {error ? <><Notice>{reason(error, t)}</Notice><Button tone="line" label={t("Coba lagi", "Try again", "もう一度")} onPress={room.retry} /><Button tone="line" label={t("Kembali", "Back", "もどる")} onPress={goBack} /></> : <ActivityIndicator color={C.indigo} size="large" />}
      </View>
    </Frame>
  );
}
function Frame({ children }: { children: ReactNode }) {
  const inset = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top }}><StatusBar style="dark" />{children}</View>;
}

function Room({ room, item, id }: { room: RoomData; item: Item; id: string }) {
  const s = room.s!;
  const { lang, t } = useSay();
  const { room: R, setup: S } = textOf(lang);
  const [view, setView] = useState<View3>("ask");
  const [ask, setAsk] = useState<Ask>(null);
  const [wide, setWide] = useState(false);
  const size = useAtom(sizeAtom);
  const kana = useAtom(kanaAtom);
  const heard = useAtom(heardAtom)[id] ?? [];
  const fixed = useAtom(fixedAtom)[id] ?? [];
  const rules = rulesIn(s);
  const kanaOk = rules?.aids.includes("furigana") ?? true;
  const quiz = s.mode === "random" && s.instant_feedback;
  /** Putaran kedua kuis: soal yang salah muncul lagi sampai benar. Nilainya tetap dari jawaban pertama. */
  const [again, setAgain] = useState<{ id: string; pick: string | null } | null>(null);
  const papers = useMemo(() => papersOf(s, s.items), [s]);
  const block = papers.flatMap((p) => p.blocks).find((b) => b.rows.some((r) => r.item.question_id === item.question_id));
  const section = s.timer?.sections[room.at];
  const title = s.source === "jft" ? R.jft : s.timer ? fill(R.sim, { n: s.level ?? "" }) : s.mode === "random" ? R.quiz : s.mode === "exam" ? R.classExam : t("Ulangi soal yang salah", "Retry missed questions", "まちがえた問題");
  const about = s.timer ? t(`Bagian ${room.at + 1} dari ${s.timer.sections.length}`, `Part ${room.at + 1} of ${s.timer.sections.length}`, `${s.timer.sections.length}部中${room.at + 1}部`) : s.level && s.source !== "jft" ? `N${s.level}` : "";
  const last = room.index === room.items.length - 1;
  const wrong = s.items.filter((i) => isWrong(i) && !fixed.includes(i.question_id));
  const allDone = s.items.every((i) => i.revealed);

  const out = () => (view !== "ask" ? setView("ask") : wide ? setWide(false) : setAsk("out"));
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      out();
      return true;
    });
    return () => sub.remove();
  });
  const go = (q: string) => {
    stop();
    setAgain(null);
    room.open(q);
    setView("ask");
  };
  const next = () => {
    stop();
    if (again || (quiz && allDone)) {
      // Yang berikutnya menurut urutan, lalu kembali ke awal, jadi semua soal kuning mendapat giliran
      const after = wrong.filter((i) => s.items.indexOf(i) > s.items.indexOf(item));
      const to = after[0] ?? wrong[0];
      if (!to) return void room.submit();
      setAgain({ id: to.question_id, pick: null });
      return room.open(to.question_id);
    }
    if (!last) return room.open(room.items[room.index + 1].question_id);
    if (allDone && !quiz) return void room.submit();
    setView("sheet");
  };
  const redo = again && again.id === item.question_id ? again : null;
  const choose = (o: string) => {
    if (!redo) return room.choose(o);
    if (redo.pick) return;
    setAgain({ ...redo, pick: o });
    if (o === item.answer?.correct_option_id) add(fixedAtom, id, item.question_id);
  };
  const shown = redo ? !!redo.pick : item.revealed;
  const markOf = (o: string): Mark => {
    const mine = (redo ? redo.pick : picked(item)) === o;
    if (shown && o === item.answer?.correct_option_id) return "key";
    if (shown && mine) return "wrong";
    return mine ? "mine" : undefined;
  };
  const low = room.remaining !== null && room.remaining < 300;
  const hurry = useMemo(() => (s.mode === "exam" && s.time_limit_seconds && !s.timer ? Math.round(s.time_limit_seconds / s.total_questions) : 0), [s]);
  const readTime = section ? section.limit_s : s.time_limit_seconds;

  return (
    <Frame>
      {!(wide && view === "ask") && (
        <View style={{ flexDirection: "row", alignItems: "center", minHeight: 58, paddingLeft: 8, paddingRight: 8, gap: 2 }}>
          <Tap testID="room-out" accessibilityLabel={view === "ask" ? t("Keluar dari ruang ujian", "Leave the exam room", "試験室を出る") : R.backTo} onPress={out} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon name={view === "ask" ? "close" : "back"} size={23} /></Tap>
          <View style={{ flex: 1 }}>
            <T jp size={18} numberOfLines={1} accessibilityRole="header">{view === "tools" ? R.tools : view === "sheet" ? R.sheet : title}</T>
            {view === "ask" && about ? <T size={13.5}>{about}</T> : view === "sheet" ? <T size={13.5}>{fill(R.count, { a: s.items.filter(picked).length, b: s.items.length })}</T> : null}
          </View>
          {room.remaining !== null && (
            <View accessible accessibilityLabel={`${R.left} ${clock(room.remaining)}`} style={{ flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 9, paddingHorizontal: 9, paddingVertical: 5, backgroundColor: low ? C.yellow : undefined }}><Icon name="clock" size={17} /><T bold size={16} maxFontSizeMultiplier={1.1}>{clock(room.remaining)}</T></View>
          )}
          {view === "ask" && <Tap testID="room-tools" accessibilityLabel={R.tools} onPress={() => setView("tools")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon name="tune" size={22} /></Tap>}
        </View>
      )}
      {!!room.news && (
        <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
          <Tap accessibilityLabel={t("Tutup kabar", "Dismiss", "閉じる")} onPress={room.clearNews}><Notice>{room.news === "section" ? t("Waktu bagian tadi habis. Sekarang bagian berikutnya.", "That part's time is up. This is the next part.", "時間になりました。次の部です。") : room.news === "time" ? t("Waktunya habis.", "Time is up.", "時間になりました。") : room.news === "unsaved" ? t("Jawabanmu belum tersimpan semua. Periksa internetmu, lalu coba lagi.", "Some answers aren't saved yet. Check your connection, then try again.", "まだ保存されていない答えがあります。通信を確認してください。") : reason(room.news.e, t)}</Notice></Tap>
        </View>
      )}
      {view === "ask" ? (
        <Question key={item.question_id} item={item} size={PX[size]} kana={kana && kanaOk} aids={rules?.aids ?? []} reveal={shown} header={
          <View style={{ backgroundColor: C.exam, paddingHorizontal: 20, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <T jp size={17}>{redo ? t("Dicoba lagi", "Try again", "もう一度") : s.timer ? (block?.ja ?? "") : s.source === "jft" ? (papers.find((p) => p.items.includes(item))?.ja ?? "") : fill(R.of, { a: room.index + 1, b: room.items.length })}</T>
              {hurry > 0 && !redo ? <T size={13}>{fill(R.pace, { n: hurry })}</T> : s.timer && block ? <Mean ja={block.ja.split("　")[1] ?? ""} /> : null}
            </View>
            {(s.timer || s.source === "jft" || redo) && <T testID="room-count" bold size={15}>{redo ? t(`${wrong.length} lagi`, `${wrong.length} left`, `あと${wrong.length}問`) : fill(R.count, { a: room.index + 1, b: room.items.length })}</T>}
            <Tap testID="room-full" accessibilityLabel={wide ? t("Tutup layar penuh", "Leave full screen", "全画面をやめる") : t("Layar penuh", "Full screen", "全画面")} onPress={() => setWide(!wide)} style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}><Icon name="full" size={19} /></Tap>
          </View>
        } bar={(room.index + 1) / room.items.length} hidden={wide}
          player={item.category === "listening" ? { used: s.config.audio_replay === "once" && !item.revealed && heard.includes(item.question_id), once: s.config.audio_replay === "once" && !item.revealed, onDone: () => add(heardAtom, id, item.question_id) } : undefined}
          options={(tokens, below) => <Options item={item} kana={kana && kanaOk} size={PX[size]} markOf={markOf} locked={redo ? !!redo.pick : item.revealed} onPick={choose} tokens={tokens} below={below} />}
          foot={<>
            {shown && (
              <Card style={{ padding: 16, gap: 8 }}>
                <T testID="room-say" jp size={18}>{(redo ? redo.pick : picked(item)) === item.answer?.correct_option_id ? t("Benar.", "Correct.", "正解です。") : t("Belum tepat.", "Not quite.", "ちがいます。")}</T>
                <Reasons item={item} own={!redo} />
                {quiz && isWrong(item) && !redo && <T size={14}>{R.retryBody}</T>}
              </Card>
            )}
            {!redo && <Tap testID="room-later" accessibilityRole="switch" accessibilityState={{ checked: item.marked }} onPress={() => void room.mark(item)} style={{ flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", minHeight: 44, paddingRight: 10 }}><Icon name="flag" size={20} fill={item.marked ? C.yellow : "none"} /><T bold size={15}>{item.marked ? t("Ditandai untuk ditinjau", "Marked for review", "見直しに登録済み") : R.later}</T></Tap>}
          </>}
          onDict={() => setAsk("dict")}
        />
      ) : view === "tools" ? (
        <Tools room={room} item={item} id={id} size={size} kana={kana} kanaOk={kanaOk} total={readTime} report={() => setAsk("report")} full={() => { setWide(true); setView("ask"); }} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 6, gap: 14 }}>
          <AnswerSheet papers={papers} now={item.question_id} open={(i) => go(i.question_id)} tone={quiz ? (i) => (isWrong(i) ? (fixed.includes(i.question_id) ? "green" : "yellow") : undefined) : (i) => (isWrong(i) ? "yellow" : undefined)} off={(p) => (p.sec?.status === "done" ? R.partDone : p.sec?.status === "pending" ? fill(R.partNext, { n: Math.round(p.sec.limit_s / 60) }) : null)} />
          <T size={14.5}>{R.tapNo}</T>
          {rules?.reveal === "part" && !s.timer && rules.parts.filter((p) => !rules.opened.includes(p.key) && s.items.some((i) => partOf(rules, i)?.key === p.key && picked(i))).map((p) => <Button key={p.key} tone="line" label={fill(S.openPart, { x: p.ja })} onPress={() => setAsk({ part: p.key, ja: p.ja })} />)}
        </ScrollView>
      )}
      {view === "ask" && !wide && (
        <Foot>
          <View style={{ flexDirection: "row", gap: 9 }}>
            <Tap testID="room-prev" disabled={!!redo || room.index === 0} accessibilityLabel={R.prev} onPress={() => { stop(); room.open(room.items[room.index - 1].question_id); }} style={{ width: 50, minHeight: 56, borderRadius: 14, borderWidth: 1.5, borderColor: C.edge, alignItems: "center", justifyContent: "center", opacity: redo || room.index === 0 ? 0.35 : 1 }}><Icon name="back" size={20} /></Tap>
            <Button testID="room-sheet" tone="line" style={{ flex: 1, paddingHorizontal: 6 }} label={R.sheet} onPress={() => { stop(); setView("sheet"); }} />
            <Button testID="room-next" style={{ flex: 1, paddingHorizontal: 6 }} busy={room.busy} disabled={redo ? !redo.pick : false} label={redo || !last ? t("Berikutnya", "Next", "次へ") : allDone ? t("Lihat hasil", "See results", "結果を見る") : t("Periksa lembar", "Check the sheet", "解答を確認")} onPress={next} />
          </View>
        </Foot>
      )}
      {view === "tools" && <Foot><Button testID="tools-back" tone="indigo" label={R.backTo} onPress={() => setView("ask")} /></Foot>}
      {view === "sheet" && (
        <Foot>
          <View style={{ flexDirection: "row", gap: 9 }}>
            <Button testID="sheet-back" tone="line" style={{ flex: 1, paddingHorizontal: 6 }} label={R.backTo} onPress={() => setView("ask")} />
            <Button testID="sheet-hand" style={{ flex: 1, paddingHorizontal: 6 }} busy={room.busy} label={s.timer && room.at < s.timer.sections.length - 1 ? R.finishPart : R.submit} onPress={() => setAsk(s.timer && room.at < s.timer.sections.length - 1 ? "section" : "submit")} />
          </View>
        </Foot>
      )}

      <Sheet open={ask === "out"} close={() => setAsk(null)} title={t("Keluar dari ruang ujian?", "Leave the exam room?", "試験室を出ますか？")}>
        <T>{s.timer ? t("Jawabanmu tersimpan. Waktunya berhenti selama kamu pergi, dan kamu bisa melanjutkan dari menu Exam Room.", "Your answers are saved. The clock stops while you're away, and you can continue from the Exam Room menu.", "答えは保存されています。時間は止まり、試験室のメニューから続けられます。") : room.remaining !== null ? t("Jawabanmu tersimpan, tetapi waktunya tetap berjalan.", "Your answers are saved, but the clock keeps running.", "答えは保存されていますが、時間は進み続けます。") : t("Jawabanmu tersimpan. Kamu bisa melanjutkan dari menu Exam Room.", "Your answers are saved. Continue from the Exam Room menu.", "答えは保存されています。試験室のメニューから続けられます。")}</T>
        <Button testID="out-yes" label={t("Keluar", "Leave", "出る")} onPress={() => { stop(); setAsk(null); void room.flush(); goBack(); }} />
        <Button tone="line" label={R.backTo} onPress={() => setAsk(null)} />
      </Sheet>
      <Sheet open={ask === "section" || ask === "submit"} close={() => setAsk(null)} title={ask === "section" ? fill(R.closePaper, { x: papers[room.at]?.ja ?? "" }) : R.handIn}>
        <HandIn items={s.timer ? room.items : s.items} />
        <T>{ask === "section" ? R.closeNote : R.handNote}</T>
        <Button testID="hand-yes" busy={room.busy} label={ask === "section" ? R.closeGo : R.submit} onPress={() => void (ask === "section" ? room.nextSection() : room.submit()).then((ok) => { setAsk(null); if (ok) setView("ask"); })} />
        <Button tone="line" label={R.backTo} onPress={() => setAsk(null)} />
      </Sheet>
      <Sheet open={typeof ask === "object" && !!ask} close={() => setAsk(null)} title={typeof ask === "object" && ask ? fill(S.openPart, { x: ask.ja }) : ""}>
        <T>{S.openPartAsk}</T>
        <Button busy={room.busy} label={S.openPartGo} onPress={() => typeof ask === "object" && ask && void room.openPart(ask.part).then(() => setAsk(null))} />
        <Button tone="line" label={S.cancel} onPress={() => setAsk(null)} />
      </Sheet>
      <Sheet open={ask === "dict"} close={() => setAsk(null)} title={t("Kamus", "Dictionary", "辞書")}><Dictionary text={[item.stem_ja, item.passage_ja].filter(Boolean).join("\n")} from="Smart Exam Room" /></Sheet>
      <Report open={ask === "report"} close={() => setAsk(null)} session={id} item={item} />
    </Frame>
  );
}
const Mean = ({ ja }: { ja: string }) => {
  const { lang } = useSay();
  const m = meaning(ja, lang);
  return m ? <T size={13}>{m}</T> : null;
};
function HandIn({ items }: { items: Item[] }) {
  const { lang } = useSay();
  const R = textOf(lang).room;
  const empty = items.filter((i) => !picked(i)).length;
  const marked = items.filter((i) => i.marked).length;
  return <><T bold size={17}>{empty ? fill(R.empties, { n: empty }) : R.allFilled}</T>{marked > 0 && <T>{fill(R.marks, { n: marked })}</T>}</>;
}

type Below = (id: string, n: number) => ReactNode;
/** Satu soal. Bacaan panjang punya dua tombol: Bacaan dan Soal. */
function Question({ item, size, kana, aids, reveal, header, bar, hidden, player, options, foot, onDict }: { item: Item; size: number; kana: boolean; aids: string[]; reveal: boolean; header: ReactNode; bar: number; hidden: boolean; player?: { used: boolean; once: boolean; onDone: () => void }; options: (tokens?: (n: number) => ReturnType<typeof optionTokens>, below?: Below) => ReactNode; foot: ReactNode; onDict: () => void }) {
  const { lang, t } = useSay();
  const S = textOf(lang).setup;
  const sound = useSound();
  const split = splits(item);
  const [side, setSide] = useState<"read" | "ask">(split && !picked(item) ? "read" : "ask");
  const [tr, setTr] = useState(false);
  const to = meanLang(useAtom(meanAtom));
  const passage = item.category === "listening" ? null : item.passage_ja;
  const said = useLines(item, passage, to, { kana: false, tr });
  const cover = reveal ? null : coveredWord(item);
  const helps = aids.filter((a) => a !== "furigana" && !(a === "reader" && item.category === "listening"));
  const lines = (list: { translation: string | null }[]) => (tr && list.some((x) => x.translation) ? <T size={15}>{list.map((x) => x.translation).filter(Boolean).join(" ")}</T> : null);
  const read = split && side === "read";
  return (
    <View style={{ flex: 1 }}>
      {!hidden && <Bar thin value={bar} />}
      {header}
      <ScrollView key={side} contentContainerStyle={{ padding: 20, paddingTop: 16, gap: 16, paddingBottom: 40 }}>
        {helps.length > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {helps.includes("reader") && <Aid icon={sound.now === "baca" ? "stop" : "sound"} label={sound.now === "baca" ? S.stop : S.listen} on={sound.now === "baca"} press={() => sound.toggle("baca", readAloud(item, passage).map(ttsClip))} />}
            {helps.includes("translation") && <Aid icon="lang" label={said.translating ? S.translating : S.aid.translation} on={tr} press={() => setTr(!tr)} />}
            {helps.includes("dictionary") && <Aid icon="book" label={S.aid.dictionary} on={false} press={onDict} />}
          </View>
        )}
        {tr && !!said.trError && <Notice>{S.trOff}</Notice>}
        {split && <Chips testID="room-side" list={[{ id: "read", label: t("Bacaan", "Text", "文章") }, { id: "ask", label: t("Soal", "Question", "問題") }]} value={side} set={setSide} />}
        {!split || read ? <><Prompt item={item} kana={kana} size={size} />{player && <Player item={item} used={player.used} onDone={player.onDone} note={player.once ? t("Hanya diputar sekali, seperti di ujian.", "Plays once, as in the exam.", "試験と同じで一度だけです。") : undefined} />}<Passage item={item} kana={kana} size={size} />{lines(said.lines.passage)}</> : null}
        {!read && (
          <>
            {item.stem_ja.trim() ? <Ja testID="q-stem" text={item.stem_ja} tokens={stemTokens(item)} kana={kana} size={size + 1} target={item.target_text} cover={cover} /> : null}
            {lines(said.lines.stem)}
            {options(undefined, tr && !cover ? (_, n) => (said.lines.options[n]?.translation ? <T size={14.5}>{said.lines.options[n].translation}</T> : null) : undefined)}
            {tr && said.lines.stem.some((x) => x.translation) && <T size={13}>{t(`Terjemahan AI, ${langName(to)}.`, `AI translation, ${langName(to)}.`, `AI翻訳（${langName(to)}）`)}</T>}
            {foot}
          </>
        )}
        {read && <Button testID="to-ask" tone="indigo" icon="next" label={t("Ke soalnya", "To the question", "問題へ")} onPress={() => setSide("ask")} />}
      </ScrollView>
    </View>
  );
}
function Tools({ room, item, id, size, kana, kanaOk, total, report, full }: { room: RoomData; item: Item; id: string; size: Size; kana: boolean; kanaOk: boolean; total: number | null; report: () => void; full: () => void }) {
  const { lang, t } = useSay();
  const R = textOf(lang).room;
  const s = room.s!;
  const notes = useAtom(notesAtom);
  // Peserta lain hanya dihitung server di simulasi
  const isSim = s.mode === "mock";
  const who = useLoad<{ display_name: string | null; others_active: number }>(isSim ? `/practice/sessions/${id}/participants` : null);
  const sec = s.timer?.sections[room.at];
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 6, gap: 14 }}>
      <Card>
        <Toggle first testID="tool-later" title={R.later} sub={t("Tandai soal yang sedang dibuka", "Mark the open question", "今の問題に印をつける")} on={item.marked} set={() => void room.mark(item)} />
        {kanaOk && <Toggle testID="tool-kana" title="Hiragana" sub={t("Cara baca di atas kanji", "Readings above kanji", "漢字の上に読み方")} on={kana} set={(v) => kanaAtom.set(v)} />}
        <Row testID="tool-full" title={t("Layar penuh", "Full screen", "全画面")} sub={t("Hanya soal yang tampil", "Only the question shows", "問題だけを表示")} onPress={full} />
        <Row testID="tool-report" title={R.report} sub={t("Teks, kunci, atau suaranya salah", "Wrong text, key, or audio", "文、答え、音声の間違い")} onPress={report} />
      </Card>
      <Label>{t("Ukuran huruf", "Text size", "文字の大きさ")}</Label>
      <Chips testID="tool-size" list={[{ id: "s", label: t("Kecil", "Small", "小") }, { id: "m", label: t("Sedang", "Medium", "中") }, { id: "l", label: t("Besar", "Large", "大") }]} value={size} set={(v) => sizeAtom.set(v)} />
      <Label>{t("Catatan", "Notes", "メモ")}</Label>
      <TextInput testID="tool-note" multiline accessibilityLabel={t("Catatan", "Notes", "メモ")} placeholder={t("Hanya tersimpan di ponsel ini", "Saved only on this phone", "この端末だけに保存されます")} placeholderTextColor="#4b5563" value={notes[id] ?? ""} onChangeText={(x) => notesAtom.set((all) => ({ ...all, [id]: x }))} style={[kit.field, { minHeight: 96, paddingTop: 13, textAlignVertical: "top" }]} />
      <Card>
        {isSim && <Row first title={t("Peserta", "Participants", "参加者")} end={<T bold size={15} style={{ maxWidth: 190, textAlign: "right" }}>{who.data ? `${who.data.display_name ?? t("Kamu", "You", "あなた")}${who.data.others_active ? t(`, ${who.data.others_active} lainnya`, `, ${who.data.others_active} others`, `、ほか${who.data.others_active}人`) : ""}` : "…"}</T>} />}
        {sec && <Row title={t("Bagian sekarang", "Current part", "今の部")} end={<T bold size={15}>{papersOf(s, s.items)[room.at]?.ja}</T>} />}
        <Row first={!isSim} title={R.left} end={<T bold size={15}>{room.remaining === null ? t("Tanpa batas", "No limit", "制限なし") : `${clock(room.remaining)}${total ? ` / ${fill(textOf(lang).setup.minutes, { n: Math.round(total / 60) })}` : ""}`}</T>} />
      </Card>
      {s.timer && <T size={14.5}>{t("Bagian yang sudah ditutup tidak bisa dibuka lagi.", "A closed part can't be reopened.", "閉じた部は開けません。")}</T>}
      {item.revealed && <LessonButton item={item} />}
    </ScrollView>
  );
}
const REASONS = ["text", "answer", "audio", "furigana", "other"] as const;
function Report({ open, close, session, item }: { open: boolean; close: () => void; session: string; item: Item }) {
  const { lang, t } = useSay();
  const [why, setWhy] = useState<(typeof REASONS)[number]>("text");
  const [note, setNote] = useState("");
  const [st, setSt] = useState<"busy" | "sent" | { e: unknown } | null>(null);
  const shut = () => {
    close();
    setSt(null);
    setNote("");
  };
  const names = { text: t("Teksnya", "The text", "文"), answer: t("Kuncinya", "The key", "答え"), audio: t("Suaranya", "The audio", "音声"), furigana: t("Hiragana", "Readings", "読み方"), other: t("Lainnya", "Other", "その他") };
  const send = async () => {
    setSt("busy");
    try {
      await api(`/practice/sessions/${session}/report`, { method: "POST", body: { question_id: item.question_id, reason: why, note: note.trim() || null } });
      setSt("sent");
    } catch (e) {
      setSt({ e });
    }
  };
  return (
    <Sheet open={open} close={shut} title={textOf(lang).room.report}>
      {st === "sent" ? <><Notice tone="ok">{t("Terkirim. Guru akan memeriksanya.", "Sent. A teacher will check it.", "送りました。先生が確認します。")}</Notice><Button tone="line" label={t("Tutup", "Close", "閉じる")} onPress={shut} /></> : (
        <>
          <T>{t("Apa yang salah?", "What's wrong?", "何が間違っていますか？")}</T>
          <Chips per={3} list={REASONS.map((x) => ({ id: x, label: names[x] }))} value={why} set={setWhy} />
          <TextInput multiline accessibilityLabel={t("Keterangan", "Details", "説明")} placeholder={t("Keterangan, boleh dikosongkan", "Details, optional", "説明（なくてもよい）")} placeholderTextColor="#4b5563" maxLength={500} value={note} onChangeText={setNote} style={[kit.field, { minHeight: 84, paddingTop: 13, textAlignVertical: "top" }]} />
          {st && typeof st === "object" && <Notice>{reason(st.e, t)}</Notice>}
          <Button busy={st === "busy"} label={t("Kirim laporan", "Send the report", "送る")} onPress={() => void send()} />
        </>
      )}
    </Sheet>
  );
}
