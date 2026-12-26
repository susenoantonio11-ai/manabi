import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CATS, COUNTS, fill, isJft, isSim, LEVELS, textOf, type Brief, type Cat, type Lang } from "@/exam/model";
import { kindOf, quickOf, ticketAtom, useRules, useRun, type Act, type Ticket } from "@/exam/run";
import { reason, useLoad } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { useSay } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { Paper } from "@/ui/dots";
import { Card, Chips, Label, Row } from "@/ui/kit";
import { useLift } from "@/ui/lift";
import { Head } from "@/ui/page";
import { Button, Icon, Notice, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";
import { NAV } from "./_layout";

const put = (x: Partial<Ticket>) => ticketAtom.set((t) => ({ ...t, ...x }));

/** Smart Exam Room: pilih ujian, lalu masuk lewat satu kartu ujian 受験票. */
export default function Exam() {
  const { lang, t } = useSay();
  const inset = useSafeAreaInsets();
  useLift(NAV);
  const ticket = useAtom(ticketAtom);
  const { setup: S } = textOf(lang);
  const acts: { id: Act; name: string; sub: string }[] = [
    { id: "sim", name: t("Simulasi ujian", "Exam simulation", "模擬試験"), sub: t("Seperti hari ujian", "Like exam day", "本番と同じ") },
    { id: "prep", name: t("Persiapan", "Preparation", "準備"), sub: t("Soal per kategori", "Questions by category", "分野ごとの問題") },
    { id: "class", name: t("Ujian kelas", "Class exam", "授業テスト"), sub: t("Setelah satu modul", "After one module", "モジュールの後に") },
    { id: "quiz", name: t("Kuis", "Quiz", "クイズ"), sub: t("Beberapa soal saja", "Just a few questions", "少しだけ") },
  ];
  const { act } = ticket;
  const jft = (act === "sim" || act === "prep") && ticket.exam === "jft";
  const cats: (Cat | "all")[] = jft ? ["vocabulary", "grammar", "listening", "reading"] : [...CATS, "all"];
  const cat = jft && ticket.cat === "kanji" ? "vocabulary" : (ticket.cat ?? "all");
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top }}>
      <StatusBar style="dark" />
      <Head title="Smart Exam Room" about={t("Pilih ujianmu.", "Pick your exam.", "試験を選びましょう。")} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 96, gap: 14 }} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 9 }}>
          {[acts.slice(0, 2), acts.slice(2)].map((row, r) => (
            <View key={r} style={{ flexDirection: "row", gap: 9 }}>
              {row.map((x) => {
                const on = act === x.id;
                return (
                  <Tap key={x.id} testID={`act-${x.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${x.name}. ${x.sub}`} onPress={() => put({ act: x.id })} style={{ flex: 1, minHeight: 74, borderRadius: 16, borderWidth: 1.5, borderColor: on ? C.indigo : C.soft, backgroundColor: on ? C.indigo : C.white, paddingHorizontal: 14, paddingVertical: 11, justifyContent: "center" }}>
                    <T jp size={17} color={on ? C.white : C.ink}>{x.name}</T>
                    <T size={13.5} color={on ? C.white : C.ink}>{x.sub}</T>
                  </Tap>
                );
              })}
            </View>
          ))}
        </View>
        {(act === "sim" || act === "prep") && <Chips testID="exam" list={(["jlpt", "jft"] as const).map((x) => ({ id: x, label: act === "sim" ? S.kinds[x] : t(`Persiapan ${x.toUpperCase()}`, `${x.toUpperCase()} preparation`, `${x.toUpperCase()} 準備`) }))} value={ticket.exam} set={(exam) => put({ exam })} />}
        {act !== "sim" && <Chips testID="cat" per={jft ? 2 : 3} list={cats.map((c) => ({ id: c, label: c === "all" ? S.all : (jft ? S.jftCls : S.cls)[c] }))} value={cat} set={(c) => put({ cat: c === "all" ? null : c })} />}
        {!jft && <Chips testID="level" list={LEVELS.map((l) => ({ id: l, label: `N${l}` }))} value={ticket.level} set={(level) => put({ level })} />}
        {(act === "class" || act === "quiz") && <Chips testID="count" list={COUNTS[act].map((n) => ({ id: n, label: fill(S.questions, { n }) }))} value={ticket.count[act]} set={(n) => put({ count: { ...ticket.count, [act]: n } })} />}
        <Entry ticket={ticket} />
        <T size={14}>{t("Latihan, bukan ujian resmi.", "Practice, not the official exam.", "公式の試験ではありません。")}</T>
        <Recent />
      </ScrollView>
    </View>
  );
}

/** Kartu ujian. Satu-satunya tempat masuk ruang ujian. */
function Entry({ ticket }: { ticket: Ticket }) {
  const { lang, t } = useSay();
  const { setup: S } = textOf(lang);
  const { user, student } = useSession();
  const kind = kindOf(ticket);
  const quick = quickOf(ticket);
  const [seen, setSeen] = useState(true);
  useFocusEffect(useCallback(() => { setSeen(true); return () => setSeen(false); }, []));
  const { rules, custom } = useRules(kind, quick);
  const run = useRun(kind, quick, rules, seen && kind !== "prep");
  const p = run.plan;
  const name = kind === "jft" ? S.kinds.jft : kind === "jlpt" ? `${S.kinds.jlpt} N${quick.level}` : `${S.kinds[kind]} ${quick.exam === "jft" ? "JFT" : `N${quick.level}`}, ${quick.cat ? (quick.exam === "jft" ? S.jftCls : S.cls)[quick.cat] : S.all}`;
  const warn = !p || run.old ? null : !run.total ? S.none : run.tooFew ? fill(S.tooFew, { n: run.total }) : run.total < p.want ? fill(p.minutes ? S.few : S.fewFree, { a: run.total, b: p.want }) : null;
  const time = p ? (p.minutes ? fill(S.minutes, { n: p.minutes }) : t("Santai", "No rush", "ゆっくり")) : "…";
  return (
    <Paper style={{ borderRadius: 18 }}>
      <View style={{ backgroundColor: C.indigo, paddingHorizontal: 16, paddingVertical: 11, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <T jp size={20} color={C.white}>受験票</T>
        <T bold size={14.5} color={C.white} numberOfLines={1} style={{ flex: 1, textAlign: "right" }}>{student?.full_name ?? user?.display_name ?? ""}</T>
      </View>
      <View style={{ padding: 16, gap: 10 }}>
        <T testID="ticket-name" jp size={20}>{name}</T>
        {kind === "prep" ? <T>{t("Semua soal per bentuk soal, analisis, dan pembahasan soal yang salah.", "All questions by type, an analysis, and explanations of your mistakes.", "問題の形ごとの問題、分析、まちがえた問題の説明。")}</T> : run.old ? (
          <T>{run.chosen ? [fill(S.questions, { n: run.chosen.total }), run.chosen.in_progress ? fill(S.setOpen, { a: run.chosen.answered, b: run.chosen.total }) : fill(S.tMade + " {d}", { d: new Date(run.chosen.created_at).toLocaleDateString(lang) })].join(", ") : run.sets.data ? S.setGone : "…"}</T>
        ) : !p && run.error ? <><T>{reason(run.error, t)}</T><Button tone="line" label={S.tryAgain} onPress={run.retry} /></> : (
          <View style={{ gap: 5 }}>
            {isSim(kind) && p?.rows.filter((r) => r.on).map((r) => <Fact key={r.key} a={r.ja} b={`${fill(S.questions, { n: r.got })}${r.minutes && kind === "jlpt" ? `, ${fill(S.minutes, { n: r.minutes })}` : ""}`} />)}
            <Fact id="ticket-total" a={t("Jumlah soal", "Questions", "問題数")} b={p ? fill(S.questions, { n: run.total }) : "…"} />
            {!!run.total && <Fact a={S.time} b={time} />}
            {custom && <Fact a={S.mine} b={S.inUse} />}
          </View>
        )}
        {warn && <T size={14.5} bold>{warn}</T>}
        {!!run.startError && <Notice>{reason(run.startError, t)}</Notice>}
        {kind === "prep" ? <Button testID="exam-go" icon="next" label={t("Buka persiapan", "Open preparation", "準備を開く")} onPress={() => router.push("/persiapan")} /> : <Button testID="exam-go" icon="next" busy={run.busy} disabled={!run.ready} label={run.old && run.chosen?.in_progress ? S.goResume : kind === "quiz" ? S.startQuiz : S.enter} onPress={() => void run.start()} />}
        {kind !== "prep" && <Tap testID="tune" onPress={() => router.push("/atur")} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44 }}><Icon name="tune" size={19} /><T bold size={15.5} style={{ textDecorationLine: "underline" }}>{t("Atur lebih rinci", "More options", "細かく設定する")}</T></Tap>}
      </View>
    </Paper>
  );
}
const Fact = ({ a, b, id }: { a: string; b: string; id?: string }) => <View style={{ flexDirection: "row", gap: 12 }}><T size={15.5} style={{ flex: 1 }}>{a}</T><T testID={id} bold size={15.5}>{b}</T></View>;

const nameOf = (s: Brief, lang: Lang) => {
  const R = textOf(lang).room;
  return isJft(s) ? R.jft : s.mode === "mock" ? fill(R.sim, { n: s.level ?? "" }) : [s.mode === "random" ? R.quiz : R.classExam, s.level && `N${s.level}`].filter(Boolean).join(", ");
};
/** Yang belum selesai dulu, lalu hasil terakhir. Daftarnya pendek, sisanya dibuka lewat satu baris. */
function Recent() {
  const { lang, t } = useSay();
  const R = textOf(lang).room;
  const [all, setAll] = useState(false);
  const { data, error, reload } = useLoad<Brief[]>("/practice/sessions?limit=60");
  useFocusEffect(useCallback(() => reload(), [reload]));
  if (!data) return error ? null : <ActivityIndicator color={C.indigo} />;
  const mine = data.filter((s) => ["exam", "mock", "random"].includes(s.mode));
  const open = mine.filter((s) => s.status === "in_progress").slice(0, 3);
  const done = mine.filter((s) => s.status === "submitted" || s.status === "expired");
  return (
    <>
      {open.length > 0 && <><Label>{t("Belum selesai", "Not finished", "途中の試験")}</Label><Card>{open.map((s, i) => <Row key={s.id} first={!i} testID={`open-${i}`} title={nameOf(s, lang)} sub={fill(R.count, { a: s.answered, b: s.total_questions })} onPress={() => router.push({ pathname: "/ujian/[id]", params: { id: s.id } })} />)}</Card></>}
      <Label>{t("Hasil terakhir", "Latest results", "最近の結果")}</Label>
      {done.length ? <Card>
        {done.slice(0, all ? 30 : 3).map((s, i) => <Row key={s.id} first={!i} testID={`done-${i}`} title={nameOf(s, lang)} sub={`${fill(R.papersN, { a: s.correct_count ?? 0, b: s.total_questions })}, ${new Date(s.submitted_at ?? s.started_at).toLocaleDateString(lang)}`} onPress={() => router.push({ pathname: "/hasil/[id]", params: { id: s.id } })} />)}
        {done.length > 3 && !all && <Row testID="done-all" title={t("Lihat hasil lainnya", "See more results", "ほかの結果を見る")} onPress={() => setAll(true)} />}
      </Card> : <T>{t("Belum ada hasil. Selesaikan satu ujian, lalu hasilnya muncul di sini.", "No results yet. Finish an exam and it shows up here.", "まだ結果はありません。試験を終えるとここに出ます。")}</T>}
    </>
  );
}
