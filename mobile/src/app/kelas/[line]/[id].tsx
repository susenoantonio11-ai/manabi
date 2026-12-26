import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, View } from "react-native";
import { build } from "@/lesson/build";
import { LINE, isLine, markDone, stopsOf, lineData, type LineId } from "@/lesson/lines";
import { STEP_JA, stepsOf, type Built, type Lesson, type Minutes, type StepId } from "@/lesson/model";
import { SKIN, Stage } from "@/lesson/stage";
import { CloseStep, FormStep, Goal, SceneStep, TryStep, type Mark } from "@/lesson/steps";
import { reason } from "@/lib/api";
import { addCards } from "@/lib/cards";
import { useSay } from "@/lib/i18n";
import { queue } from "@/lib/outbox";
import { schedule } from "@/lib/remind";
import { stop } from "@/lib/sound";
import { IMG } from "@/ui/art";
import { usePresence } from "@/ui/hooks";
import { Button, Pic, Round, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

export default function LessonScreen() {
  const p = useLocalSearchParams<{ line: string; id: string; menit?: string }>();
  const { lang, t } = useSay();
  const line: LineId = isLine(p.line) ? p.line : "intro";
  const minutes: Minutes = p.menit === "25" ? 25 : p.menit === "45" ? 45 : 10;
  const [got, setGot] = useState<Built | { error: unknown } | null>(null);
  const [round, setRound] = useState(0);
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
  if (got && "lesson" in got && got.lesson) return <Room key={`${p.id}-${round}`} lesson={got.lesson} line={line} id={p.id} />;
  return (
    <Stage
      head={<Head title={LINE[line].name} />}
      board={
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 18 }}>
          {!got ? <ActivityIndicator size="large" color={C.indigo} /> : <T size={18} style={{ textAlign: "center" }}>{"error" in got ? reason(got.error, t) : got.lesson === null ? got.why : ""}</T>}
          {got && "error" in got && <Button tone="indigo" label={t("Coba lagi", "Try again", "もう一度")} onPress={() => setRound((n) => n + 1)} />}
        </View>
      }
      foot={<Button tone={SKIN.go} label={t("Kembali", "Back", "もどる")} onPress={leave} />}
    />
  );
}

const Head = ({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) => {
  const { t } = useSay();
  return (
    <View style={{ paddingHorizontal: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 52 }}>
        <Round icon="close" label={t("Keluar dari kelas", "Leave class", "授業を出る")} onPress={leave} color={SKIN.ink} testID="leave" />
        <View style={{ flex: 1 }}>
          <T jp size={19} color={SKIN.ink} numberOfLines={1}>{title}</T>
          {sub && <T size={14} color={SKIN.ink} numberOfLines={1}>{sub}</T>}
        </View>
      </View>
      {children}
    </View>
  );
};

function Room({ lesson, line, id }: { lesson: Lesson; line: LineId; id: string }) {
  const { lang, t } = useSay();
  usePresence(lesson.activity);
  const steps = useMemo(() => stepsOf(lesson), [lesson]);
  const [at, setAt] = useState(0);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [q, setQ] = useState(0);
  const step: StepId = steps[at];
  const saved = useRef(false);
  const go = (i: number) => {
    stop();
    setAt(i);
  };
  // Tombol kembali ponsel mundur satu langkah dulu, baru keluar
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!at) return false;
      go(at - 1);
      return true;
    });
    return () => sub.remove();
  }, [at]);
  const right = marks.filter((m, i) => m?.picked === lesson.quiz[i].answer).length;
  const answered = marks.filter(Boolean).length;

  useEffect(() => {
    if (step !== "close" || saved.current) return;
    saved.current = true;
    addCards(lesson.cards);
    const wrong = lesson.quiz.flatMap((x, i) => (marks[i] && marks[i].picked !== x.answer ? [{ q: (x.stem ?? x.ask).slice(0, 300), a: x.options[x.answer].slice(0, 300) }] : [])).slice(0, 20);
    const key = keyOf(line, id);
    markDone(key);
    queue({ kind: "note", course: line, key, title: `${lesson.title}`, href: lesson.href, page: { ...lesson.note, wrong }, steps });
    if (line === "grammar") queue({ kind: "send", path: `/grammar/${id}/state`, method: "PUT", body: { status: "familiar", studied: true } });
    void schedule().catch(() => undefined);
  }, [step, lesson, line, id, marks, steps]);

  const next = async () => {
    const stops = stopsOf(line, await lineData(line), [], lang);
    const i = stops.findIndex((x) => x.id === id);
    if (i >= 0 && i + 1 < stops.length) router.replace({ pathname: "/kelas/[line]/[id]", params: { line, id: stops[i + 1].id } });
    else leave();
  };
  const last = q + 1 >= lesson.quiz.length;
  const forward = () => (step === "try" && !last ? (stop(), setQ(q + 1)) : go(at + 1));
  const foot = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Tap accessibilityLabel={t("Tanya Manabi Sensei", "Ask Manabi Sensei", "マナビ先生に聞く")} testID="ask" onPress={() => { stop(); router.push({ pathname: "/tanya", params: { about: lesson.title } }); }} style={{ borderRadius: 32, borderWidth: 3, borderColor: C.yellow }}>
        <Pic source={IMG.sensei} style={{ width: 54, height: 54, borderRadius: 27 }} />
      </Tap>
      {step !== "close" ? (
        <Button testID="next" style={{ flex: 1 }} tone={SKIN.go} icon="next" label={step === "try" && !marks[q] ? t("Lewati", "Skip", "とばす") : t("Lanjut", "Next", "次へ")} onPress={forward} />
      ) : lesson.cards.length ? (
        <Button testID="to-cards" style={{ flex: 1 }} tone={SKIN.go} icon="next" label={t("Ulangi dengan kartu", "Review with cards", "カードで復習")} onPress={() => { stop(); router.dismissTo("/latihan"); }} />
      ) : (
        <Button testID="to-next" style={{ flex: 1 }} tone={SKIN.go} icon="next" label={t("Pelajaran berikutnya", "Next lesson", "次の授業")} onPress={() => void next()} />
      )}
    </View>
  );
  return (
    <Stage
      head={
        <Head title={lesson.title} sub={lesson.sub}>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {steps.map((x, i) => (
              <Tap key={x} testID={`step-${x}`} accessibilityLabel={STEP_JA[x]} accessibilityState={{ selected: i === at }} disabled={x === "close" && i !== at && answered < lesson.quiz.length && at < steps.indexOf("try")} onPress={() => go(i)} style={{ flex: 1, minHeight: 46, borderTopWidth: 6, borderColor: i === at ? SKIN.bar.now : i < at ? SKIN.bar.done : SKIN.bar.rest, alignItems: "center", justifyContent: "center" }}>
                <T jp size={15} color={SKIN.ink}>{STEP_JA[x]}</T>
              </Tap>
            ))}
          </View>
        </Head>
      }
      board={
        step === "goal" ? <Goal lesson={lesson} /> : step === "form" ? <FormStep lesson={lesson} /> : step === "scene" ? <SceneStep lesson={lesson} /> : step === "try" ? <TryStep key={q} q={lesson.quiz[q]} no={q + 1} of={lesson.quiz.length} mark={marks[q]} onPick={(i) => setMarks((m) => { const n = [...m]; n[q] = { picked: i }; return n; })} /> : <CloseStep lesson={lesson} right={right} of={answered} />
      }
      foot={foot}
    />
  );
}
/** Kunci yang sama dengan daftar stasiun di lines.ts. */
const keyOf = (line: LineId, id: string) =>
  line === "vocabulary" ? `lesson:vocab-${id.replace(/\.(\d+)$/, "-$1")}` : line === "kanji" ? `lesson:kanji-${id.replace(".", "-")}` : line === "grammar" ? `grammar:${id}` : `lesson:${line}-${id}`;
