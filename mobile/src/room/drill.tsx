/** Mengerjakan soal satu per satu di papan hijau. Dipakai soal pelajaran, Soal JLPT, dan Soal JFT. */
import { useEffect, useState } from "react";
import { ActivityIndicator, BackHandler, Image, ScrollView, View } from "react-native";
import type { Question } from "@/lesson/model";
import { api, raw, reason, SITE } from "@/lib/api";
import type { Clip } from "@/lib/clips";
import { useSay } from "@/lib/i18n";
import { plain } from "@/lib/ruby";
import { stop, useSound } from "@/lib/sound";
import { Bar, Card, Chips, Sign } from "@/ui/kit";
import { Foot } from "@/ui/page";
import { Button, Icon, Notice, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

export type Item = { id: string; ask: string; passage?: string; stem?: string; sub?: string; image?: string; listen?: Clip[]; options: { id: string; text: string; sub?: string }[]; answer: string | null; why?: string; script?: string };
export type Pick = { picked: string; right: boolean | null };
type Session = { id: string; items: { question_id: string; prompt_ja: string | null; passage_ja: string | null; stem_ja: string; options: { id: string; text_ja: string }[]; answer: { selected_option_id: string | null; is_correct: boolean | null; correct_option_id: string | null } | null; explanation: string | null; audio_asset_id: string | null; audio_start_ms: number | null; audio_end_ms: number | null; image_asset_id: string | null; transcript_ja: string | null }[] };
export type ServerRun = Session;
export const media = (id: string) => `${SITE}/api/media?id=${id}`;

export const localItems = (quiz: Question[]): Item[] =>
  quiz.map((q, i) => ({ id: String(i), ask: q.ask, passage: q.passage ?? (q.stem && [...q.stem].length > 24 ? q.stem : undefined), stem: q.passage || (q.stem && [...q.stem].length <= 24) ? q.stem : undefined, sub: q.stemSub, listen: q.listen, options: q.options.map((text, j) => ({ id: String(j), text, sub: q.sub?.[j] })), answer: String(q.answer), why: q.why ?? [q.full, q.meaning].filter(Boolean).join("  ") }));
const serverItems = (s: Session): Item[] =>
  s.items.map((x) => ({
    id: x.question_id,
    ask: plain(x.prompt_ja ?? ""),
    passage: x.passage_ja ? plain(x.passage_ja) : undefined,
    stem: plain(x.stem_ja),
    image: x.image_asset_id ?? undefined,
    listen: x.audio_asset_id ? [{ file: media(x.audio_asset_id), name: `soal-${x.audio_asset_id}`, from: x.audio_start_ms === null ? undefined : x.audio_start_ms / 1000, to: x.audio_end_ms === null ? undefined : x.audio_end_ms / 1000 }] : undefined,
    options: x.options.map((o) => ({ id: o.id, text: plain(o.text_ja) })),
    answer: x.answer?.correct_option_id ?? null,
    why: x.explanation ?? undefined,
    script: x.transcript_ja ? plain(x.transcript_ja) : undefined,
  }));

/** Bacaan panjang dan soalnya dibuka bergantian, supaya keduanya terbaca di layar kecil. */
const long = (x: Item) => !!x.passage && !!x.stem && [...x.passage].length > 60;

export function Drill({ quiz, session, feedback, title, close }: { quiz?: Question[]; session?: Session; feedback: "each" | "end"; title: string; close: () => void }) {
  const { t } = useSay();
  const sound = useSound();
  const [items, setItems] = useState(() => (session ? serverItems(session) : localItems(quiz ?? [])));
  const [picks, setPicks] = useState<Record<string, Pick>>(() => Object.fromEntries((session?.items ?? []).flatMap((x) => (x.answer?.selected_option_id ? [[x.question_id, { picked: x.answer.selected_option_id, right: x.answer.is_correct }]] : []))));
  const [at, setAt] = useState(() => Math.max(0, items.findIndex((x) => !picks[x.id])));
  /** Soal yang bacaannya sedang dibuka, untuk bacaan panjang. */
  const [reading, setReading] = useState<string | null>(() => (long(items[at]) && !picks[items[at].id] ? items[at].id : null));
  const [ended, setEnded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      stop();
      close();
      return true;
    });
    return () => sub.remove();
  }, [close]);
  const q = items[at];
  const mark = picks[q.id] as Pick | undefined;
  const shown = !!mark && feedback === "each";
  const split = long(q);
  const read = split && reading === q.id;
  const pick = async (id: string) => {
    if (busy || (mark && feedback === "each")) return;
    if (!session) return setPicks({ ...picks, [q.id]: { picked: id, right: id === q.answer } });
    setBusy(id);
    setError(null);
    try {
      const s = await api<Session>(`/practice/sessions/${session.id}/answers`, { method: "POST", body: { question_id: q.id, option_id: id } });
      setItems(serverItems(s));
      const a = s.items.find((x) => x.question_id === q.id)?.answer;
      setPicks((p) => ({ ...p, [q.id]: { picked: id, right: a?.is_correct ?? null } }));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  };
  const next = async () => {
    stop();
    if (at + 1 < items.length) {
      const x = items[at + 1];
      if (long(x) && x.passage !== q.passage && !picks[x.id]) setReading(x.id); // bacaan baru dibaca dulu
      return setAt(at + 1);
    }
    if (session) {
      setBusy("end");
      setError(null);
      try {
        const s = await api<Session>(`/practice/sessions/${session.id}/submit`, { method: "POST" });
        setItems(serverItems(s));
        setPicks(Object.fromEntries(s.items.flatMap((x) => (x.answer?.selected_option_id ? [[x.question_id, { picked: x.answer.selected_option_id, right: x.answer.is_correct }]] : []))));
      } catch (e) {
        setError(e);
        return;
      } finally {
        setBusy(null);
      }
    }
    setEnded(true);
  };
  if (ended) {
    const right = items.filter((x) => picks[x.id]?.right).length;
    const wrong = items.filter((x) => !picks[x.id]?.right);
    return (
      <>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 90 }}>
          <Sign><T size={15}>{title}</T><T testID="drill-score" jp size={27}>{t(`${right} dari ${items.length} benar`, `${right} of ${items.length} right`, `${items.length}問中${right}問正解`)}</T></Sign>
          {!wrong.length && <T size={17}>{t("Semua benar. Lanjut ke pelajaran berikutnya.", "All right. On to the next lesson.", "全問正解です。次の授業へ進みましょう。")}</T>}
          {wrong.map((x) => (
            <Card key={x.id} style={{ padding: 16, gap: 6 }}>
              {x.ask ? <T size={14}>{x.ask}</T> : null}
              {x.stem || x.passage ? <T jp size={18} numberOfLines={6}>{x.stem ?? x.passage}</T> : null}
              <T bold>{t("Jawabannya: ", "Answer: ", "答え：")}{x.options.find((o) => o.id === x.answer)?.text ?? ""}</T>
              <T>{x.why || t("Penjelasannya belum ada.", "No explanation yet.", "説明はまだありません。")}</T>
            </Card>
          ))}
        </ScrollView>
        <Foot><Button testID="drill-done" label={t("Kembali ke Latihan", "Back to Practice", "練習にもどる")} onPress={close} /></Foot>
      </>
    );
  }
  return (
    <>
      <ScrollView key={q.id + String(read)} contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 90 }}>
        <View style={{ gap: 6 }}><T size={14}>{t(`Soal ${at + 1} dari ${items.length}`, `Question ${at + 1} of ${items.length}`, `${items.length}問中${at + 1}問目`)}</T><Bar value={(at + (mark ? 1 : 0)) / items.length} /></View>
        {split && <Chips testID="drill-view" list={[{ id: "read", label: t("Lihat bacaan", "Read the text", "文章") }, { id: "ask", label: t("Soal", "Question", "問題") }]} value={read ? "read" : "ask"} set={(v) => setReading(v === "read" ? q.id : null)} />}
        <Sign style={{ gap: 12 }}>
          {q.ask ? <T jp size={18}>{q.ask}</T> : null}
          {q.passage && (read || !split) && <T jp size={18} style={{ lineHeight: 31 }}>{q.passage}</T>}
          {q.image && <Picture id={q.image} />}
          {q.listen && (
            <Tap testID="drill-hear" accessibilityLabel={t("Dengarkan", "Listen", "聞く")} onPress={() => sound.toggle(`d${q.id}`, q.listen!)} style={{ alignSelf: "center", width: 70, height: 70, borderRadius: 35, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" }}><Icon name={sound.now === `d${q.id}` ? "stop" : "sound"} size={30} /></Tap>
          )}
          {q.stem && !read && <T jp size={[...q.stem].length > 14 ? 20 : 32} style={{ textAlign: [...q.stem].length > 14 ? "left" : "center" }}>{q.stem}</T>}
          {q.sub && <T>{q.sub}</T>}
        </Sign>
        {sound.failed && <Notice>{t("Suaranya belum bisa diputar. Periksa internetmu.", "This audio can't play yet. Check your connection.", "音声を再生できません。通信を確認してください。")}</Notice>}
        {!read && <View style={{ gap: 9 }}>
          {q.options.map((o, i) => {
            const good = shown && o.id === q.answer;
            const mine = mark?.picked === o.id;
            return (
              <Tap key={o.id} testID={`answer-${i}`} disabled={shown || !!busy} accessibilityState={{ selected: mine }} accessibilityLabel={o.text} onPress={() => void pick(o.id)} style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, borderWidth: 2, borderStyle: shown && mine && !good ? "dashed" : "solid", borderColor: good || mine ? C.indigo : C.edge, backgroundColor: good ? C.yellow : mine && !shown ? C.mist : C.white, paddingHorizontal: 14, paddingVertical: 10 }}>
                <T bold>{String(i + 1)}</T>
                <View style={{ flex: 1 }}><T jp size={18}>{o.text}</T>{o.sub ? <T size={14}>{o.sub}</T> : null}</View>
                {busy === o.id ? <ActivityIndicator color={C.indigo} /> : good && <Icon name="check" weight={3} />}
              </Tap>
            );
          })}
        </View>}
        {!!error && <Notice>{reason(error, t)}</Notice>}
        {shown && !read && (
          <Card style={{ padding: 16, gap: 6 }}>
            <T testID="drill-say" jp size={18}>{mark.right ? t("Benar.", "Correct.", "正解です。") : t("Belum tepat.", "Not quite.", "ちがいます。")}</T>
            <T>{q.why || t("Penjelasannya belum ada.", "No explanation yet.", "説明はまだありません。")}</T>
            {q.script && <T>{q.script}</T>}
          </Card>
        )}
      </ScrollView>
      <Foot>{read ? <Button testID="drill-ask" icon="next" label={t("Ke soalnya", "To the question", "問題へ")} onPress={() => setReading(null)} /> : <Button testID="drill-next" icon="next" busy={busy === "end"} disabled={!mark || (!!busy && busy !== "end")} label={at + 1 < items.length ? t("Lanjut", "Next", "次へ") : t("Lihat hasil", "See results", "結果を見る")} onPress={() => void next()} />}</Foot>
    </>
  );
}
/** Gambar soal: servernya memeriksa hak akses dulu. */
export function Picture({ id }: { id: string }) {
  const { t } = useSay();
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    raw(media(id)).then(async (r) => {
      const reader = new FileReader();
      reader.onload = () => alive && setUri(String(reader.result));
      reader.readAsDataURL(await r.blob());
    }).catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id]);
  if (failed) return <T>{t("Gambarnya belum bisa dibuka.", "The picture can't be opened.", "画像を開けません。")}</T>;
  return <View style={{ height: 210, borderRadius: 10, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>{uri ? <Image accessibilityLabel={t("Gambar soal", "Question picture", "問題の絵")} source={{ uri }} resizeMode="contain" style={{ width: "100%", height: 210 }} /> : <ActivityIndicator color={C.indigo} />}</View>;
}
