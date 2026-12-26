/** Empat bagian halaman Reading Master Class. Bisa dicoba tanpa akun. */
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useLine } from "@/lesson/lines";
import PAGE from "@/content/readpage.json";
import { reason, useLoad } from "@/lib/api";
import { atom, useAtom } from "@/lib/atom";
import { wordMean, type Word } from "@/lib/cards";
import { go, web } from "@/lib/go";
import { LOCALE, pick, useSay } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { flat, lessonOf, letters, NEWS, speedAtom } from "@/lib/texts";
import { Bridge } from "@/ui/bridge";
import { Enter } from "@/ui/enter";
import { Card, Chips, Label, Row } from "@/ui/kit";
import { NewsList } from "@/ui/news";
import { Page } from "@/ui/page";
import { Button, Icon, Notice, Sources, T, Tap, WebLink } from "@/ui/parts";
import { C } from "@/ui/theme";

export default function Part() {
  const { part } = useLocalSearchParams<{ part: string }>();
  return part === "kertas" ? <Papers /> : part === "berita" ? <News /> : part === "target" ? <Goal /> : <Core />;
}

type Piece = { text: string; part?: string; core?: boolean };
const colorOf = (id?: string) => PAGE.parts.find((p) => p.id === id)?.color;
/** Tulisan Jepang dipotong per huruf, bahasa lain per kata, supaya warnanya turun baris dengan rapi. */
const Pieces = ({ list, ja }: { list: Piece[]; ja?: boolean }) => (
  <T jp={ja} size={ja ? 20 : 15.5} style={{ lineHeight: ja ? 36 : 27 }}>
    {list.map((x, i) => <T key={i} jp={ja} size={ja ? 20 : 15.5} style={[{ lineHeight: ja ? 36 : 27, backgroundColor: colorOf(x.part) }, x.core && { textDecorationLine: "underline", textDecorationColor: C.red }]}>{x.text}</T>)}
  </T>
);
function Core() {
  const { lang, t } = useSay();
  const [on, setOn] = useState(PAGE.parts.map((p) => p.id));
  const bit = PAGE.parts.reduce((n, p, i) => n + (on.includes(p.id) ? 1 << i : 0), 0);
  const s = PAGE.bridge[bit] as Record<"ja" | "id" | "en", Piece[]>;
  const all = on.length === PAGE.parts.length;
  const said = (l: Piece[]) => l.map((x) => x.text).join("");
  const rows = [0, 2, 4].map((i) => PAGE.parts.slice(i, i + 2));
  return (
    <Page title={t("Kalimat panjang, intinya satu", "Long sentence, one core", "長い文も、中心はひとつ")} about={t("Tekan warna untuk melepas keterangan", "Tap a color to remove a detail", "色を押すと説明が外れます")} foot={<Button testID="core-all" tone="line" label={all ? t("Sisakan intinya", "Keep the core", "中心だけ残す") : t("Tambahkan semua", "Add everything", "全部つける")} onPress={() => setOn(all ? [] : PAGE.parts.map((p) => p.id))} />}>
      <Bridge on={(p) => on.includes(p)} label={said(s[lang === "ja" ? "ja" : lang])} />
      <Card style={{ padding: 16, gap: 6 }}>
        <View testID="core-ja"><Pieces ja list={s.ja} /></View>
        {lang !== "ja" && <Pieces list={s[lang]} />}
        <T size={14}>{t(`${letters(said(s.ja))} huruf. Garis merah menandai intinya.`, `${letters(said(s.ja))} characters. The red line marks the core.`, `${letters(said(s.ja))}字。赤い線が中心です。`)}</T>
      </Card>
      <View style={{ gap: 9 }}>
        {rows.map((row, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 9 }}>
            {row.map((p) => {
              const yes = on.includes(p.id);
              return <Tap key={p.id} testID={`core-${p.id}`} accessibilityState={{ selected: yes }} accessibilityLabel={pick(lang, p.ask)} onPress={() => setOn(yes ? on.filter((x) => x !== p.id) : [...on, p.id])} style={{ flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: yes ? C.indigo : C.edge, backgroundColor: yes ? p.color : C.white, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 12 }}>{yes && <Icon name="check" size={17} weight={2.8} />}<T bold size={14.5} style={{ flexShrink: 1 }}>{pick(lang, p.ask)}</T></Tap>;
            })}
            {row.length < 2 && <View style={{ flex: 1 }} />}
          </View>
        ))}
      </View>
    </Page>
  );
}

function Papers() {
  const { lang, t } = useSay();
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const p = PAGE.papers[at];
  const r = lessonOf(p.id)!;
  const right = picked === p.answer;
  const line = picked === null ? null : r.lines[picked];
  return (
    <Page title={t("Jawabannya ada di satu baris", "The answer is on one line", "答えは一行にある")} about={t("Tekan baris yang menjawab", "Tap the line that answers", "答えの行を押しましょう")} foot={<Enter testID="paper-enter" label={t(`Masuk kelas N${r.level}`, `Enter the N${r.level} class`, `N${r.level}の授業へ`)} to={() => go(`/kelas/reading/${r.id}`)} />}>
      <Chips testID="paper" list={PAGE.papers.map((x, i) => ({ id: i, label: `N${lessonOf(x.id)!.level}` }))} value={at} set={(i) => { setAt(i); setPicked(null); setHint(false); }} />
      <View style={{ borderRadius: 16, backgroundColor: C.now, borderWidth: 1.5, borderColor: C.yellow, padding: 15, gap: 3 }}><T size={14}>{t("Pertanyaan", "Question", "問題")}</T><T jp size={18}>{pick(lang, p.ask)}</T></View>
      <Card style={{ padding: 12, gap: 6 }}>
        <T jp size={21} style={{ textAlign: "center", paddingVertical: 6 }}>{flat(r.title)}</T>
        {r.lines.map(([ja], i) => {
          const me = i === picked;
          return <Tap key={i} testID={`paper-line-${i}`} accessibilityLabel={ja} accessibilityState={{ selected: me }} onPress={() => setPicked(i)} style={{ minHeight: 46, justifyContent: "center", borderRadius: 11, borderWidth: 2, borderStyle: me && !right ? "dashed" : "solid", borderColor: me ? (right ? C.green : C.edge) : "transparent", backgroundColor: me && right ? "#d5efe0" : C.white, paddingHorizontal: 10, paddingVertical: 6 }}><T jp size={17} style={{ lineHeight: 28 }}>{ja}</T></Tap>;
        })}
      </Card>
      <Card style={{ padding: 15, gap: 3 }}>
        <T testID="paper-say" bold>{line ? (right ? t("Benar, ini barisnya.", "Right, this is the line.", "正解です。この行です。") : t("Bukan baris ini.", "Not this line.", "この行ではありません。")) : t("Tekan salah satu baris di kertas.", "Tap a line on the paper.", "文章の行をひとつ押しましょう。")}</T>
        <T>{line ? (lang === "ja" ? line[0] : pick(lang, line.slice(1))) : t("Arti baris yang kamu tekan muncul di sini.", "The meaning of the line appears here.", "押した行がここに出ます。")}</T>
        {hint && !right && <T>{pick(lang, p.hint)}</T>}
      </Card>
      {!hint && !right && <Button testID="paper-hint" tone="line" label={t("Beri petunjuk", "Give me a hint", "ヒントを見る")} onPress={() => setHint(true)} />}
      <T size={14}>{r.revision ? t("Kutipan berita, teksnya tidak diubah. Level adalah perkiraan.", "A news excerpt, unchanged. The level is an estimate.", "ニュースの引用です。レベルは目安です。") : t("Bacaan ini ditulis MANABI dengan bantuan AI. Level adalah perkiraan.", "This text was written by MANABI with the help of AI. The level is an estimate.", "この文章はAIの助けを借りてMANABIが書きました。レベルは目安です。")}</T>
      {r.revision ? <WebLink label={t("Sumber berita ini", "Source of this article", "このニュースの出典")} href={`/sources#berita-${r.revision}`} /> : null}
    </Page>
  );
}

function News() {
  const { t } = useSay();
  const { state } = useSession();
  return (
    <Page title={t("Berita Jepang asli", "Real Japanese news", "本物の日本語ニュース")} about={t("Hiragana, suara, dan terjemahan", "Hiragana, audio, and translation", "ひらがな、音声、翻訳")} foot={<Button testID="all-news" tone="line" label={t("Semua berita", "All news", "すべてのニュース")} onPress={() => router.push("/artikel")} />}>
      <NewsList list={NEWS.slice(0, 3)} />
      {state === "in" && <SavedWord />}
      <T size={14}>{t("Menit membaca tersimpan di ponsel ini.", "Reading minutes are kept on this phone.", "読んだ時間はこの端末に保存されます。")}</T>
      <Sources kind="all" />
    </Page>
  );
}
/** Satu kata tersimpan yang dicoba diingat dulu. */
function SavedWord() {
  const { lang, t } = useSay();
  const st = useLoad<{ items: Word[] }>("/vocab/my?bookmarked=true&limit=200");
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const list = st.data?.items;
  const w = list?.[at % (list.length || 1)];
  return (
    <>
      <Label>{t("Kata yang kamu simpan", "Words you saved", "保存したことば")}</Label>
      {!list ? (st.error ? <Notice>{reason(st.error, t)}</Notice> : <ActivityIndicator color={C.indigo} />) : !w ? (
        <T>{t("Belum ada. Tekan satu kata di dalam bacaan, lalu simpan ke Favorit.", "None yet. Tap a word in a text, then save it.", "まだありません。文章のことばを押して保存しましょう。")}</T>
      ) : (
        <>
          <Card style={{ padding: 16, flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1 }}>{w.reading !== w.term && <T size={14}>{w.reading}</T>}<T testID="saved-word" jp size={28}>{w.term}</T>{open && <T testID="saved-mean" bold>{wordMean(w, lang)}</T>}</View>
            <Tap testID="saved-see" onPress={() => { if (open) setAt(at + 1); setOpen(!open); }} style={{ minHeight: 46, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5, borderColor: C.edge, justifyContent: "center" }}><T bold size={14.5}>{open ? t("Kata lain", "Next word", "次へ") : t("Lihat artinya", "Show meaning", "意味を見る")}</T></Tap>
          </Card>
          <Button testID="saved-again" tone="line" label={t("Ulangi kata", "Review these words", "復習する")} onPress={() => router.push({ pathname: "/kartu", params: { jenis: "kotoba", dari: "favorit" } })} />
        </>
      )}
    </>
  );
}

const goalAtom = atom("read-goal", { minutes: 10, pace: 200 }, true);
const DAYS = 90;
function Goal() {
  const { lang, t } = useSay();
  const goal = useAtom(goalAtom);
  const speed = useAtom(speedAtom);
  const { state } = useSession();
  const { stops, at } = useLine("reading");
  const next = lessonOf(stops![at].id)!;
  const paces = [...new Set([100, 200, 300, ...(speed ? [speed.last] : [])])];
  const num = (n: number) => n.toLocaleString(LOCALE[lang]);
  const until = new Date(Date.now() + DAYS * 864e5).toLocaleDateString(LOCALE[lang], { day: "numeric", month: "long", year: "numeric" });
  const total = DAYS * goal.minutes * goal.pace;
  const news = Math.round(NEWS.reduce((n, x) => n + x.chars, 0) / NEWS.length);
  return (
    <Page title={t("Target 90 hari", "90 day goal", "90日の目標")} about={t("Berapa yang bisa kamu baca?", "How much can you read?", "どのくらい読めますか。")} foot={<Enter testID="goal-plan" label={t("Buat rencana belajar", "Make a study plan", "学習計画を作る")} to={() => web(`/planner?tab=buat&level=${next.level}`)} />}>
      <Label>{t("Waktu membaca setiap hari", "Reading time each day", "一日の読む時間")}</Label>
      <Chips testID="goal-min" list={[5, 10, 20].map((m) => ({ id: m, label: t(`${m} menit`, `${m} min`, `${m}分`) }))} value={goal.minutes} set={(minutes) => goalAtom.set((g) => ({ ...g, minutes }))} />
      <Label>{t("Kecepatan membacamu per menit", "Your reading speed per minute", "一分間に読む字数")}</Label>
      <Chips testID="goal-pace" per={3} list={paces.map((p) => ({ id: p, label: speed?.last === p ? t(`${p} (hasilku)`, `${p} (mine)`, `${p}（私）`) : t(`${p} huruf`, `${p} chars`, `${p}字`) }))} value={goal.pace} set={(pace) => goalAtom.set((g) => ({ ...g, pace }))} />
      <View style={{ borderRadius: 18, backgroundColor: C.indigo, padding: 18, gap: 4 }}>
        <T color={C.white}>{t(`Dalam 90 hari, sampai ${until}, kamu sudah membaca`, `In 90 days, by ${until}, you will have read`, `90日後の${until}までに読める字数`)}</T>
        <T testID="goal-total" jp size={44} color={C.white} adjustsFontSizeToFit numberOfLines={1}>{num(total)}</T>
        <T bold color={C.white}>{t("huruf", "characters", "字")}</T>
        <T color={C.white}>{t(`Kira-kira sama dengan ${num(Math.round(total / news))} berita di MANABI.`, `About ${num(Math.round(total / news))} MANABI news articles.`, `MANABIのニュース約${num(Math.round(total / news))}本分です。`)}</T>
      </View>
      {state === "in" && <Card><Row first testID="goal-measure" title={t("Belum tahu kecepatanmu?", "Don't know your speed?", "速さがわからない？")} sub={t("Ukur dengan Baca cepat", "Measure it with speed reading", "速読ではかる")} onPress={() => go(`/kelas/reading/${next.id}?tab=practice&drill=speed`)} /></Card>}
    </Page>
  );
}
