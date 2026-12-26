import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, TextInput } from "react-native";
import READING from "@/content/reading.json";
import { LINE, LINES, useLine } from "@/lesson/lines";
import { api, reason } from "@/lib/api";
import { brief } from "@/lib/cards";
import { go } from "@/lib/go";
import { pick, useSay } from "@/lib/i18n";
import { useNews } from "@/lib/texts";
import { Card, kit, Label, Row } from "@/ui/kit";
import { Page } from "@/ui/page";
import { Notice, T } from "@/ui/parts";
import { C, F } from "@/ui/theme";

type Kanji = { character: string; meaning_id: string | null; meanings_en: string[]; onyomi: string[]; kunyomi: string[] };
/** Mencari kelas, kanji, pola kalimat, dan bacaan sekaligus. */
export default function Search() {
  const { lang, t } = useSay();
  const [q, setQ] = useState("");
  const key = q.trim().toLowerCase();
  const [got, setGot] = useState<{ key: string; kanji: Kanji[]; error?: unknown }>({ key: "", kanji: [] });
  const { stops } = useLine("grammar");
  useEffect(() => {
    if (!key) return;
    let alive = true;
    const wait = setTimeout(() => {
      api<{ items: Kanji[] }>(`/kanji-library/kanji?level=-1&page_size=8&q=${encodeURIComponent(key.slice(0, 40))}`)
        .then((r) => alive && setGot({ key, kanji: r.items }))
        .catch((error: unknown) => alive && setGot({ key, kanji: [], error }));
    }, 350);
    return () => {
      alive = false;
      clearTimeout(wait);
    };
  }, [key]);
  const has = (...x: string[]) => !!key && x.join(" ").toLowerCase().includes(key);
  const classes = LINES.filter((l) => has(LINE[l].name, LINE[l].sign, LINE[l].about(t)));
  const patterns = key ? (stops ?? []).filter((x) => has(x.title, x.sub)).slice(0, 8) : [];
  const texts = READING.filter((r) => has(r.title.replace(/\u3000/g, ""), pick(lang, r.name))).slice(0, 8);
  const news = useNews(q);
  const articles = key ? news : [];
  const kanji = got.key === key ? got.kanji : [];
  const waiting = !!key && got.key !== key;
  return (
    <Page title={t("Cari", "Search", "検索")}>
      <TextInput testID="search" autoFocus accessibilityLabel={t("Cari", "Search", "検索")} placeholder={t("Kanji, arti, pola, kelas, atau berita", "Kanji, meaning, pattern, class, or news", "漢字、意味、文型、授業、ニュース")} placeholderTextColor="#4b5563" value={q} onChangeText={setQ} autoCorrect={false} autoCapitalize="none" style={[kit.field, { fontFamily: F.r }]} />
      {classes.length > 0 && <><Label>{t("Kelas", "Classes", "授業")}</Label><Card>{classes.map((l, i) => <Row key={l} first={!i} sign={LINE[l].sign} color={LINE[l].color} title={LINE[l].name} sub={LINE[l].about(t)} onPress={() => go(`/lihat/${l}`)} />)}</Card></>}
      {waiting && <ActivityIndicator color={C.indigo} />}
      {!!got.error && got.key === key && <Notice>{reason(got.error, t)}</Notice>}
      {kanji.length > 0 && <><Label>Kanji</Label><Card>{kanji.map((k, i) => <Row key={k.character} first={!i} sign={k.character} title={(lang === "id" && k.meaning_id) || brief(k.meanings_en)} sub={[...k.kunyomi.slice(0, 2), ...k.onyomi.slice(0, 2)].join("、")} onPress={() => router.push({ pathname: "/kartu", params: { kanji: k.character } })} />)}</Card></>}
      {patterns.length > 0 && <><Label>{t("Pola kalimat", "Patterns", "文型")}</Label><Card>{patterns.map((x, i) => <Row key={x.id} first={!i} title={x.title} sub={`${x.group}, ${x.sub}`} onPress={() => go(`/kelas/grammar/${x.id}`)} />)}</Card></>}
      {texts.length > 0 && <><Label>{t("Bacaan", "Reading", "読みもの")}</Label><Card>{texts.map((r, i) => <Row key={r.id} first={!i} title={r.title.replace(/\u3000/g, "")} sub={`N${r.level}, ${pick(lang, r.name)}`} onPress={() => go(`/kelas/reading/${r.id}`)} />)}</Card></>}
      {articles.length > 0 && <><Label>{t("Berita", "News", "ニュース")}</Label><Card>{articles.map((n, i) => <Row key={n.id} first={!i} title={n.title} sub={t(`${n.minutes} menit`, `${n.minutes} min`, `${n.minutes}分`)} onPress={() => go(`/baca/${n.id}`)} />)}</Card></>}
      {!!key && !waiting && !got.error && !classes.length && !kanji.length && !patterns.length && !texts.length && !articles.length && <T>{t("Tidak ada yang cocok.", "Nothing matches.", "見つかりませんでした。")}</T>}
      {!key && <T>{t("Contoh: 駅, stasiun, atau てください.", "For example: 駅, station, or てください.", "例：駅、てください")}</T>}
    </Page>
  );
}
