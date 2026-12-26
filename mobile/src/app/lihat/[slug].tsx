import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { nameToKana } from "../../../../frontend/src/components/intro/name-kana";
import CHOUKAI from "@/content/choukai.json";
import PEEK from "@/content/peek.json";
import PROGRAMS from "@/content/programs.json";
import READING from "@/content/reading.json";
import { isLine, LINE, LINES, lineAtom, type LineId } from "@/lesson/lines";
import { talkClip, ttsClip } from "@/lib/clips";
import { go, web } from "@/lib/go";
import { pick, useSay, type Say } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { useSound } from "@/lib/sound";
import { Dots } from "@/ui/dots";
import { Card, Chips, kit, Label, Row } from "@/ui/kit";
import { examName } from "@/ui/marquee";
import { Page } from "@/ui/page";
import { Button, Icon, Sources, T, Tap } from "@/ui/parts";
import { C, F } from "@/ui/theme";

/** Penjelasan satu kelas, satu persiapan ujian, atau Flash Card. Bisa dibuka tanpa akun. */
export default function Detail() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  if (slug === "jlpt" || slug === "jft") return <Exam kind={slug} />;
  if (slug === "kartu") return <CardsInfo />;
  return <ClassInfo line={isLine(slug) ? slug : "intro"} />;
}

/** Tanpa akun menuju pendaftaran, siswa menuju tempatnya. */
function Enter({ label, to }: { label: string; to: () => void }) {
  const { t } = useSay();
  const { state } = useSession();
  if (state === "in") return <Button testID="detail-enter" icon="next" label={label} onPress={to} />;
  if (state === "out") return <Button testID="detail-enter" icon="next" label={t("Daftar untuk mulai", "Sign up to start", "登録して始める")} onPress={() => router.push("/daftar")} />;
  return <Button testID="detail-enter" icon="next" label={t("Lanjutkan pendaftaran", "Continue signing up", "登録を続ける")} onPress={() => router.replace("/")} />;
}
const learn = (t: Say): Record<LineId, string[]> => ({
  intro: [t("Hiragana dan katakana, goresan demi goresan", "Hiragana and katakana, stroke by stroke", "ひらがなとカタカナを一画ずつ"), t("65 hari pelajaran setelah hurufnya", "65 days of lessons after the letters", "文字のあとに65日の授業"), t("Kata, percakapan, dan mendengar", "Words, conversations, and listening", "ことば、会話、聞く練習"), t("Menulis dengan jari di layar", "Writing with your finger", "指で書く練習")],
  vocabulary: [t("Sepuluh kata setiap pertemuan", "Ten words in every lesson", "毎回10語ずつ"), t("Cara baca, arti, dan contoh kalimat", "Reading, meaning, and example sentences", "読み方、意味、例文"), t("Kuis arti dan kuis mendengar", "Meaning and listening quizzes", "意味と聞き取りのクイズ"), t("Flash Card untuk mengulang", "Flash Card for review", "フラッシュカードで復習")],
  kanji: [t("Sepuluh kanji setiap pertemuan", "Ten kanji in every lesson", "毎回10字ずつ"), t("Arti, cara baca, dan urutan goresan", "Meaning, readings, and stroke order", "意味、読み方、書き順"), t("Menulis dengan jari di layar", "Writing with your finger", "指で書く練習"), t("Latihan dan Flash Card untuk mengulang", "Practice and Flash Card for review", "練習とフラッシュカード")],
  grammar: [t("Satu pola kalimat setiap pertemuan", "One sentence pattern in every lesson", "毎回ひとつの文型"), t("Susunan, kegunaan, dan contoh kalimat", "Form, use, and examples", "作り方、使い方、例文"), t("Kalimatnya bisa didengarkan", "Listen to every sentence", "文を音声で確認"), t("Soal dari pola yang baru dipelajari", "Questions on the pattern you just learned", "学んだ文型の問題")],
  reading: [t("Bacaan pendek, dari pengumuman sampai berita", "Short texts, from notices to the news", "お知らせからニュースまで"), t("Kata pentingnya dikenali dulu", "Key words first", "大切なことばから"), t("Setiap baris bisa didengar dan diterjemahkan", "Hear and translate every line", "一行ずつ音声と訳"), t("Soal isi bacaan dengan alasannya", "Questions with reasons", "理由つきの問題")],
  choukai: [t("Percakapan di tempat sehari-hari", "Conversations in everyday places", "毎日の場面の会話"), t("Dengar dulu, baru lihat tulisannya", "Listen first, then read", "まず聞いて、それから読む"), t("Terjemahan di bawah setiap kalimat", "A translation under every line", "文の下に訳"), t("Soal mendengar dengan alasannya", "Listening questions with reasons", "理由つきの聞き取り問題")],
});

function ClassInfo({ line }: { line: LineId }) {
  const { t } = useSay();
  const L = LINE[line];
  const at = LINES.indexOf(line);
  const next = LINES[(at + 1) % LINES.length];
  return (
    <Page title={L.name} about={L.about(t)} foot={<Enter label={t("Masuk kelas ini", "Enter this class", "この授業に入る")} to={() => { lineAtom.set(line); go(`/depan/${line}`); }} />}>
      <View style={{ borderRadius: 18, backgroundColor: L.color, padding: 18, gap: 12 }}>
        <Try line={line} />
      </View>
      <Card style={{ padding: 18, gap: 9 }}>
        <T jp size={18}>{t("Yang kamu pelajari", "What you learn", "学ぶこと")}</T>
        {learn(t)[line].map((x) => (
          <View key={x} style={{ flexDirection: "row", gap: 10 }}><Icon name="check" size={19} weight={2.8} /><T style={{ flex: 1 }}>{x}</T></View>
        ))}
      </Card>
      <Card style={{ padding: 18, gap: 8 }}>
        <Fact a={t("Level", "Level", "レベル")} b={line === "intro" ? t("Dari nol", "From zero", "ゼロから") : t("N5 sampai N1 (perkiraan)", "N5 to N1 (estimate)", "N5〜N1（目安）")} />
        <Fact a={t("Satu pertemuan", "One lesson", "1回の授業")} b={t("10, 25, atau 45 menit", "10, 25, or 45 minutes", "10分、25分、45分")} />
      </Card>
      <Card><Row first sign={LINE[next].sign} color={LINE[next].color} title={LINE[next].name} sub={LINE[next].about(t)} onPress={() => router.replace(`/lihat/${next}`)} /></Card>
      <Sources kind="all" />
    </Page>
  );
}
const Fact = ({ a, b }: { a: string; b: string }) => <View style={{ flexDirection: "row", gap: 12 }}><T style={{ flex: 1 }}>{a}</T><T bold>{b}</T></View>;
const White = ({ children, onPress, label }: { children: React.ReactNode; onPress?: () => void; label?: string }) => <Tap disabled={!onPress} accessibilityLabel={label} onPress={onPress} style={{ backgroundColor: C.white, borderRadius: 12, minHeight: 50, paddingHorizontal: 14, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 10 }}>{children}</Tap>;

/** Satu hal yang langsung bisa dicoba, sama dengan halaman kelas ini di web. */
function Try({ line }: { line: LineId }) {
  const { lang, t } = useSay();
  const sound = useSound();
  const { user } = useSession();
  const [name, setName] = useState(user?.display_name.split(" ")[0] ?? "");
  const [at, setAt] = useState(0);
  const hear = (id: string) => <Icon name={sound.now === id ? "stop" : "sound"} size={21} />;
  if (line === "intro") {
    const kana = nameToKana(name).map((x) => x.kana).join("");
    return (
      <>
        <T jp size={18}>{t("Huruf pertamamu adalah namamu", "Your first letters are your name", "最初の文字は、あなたの名前")}</T>
        <TextInput testID="kana-name" accessibilityLabel={t("Tulis namamu", "Write your name", "名前を書く")} placeholder={t("Tulis namamu", "Write your name", "名前をローマ字で")} placeholderTextColor="#4b5563" value={name} onChangeText={setName} maxLength={24} autoCorrect={false} style={[kit.field, { fontFamily: F.r, borderColor: C.white }]} />
        <T testID="kana-out" jp size={kana.length > 6 ? 32 : 48} style={{ textAlign: "center", minHeight: 62 }}>{kana || "？"}</T>
        <T size={14} style={{ textAlign: "center" }}>{t("Penulisan ini perkiraan.", "This spelling is an estimate.", "この書き方は目安です。")}</T>
      </>
    );
  }
  if (line === "vocabulary") {
    const w = PEEK.words[0];
    const p = w.pairs[at];
    return (
      <>
        <T jp size={18}>{t("Satu kata Indonesia, lima kata Jepang: pakai", "One word in Indonesian, five in Japanese: to wear or use", "インドネシア語の「pakai」は、日本語で五つ")}</T>
        <Chips per={5} list={w.pairs.map((x, i) => ({ id: i, label: x.verb }))} value={at} set={setAt} />
        <White label={p.ja} onPress={() => sound.toggle("w", [ttsClip(p.ja)])}><View style={{ flex: 1 }}><T jp size={20}>{p.ja}</T><T>{pick(lang, p.tr)}</T></View>{hear("w")}</White>
        <T>{pick(lang, p.why)}</T>
      </>
    );
  }
  if (line === "kanji") {
    const root = PEEK.roots[0];
    const k = root.kanji[at];
    return (
      <>
        <T jp size={18}>{t("Satu akar, banyak kanji", "One root, many kanji", "ひとつの部品から、たくさんの漢字")}</T>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {root.kanji.map((x, i) => (
            <Tap key={x.char} accessibilityLabel={x.char} accessibilityState={{ selected: i === at }} onPress={() => setAt(i)} style={{ flex: 1, height: 64, borderRadius: 12, backgroundColor: i === at ? C.indigo : C.white, alignItems: "center", justifyContent: "center" }}><T jp size={33} color={i === at ? C.white : C.ink} maxFontSizeMultiplier={1}>{x.char}</T></Tap>
          ))}
        </View>
        <T bold size={17}>{`${k.char}, ${pick(lang, k.mean)}, ${k.reading}`}</T>
        <T>{pick(lang, k.why)}</T>
      </>
    );
  }
  if (line === "grammar") {
    const v = PEEK.verbs[at];
    const ends = [["ください", t("tolong", "please", "お願い")], ["もいいです", t("boleh", "may", "許可")], ["はいけません", t("tidak boleh", "must not", "禁止")]];
    return (
      <>
        <T jp size={18}>{t("Satu bentuk, banyak kalimat", "One form, many sentences", "ひとつの形で、たくさんの文")}</T>
        <Chips list={PEEK.verbs.slice(0, 4).map((x, i) => ({ id: i, label: x.dict }))} value={at} set={setAt} />
        {ends.map(([e, m]) => (
          <White key={e} label={v.object + v.te + e} onPress={() => sound.toggle(e, [ttsClip(v.object + v.te + e)])}>
            <View style={{ flex: 1 }}><T jp size={18}>{v.object}<T jp size={18} style={{ backgroundColor: C.yellow }}>{v.te}</T>{e}</T><T size={14}>{m}</T></View>{hear(e)}
          </White>
        ))}
      </>
    );
  }
  if (line === "reading") {
    const r = READING[0];
    return (
      <>
        <T jp size={18}>{pick(lang, r.name)}</T>
        {r.lines.map(([ja, id, en], i) => <White key={ja} label={ja} onPress={() => sound.toggle(`r${i}`, [ttsClip(ja)])}><View style={{ flex: 1 }}><T jp size={17}>{ja}</T>{lang !== "ja" && <T size={14}>{lang === "id" ? id : en}</T>}</View>{hear(`r${i}`)}</White>)}
        <T size={14}>{t("Suara bacaan ini perlu akun dan internet.", "Audio for this text needs an account and internet.", "この音声には登録と通信が必要です。")}</T>
      </>
    );
  }
  const floors = [1, 2, 3, 4, 5].flatMap((l) => CHOUKAI.filter((c) => c.level === l).slice(0, 1));
  return (
    <>
      <T jp size={18}>{t("Satu gedung, lima suara", "One building, five voices", "ひとつの建物、五つの声")}</T>
      {floors.map((c) => (
        <White key={c.id} label={`N${c.level}, ${pick(lang, c.place)}`} onPress={() => sound.toggle(c.id, c.lines.map((l) => talkClip(l.cut)))}>
          <T bold>{`N${c.level}`}</T><T jp size={18} style={{ flex: 1 }}>{c.ja}</T>{lang !== "ja" && <T size={14}>{pick(lang, c.place)}</T>}{hear(c.id)}
        </White>
      ))}
    </>
  );
}

function Exam({ kind }: { kind: "jlpt" | "jft" }) {
  const { lang, t } = useSay();
  const signs = kind === "jlpt"
    ? [["始", "N5"], ["歩", "N4"], ["登", "N3"], ["望", "N2"], ["頂", "N1"]]
    : [["着", t("Tiba", "Arrive", "着く")], ["慣", t("Terbiasa", "Settle in", "慣れる")], ["暮", t("Hidup mandiri", "Live", "暮らす")]];
  const parts = kind === "jlpt"
    ? [[t("Persiapan", "Preparation", "準備"), t("Semua soal per kategori", "All questions by category", "分野ごとの問題")], [t("Simulasi", "Simulation", "模擬試験"), t("Waktu dan bagian seperti ujiannya", "Timed sections like the exam", "本番と同じ時間と部門")], [t("Hasil", "Results", "結果"), t("Setiap jawaban salah punya penjelasan", "Every wrong answer has an explanation", "間違いの理由がわかります")]]
    : [[t("Huruf dan Kosakata", "Script and Vocabulary", "文字と語彙"), ""], [t("Percakapan dan Ungkapan", "Conversation and Expression", "会話と表現"), ""], [t("Mendengar", "Listening", "聴解"), ""], [t("Membaca", "Reading", "読解"), ""]];
  const helps: LineId[] = kind === "jlpt" ? ["kanji", "vocabulary", "grammar", "reading"] : ["intro", "vocabulary", "grammar", "choukai"];
  return (
    <Page title={examName(t, kind)} about={kind === "jlpt" ? t("Level N5 sampai N1", "Level N5 to N1", "N5〜N1") : t("Untuk kerja dan hidup di Jepang", "For working and living in Japan", "日本で働き、暮らすために")} foot={<Enter label={t("Buka Smart Exam Room", "Open Smart Exam Room", "Smart Exam Room を開く")} to={() => router.navigate("/exam")} />}>
      <View style={{ borderRadius: 18, backgroundColor: C.indigo, paddingVertical: 24, paddingHorizontal: 12, flexDirection: "row", justifyContent: "space-around" }}>
        {signs.map(([a, b]) => <View key={a} style={{ alignItems: "center", gap: 2 }}><T jp size={40} color={C.white} maxFontSizeMultiplier={1}>{a}</T><T bold size={14} color={C.white}>{b}</T></View>)}
      </View>
      <T>{pick(lang, PROGRAMS[kind].body)}</T>
      <Card>
        {parts.map(([a, b], i) => <Row key={a} first={!i} title={a} sub={b || undefined} end={kind === "jlpt" && i === 1 ? <Dots rows={2} style={{ width: 120 }} /> : <View />} />)}
      </Card>
      <T size={14}>{t("Semuanya latihan, bukan ujian resmi.", "All of this is practice, not the official exam.", "すべて練習です。公式の試験ではありません。")}</T>
      <Label>{t("Kelas yang membantu", "Classes that help", "役に立つ授業")}</Label>
      <Card>{helps.map((l, i) => <Row key={l} first={!i} sign={LINE[l].sign} color={LINE[l].color} title={LINE[l].name} sub={LINE[l].about(t)} onPress={() => router.push(`/lihat/${l}`)} />)}</Card>
      <Button tone="line" label={t("Lihat halamannya di web", "See the page on the web", "ウェブで見る")} onPress={() => web(`/course/${kind}`)} />
    </Page>
  );
}

function CardsInfo() {
  const { lang, t } = useSay();
  const [at, setAt] = useState(2);
  const [back, setBack] = useState(false);
  const k = PEEK.roots[0].kanji[at];
  return (
    <Page title="Flash Card" about={t("Hafalkan kanji dan kotoba", "Learn kanji and words", "漢字とことばを覚える")} foot={<Enter label={t("Buka Flash Card", "Open Flash Card", "フラッシュカードを開く")} to={() => go("/kartu")} />}>
      <Tap testID="peek-card" accessibilityLabel={back ? `${k.char}, ${pick(lang, k.mean)}` : k.char} onPress={() => setBack(!back)} style={{ minHeight: 280, borderRadius: 20, backgroundColor: C.yellow, alignItems: "center", justifyContent: "center", padding: 20, gap: 8 }}>
        <T jp size={back ? 72 : 150} maxFontSizeMultiplier={1}>{k.char}</T>
        {back && <><T jp size={26} style={{ textAlign: "center" }}>{pick(lang, k.mean)}</T><T jp size={18}>{k.reading}</T><T style={{ textAlign: "center" }}>{pick(lang, k.why)}</T></>}
        <T size={14}>{back ? t("Sentuh untuk membalik lagi", "Tap to flip back", "タップで戻す") : t("Ingat dulu artinya, lalu sentuh kartunya", "Recall the meaning, then tap", "意味を思い出してからタップ")}</T>
      </Tap>
      <Button tone="line" label={t("Kartu berikutnya", "Next card", "次のカード")} onPress={() => { setBack(false); setAt((at + 1) % PEEK.roots[0].kanji.length); }} />
      <Card style={{ padding: 18, gap: 9 }}>
        {[t("Kanji dan kotoba dari N5 sampai N1", "Kanji and words from N5 to N1", "N5〜N1の漢字とことば"), t("Depan kartu bisa tulisan, arti, atau suara", "Front can be the word, meaning, or sound", "表は文字・意味・音声から"), t("Yang terlupa muncul lagi lebih cepat", "Forgotten cards come back sooner", "忘れたカードは早く戻ります")].map((x) => (
          <View key={x} style={{ flexDirection: "row", gap: 10 }}><Icon name="check" size={19} weight={2.8} /><T style={{ flex: 1 }}>{x}</T></View>
        ))}
      </Card>
      <T size={14}>{t("Level adalah perkiraan.", "Levels are estimates.", "レベルは目安です。")}</T>
      <Sources kind="all" />
    </Page>
  );
}
