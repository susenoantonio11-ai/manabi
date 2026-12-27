/** Tab Latihan: hanya soal dari pelajaran yang sedang dibuka. */
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { build } from "@/lesson/build";
import type { LineId } from "@/lesson/lines";
import type { Lesson, Question } from "@/lesson/model";
import { shuffled } from "@/lesson/quiz";
import { api, reason, useLoad } from "@/lib/api";
import { ticketAtom } from "@/exam/run";
import { useSay } from "@/lib/i18n";
import { flat } from "@/lib/texts";
import { Card, Chips, Label, Row } from "@/ui/kit";
import { Foot } from "@/ui/page";
import { Button, Notice, T } from "@/ui/parts";
import { Drill, type ServerRun } from "./drill";
import { Speed } from "./speed";
import { scopeOf } from "./target";

type Kind = "jlpt" | "jft" | "speed" | "lesson" | "cards";
type Stock = { forms: { key: string; all: number; new: number; wrong: number }[]; open: { session_id: string; answered: number; total: number } | null };
export function Practice({ line, id, lesson, level, start: first }: { line: LineId; id: string; lesson: Lesson; level: number; /** Langsung membuka jenis latihan ini. */ start?: string }) {
  const { lang, t } = useSay();
  const scope = scopeOf(line, id, lesson);
  const text = lesson.reading;
  const [kind, setKind] = useState<Kind>(first === "speed" && lesson.reading ? "speed" : "lesson");
  const [count, setCount] = useState<number>(5);
  const [source, setSource] = useState<"all" | "new" | "wrong">("all");
  const [feedback, setFeedback] = useState<"each" | "end">("each");
  const [quiz, setQuiz] = useState<Question[]>(lesson.quiz);
  const [speed, setSpeed] = useState(first === "speed" && !!lesson.reading);
  const [stock, setStock] = useState<{ kind: Kind; data?: Stock; error?: unknown } | null>(null);
  const [run, setRun] = useState<{ quiz?: Question[]; session?: ServerRun; no: number } | null>(null);
  const [no, setNo] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const mine = useLoad<string[]>(scope ? "/practice/material/exams" : null);
  const exam = kind === "jlpt" || kind === "jft";
  const allowed = !exam || !!mine.data?.includes(kind);
  // Semua soal yang bisa disusun dari pelajaran ini, bukan hanya sebanyak waktunya
  useEffect(() => {
    let alive = true;
    build(line, id, lang, 45).then((b) => alive && b.lesson && setQuiz(b.lesson.quiz)).catch(() => undefined); // tanpa internet: soal yang sudah ada tetap dipakai
    return () => {
      alive = false;
    };
  }, [line, id, lang]);
  const ask = JSON.stringify(scope);
  useEffect(() => {
    if (!exam || !allowed) return;
    let alive = true;
    setStock(null);
    api<Stock>("/practice/material/overview", { method: "POST", body: { ...(JSON.parse(ask) as object), exam: kind } })
      .then((data) => alive && setStock({ kind, data }))
      .catch((e: unknown) => alive && setStock({ kind, error: e }));
    return () => {
      alive = false;
    };
  }, [exam, allowed, kind, ask, no]);
  // Kuis isi bacaan hanya pertanyaan tentang isinya, soal katanya ada di Coba dan Flash Card
  const own = text ? quiz.slice(0, text.quiz.length) : quiz;
  const have = kind === "speed" ? 1 : kind === "lesson" ? own.length : exam ? (stock?.data?.forms.reduce((n, f) => n + f[source], 0) ?? 0) : lesson.cards.length;
  const n = Math.min(count || 100, have);
  const start = async () => {
    if (kind === "speed") return setSpeed(true);
    if (kind === "cards") return router.push({ pathname: "/kartu", params: { dari: "pelajaran", ids: lesson.cards.map((c) => c.id).join("|") } });
    if (kind === "lesson") return setRun({ quiz: shuffled(own).slice(0, n), no });
    setBusy(true);
    setError(null);
    try {
      const session = await api<ServerRun>("/practice/material/start", { method: "POST", body: { ...scope, exam: kind, title: `${lesson.title}, ${lesson.sub}`.slice(0, 160), level, count: n, source, feedback } });
      setRun({ session, no });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  const resume = async () => {
    setBusy(true);
    setError(null);
    try {
      setRun({ session: await api<ServerRun>(`/practice/sessions/${stock!.data!.open!.session_id}`), no });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  if (speed && text) return <Speed title={flat(text.title)} lines={text.lines.map((l) => l[0])} close={() => setSpeed(false)} />;
  if (run) return <Drill key={run.no} quiz={run.quiz} session={run.session} feedback={feedback} title={lesson.title} close={() => { setRun(null); setNo(no + 1); }} />;
  const kinds: { id: Kind; label: string }[] = [
    ...(scope ? [{ id: "jlpt" as const, label: t("Soal JLPT", "JLPT questions", "JLPT問題") }, { id: "jft" as const, label: t("Soal JFT", "JFT questions", "JFT問題") }] : []),
    ...(text ? [{ id: "speed" as const, label: t("Baca cepat", "Speed reading", "速読") }] : []),
    { id: "lesson", label: text ? t("Kuis isi bacaan", "Comprehension quiz", "内容クイズ") : t("Soal pelajaran", "Lesson questions", "授業の問題") },
    ...(lesson.cards.length ? [{ id: "cards" as const, label: "Flash Card" }] : []),
  ];
  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 90 }}>
        <Label>{t(`Soal dari ${lesson.title}`, `Questions on ${lesson.title}`, `「${lesson.title}」の問題`)}</Label>
        <Chips testID="kind" per={2} list={kinds} value={kind} set={setKind} />
        {!allowed ? (
          mine.error && !mine.data ? <Notice>{reason(mine.error, t)}</Notice> : mine.data ? <Notice>{t("Materi tidak tersedia untuk program ini.", "This material is not available for your program.", "この教材は、受講中のプログラムでは使えません。")}</Notice> : null
        ) : kind === "cards" ? (
          <T>{t(`${have} kartu dari pelajaran ini.`, `${have} cards from this lesson.`, `この授業のカード${have}枚。`)}</T>
        ) : kind === "speed" ? (
          <T>{t("Hitung berapa huruf yang bisa kamu baca dalam satu menit.", "See how many characters you read in a minute.", "一分間に何字読めるか、はかりましょう。")}</T>
        ) : (
          <>
            <Label>{t("Berapa soal?", "How many questions?", "何問解きますか")}</Label>
            <Chips testID="count" list={[...(kind === "lesson" && text ? [1] : [5, 10, 20]).map((x) => ({ id: x, label: String(x) })), { id: 0, label: t("Semua", "All", "全部") }]} value={count} set={setCount} />
            {exam && <><Label>{t("Ambil dari", "Take from", "どこから")}</Label><Chips testID="from" list={[{ id: "all" as const, label: t("Semua", "All", "全部") }, { id: "new" as const, label: t("Belum pernah", "Not done yet", "まだの問題") }, { id: "wrong" as const, label: t("Pernah salah", "Got wrong", "間違えた問題") }]} value={source} set={setSource} /></>}
            <Label>{t("Pembahasan muncul", "Show explanations", "解説を見る")}</Label>
            <Chips testID="feedback" list={[{ id: "each" as const, label: t("Setelah tiap soal", "After each question", "1問ごと") }, { id: "end" as const, label: t("Di akhir", "At the end", "最後に") }]} value={feedback} set={setFeedback} />
            {exam && stock?.error ? <Notice>{reason(stock.error, t)}</Notice> : null}
            {(!exam || stock?.data) && <T>{have ? t(`Tersedia ${have} soal dari materi ini.`, `${have} questions on this material.`, `この教材の問題は${have}問あります。`) : t("Belum ada soal seperti ini untuk materi ini.", "No questions like this for this material yet.", "この教材には、まだこの種類の問題がありません。")}</T>}
            {exam && stock?.data?.open && <Button tone="line" label={t(`Lanjutkan yang tadi, ${stock.data.open.answered} dari ${stock.data.open.total}`, `Continue, ${stock.data.open.answered} of ${stock.data.open.total}`, `続きから（${stock.data.open.total}問中${stock.data.open.answered}問）`)} onPress={() => void resume()} />}
          </>
        )}
        {text && <Card><Row first testID="all-reading" title={t("Mau soal dari semua bacaan?", "Questions from every text?", "全部の読解問題を解く")} sub={t("Buka Persiapan", "Open Preparation", "試験準備を開く")} onPress={() => { ticketAtom.set((x) => ({ ...x, act: "prep", exam: "jlpt", level: text.level, cat: "reading" })); router.push("/persiapan"); }} /></Card>}
        {!!error && <Notice>{reason(error, t)}</Notice>}
        {exam && <T size={14}>{t("Ini latihan, bukan ujian resmi.", "This is practice, not the official exam.", "これは練習です。公式の試験ではありません。")}</T>}
        <View />
      </ScrollView>
      <Foot><Button testID="drill-start" icon="next" busy={busy} disabled={!allowed || !have} label={kind === "speed" ? t("Buka Baca cepat", "Open speed reading", "速読を開く") : kind === "cards" ? t("Buka Flash Card", "Open Flash Card", "フラッシュカードを開く") : t(`Mulai ${n} soal`, `Start ${n} questions`, `${n}問を始める`)} onPress={() => void start()} /></Foot>
    </>
  );
}
