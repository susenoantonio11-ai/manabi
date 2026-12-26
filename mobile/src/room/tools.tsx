/** Alat kelas: Kamus, Peserta, dan Tugas. */
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLine, type LineId } from "@/lesson/lines";
import type { Lesson } from "@/lesson/model";
import { api, reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { addCards, cardsAtom, dueCards } from "@/lib/cards";
import { ttsClip } from "@/lib/clips";
import { go } from "@/lib/go";
import { useSay } from "@/lib/i18n";
import { langName, LANGS, meanAtom, meanLang } from "@/lib/langs";
import { useSession } from "@/lib/session";
import { useSound } from "@/lib/sound";
import { Choose } from "@/ui/choose";
import { Card, Chips, kit, Label, Row } from "@/ui/kit";
import { Button, Icon, Notice, Sources, T, Tap } from "@/ui/parts";
import { C, F } from "@/ui/theme";
import { toolNames, TOOLS, type Tool } from "./head";

export function Tools({ tool, set, close, line, id, lesson, go: open }: { tool: Tool; set: (t: Tool) => void; close: () => void; line: LineId; id: string; lesson: Lesson; go: (tab: "board" | "practice") => void }) {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  const names = toolNames(t);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [close]);
  return (
    <View style={{ position: "absolute", inset: 0, backgroundColor: C.bg, paddingTop: inset.top + 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 20, gap: 12 }}>
        <View style={{ flex: 1 }}><T jp size={22} accessibilityRole="header">{t("Alat kelas", "Class tools", "授業の道具")}</T><T size={14}>{lesson.title}</T></View>
        <Tap testID="tools-close" accessibilityLabel={t("Sembunyikan", "Hide", "隠す")} onPress={close} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1.5, borderColor: C.edge, backgroundColor: C.white, justifyContent: "center" }}><T bold size={14.5}>{t("Sembunyikan", "Hide", "隠す")}</T></Tap>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 90 }} keyboardShouldPersistTaps="handled">
        <Chips testID="tools" list={TOOLS.map((x) => ({ id: x, label: names[x] }))} value={tool} set={set} />
        {tool === "dict" ? <Dictionary lesson={lesson} /> : tool === "team" ? <Team /> : <Tasks line={line} id={id} lesson={lesson} open={open} />}
      </ScrollView>
    </View>
  );
}
function Team() {
  const { t } = useSay();
  const { user, student } = useSession();
  return <><Card><Row first title={student?.full_name || user?.display_name || ""} sub={t("Kamu", "You", "あなた")} /></Card><T>{t("Nama siswa lain tidak ditampilkan.", "Other students' names are not shown.", "ほかの学生の名前は表示しません。")}</T></>;
}
function Tasks({ line, id, lesson, open }: { line: LineId; id: string; lesson: Lesson; open: (tab: "board" | "practice") => void }) {
  const { t } = useSay();
  const { stops } = useLine(line);
  const due = dueCards(useAtom(cardsAtom)).length;
  const i = stops?.findIndex((s) => s.id === id) ?? -1;
  const next = stops?.[i + 1];
  const done = !!stops?.[i]?.done;
  const list = [
    { title: t(`Selesaikan ${lesson.title}`, `Finish ${lesson.title}`, `「${lesson.title}」を終える`), sub: done ? t("Selesai", "Done", "終わりました") : t("Sampai langkah Rangkum", "Up to the Wrap up step", "まとめまで進みましょう"), done, press: () => open("board") },
    { title: t("Latih soal pelajaran ini", "Practise this lesson", "この授業の問題を解く"), sub: t("Tab Latihan", "Practice tab", "練習タブ"), done: false, press: () => open("practice") },
    ...(due ? [{ title: t(`Ulangi ${due} kartu`, `Review ${due} cards`, `カード${due}枚を復習`), sub: "Flash Card", done: false, press: () => go("/kartu?ulang=1") }] : []),
    ...(next ? [{ title: t(`Buka ${next.title}`, `Open ${next.title}`, `「${next.title}」を開く`), sub: next.sub, done: next.done, press: () => go(`/kelas/${line}/${next.id}`) }] : []),
  ];
  return <Card>{list.map((x, n) => <Row key={x.title} first={!n} title={x.title} sub={x.sub} now={!x.done && !list.slice(0, n).some((y) => !y.done)} onPress={x.press} end={x.done ? <Icon name="check" weight={3} /> : undefined} />)}</Card>;
}

type Word = { word: string; reading: string; en: string[]; meaning: string | null; ai: boolean; example: { ja: string; en: string | null; translation: string | null } | null };
const idOf = (w: Word) => `${w.word}|${w.reading}`;
function Dictionary({ lesson }: { lesson: Lesson }) {
  const { lang, t } = useSay();
  const sound = useSound();
  const own = useAtom(meanAtom);
  const to = meanLang(own);
  const [q, setQ] = useState("");
  const query = q.trim().slice(0, 64);
  const text = [...lesson.items.map((x) => x.ja), ...lesson.scene.map((x) => x.ja)].join("\n").slice(0, 2000);
  const key = `${to}|${query || `papan:${text}`}`;
  const [got, setGot] = useState<{ key: string; items: Word[]; error?: unknown }>({ key: "", items: [] });
  const [at, setAt] = useState<string | null>(null);
  const [aiOff, setAiOff] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const wait = setTimeout(() => {
      (query ? api<{ items: Word[] }>(`/study/dictionary?q=${encodeURIComponent(query)}&lang=${to}`) : api<{ items: Word[] }>("/study/dictionary/board", { method: "POST", body: { text, lang: to } }))
        .then((r) => alive && setGot({ key, items: r.items }))
        .catch((error: unknown) => alive && setGot({ key, items: [], error }));
    }, query ? 350 : 0);
    return () => {
      alive = false;
      clearTimeout(wait);
    };
  }, [key, query, text, to]);
  const items = got.key === key ? got.items : [];
  const w = items.find((x) => idOf(x) === at) ?? items[0];
  const asked = useRef("");
  const need = !!w && !w.meaning && to !== "en" && !aiOff;
  useEffect(() => {
    if (!need || !w || asked.current === key + idOf(w)) return;
    asked.current = key + idOf(w);
    const words = [w, ...items.filter((x) => !x.meaning && x !== w)].slice(0, 12).map((x) => [x.word, x.reading]);
    api<{ items: Word[] }>("/study/dictionary/translate", { method: "POST", body: { words, lang: to } })
      .then((r) => setGot((g) => ({ ...g, items: g.items.map((x) => r.items.find((y) => idOf(y) === idOf(x)) ?? x) })))
      .catch(() => setAiOff(true));
  }, [need, w, key, items, to]);
  const mean = w && (w.meaning || w.en.slice(0, 3).join(", "));
  const keep = async () => {
    try {
      const r = await api<{ status: string; card?: { id: string } | null }>("/collect/quick", { method: "POST", body: { text: w.word, kind: "vocabulary", context: { selected_text: w.word, source_module: "library", source_label: lesson.title } } });
      // Diberi bintang juga, supaya muncul di Favorit dan di pilihan favorit web
      if (r.card) await api(`/vocab/my/${r.card.id}`, { method: "PATCH", body: { bookmarked: true } });
      setSaid(r.status === "saved" ? t("Tersimpan di Favorit.", "Saved to Favorites.", "お気に入りに保存しました。") : t("Sudah ada di Favorit.", "Already in Favorites.", "もう保存されています。"));
    } catch (e) {
      setSaid(reason(e, t));
    }
  };
  return (
    <>
      <TextInput testID="dict" accessibilityLabel={t("Cari kata", "Search a word", "ことばを探す")} placeholder={t("Tulis kata Jepang, romaji, atau artinya", "Japanese, romaji, or meaning", "ことばか意味")} placeholderTextColor="#4b5563" value={q} onChangeText={(x) => { setQ(x); setAt(null); setSaid(null); }} autoCorrect={false} autoCapitalize="none" style={[kit.field, { fontFamily: F.r }]} />
      {got.key !== key ? <ActivityIndicator color={C.indigo} /> : got.error ? <Notice>{reason(got.error, t)}</Notice> : !items.length && <T>{t("Tidak ada yang cocok.", "Nothing matches.", "見つかりませんでした。")}</T>}
      {w && (
        <Card style={{ padding: 16, gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1 }}>{w.reading && w.reading !== w.word && <T size={15}>{w.reading}</T>}<T testID="dict-word" jp size={34}>{w.word}</T></View>
            <Tap accessibilityLabel={t("Dengarkan", "Listen", "聞く")} onPress={() => sound.toggle("dict", [ttsClip(w.reading || w.word)])} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.indigo, alignItems: "center", justifyContent: "center" }}><Icon name={sound.now === "dict" ? "stop" : "sound"} color={C.white} /></Tap>
          </View>
          <T bold size={18}>{mean}</T>
          {w.ai && w.meaning ? <T size={13}>{t("Arti ini diterjemahkan AI.", "This meaning is translated by AI.", "この意味はAIの翻訳です。")}</T> : aiOff && !w.meaning ? <T size={13}>{t("Terjemahan AI belum aktif, jadi artinya masih bahasa Inggris.", "AI translation is off, so the meaning is in English.", "AI翻訳が使えないため、英語の意味です。")}</T> : null}
          {w.example && <View style={{ marginTop: 6 }}><T jp size={18}>{w.example.ja}</T>{(w.example.translation || w.example.en) && <T>{w.example.translation || w.example.en}</T>}</View>}
        </Card>
      )}
      {w && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button testID="dict-fav" tone="line" style={{ flex: 1, paddingHorizontal: 8 }} label={t("Simpan ke Favorit", "Save to Favorites", "お気に入りへ")} onPress={() => void keep()} />
          <Button testID="dict-card" tone="line" style={{ flex: 1, paddingHorizontal: 8 }} label={t("Tambah ke Flash Card", "Add to Flash Card", "カードに追加")} onPress={() => { addCards([{ id: `dict:${idOf(w)}`, ja: w.word, read: w.reading, mean: mean ?? "", from: t("Kamus", "Dictionary", "辞書") }]); setSaid(t("Masuk ke Flash Card.", "Added to Flash Card.", "カードに追加しました。")); }} />
        </View>
      )}
      {said && <Notice tone="ok">{said}</Notice>}
      {items.length > 1 && <><Label>{query ? t("Hasil lain", "Other results", "ほかの結果") : t("Kata di pelajaran ini", "Words in this lesson", "この授業のことば")}</Label><Card>{items.filter((x) => x !== w).slice(0, 30).map((x, i) => <Row key={idOf(x)} first={!i} title={x.word} sub={[x.reading !== x.word && x.reading, x.meaning || x.en.slice(0, 2).join(", ")].filter(Boolean).join(", ")} onPress={() => { setAt(idOf(x)); setSaid(null); sound.toggle(idOf(x), [ttsClip(x.reading || x.word)]); }} />)}</Card></>}
      <Card><Choose first testID="dict-lang" title={t("Bahasa arti", "Meaning language", "意味の言語")} sub={langName(to)} list={LANGS.map((l) => ({ id: l.code, label: l.label }))} value={to} set={(c) => { setAiOff(false); meanAtom.set(c === lang ? null : c); }} /></Card>
      <Sources kind="all" />
    </>
  );
}
