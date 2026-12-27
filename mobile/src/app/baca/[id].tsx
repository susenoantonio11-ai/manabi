/** Baca dan dengar: berita Jepang asli dan bacaan kelas, dengan furigana, terjemahan, kamus sekali tekan, dan audio reader. */
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { BackHandler, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { reason } from "@/lib/api";
import { atom, useAtom } from "@/lib/atom";
import { go } from "@/lib/go";
import { useSay } from "@/lib/i18n";
import { langName, LANGS, meanAtom, meanLang } from "@/lib/langs";
import { player, usePlayer } from "@/lib/player";
import { markedAtom, reachedEnd, textOf, useMeaning, useReading, useRuby, type Text } from "@/lib/texts";
import { voiceAtom } from "@/lib/voice";
import { usePresence, useScale } from "@/ui/hooks";
import { Card, Row } from "@/ui/kit";
import { useLift } from "@/ui/lift";
import { Line } from "@/ui/lines";
import { goBack, Page } from "@/ui/page";
import { Button, Icon, Notice, Sources, T, Tap, WebLink, type IconName } from "@/ui/parts";
import { Sheet } from "@/ui/sheet";
import { C } from "@/ui/theme";
import { rateName, VoiceSheet } from "@/ui/voice";
import { WordSheet, type Touched } from "@/ui/word";

const sizeAtom = atom("read-size", 20);
const kanaAtom = atom("read-kana", true);
const [SMALL, BIG, STEP] = [16, 32, 2];

export default function Read() {
  const p = useLocalSearchParams<{ id: string; play?: string; full?: string }>();
  const { t } = useSay();
  const x = textOf(p.id);
  if (x) return <Reader key={x.id} x={x} play={!!p.play} full={!!p.full} />;
  return <Page title={t("Bacaan tidak ditemukan", "Text not found", "読みものが見つかりません")} foot={<Button label={t("Lihat semua berita", "See all news", "ニュース一覧")} onPress={() => router.replace("/artikel")} />}><View /></Page>;
}

function Reader({ x, play, full: start }: { x: Text; play: boolean; full: boolean }) {
  const { t } = useSay();
  const inset = useSafeAreaInsets();
  const { short } = useScale();
  const to = meanLang(useAtom(meanAtom));
  const kana = useAtom(kanaAtom);
  const size = useAtom(sizeAtom);
  const voice = useAtom(voiceAtom);
  const marked = useAtom(markedAtom).includes(x.id);
  const [full, setFull] = useState(start);
  const [mean, setMean] = useState(false);
  const [langs, setLangs] = useState(false);
  const [tune, setTune] = useState(false);
  const [word, setWord] = useState<{ no: number; i: number; w: Touched } | null>(null);
  const ruby = useRuby(x);
  const tr = useMeaning(x, to, mean);
  const a = usePlayer();
  const mine = a.id === x.id;
  const said = mine && (a.on || a.time > 0 || a.at > 0);
  usePresence("class");
  useReading(x, a.on);
  const bar = (short ? 96 : 108) + inset.bottom;
  useLift(bar - inset.bottom, x.title);

  useEffect(() => {
    player.open(x.id, x.title, x.lines.map((l) => l.ja));
    if (play) player.toggle();
    return player.close;
  }, [x.id]); // eslint-disable-line react-hooks/exhaustive-deps -- satu bacaan satu pemutar
  useEffect(() => {
    if (!full || start) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setFull(false);
      return true;
    });
    return () => sub.remove();
  }, [full, start]);

  // Kalimat yang dibaca digulung ke dalam pandangan
  const view = useRef<ComponentRef<typeof ScrollView>>(null);
  const tops = useRef<number[]>([]);
  const above = useRef(0);
  useEffect(() => {
    if (a.on && voice.follow && tops.current[a.at] !== undefined) view.current?.scrollTo({ y: Math.max(0, above.current + tops.current[a.at] - 90), animated: true });
  }, [a.at, a.on, voice.follow]);

  const onWord = useCallback((no: number, i: number, w: Touched) => setWord({ no, i, w }), []);
  const onHold = useCallback((no: number) => player.to(no), []);
  const Top = ({ icon, label, on, press, testID }: { icon: IconName; label: string; on?: boolean; press: () => void; testID: string }) => (
    <Tap testID={testID} accessibilityLabel={label} accessibilityState={{ selected: !!on }} onPress={press} style={{ minWidth: 48, height: 46, alignItems: "center", justifyContent: "center", gap: 1 }}>
      <Icon name={icon} size={21} weight={1.9} fill={on ? C.yellow : "none"} />
      <T size={11} style={{ lineHeight: 14 }} maxFontSizeMultiplier={1.1}>{label}</T>
    </Tap>
  );
  const Word = ({ label, on, press, testID, off, say }: { label: string; say?: string; on?: boolean; off?: boolean; press: () => void; testID: string }) => (
    <Tap testID={testID} disabled={off} accessibilityLabel={say ?? label} accessibilityState={{ selected: !!on, disabled: !!off }} onPress={press} style={{ minHeight: 42, paddingHorizontal: 7, justifyContent: "center", borderBottomWidth: 3, borderColor: on ? C.red : "transparent", opacity: off ? 0.4 : 1 }}>
      <T bold size={14} maxFontSizeMultiplier={1.1}>{label}</T>
    </Tap>
  );
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top }}>
      <StatusBar style="dark" />
      <View style={{ backgroundColor: C.white, borderBottomWidth: 1, borderColor: C.line }}>
        {full ? (
          <View style={{ flexDirection: "row", alignItems: "center", minHeight: 50, paddingLeft: 20, paddingRight: 12 }}>
            <T jp size={17} style={{ flex: 1 }} accessibilityRole="header">{t("Layar penuh", "Full screen", "全画面")}</T>
            <Tap testID="read-exit" onPress={() => (start ? goBack() : setFull(false))} style={{ minHeight: 40, paddingHorizontal: 18, borderRadius: 12, borderWidth: 1.5, borderColor: C.edge, justifyContent: "center" }}><T bold size={14.5}>{t("Keluar", "Exit", "閉じる")}</T></Tap>
          </View>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", minHeight: 52, paddingLeft: 4, paddingRight: 6 }}>
            <Tap testID="back" accessibilityLabel={t("Kembali", "Back", "もどる")} onPress={goBack} style={{ width: 42, height: 46, alignItems: "center", justifyContent: "center" }}><Icon name="back" size={23} /></Tap>
            <View style={{ flex: 1 }}>
              <T jp size={17} numberOfLines={1} accessibilityRole="header">{t("Baca dan dengar", "Read and listen", "読んで聞く")}</T>
              <T size={12} style={{ lineHeight: 16 }} numberOfLines={1}>{x.news ? t(`Berita, sekitar ${x.minutes} menit`, `News, about ${x.minutes} min`, `ニュース、約${x.minutes}分`) : `Reading Master Class, N${x.level}`}</T>
            </View>
            <Top testID="read-lang" icon="lang" label={t("Arti", "Meaning", "翻訳")} press={() => setLangs(true)} />
            <Top testID="read-mark" icon="star" on={marked} label={marked ? t("Disimpan", "Saved", "保存済み") : t("Simpan", "Save", "保存")} press={() => markedAtom.set((l) => (l.includes(x.id) ? l.filter((y) => y !== x.id) : [...l, x.id]))} />
            <Top testID="read-full" icon="full" label={t("Penuh", "Full", "全画面")} press={() => setFull(true)} />
          </View>
        )}
        <View style={{ flexDirection: "row", paddingHorizontal: 13 }}>
          <Word testID="read-kana" label="Hiragana" on={kana} press={() => kanaAtom.set(!kana)} />
          <Word testID="read-mean" label={t("Terjemahan", "Translation", "翻訳")} on={mean} press={() => setMean(!mean)} />
          <Word testID="read-small" label="あ−" say={t("Perkecil huruf", "Smaller text", "文字を小さく")} off={size <= SMALL} press={() => sizeAtom.set(size - STEP)} />
          <Word testID="read-big" label="あ＋" say={t("Perbesar huruf", "Larger text", "文字を大きく")} off={size >= BIG} press={() => sizeAtom.set(size + STEP)} />
        </View>
      </View>
      <ScrollView
        ref={view}
        testID="read-body"
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 90, gap: 12 }}
        scrollEventThrottle={200}
        onScroll={({ nativeEvent: e }) => e.contentOffset.y + e.layoutMeasurement.height > e.contentSize.height - 160 && reachedEnd(x)}
      >
        <T jp size={size + 4}>{x.title}</T>
        {!!ruby.error && kana && <Notice>{`${t("Cara bacanya belum bisa dimuat.", "Readings can't be loaded yet.", "ふりがなを読み込めません。")} ${reason(ruby.error, t)}`}</Notice>}
        {!!tr.error && <Notice>{reason(tr.error, t)}</Notice>}
        {mean && tr.wait && <T size={14}>{t(`Menerjemahkan ke ${langName(to)}…`, `Translating into ${langName(to)}…`, `${langName(to)}に翻訳中…`)}</T>}
        <View onLayout={(e) => (above.current = e.nativeEvent.layout.y)} style={{ gap: 6 }}>
          {x.lines.map((l, i) => (
            <View key={i} testID={`line-${i}`} onLayout={(e) => (tops.current[i] = e.nativeEvent.layout.y)} style={i && l.para !== x.lines[i - 1].para && x.news ? { marginTop: 12 } : null}>
              <Line no={i} ja={l.ja} tokens={ruby.data?.[i]} kana={kana} size={size} on={said && voice.follow && a.at === i} mean={tr.data?.[i]} picked={word?.no === i ? word.i : undefined} onWord={onWord} onHold={onHold} />
            </View>
          ))}
        </View>
        {mean && tr.data && tr.ai && <T size={14}>{t("Terjemahan AI", "AI translation", "AI翻訳")}</T>}
        <T size={14}>{t("Tekan satu kata untuk artinya. Tahan satu kalimat untuk mendengar dari sana.", "Tap a word for its meaning. Hold a sentence to listen from there.", "ことばを押すと意味、文を長押しするとそこから聞けます。")}</T>
        <Card>
          <Row first testID="read-more" title={t("Pahami bacaan", "Understand the text", "内容を理解する")} sub={t("Penjelasan, latihan, dan kata", "Explanation, practice, and words", "解説、練習、ことば")} onPress={() => { player.pause(); router.push(`/paham/${x.id}`); }} />
          {!x.news && <Row testID="read-class" title={t("Pelajari di Smart Classroom", "Study in Smart Classroom", "Smart Classroomで学ぶ")} sub={t("Lima papan bacaan", "Five reading boards", "五つの読解ボード")} onPress={() => { player.pause(); go(`/kelas/reading/${x.id}`); }} />}
        </Card>
        {!x.news && !x.revision && <T size={14}>{t("Bacaan ini ditulis MANABI dengan bantuan AI. Level adalah perkiraan.", "This text was written by MANABI with the help of AI. The level is an estimate.", "この文章はAIの助けを借りてMANABIが書きました。レベルは目安です。")}</T>}
        {x.revision ? <WebLink label={t("Sumber berita ini", "Source of this article", "このニュースの出典")} href={`/sources#berita-${x.revision}`} /> : null}
        <Sources kind="all" />
      </ScrollView>
      <Bar bottom={inset.bottom} of={x.lines.length} mine={mine} short={short} tune={() => setTune(true)} />
      <VoiceSheet reader open={tune} close={() => setTune(false)} />
      <WordSheet word={word?.w ?? null} from={x.title} close={() => setWord(null)} />
      <Sheet open={langs} close={() => setLangs(false)} title={t("Bahasa terjemahan", "Translation language", "翻訳の言語")}>
        <Card>{LANGS.map((l, i) => <Row key={l.code} first={!i} testID={`lang-${l.code}`} title={l.label} now={l.code === to && mean} end={l.code === to && mean ? <Icon name="check" size={20} weight={2.8} /> : <View />} onPress={() => { meanAtom.set(l.code); setMean(true); setLangs(false); }} />)}</Card>
      </Sheet>
    </View>
  );
}

const clock = (s: number) => `${Math.floor(s / 60)}.${String(Math.floor(s % 60)).padStart(2, "0")}`;
function Bar({ bottom, of, mine, short, tune }: { bottom: number; of: number; mine: boolean; short: boolean; tune: () => void }) {
  const { t } = useSay();
  const a = usePlayer();
  const { rate } = useAtom(voiceAtom);
  const white = C.white;
  const part = a.long ? Math.min(1, a.time / a.long) : 0;
  const Jump = ({ icon, label, n, testID }: { icon: IconName; label: string; n: number; testID: string }) => <Tap testID={testID} accessibilityLabel={label} disabled={n < 0 || n >= of} onPress={() => player.to(n)} style={{ width: 50, height: 50, alignItems: "center", justifyContent: "center", opacity: n < 0 || n >= of ? 0.4 : 1 }}><Icon name={icon} color={white} size={24} /></Tap>;
  if (!mine) return null;
  return (
    <View style={{ backgroundColor: C.indigo, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: short ? 9 : 13, paddingBottom: bottom + 6, paddingHorizontal: 18 }}>
      {a.failed ? (
        <T testID="read-failed" size={13.5} color={white} accessibilityLiveRegion="polite">{t("Suaranya belum bisa diputar. Periksa internetmu, lalu tekan putar lagi.", "The audio can't play yet. Check your connection, then press play again.", "音声を再生できません。通信を確認して、もう一度押してください。")}</T>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <T size={13} color={white} maxFontSizeMultiplier={1.1}>{clock(a.time)}</T>
          <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: "#ffffff40" }}><View style={{ width: `${part * 100}%`, height: 4, borderRadius: 2, backgroundColor: C.yellow }} /></View>
          <T testID="read-at" size={13} color={white} maxFontSizeMultiplier={1.1}>{a.wait ? t("Memuat suara", "Loading", "読み込み中") : t(`Kalimat ${a.at + 1} dari ${of}`, `Sentence ${a.at + 1} of ${of}`, `${of}文中${a.at + 1}文`)}</T>
        </View>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", marginTop: short ? 0 : 5 }}>
        <Tap testID="read-rate" accessibilityLabel={t(`Kecepatan ${rateName(rate)}`, `Speed ${rateName(rate)}`, `速さ${rateName(rate)}`)} onPress={tune} style={{ width: 54, height: 50, justifyContent: "center" }}><T bold size={15} color={white} maxFontSizeMultiplier={1.1}>{rateName(rate)}</T></Tap>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14 }}>
          <Jump testID="read-prev" icon="before" label={t("Kalimat sebelumnya", "Previous sentence", "前の文")} n={a.at - 1} />
          <Tap testID="read-play" accessibilityLabel={a.on ? t("Jeda", "Pause", "一時停止") : t("Putar", "Play", "再生")} onPress={player.toggle} style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center" }}><Icon name={a.on ? "pause" : "play"} size={25} fill={a.on ? "none" : C.ink} weight={a.on ? 3.2 : 1.5} /></Tap>
          <Jump testID="read-next" icon="after" label={t("Kalimat berikutnya", "Next sentence", "次の文")} n={a.at + 1} />
        </View>
        <Tap testID="read-tune" accessibilityLabel={t("Pengaturan suara", "Voice settings", "音声の設定")} onPress={tune} style={{ width: 54, height: 50, alignItems: "center", justifyContent: "center", gap: 1 }}><Icon name="tune" color={white} size={21} weight={2} /><T size={11} color={white} style={{ lineHeight: 14 }} maxFontSizeMultiplier={1.1}>{t("Suara", "Voice", "音声")}</T></Tap>
      </View>
    </View>
  );
}
