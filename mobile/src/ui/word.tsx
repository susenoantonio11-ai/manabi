/** Satu kata yang ditekan di dalam bacaan: cara baca, arti, suara, kanjinya, Favorit, dan Flash Card. */
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { load, reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { wordMean } from "@/lib/cards";
import { ttsClip } from "@/lib/clips";
import { favorite, lookUp, meanOf, toCard, translated, wordsIn, type Entry } from "@/lib/dict";
import { useSay } from "@/lib/i18n";
import { meanAtom, meanLang } from "@/lib/langs";
import { useSound } from "@/lib/sound";
import { Button, Icon, Notice, Sources, T, Tap } from "./parts";
import { Sheet } from "./sheet";
import { C } from "./theme";

/** s = yang ditekan, near = sambungannya di kalimat itu, supaya 行わ + れた tetap ketemu sebagai 行う. */
export type Touched = { s: string; r?: string; near: string };
type Kanji = { character: string; meaning_id: string | null; meanings_en: string[] };
async function find(w: Touched, lang: string): Promise<Entry | null> {
  const list = await wordsIn(w.near, lang);
  return list.find((x) => x.word[0] === w.s[0] || x.reading === w.s) ?? (await lookUp(w.s, lang)).find((x) => x.word === w.s || x.reading === w.s) ?? null;
}
export function WordSheet({ word, from, close }: { word: Touched | null; from: string; close: () => void }) {
  return <Sheet open={!!word} close={close}>{word && <Inside key={word.s + word.near} word={word} from={from} close={close} />}</Sheet>;
}
function Inside({ word, from, close }: { word: Touched; from: string; close: () => void }) {
  const { lang, t } = useSay();
  const to = meanLang(useAtom(meanAtom));
  const sound = useSound();
  const [got, setGot] = useState<{ entry?: Entry | null; error?: unknown }>({});
  const [kanji, setKanji] = useState<Kanji[]>([]);
  const [aiOff, setAiOff] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const entry = await find(word, to);
        if (!alive) return;
        setGot({ entry });
        void Promise.all([...new Set((entry?.word ?? word.s).match(/[一-龯]/g) ?? [])].slice(0, 4).map((c) => load<Kanji>(`/kanji-library/kanji/${encodeURIComponent(c)}`).catch(() => null))).then((l) => alive && setKanji(l.filter((k) => k !== null)));
        if (!entry || entry.meaning || to === "en") return;
        try {
          const [full] = await translated([entry], to);
          if (alive && full) setGot({ entry: full });
        } catch {
          if (alive) setAiOff(true);
        }
      } catch (error) {
        if (alive) setGot({ error });
      }
    })();
    return () => {
      alive = false;
    };
  }, [word, to]);
  const w = got.entry;
  const ja = w?.word ?? word.s;
  const read = w?.reading ?? word.r ?? "";
  const keep = async () => {
    if (!w) return;
    setBusy(true);
    try {
      setSaid((await favorite(w, from)) ? t("Tersimpan di Favorit.", "Saved to Favorites.", "お気に入りに保存しました。") : t("Sudah ada di Favorit.", "Already in Favorites.", "もう保存されています。"));
    } catch (e) {
      setSaid(reason(e, t));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}><T testID="word" jp size={[...ja].length > 7 ? 24 : 34}>{ja}</T>{read && read !== ja ? <T size={16}>{read}</T> : null}</View>
        <Tap testID="word-hear" accessibilityLabel={t("Dengarkan", "Listen", "聞く")} onPress={() => sound.toggle("word", [ttsClip(read || ja)])} style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: C.indigo, alignItems: "center", justifyContent: "center" }}><Icon name={sound.now === "word" ? "stop" : "sound"} color={C.white} /></Tap>
      </View>
      {got.error ? <Notice>{reason(got.error, t)}</Notice> : w === undefined ? <ActivityIndicator color={C.indigo} style={{ alignSelf: "flex-start" }} /> : w ? <T testID="word-mean" bold size={18}>{meanOf(w)}</T> : <T>{t("Kata ini belum ada di kamus. Bisa jadi nama orang atau tempat.", "This word isn't in the dictionary. It may be a name.", "辞書にありません。人や場所の名前かもしれません。")}</T>}
      {w && (w.ai && w.meaning ? <T size={13}>{t("Arti ini diterjemahkan AI.", "This meaning is translated by AI.", "この意味はAIの翻訳です。")}</T> : aiOff && !w.meaning ? <T size={13}>{t("Terjemahan AI belum aktif, jadi artinya masih bahasa Inggris.", "AI translation is off, so the meaning is in English.", "AI翻訳が使えないため、英語の意味です。")}</T> : null)}
      {sound.failed && <Notice>{t("Suaranya belum bisa diputar. Periksa internetmu.", "This audio can't play yet. Check your connection.", "音声を再生できません。通信を確認してください。")}</Notice>}
      {kanji.length > 0 && (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {kanji.map((k) => (
            <Tap key={k.character} accessibilityLabel={`${k.character}, ${wordMean(k, lang)}`} onPress={() => { close(); router.push({ pathname: "/kartu", params: { kanji: k.character } }); }} style={{ flex: 1, minHeight: 70, borderRadius: 13, borderWidth: 1, borderColor: C.soft, backgroundColor: C.white, alignItems: "center", justifyContent: "center", padding: 6 }}>
              <T jp size={25} maxFontSizeMultiplier={1}>{k.character}</T><T size={13} style={{ textAlign: "center" }} numberOfLines={2}>{wordMean(k, lang)}</T>
            </Tap>
          ))}
        </View>
      )}
      {said && <Notice tone="ok">{said}</Notice>}
      {w && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button testID="word-fav" tone="line" busy={busy} style={{ flex: 1, paddingHorizontal: 8 }} label={t("Simpan ke Favorit", "Save to Favorites", "お気に入りへ")} onPress={() => void keep()} />
          <Button testID="word-card" style={{ flex: 1, paddingHorizontal: 8 }} label={t("Jadi Flash Card", "Make a Flash Card", "カードにする")} onPress={() => { toCard(w, from); setSaid(t("Masuk ke Flash Card.", "Added to Flash Card.", "カードに追加しました。")); }} />
        </View>
      )}
      <Sources kind="all" />
    </>
  );
}
