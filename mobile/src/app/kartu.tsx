/** Flash Card: menghafal kanji dan kotoba. Kartu dari pelajaran jalan tanpa internet, nilainya dikirim ke server yang sama dengan web. */
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, BackHandler, ScrollView, View } from "react-native";
import { api, reason } from "@/lib/api";
import { useAtom } from "@/lib/atom";
import { answer, cardsAtom, dueCards, wordCard, wordMean, type Card as Kept, type Grade, type Word } from "@/lib/cards";
import { kanaClip, ttsClip } from "@/lib/clips";
import { go } from "@/lib/go";
import { useSay, type Lang } from "@/lib/i18n";
import { isJa } from "@/lib/ruby";
import { stop, useSound } from "@/lib/sound";
import { Strokes } from "@/ui/art";
import { usePresence, useScale, useStill, useStrokes } from "@/ui/hooks";
import { Bar, Card, Chips, Label, Row } from "@/ui/kit";
import { goBack, Page } from "@/ui/page";
import { Button, Icon, Notice, Sources, T, Tap } from "@/ui/parts";
import { C, F } from "@/ui/theme";

type Ex = { ja: string; reading: string | null; id: string | null; en: string | null };
type Kanji = { character: string; meaning_id: string | null; meanings_en: string[]; onyomi: string[]; kunyomi: string[]; bookmarked?: boolean; words?: Ex[] };
type Face = { card: Kept; star: boolean; words?: Ex[]; example?: Ex | null };
type Kind = "kanji" | "kotoba";
type From = "baru" | "ulang" | "favorit";
type Front = "ja" | "mean" | "sound";

const kanjiFace = (k: Kanji, lang: Lang): Face => ({
  card: { id: `kanji:${k.character}`, ja: k.character, read: [k.kunyomi[0], k.onyomi[0]].filter(Boolean).join("、"), mean: wordMean(k, lang), from: "Kanji", grade: { path: `/kanji-library/kanji/${encodeURIComponent(k.character)}/review`, body: {} } },
  star: !!k.bookmarked,
  words: k.words,
});
const wordFace = (w: Word & { bookmarked?: boolean }, lang: Lang): Face => ({ card: wordCard(w, lang, "Kotoba"), star: !!w.bookmarked, example: w.example });
const localFace = (card: Kept): Face => ({ card, star: false });

async function fetchFaces(kind: Kind, from: From, level: number, count: number, lang: Lang): Promise<Face[]> {
  if (kind === "kanji") {
    if (from === "favorit") return (await api<{ items: Kanji[] }>(`/kanji-library/kanji?level=-1&bookmarked=true&page_size=${count}`)).items.map((k) => kanjiFace(k, lang));
    // Yang perlu diulang bisa dari level mana saja
    const got = await Promise.all((from === "baru" ? [level] : [5, 4, 3, 2, 1]).map((l) => api<{ items: Kanji[] }>(`/kanji-library/study?level=${l}&source=${from === "baru" ? "new" : "due"}&limit=${count}`)));
    return got.flatMap((r) => r.items).slice(0, count).map((k) => kanjiFace(k, lang));
  }
  const path = from === "favorit" ? `/vocab/my?bookmarked=true&limit=${count}` : from === "ulang" ? `/vocab/study?mode=due&limit=${count}` : `/vocab/study?mode=random&level=${level}&limit=${count}`;
  return (await api<{ items: Word[] }>(path)).items.map((w) => wordFace(w, lang));
}
const clipOf = (c: Kept) => (c.clip && kanaClip(c.clip)) || ttsClip(c.id.startsWith("kanji:") ? c.read.split("、")[0].replace(/[.\-]/g, "") || c.ja : isJa(c.read) && !c.id.startsWith("grammar:") ? c.read : c.ja);

export default function FlashCard() {
  const p = useLocalSearchParams<{ ulang?: string; ids?: string; dari?: string; jenis?: string; kanji?: string }>();
  const { lang, t } = useSay();
  usePresence("cards");
  const all = useAtom(cardsAtom);
  const [kind, setKind] = useState<Kind>(p.jenis === "kotoba" ? "kotoba" : "kanji");
  const [from, setFrom] = useState<From>(p.dari === "favorit" ? "favorit" : "baru");
  const [level, setLevel] = useState(5);
  const [count, setCount] = useState(10);
  const [front, setFront] = useState<Front>("ja");
  const [run, setRun] = useState<{ faces: Face[]; no: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const due = dueCards(all);
  const mine = (c: Kept) => (kind === "kanji" ? c.id.startsWith("kanji:") : !c.id.startsWith("kanji:") && !c.id.startsWith("grammar:"));
  const begin = (faces: Face[]) => setRun((r) => ({ faces, no: (r?.no ?? 0) + 1 }));
  // Dibuka dari pelajaran, pengingat, atau pencarian: langsung ke kartunya
  useEffect(() => {
    if (p.ids) {
      const now = cardsAtom.get();
      const list = p.ids.split("|").flatMap((id) => (now[id] ? [localFace(now[id])] : []));
      if (list.length) begin(list);
    } else if (p.ulang) {
      const list = dueCards(cardsAtom.get()).slice(0, 20);
      if (list.length) begin(list.map(localFace));
      else setFrom("ulang");
    } else if (p.kanji) {
      setBusy(true);
      api<Kanji>(`/kanji-library/kanji/${encodeURIComponent(p.kanji)}`).then((k) => begin([kanjiFace(k, lang)])).catch((e: unknown) => setError(reason(e, t))).finally(() => setBusy(false));
    }
  }, [p.ids, p.ulang, p.kanji]); // eslint-disable-line react-hooks/exhaustive-deps -- hanya sekali saat dibuka
  const start = async () => {
    setBusy(true);
    setError(null);
    const local = from === "ulang" ? due.filter(mine).slice(0, count).map(localFace) : [];
    try {
      const more = local.length < count ? await fetchFaces(kind, from, level, count, lang) : [];
      const list = [...local, ...more.filter((f) => !local.some((l) => l.card.id === f.card.id))].slice(0, count);
      if (list.length) begin(list);
      else setError(from === "favorit" ? t("Belum ada favorit. Tekan bintang di kartunya untuk menyimpan.", "No favorites yet. Tap the star on a card to save it.", "お気に入りはまだありません。カードの星で保存できます。") : from === "ulang" ? t("Tidak ada kartu yang perlu diulang sekarang.", "Nothing to review right now.", "今、復習するカードはありません。") : t("Semua kartu di level ini sudah pernah dibuka. Pilih Perlu diulang.", "You have opened every card at this level. Try Needs review.", "このレベルのカードは全部開きました。"));
    } catch (e) {
      if (local.length) begin(local);
      else setError(reason(e, t));
    } finally {
      setBusy(false);
    }
  };
  if (run) return <Run key={run.no} faces={run.faces} front={front} again={(f) => begin(f)} more={p.ids || p.kanji ? undefined : () => void start()} busy={busy} close={() => (p.ids || p.kanji || p.ulang ? goBack() : setRun(null))} />;
  const Kinds = ({ id, char, name }: { id: Kind; char: string; name: string }) => (
    <Tap testID={`kind-${id}`} accessibilityRole="radio" accessibilityState={{ checked: kind === id }} accessibilityLabel={name} onPress={() => setKind(id)} style={{ flex: 1, height: 96, borderRadius: 16, borderWidth: 2.5, borderColor: kind === id ? C.indigo : C.soft, backgroundColor: kind === id ? C.yellow : C.white, alignItems: "center", justifyContent: "center" }}>
      <T jp size={36} maxFontSizeMultiplier={1}>{char}</T><T bold size={15}>{name}</T>
    </Tap>
  );
  const sources: { id: From; title: string; sub: string }[] = [
    { id: "baru", title: t("Kartu baru", "New cards", "新しいカード"), sub: t("Yang belum pernah kamu buka", "Not opened yet", "まだ開いていないカード") },
    { id: "ulang", title: t("Perlu diulang", "Needs review", "復習するカード"), sub: due.filter(mine).length ? t(`${due.filter(mine).length} kartu di ponsel ini`, `${due.filter(mine).length} cards on this phone`, `この端末に${due.filter(mine).length}枚`) : t("Yang sudah waktunya diingat lagi", "Due to be recalled", "復習の時期のカード") },
    { id: "favorit", title: t("Favorit", "Favorites", "お気に入り"), sub: t("Yang kamu beri bintang", "The ones you starred", "星をつけたカード") },
  ];
  return (
    <Page title="Flash Card" about={t("Hafalkan kanji dan kotoba", "Learn kanji and words", "漢字とことばを覚える")} foot={<Button testID="cards-start" icon="next" busy={busy} label={t(`Mulai ${count} kartu`, `Start ${count} cards`, `${count}枚で始める`)} onPress={() => void start()} />}>
      <View style={{ flexDirection: "row", gap: 10 }}><Kinds id="kanji" char="漢" name="Kanji" /><Kinds id="kotoba" char="語" name="Kotoba" /></View>
      <Card>{sources.map((x, i) => <Row key={x.id} first={!i} testID={`from-${x.id}`} title={x.title} sub={x.sub} now={from === x.id} onPress={() => setFrom(x.id)} end={<View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.indigo, alignItems: "center", justifyContent: "center" }}>{from === x.id && <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: C.indigo }} />}</View>} />)}</Card>
      {from === "baru" && <><Label>{t("Level (perkiraan)", "Level (estimate)", "レベル（目安）")}</Label><Chips testID="level" list={[5, 4, 3, 2, 1].map((l) => ({ id: l, label: `N${l}` }))} value={level} set={setLevel} /></>}
      <Label>{t("Berapa kartu?", "How many cards?", "何枚しますか")}</Label>
      <Chips testID="many" list={[5, 10, 20, 50].map((n) => ({ id: n, label: String(n) }))} value={count} set={setCount} />
      <Label>{t("Depan kartu", "Front of the card", "カードの表")}</Label>
      <Chips testID="front" list={[{ id: "ja" as const, label: kind === "kanji" ? "Kanji" : "Kotoba" }, { id: "mean" as const, label: t("Arti", "Meaning", "意味") }, { id: "sound" as const, label: t("Suara", "Sound", "音声") }]} value={front} set={setFront} />
      {error && <Notice>{error}</Notice>}
      <Sources kind="all" />
    </Page>
  );
}

function Run({ faces, front, again, more, busy, close }: { faces: Face[]; front: Front; again: (f: Face[]) => void; more?: () => void; busy: boolean; close: () => void }) {
  const { t } = useSay();
  const sound = useSound();
  const { short } = useScale();
  const [at, setAt] = useState(0);
  const [back, setBack] = useState(false);
  const [known, setKnown] = useState<Record<string, boolean>>({});
  const [stars, setStars] = useState<Record<string, boolean>>({});
  const [failed, setFailed] = useState(false);
  const face = faces[at] as Face | undefined;
  const c = face?.card;
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      stop();
      if (back && face) setBack(false);
      else close();
      return true;
    });
    return () => sub.remove();
  }, [back, close, face]);
  useEffect(() => {
    if (front === "sound" && c && !back) sound.toggle(c.id, [clipOf(c)]);
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps -- kartu bersuara berbunyi sekali saat muncul
  if (!face || !c) return <Result faces={faces} known={known} again={again} more={more} busy={busy} close={close} />;
  const kanji = c.id.startsWith("kanji:");
  const word = /^vocab:([0-9a-f-]{36})$/.exec(c.id)?.[1];
  const star = stars[c.id] ?? face.star;
  const mark = async () => {
    setStars({ ...stars, [c.id]: !star });
    setFailed(false);
    try {
      if (kanji) await api(`/kanji-library/kanji/${encodeURIComponent(c.ja)}/bookmark`, { method: "POST", body: { bookmarked: !star } });
      else await api(`/vocab/words/${word}/state`, { method: "PUT", body: { bookmarked: !star } });
    } catch {
      setStars((s) => ({ ...s, [c.id]: star }));
      setFailed(true);
    }
  };
  const grade = (g: Grade) => {
    stop();
    answer(c, g);
    setKnown({ ...known, [c.id]: g !== "again" });
    setBack(false);
    setAt(at + 1);
  };
  const len = [...c.ja].length;
  const size = len <= 1 ? (short ? 130 : 168) : len <= 3 ? 84 : len <= 6 ? 52 : 30;
  const Say = ({ light }: { light?: boolean }) => <Tap testID="card-sound" accessibilityLabel={t("Dengarkan", "Listen", "聞く")} onPress={() => sound.toggle(c.id, [clipOf(c)])} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}><Icon name={sound.now === c.id ? "stop" : "sound"} size={25} color={light ? C.white : C.ink} /></Tap>;
  const Star = () => (kanji || word ? <Tap testID="card-star" accessibilityState={{ selected: star }} accessibilityLabel={star ? t("Hapus dari Favorit", "Remove from Favorites", "お気に入りから外す") : t("Simpan ke Favorit", "Save to Favorites", "お気に入りに保存")} onPress={() => void mark()} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}><Icon name="star" size={26} fill={star ? C.indigo : "none"} /></Tap> : <View style={{ width: 48 }} />);
  const tone = kanji ? C.yellow : C.teal;
  return (
    <Page title={t(`Kartu ${at + 1} dari ${faces.length}`, `Card ${at + 1} of ${faces.length}`, `${faces.length}枚中${at + 1}枚目`)} foot={
      !back ? <Button testID="flip" label={t("Balik kartu", "Flip the card", "カードをめくる")} onPress={() => setBack(true)} /> : (
        <View style={{ flexDirection: "row", gap: 7 }}>
          {([["again", t("Lupa", "Forgot", "忘れた")], ["hard", t("Sulit", "Hard", "難しい")], ["good", t("Ingat", "Knew it", "覚えた")], ["easy", t("Mudah", "Easy", "簡単")]] as const).map(([g, label]) => (
            <Tap key={g} testID={`grade-${g}`} accessibilityLabel={label} onPress={() => grade(g)} style={{ flex: 1, minHeight: 56, borderRadius: 13, borderWidth: 1.5, borderColor: g === "good" ? C.red : C.indigo, backgroundColor: g === "good" ? C.red : C.white, alignItems: "center", justifyContent: "center" }}><T bold color={g === "good" ? C.white : C.ink} maxFontSizeMultiplier={1.1}>{label}</T></Tap>
          ))}
        </View>
      )
    }>
      <Bar value={at / faces.length} />
      {!back ? (
        <Tap testID="card" accessibilityLabel={front === "mean" ? c.mean : front === "sound" ? t("Kartu suara", "Sound card", "音声カード") : c.ja} accessibilityHint={t("Sentuh dua kali untuk membalik kartu", "Double tap to flip", "ダブルタップで裏返す")} onPress={() => setBack(true)} style={{ flex: 1, minHeight: short ? 300 : 400, borderRadius: 22, backgroundColor: tone, padding: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Star /><Say /></View>
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 10 }}>
            {front === "ja" ? <T jp size={size} style={{ textAlign: "center" }} maxFontSizeMultiplier={1}>{c.ja}</T> : front === "mean" ? <T jp size={34} style={{ textAlign: "center" }}>{c.mean}</T> : <Icon name="sound" size={96} weight={1.8} />}
          </View>
          <T size={14.5} style={{ textAlign: "center", paddingBottom: 12 }}>{front === "mean" ? t("Ingat dulu tulisan Jepangnya", "Recall the Japanese first", "先に日本語を思い出しましょう") : t("Ingat dulu artinya", "Recall the meaning first", "先に意味を思い出しましょう")}</T>
        </Tap>
      ) : (
        <>
          <View testID="card-back" style={{ borderRadius: 18, backgroundColor: tone, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
            {kanji ? (
              <><T jp size={74} maxFontSizeMultiplier={1}>{c.ja}</T><View style={{ flex: 1 }}><T jp size={22}>{c.mean}</T><T size={17} style={{ fontFamily: F.y }}>{c.read}</T></View></>
            ) : (
              <View style={{ flex: 1 }}>{c.read && c.read !== c.ja ? <T size={16} style={{ fontFamily: F.y }}>{c.read}</T> : null}<T jp size={len > 7 ? 24 : 38}>{c.ja}</T><T bold size={18}>{c.mean}</T></View>
            )}
            <View><Star /><Say /></View>
          </View>
          {kanji ? <KanjiBack face={face} /> : <WordBack face={face} />}
        </>
      )}
      {sound.failed && <Notice>{t("Suaranya perlu internet saat pertama kali diputar.", "This audio needs internet the first time.", "初めて聞くときは通信が必要です。")}</Notice>}
      {failed && <Notice>{t("Favorit belum tersimpan. Periksa internetmu lalu coba lagi.", "Not saved. Check your connection and try again.", "保存できませんでした。通信を確認してください。")}</Notice>}
    </Page>
  );
}
function KanjiBack({ face }: { face: Face }) {
  const { lang, t } = useSay();
  const char = face.card.ja;
  const [words, setWords] = useState<Ex[] | undefined>(face.words);
  useEffect(() => {
    if (face.words) return;
    let alive = true;
    api<Kanji>(`/kanji-library/kanji/${encodeURIComponent(char)}`).then((k) => alive && setWords(k.words ?? [])).catch(() => alive && setWords([]));
    return () => {
      alive = false;
    };
  }, [char, face.words]);
  return (
    <>
      {!words ? <ActivityIndicator color={C.indigo} /> : words.length > 0 && <><Label>{t("Dipakai dalam kata", "Used in words", "使われることば")}</Label><Card>{words.slice(0, 3).map((w, i) => <Row key={w.ja} first={!i} title={w.ja} sub={[w.reading, (lang === "id" && w.id) || w.en].filter(Boolean).join(", ")} />)}</Card></>}
      <Draw text={char} />
    </>
  );
}
function Draw({ text }: { text: string }) {
  const { t } = useSay();
  const still = useStill();
  const chars = useStrokes(text);
  const [no, setNo] = useState(0);
  return (
    <Card style={{ padding: 14, flexDirection: "row", alignItems: "center", gap: 14 }}>
      <View style={{ width: 118, height: 118, borderRadius: 12, borderWidth: 1.5, borderColor: C.soft, alignItems: "center", justifyContent: "center" }}>
        {chars ? <Strokes key={no} chars={chars} size={114} still={still} ink={C.ink} ghost="#e3e5ec" guide="#e2574f" label={t(`Urutan goresan ${text}`, `Stroke order of ${text}`, `${text}の書き順`)} /> : chars === undefined ? <ActivityIndicator color={C.indigo} /> : <T jp size={60}>{text}</T>}
      </View>
      <View style={{ flex: 1, gap: 8 }}>
        <T>{chars ? t(`${chars.flat().length} goresan`, `${chars.flat().length} strokes`, `${chars.flat().length}画`) : chars === null ? t("Urutan goresannya belum bisa dibuka.", "Stroke order isn't available.", "書き順を表示できません。") : ""}</T>
        {chars && <Button tone="line" style={{ paddingHorizontal: 8, minHeight: 48 }} label={t("Putar goresan", "Play strokes", "書き順を見る")} onPress={() => setNo(no + 1)} />}
      </View>
    </Card>
  );
}
function WordBack({ face }: { face: Face }) {
  const { lang, t } = useSay();
  const sound = useSound();
  const kanji = useMemo(() => [...new Set([...face.card.ja].filter((x) => /[一-鿿]/.test(x)))].slice(0, 4), [face]);
  const e = face.example;
  return (
    <>
      {e && <><Label>{t("Contoh", "Example", "例文")}</Label><Card><Row first title={e.ja} sub={(lang === "id" && e.id) || e.en || undefined} onPress={() => sound.toggle("ex", [ttsClip(e.ja)])} end={<Icon name={sound.now === "ex" ? "stop" : "sound"} />} /></Card></>}
      {kanji.length > 0 && <><Label>{t("Kanjinya", "Its kanji", "使われている漢字")}</Label>{kanji.map((k) => <Draw key={k} text={k} />)}</>}
    </>
  );
}
function Result({ faces, known, again, more, busy, close }: { faces: Face[]; known: Record<string, boolean>; again: (f: Face[]) => void; more?: () => void; busy: boolean; close: () => void }) {
  const { t } = useSay();
  const forgot = faces.filter((f) => !known[f.card.id]);
  const ok = faces.length - forgot.length;
  const chars = [...new Set(faces.filter((f) => f.card.id.startsWith("kanji:")).map((f) => f.card.ja))].join("");
  return (
    <Page title={t("Selesai", "Done", "終わりました")} foot={more ? <Button testID="cards-more" busy={busy} icon="next" label={t("Kartu berikutnya", "Next cards", "次のカード")} onPress={more} /> : <Button testID="cards-close" label={t("Selesai", "Done", "終わる")} onPress={close} />}>
      <View style={{ borderRadius: 18, backgroundColor: C.yellow, padding: 20 }}><T testID="cards-result" jp size={24}>{t(`${ok} dari ${faces.length} kartu sudah kamu ingat`, `You remembered ${ok} of ${faces.length} cards`, `${faces.length}枚中${ok}枚覚えました`)}</T></View>
      {forgot.length > 0 && (
        <>
          <Label>{t("Masih terlupa", "Still forgotten", "まだ忘れているカード")}</Label>
          <Card><ScrollView style={{ maxHeight: 260 }} nestedScrollEnabled>{forgot.map((f, i) => <Row key={f.card.id} first={!i} sign={[...f.card.ja].length === 1 ? f.card.ja : undefined} title={[...f.card.ja].length === 1 ? f.card.mean : f.card.ja} sub={[...f.card.ja].length === 1 ? f.card.read : f.card.mean} />)}</ScrollView></Card>
          <Button testID="cards-again" tone="indigo" label={t(`Ulangi ${forgot.length} yang terlupa`, `Repeat the ${forgot.length} you forgot`, `忘れた${forgot.length}枚をもう一度`)} onPress={() => again(forgot)} />
        </>
      )}
      <Card>
        <Row first title={t("Ingatkan saat perlu diulang", "Remind me when it is time", "復習の時期に知らせる")} sub={t("Lewat pemberitahuan di ponselmu", "With a phone notification", "端末の通知で")} onPress={() => go("/pengingat")} />
        {!!chars && <Row title={t("Tulis dengan jari", "Write with your finger", "指で書く")} sub={chars.length > 12 ? `${chars.slice(0, 12)}…` : chars} onPress={() => router.push({ pathname: "/tulis", params: { huruf: chars } })} />}
      </Card>
    </Page>
  );
}
