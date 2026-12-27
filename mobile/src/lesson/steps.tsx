/** Lima langkah di papan: めあて, 形, 場面, 練習, まとめ. */
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import type { Clip } from "@/lib/clips";
import { useSay } from "@/lib/i18n";
import { useSound } from "@/lib/sound";
import { IMG, Strokes } from "@/ui/art";
import { useScale, useStill, useStrokes } from "@/ui/hooks";
import { Icon, Ink, Notice, Pic, Ruby, Sources, T, Tap } from "@/ui/parts";
import { C, F } from "@/ui/theme";
import type { Form, Lesson, Question } from "./model";
import { SKIN } from "./stage";

const Page = ({ children, middle }: { children: React.ReactNode; middle?: boolean }) => (
  <ScrollView contentContainerStyle={[s.page, middle && { justifyContent: "center" }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
    {children}
  </ScrollView>
);
const Head = ({ children }: { children: React.ReactNode }) => (
  <T jp size={24} accessibilityRole="header" style={{ textAlign: "center" }}>
    {children}
  </T>
);
type Sound = ReturnType<typeof useSound>;
/** Tombol suara. Gagal selalu terlihat, tidak pernah diam saja. */
function Hear({ id, clips, sound, big, paper }: { id: string; clips: Clip[]; sound: Sound; big?: boolean; /** di atas gelembung, bukan di papan */ paper?: boolean }) {
  const { t } = useSay();
  const on = sound.now === id;
  return (
    <Tap testID="hear" accessibilityLabel={on ? t("Hentikan suara", "Stop", "止める") : t("Dengarkan", "Listen", "聞く")} onPress={() => sound.toggle(id, clips)} style={[s.hear, big && s.hearBig, { backgroundColor: on ? SKIN.hear.now : paper ? C.indigo : SKIN.hear.rest }]}>
      <Icon name={on ? "stop" : "sound"} size={big ? 30 : 22} color={on || paper ? SKIN.hear.nowInk : SKIN.hear.restInk} />
    </Tap>
  );
}
const Failed = ({ sound }: { sound: Sound }) => {
  const { t } = useSay();
  return sound.failed ? <Notice>{t("Suaranya belum bisa diputar. Suara ini perlu internet saat pertama kali dibuka.", "This audio can't play yet. It needs internet the first time.", "音声を再生できません。初めて聞くときは通信が必要です。")}</Notice> : null;
};

export function Goal({ lesson }: { lesson: Lesson }) {
  const { short, width } = useScale();
  const long = Math.max(...lesson.goal.big.split("\n").map((l) => [...l].length));
  const size = Math.min(92, Math.floor((width - 72) / Math.max(3, long)), Math.floor((short ? 130 : 270) / lesson.goal.big.split("\n").length));
  return (
    <Page middle>
      <Head>{lesson.goal.head}</Head>
      <T jp size={Math.max(26, size)} style={{ textAlign: "center", marginVertical: short ? 12 : 26 }}>
        {lesson.goal.big}
      </T>
      {lesson.goal.note && (
        <T size={18} style={{ textAlign: "center" }}>
          {lesson.goal.note}
        </T>
      )}
      {lesson.credit && (
        <T size={14} style={{ textAlign: "center" }}>
          {lesson.credit}
        </T>
      )}
      <Sources kind={lesson.sources} />
    </Page>
  );
}

export function FormStep({ lesson }: { lesson: Lesson }) {
  const [at, setAt] = useState(0);
  const sound = useSound();
  const f = lesson.forms[at];
  return (
    <Page>
      <Head>{lesson.formHead}</Head>
      {lesson.forms.length > 1 && (
        <Chips many={lesson.forms.length > 6}>
          {lesson.forms.map((x, i) => {
            const on = i === at;
            return (
              <Tap key={i} testID={`chip-${i}`} accessibilityState={{ selected: on }} accessibilityLabel={x.chip} onPress={() => setAt(i)} style={[s.chip, { backgroundColor: on ? SKIN.chip.on : SKIN.soft, borderColor: on ? SKIN.chip.on : SKIN.edge }]}>
                <T jp size={[...x.chip].length > 2 ? 17 : 25} color={on ? SKIN.chip.onInk : SKIN.chalk}>
                  {x.chip}
                </T>
              </Tap>
            );
          })}
        </Chips>
      )}
      <FormCard key={at} f={f} sound={sound} />
      <Failed sound={sound} />
    </Page>
  );
}
/** Banyak pilihan digeser ke samping, supaya hurufnya tetap terlihat di ponsel kecil. */
const Chips = ({ many, children }: { many: boolean; children: React.ReactNode }) =>
  many ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -18 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
      {children}
    </ScrollView>
  ) : (
    <View style={s.chips}>{children}</View>
  );
function FormCard({ f, sound }: { f: Form; sound: Sound }) {
  const { t } = useSay();
  const still = useStill();
  const { k, short } = useScale();
  const chars = useStrokes(f.draw);
  const size = Math.round((short ? 190 : 240) * k);
  const count = chars?.reduce((n, c) => n + c.length, 0);
  return (
    <View style={{ alignItems: "center", gap: 12 }}>
      {f.draw && (
        <View style={[s.pad, { width: size + 6, height: size + 6 }]}>
          {chars ? (
            <Strokes chars={chars} size={size} still={still} {...SKIN.stroke} label={t(`Urutan goresan ${f.draw}`, `Stroke order of ${f.draw}`, `${f.draw}の書き順`)} />
          ) : (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 16 }}>
              <T jp size={size * 0.5}>{f.draw}</T>
              {chars === null && <T size={14} style={{ textAlign: "center" }}>{t("Urutan goresannya belum bisa dibuka.", "Stroke order isn't available.", "書き順を表示できません。")}</T>}
            </View>
          )}
        </View>
      )}
      {f.big && (f.ruby ? <Ruby ruby={f.ruby} size={[...f.big].length > 6 ? 30 : 48} align="center" /> : <T jp size={[...f.big].length > 6 ? 30 : 48} style={{ textAlign: "center" }}>{f.big}</T>)}
      {(f.read || count || f.clip) && (
        <View style={s.row}>
          {f.clip && <Hear id={`f:${f.chip}`} clips={[f.clip]} sound={sound} />}
          <T size={18} style={{ flexShrink: 1 }}>
            {f.draw && f.read ? (
              <>
                {t("Dibaca ", "Read as ", "読み方：")}
                <T bold size={18} color={SKIN.strong}>{f.read}</T>
                {count ? t(`, ${count} goresan`, `, ${count} strokes`, `、${count}画`) : ""}
              </>
            ) : (
              (f.read ?? (count ? t(`${count} goresan`, `${count} strokes`, `${count}画`) : ""))
            )}
          </T>
        </View>
      )}
      {f.mean && <T bold size={20} style={{ textAlign: "center" }}>{f.mean}</T>}
      {f.note && <T size={16} style={{ textAlign: "center" }}>{f.note}</T>}
      {f.example && (
        <View style={[s.row, { alignSelf: "stretch", justifyContent: "center", gap: 14 }]}>
          {f.example.clip && <Hear id={`e:${f.chip}`} clips={[f.example.clip]} sound={sound} />}
          <T jp size={[...f.example.ja].length > 8 ? 20 : 34} style={{ flexShrink: 1 }}>{f.example.ja}</T>
          <View style={{ flexShrink: 1 }}>
            {f.example.read && f.example.read !== f.example.ja ? <T bold color={SKIN.strong}>{f.example.read}</T> : null}
            <T>{f.example.mean}</T>
          </View>
        </View>
      )}
    </View>
  );
}

export function SceneStep({ lesson }: { lesson: Lesson }) {
  const { t } = useSay();
  const sound = useSound();
  const all = lesson.scene.flatMap((l) => (l.clip ? [l.clip] : []));
  return (
    <Page>
      <Head>{lesson.sceneHead}</Head>
      {lesson.shop && (
        <View style={s.shop} accessible accessibilityRole="image" accessibilityLabel={t("Toko sushi di sebuah jalan", "A sushi shop on a street", "通りのおすし屋さん")}>
          <Pic source={IMG.sushi} style={{ width: "100%", height: undefined, aspectRatio: 660 / 380 }} />
        </View>
      )}
      {all.length > 1 && (
        <Tap onPress={() => sound.toggle("all", all)} style={s.all} testID="hear-all" accessibilityLabel={t("Dengarkan semuanya", "Listen to all", "全部聞く")}>
          <Icon name={sound.now === "all" ? "stop" : "sound"} color={SKIN.chalk} />
          <T bold>{sound.now === "all" ? t("Hentikan", "Stop", "止める") : t("Dengarkan semuanya", "Listen to all", "全部聞く")}</T>
        </Tap>
      )}
      {lesson.scene.map((l, i) => (
        <View key={i} style={[s.bubble, { backgroundColor: i % 2 ? C.white : SKIN.bubble }]}>
          <Ink.Provider value={C.ink}>
          <View style={{ flex: 1, gap: 2 }}>
            {l.who && <T bold size={14}>{l.who}</T>}
            {l.ruby ? <Ruby ruby={l.ruby} size={22} /> : <T jp size={[...l.ja].length > 30 ? 19 : 23}>{l.ja}</T>}
            {l.mean ? <T size={15}>{l.mean}</T> : null}
          </View>
          {l.clip && <Hear id={`s:${i}`} clips={[l.clip]} sound={sound} paper />}
          </Ink.Provider>
        </View>
      ))}
      <Failed sound={sound} />
    </Page>
  );
}

export type Mark = { picked: number };
export function TryStep({ q, no, of, mark, onPick }: { q: Question; no: number; of: number; mark: Mark | undefined; onPick: (i: number) => void }) {
  const { t } = useSay();
  const sound = useSound();
  const right = mark?.picked === q.answer;
  const wide = !!q.passage || [...(q.stem ?? "")].length > 24;
  const small = q.options.every((o) => [...o].length <= 5) && !q.sub;
  const chosen = mark ? q.options[mark.picked] : "";
  return (
    <Page>
      <T size={15} style={{ textAlign: "center" }}>{t(`Soal ${no} dari ${of}`, `Question ${no} of ${of}`, `${of}問中${no}問目`)}</T>
      <Head>{q.ask}</Head>
      {q.listen && (
        <View style={{ alignItems: "center" }}>
          <Hear id={`q:${no}`} clips={q.listen} sound={sound} big />
        </View>
      )}
      {q.passage && <T jp size={18} style={{ lineHeight: 31 }}>{q.passage}</T>}
      {q.stem && <T jp size={wide ? 19 : 34} style={{ textAlign: wide ? "left" : "center", lineHeight: wide ? 32 : 46 }}>{q.stem}</T>}
      {q.stemSub && <T style={{ textAlign: "center" }}>{q.stemSub}</T>}
      <View style={s.options}>
        {q.options.map((o, i) => {
          const good = !!mark && i === q.answer;
          const bad = !!mark && i === mark.picked && !good;
          return (
            <Tap key={o} testID={`option-${i}`} disabled={!!mark} accessibilityLabel={q.sub ? `${o}, ${q.sub[i]}` : o} accessibilityState={{ selected: mark?.picked === i, disabled: !!mark }} onPress={() => onPick(i)} style={[s.option, small && s.half, good && { backgroundColor: SKIN.pick, borderColor: SKIN.pick }, bad && { borderStyle: "dashed", borderColor: SKIN.chalk }]}>
              <T jp size={small ? 28 : 19} color={good ? C.ink : undefined} style={{ textAlign: "center" }}>{o}</T>
              {q.sub && <T size={14} color={good ? C.ink : undefined} style={{ textAlign: "center" }}>{q.sub[i]}</T>}
            </Tap>
          );
        })}
      </View>
      <Failed sound={sound} />
      <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
        {mark ? (
          <>
            <T bold size={18} style={{ textAlign: "center" }}>{right ? t("Benar.", "Correct.", "正解です。") : t(`Belum tepat. Jawabannya ${q.options[q.answer]}.`, `Not quite. The answer is ${q.options[q.answer]}.`, `ちがいます。答えは「${q.options[q.answer]}」です。`)}</T>
            {q.why ? <T style={{ textAlign: "center" }}>{q.why}</T> : q.meaning && <T style={{ textAlign: "center" }}><T bold style={{ fontFamily: F.y }}>{q.full}</T>{`  ${q.meaning}`}</T>}
            {!right && !q.why && q.sub && <T style={{ textAlign: "center" }}><T style={{ fontFamily: F.y }}>{chosen}</T>{`  ${q.sub[mark.picked]}`}</T>}
          </>
        ) : (
          <T style={{ textAlign: "center" }}>{q.listen ? t("Dengarkan dulu, lalu sentuh satu jawaban.", "Listen first, then tap an answer.", "聞いてから、答えを選びましょう。") : t("Sentuh satu jawaban.", "Tap an answer.", "答えをひとつ選びましょう。")}</T>
        )}
      </View>
    </Page>
  );
}

export function CloseStep({ lesson, right, of }: { lesson: Lesson; right: number; of: number }) {
  const { t } = useSay();
  const n = lesson.cards.length;
  return (
    <Page>
      <Head>{t("Yang kamu bawa pulang", "What you take home", "今日のまとめ")}</Head>
      {of > 0 && <T size={18} style={{ textAlign: "center" }}>{t(`${right} dari ${of} soal benar pada jawaban pertama.`, `${right} of ${of} right on the first try.`, `${of}問中${right}問、一回目で正解しました。`)}</T>}
      <View>
        {lesson.items.map((x, i) => {
          const long = [...x.ja].length > 7;
          return (
            <View key={i} style={[s.item, long && { flexDirection: "column", alignItems: "flex-start", gap: 2 }]}>
              <View style={long ? null : { width: "46%" }}>
                <T jp size={long ? 18 : 26}>{x.ja}</T>
                {x.read ? <T size={14}>{x.read}</T> : null}
              </View>
              <T size={17} style={{ flexShrink: 1 }}>{x.mean}</T>
            </View>
          );
        })}
      </View>
      {n > 0 && <T style={{ textAlign: "center" }}>{t(`${n} kartu dari pelajaran ini masuk ke Flash Card.`, `${n} cards from this lesson are now in Flash Card.`, `この授業のカード${n}枚をフラッシュカードに入れました。`)}</T>}
      <Sources kind={lesson.sources} />
    </Page>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: 18, paddingVertical: 20, gap: 14, flexGrow: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  chip: { minWidth: 54, minHeight: 50, paddingHorizontal: 10, borderRadius: 12, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  pad: { borderWidth: 3, borderColor: SKIN.edge, borderRadius: 16, backgroundColor: SKIN.pad, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  hear: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  hearBig: { width: 76, height: 76, borderRadius: 38 },
  shop: { borderRadius: 12, borderWidth: 3, borderColor: SKIN.chalk, backgroundColor: C.sky, overflow: "hidden" },
  all: { minHeight: 48, borderRadius: 24, borderWidth: 2, borderColor: SKIN.edge, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  bubble: { borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14, flexDirection: "row", alignItems: "center", gap: 12 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 6 },
  option: { width: "100%", minHeight: 62, borderRadius: 16, borderWidth: 3, borderColor: SKIN.edge, backgroundColor: SKIN.soft, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, paddingVertical: 10 },
  half: { width: "47.5%", flexGrow: 1, minHeight: 88 },
  item: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 9, borderBottomWidth: 1, borderColor: SKIN.edge },
});
