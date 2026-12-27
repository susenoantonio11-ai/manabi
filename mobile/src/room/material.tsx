/** Tab Materi: kata dan kalimat pelajaran, dengan cara baca, suara, dan terjemahan 12 bahasa. */
import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import type { Lesson } from "@/lesson/model";
import { api, reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { ttsClip } from "@/lib/clips";
import { useSay } from "@/lib/i18n";
import { langName, LANGS, meanAtom, meanLang } from "@/lib/langs";
import type { Token } from "@/lib/ruby";
import { stop, useSound } from "@/lib/sound";
import { Explained } from "@/ui/explained";
import { VoiceSheet, voiceName } from "@/ui/voice";
import { voiceAtom } from "@/lib/voice";
import { router } from "expo-router";
import { Choose } from "@/ui/choose";
import { Card, Label, Row } from "@/ui/kit";
import { Icon, Notice, Ruby, Sources, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

type Sentence = { ja: string; tokens: { s: string; r: string | null }[]; translation?: string | null };
export function Material({ lesson }: { lesson: Lesson }) {
  const { lang, t } = useSay();
  const sound = useSound();
  const [kana, setKana] = useState(true);
  const [mean, setMean] = useState(true);
  const voice = useAtom(voiceAtom);
  const [tune, setTune] = useState(false);
  const [why, setWhy] = useState(false);
  const text = lesson.reading;
  const own = useAtom(meanAtom);
  const to = meanLang(own);
  const [read, setRead] = useState<{ to: string; lines: (Sentence[] | null)[] } | null>(null);
  const [error, setError] = useState<unknown>(null);
  // Cara baca dan terjemahan selain bahasa aplikasi diminta ke server, disimpan untuk semua siswa
  const lines = JSON.stringify(lesson.scene.map((l) => l.ja));
  const ask = to !== lang && mean;
  useEffect(() => {
    let alive = true;
    setError(null);
    const rows = JSON.parse(lines) as string[];
    if (!rows.length) return;
    void (async () => {
      const out: (Sentence[] | null)[] = [];
      for (const l of rows) {
        try {
          out.push((await api<{ sentences: Sentence[] }>("/study/reader", { method: "POST", body: { text: l, translate: ask, lang: to } })).sentences);
        } catch (e) {
          if (alive) setError(e);
          return;
        }
        if (!alive) return;
        setRead({ to, lines: [...out] });
      }
    })();
    return () => {
      alive = false;
    };
  }, [lines, ask, to]);
  const all = lesson.scene.map((l) => l.clip ?? ttsClip(l.ja));
  const hear = (id: string, ja: string, press: () => void) => <Tap testID="hear" accessibilityLabel={t(`Dengarkan ${ja}`, `Listen to ${ja}`, `「${ja}」を聞く`)} onPress={press} style={{ width: 42, height: 42, alignItems: "center", justifyContent: "center" }}><Icon name={sound.now === id ? "stop" : "sound"} size={21} /></Tap>;
  const Switch = ({ on, label, press, testID }: { on: boolean; label: string; press: () => void; testID: string }) => <Tap testID={testID} accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={press} style={{ flex: 1, minHeight: 42, borderRadius: 21, borderWidth: 1.5, borderColor: on ? C.yellow : C.edge, backgroundColor: on ? C.yellow : C.white, alignItems: "center", justifyContent: "center" }}><T bold size={14}>{label}</T></Tap>;
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 90 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Switch testID="sw-kana" on={kana} label="Hiragana" press={() => setKana(!kana)} />
        <Switch testID="sw-hear" on={sound.now === "all"} label={sound.now === "all" ? t("Hentikan", "Stop", "止める") : t("Dengar", "Listen", "聞く")} press={() => sound.toggle("all", all.length ? all : lesson.items.map((x) => ttsClip(x.read || x.ja)))} />
        <Switch testID="sw-mean" on={mean} label={t("Terjemahan", "Translation", "翻訳")} press={() => setMean(!mean)} />
      </View>
      {sound.failed && <Notice>{t("Suaranya belum bisa diputar. Periksa internetmu.", "This audio can't play yet. Check your connection.", "音声を再生できません。通信を確認してください。")}</Notice>}
      {lesson.items.length > 0 && lesson.activity === "class" && (
        <Card>
          {lesson.items.map((x, i) => (
            <View key={x.ja + i} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 16, paddingRight: 6, minHeight: 60, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderColor: C.soft }}>
              <View style={{ flex: 1 }}>{kana && x.read && x.read !== x.ja ? <T size={13}>{x.read}</T> : null}<T jp size={[...x.ja].length > 8 ? 18 : 24}>{x.ja}</T></View>
              {mean && <T style={{ flex: 1, textAlign: "right" }}>{x.mean}</T>}
              {hear(`i${i}`, x.ja, () => sound.toggle(`i${i}`, [ttsClip(/[ぁ-ヿ]/.test(x.read ?? "") && [...x.ja].length < 9 ? x.read!.split("、")[0].replace(/[.\-]/g, "") : x.ja)]))}
            </View>
          ))}
        </Card>
      )}
      {lesson.scene.length > 0 && (
        <>
          <Label>{t("Kalimat", "Sentences", "文")}</Label>
          <Card>
            {lesson.scene.map((l, i) => {
              const got = read?.lines[i];
              const ruby: Token[] | undefined = l.ruby ?? got?.flatMap((s) => s.tokens.map((k) => ({ s: k.s, r: k.r ?? undefined })));
              const other = read?.to === to ? got?.map((s) => s.translation).filter(Boolean).join(" ") : "";
              return (
                <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 16, paddingRight: 6, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: C.soft }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    {l.who && <T bold size={14}>{l.who}</T>}
                    {kana && ruby ? <Ruby ruby={ruby} size={19} /> : <T jp size={19} style={{ lineHeight: 30 }}>{l.ja}</T>}
                    {mean && (to === lang ? <T size={15}>{l.mean}</T> : <T size={15}>{other || "…"}</T>)}
                  </View>
                  {hear(`s${i}`, l.ja, () => sound.toggle(`s${i}`, [all[i]]))}
                </View>
              );
            })}
          </Card>
        </>
      )}
      <Card>
        {text && <Row first testID="mat-full" title={t("Baca dan dengar, layar penuh", "Read and listen, full screen", "全画面で読んで聞く")} sub={t("Tekan kata, atur huruf, dan dengar sampai habis", "Tap words, change the size, and listen through", "ことばを押す、文字の大きさ、通し再生")} onPress={() => { stop(); router.push({ pathname: "/baca/[id]", params: { id: text.id, full: "1" } }); }} />}
        <Row first={!text} testID="mat-voice" title={t("Suara dan kecepatan", "Voice and speed", "声と速さ")} sub={voiceName(t, voice)} onPress={() => setTune(true)} />
      </Card>
      <VoiceSheet open={tune} close={() => setTune(false)} />
      {!!error && ask && <Notice>{reason(error, t)}</Notice>}
      {lesson.scene.length > 0 && <Card><Choose first testID="mean-lang" title={t("Bahasa terjemahan kalimat", "Sentence translation language", "文の翻訳言語")} sub={langName(to)} list={LANGS.map((l) => ({ id: l.code, label: l.label }))} value={to} set={(c) => meanAtom.set(c === lang ? null : c)} /></Card>}
      {ask && <T size={14}>{t("Terjemahan bahasa ini dibuat AI.", "This translation is made by AI.", "この翻訳はAIによるものです。")}</T>}
      {lesson.scene.length > 0 && (
        <>
          <Label>{t("Penjelasan lengkap", "Full explanation", "くわしい解説")}</Label>
          {why ? <Explained id={text?.id ?? `${lesson.href}:${lesson.scene.length}`} body={lesson.scene.map((l) => l.ja).join("\n")} /> : <Card><Row first testID="mat-why" title={t("Jelaskan bacaan ini", "Explain this text", "この文章を解説")} sub={t("Tata bahasa, kosakata, dan tips menjawab, ditulis AI", "Grammar, vocabulary, and tips, written by AI", "文法、語彙、コツ（AI作成）")} onPress={() => setWhy(true)} /></Card>}
        </>
      )}
      <Sources kind={lesson.sources} />
    </ScrollView>
  );
}
