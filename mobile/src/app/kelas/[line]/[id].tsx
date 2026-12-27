import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { build } from "@/lesson/build";
import { isLine, LINE, lineAtom, markDone, minutesAtom, useLine, type LineId } from "@/lesson/lines";
import { STEP, stepsOf, type Built, type Lesson, type StepId } from "@/lesson/model";
import { Boards } from "@/lesson/boards";
import { SKIN, Stage } from "@/lesson/stage";
import { CloseStep, FormStep, Goal, SceneStep, TryStep, type Mark } from "@/lesson/steps";
import { reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { addCards } from "@/lib/cards";
import { useSay } from "@/lib/i18n";
import { queue } from "@/lib/outbox";
import { schedule } from "@/lib/remind";
import { stop } from "@/lib/sound";
import { BOARDS, type Board } from "@/lib/texts";
import { Explain } from "@/room/explain";
import { RoomHead, TABS, type Tab, type Tool } from "@/room/head";
import { Material } from "@/room/material";
import { Note } from "@/room/note";
import { Practice } from "@/room/practice";
import { explainKeys, keyOf } from "@/room/target";
import { Tools } from "@/room/tools";
import { usePresence } from "@/ui/hooks";
import { useLift } from "@/ui/lift";
import { Foot, goBack } from "@/ui/page";
import { Button, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

export default function LessonScreen() {
  const p = useLocalSearchParams<{ line: string; id: string; tab?: string; drill?: string }>();
  const { lang, t } = useSay();
  const line: LineId = isLine(p.line) ? p.line : "intro";
  const minutes = useAtom(minutesAtom);
  const inset = useSafeAreaInsets();
  const [got, setGot] = useState<Built | { error: unknown } | null>(null);
  const [round, setRound] = useState(0);
  useEffect(() => lineAtom.set(line), [line]);
  useEffect(() => {
    let alive = true;
    setGot(null);
    build(line, p.id, lang, minutes)
      .then((b) => alive && setGot(b))
      .catch((error: unknown) => alive && setGot({ error }));
    return () => {
      alive = false;
    };
  }, [line, p.id, lang, minutes, round]);
  if (got && "lesson" in got && got.lesson) return <Room key={`${p.id}-${round}`} lesson={got.lesson} line={line} id={p.id} start={TABS.find((x) => x === p.tab) ?? "board"} drill={p.drill} />;
  return (
    <View style={{ flex: 1, backgroundColor: C.white, paddingTop: inset.top }}>
      <StatusBar style="dark" />
      <RoomHead title={LINE[line].name} line={line} id={p.id} />
      <Stage
        board={
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 18 }}>
            {!got ? <ActivityIndicator size="large" color={C.yellow} /> : <T size={18} style={{ textAlign: "center" }}>{"error" in got ? reason(got.error, t) : got.lesson === null ? got.why : ""}</T>}
            {got && "error" in got && <Button tone="yellow" label={t("Coba lagi", "Try again", "もう一度")} onPress={() => setRound((n) => n + 1)} />}
          </View>
        }
      />
      <Foot><Button label={t("Kembali", "Back", "もどる")} onPress={goBack} /></Foot>
    </View>
  );
}

function Room({ lesson, line, id, start, drill }: { lesson: Lesson; line: LineId; id: string; start: Tab; drill?: string }) {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>(start);
  const [tool, setTool] = useState<Tool | null>(null);
  usePresence(tab === "practice" ? "practice" : lesson.activity);
  useLift(tool || tab === "explain" || tab === "material" ? 12 : 88, lesson.title);
  const { stops } = useLine(line);
  const no = stops?.findIndex((x) => x.id === id) ?? -1;
  const next = stops?.[no + 1];
  const level = Number(/N(\d)/.exec(stops?.[no]?.group ?? "")?.[1] ?? 5);
  const steps = useMemo(() => stepsOf(lesson), [lesson]);
  const [at, setAt] = useState(0);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [q, setQ] = useState(0);
  const [board, setBoard] = useState<Board>("read");
  const step: StepId = steps[at];
  const saved = useRef(false);
  const move = (i: number) => {
    stop();
    setAt(i);
  };
  const show = (x: Tab) => {
    stop();
    setTool(null);
    setTab(x);
  };
  // Tombol kembali ponsel mundur satu langkah dulu, baru keluar
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (tab !== "board") show("board");
      else if (step === "form" && lesson.reading && board !== BOARDS[0]) turn(BOARDS[BOARDS.indexOf(board) - 1]);
      else if (at) move(at - 1);
      else return false;
      return true;
    });
    return () => sub.remove();
  }, [at, tab, board]);
  const right = marks.filter((m, i) => m?.picked === lesson.quiz[i].answer).length;
  const answered = marks.filter(Boolean).length;

  useEffect(() => {
    if (step !== "close" || saved.current) return;
    saved.current = true;
    addCards(lesson.cards);
    const wrong = lesson.quiz.flatMap((x, i) => (marks[i] && marks[i].picked !== x.answer ? [{ q: (x.stem ?? x.ask).slice(0, 300), a: x.options[x.answer].slice(0, 300) }] : [])).slice(0, 20);
    const key = keyOf(line, id);
    markDone(key);
    queue({ kind: "note", course: line, key, title: lesson.title, href: lesson.href, page: { ...lesson.note, wrong }, steps });
    if (line === "grammar") queue({ kind: "send", path: `/grammar/${id}/state`, method: "PUT", body: { status: "familiar", studied: true } });
    void schedule().catch(() => undefined);
  }, [step, lesson, line, id, marks, steps]);

  const last = q + 1 >= lesson.quiz.length;
  // Lima papan bacaan dilewati satu per satu, baru ke Situasi
  const nextBoard = step === "form" && lesson.reading ? BOARDS[BOARDS.indexOf(board) + 1] : undefined;
  const turn = (b: Board) => {
    stop();
    setBoard(b);
  };
  const forward = () => (nextBoard ? turn(nextBoard) : step === "try" && !last ? (stop(), setQ(q + 1)) : move(at + 1));
  const names = STEP;
  return (
    <KeyboardAvoidingView behavior="padding" enabled={tab === "note" || tool === "dict"} style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top }}>
      <StatusBar style="dark" />
      <RoomHead title={lesson.title} line={line} id={id} tab={tab} onTab={show} onTool={(x) => { stop(); setTool(x); }} />
      {tab === "board" ? (
        <>
          <Stage
            steps={
              <View style={{ flexDirection: "row", gap: 5 }}>
                {steps.map((x, i) => (
                  <Tap key={x} testID={`step-${x}`} accessibilityLabel={t(...names[x])} accessibilityState={{ selected: i === at }} disabled={x === "close" && i !== at && answered < lesson.quiz.length && at < steps.indexOf("try")} onPress={() => move(i)} style={{ flex: 1, minHeight: 38, gap: 3 }}>
                    <View style={{ height: 3, borderRadius: 2, backgroundColor: i === at ? SKIN.bar.now : i < at ? SKIN.bar.done : C.white }} />
                    <T bold={i === at} size={12.5} style={{ textAlign: "center", lineHeight: 18 }} numberOfLines={1} maxFontSizeMultiplier={1.1}>{t(...names[x])}</T>
                  </Tap>
                ))}
              </View>
            }
            board={step === "goal" ? <Goal lesson={lesson} /> : step === "form" && lesson.reading ? <Boards text={lesson.reading} at={board} set={turn} /> : step === "form" ? <FormStep lesson={lesson} /> : step === "scene" ? <SceneStep lesson={lesson} /> : step === "try" ? <TryStep key={q} q={lesson.quiz[q]} no={q + 1} of={lesson.quiz.length} mark={marks[q]} onPick={(i) => setMarks((m) => { const n = [...m]; n[q] = { picked: i }; return n; })} /> : <CloseStep lesson={lesson} right={right} of={answered} />}
          />
          <Foot>
            {step !== "close" ? (
              <Button testID="next" icon="next" label={step === "try" && !marks[q] ? t("Lewati", "Skip", "とばす") : step === "form" && lesson.reading && !nextBoard ? t("Lanjut ke Situasi", "On to the scene", "場面へ") : t("Lanjut", "Next", "次へ")} onPress={forward} />
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>
                {lesson.cards.length > 0 && <Button testID="to-cards" tone="line" style={{ flex: 1, paddingHorizontal: 8 }} label="Flash Card" onPress={() => { stop(); router.push({ pathname: "/kartu", params: { dari: "pelajaran", ids: lesson.cards.map((c) => c.id).join("|") } }); }} />}
                {next ? <Button testID="to-next" style={{ flex: 1.4, paddingHorizontal: 8 }} icon="next" label={t("Berikutnya", "Next lesson", "次の授業")} onPress={() => { stop(); router.replace({ pathname: "/kelas/[line]/[id]", params: { line, id: next.id } }); }} /> : <Button testID="to-next" style={{ flex: 1.4 }} label={t("Selesai", "Done", "終わる")} onPress={goBack} />}
              </View>
            )}
          </Foot>
        </>
      ) : tab === "explain" ? (
        <Explain keys={explainKeys(line, id, lesson)} />
      ) : tab === "practice" ? (
        <Practice line={line} id={id} lesson={lesson} level={level} start={drill} />
      ) : tab === "material" ? (
        <Material lesson={lesson} />
      ) : (
        <Note line={line} id={id} lesson={lesson} />
      )}
      {tool && <Tools tool={tool} set={setTool} close={() => { stop(); setTool(null); }} line={line} id={id} lesson={lesson} go={show} />}
    </KeyboardAvoidingView>
  );
}
