/** Tab Pembahasan: Video Sensei dan Papan bersuara yang sudah disetujui, sama dengan di web. */
import { useAudioPlayer } from "expo-audio";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { api, reason, SITE, useLoad } from "@/lib/api";
import { atom, useAtom } from "@/lib/atom";
import { useSay, type Lang } from "@/lib/i18n";
import { langName, LANGS } from "@/lib/langs";
import { stop, useSound } from "@/lib/sound";
import { Choose } from "@/ui/choose";
import { useScale } from "@/ui/hooks";
import { Bar, Card, Chips, Sign } from "@/ui/kit";
import { Icon, Notice, Ruby, Sources, T, Tap } from "@/ui/parts";
import { C } from "@/ui/theme";

type Tok = { s: string; r?: string | null };
type Said = { id: string; ja: string; en: string };
type Ask = { stem: string; options: { text: string }[]; answer: number };
type Source = { title: string; heading: string; meaning: { id: string; en: string }; formation: string | null; examples: { ja: string; tokens: Tok[]; id: string; en: string }[]; questions: Ask[] };
type Script = { id: string; title: string; source: Source; scenes: { kind: string; ref: number | null; focus_option: number | null; points: Said[]; say: Said; say_tokens?: Tok[] }[] };
type Caption = { start: number; end: number; text: string; note?: boolean; role?: string | null; n?: number | null; tokens?: Tok[] };
type Film = { id: string; title: string; lang: string; captions: Caption[]; width: number | null; height: number | null; duration: number | null; keyed: boolean; source: Source };
type Lines = { state: "ready" | "making"; lines: { text: string }[] };
const DUBS = ["id", "en", "ja", "ko", "vi", "es"];
const subAtom = atom<string | null>("explain-sub", null);
const dubAtom = atom<string | null>("explain-dub", null);
const clock = (s: number) => `${Math.floor(s / 60)}.${String(Math.floor(s % 60)).padStart(2, "0")}`;
const meanOf = (s: Source, lang: Lang) => (lang === "id" && s.meaning.id) || s.meaning.en || s.meaning.id;
const ruby = (t: Tok[]) => t.map((k) => ({ s: k.s, r: k.r ?? undefined }));

export function Explain({ keys }: { keys: string[] }) {
  const { t } = useSay();
  const q = keys.map((k) => `key=${encodeURIComponent(k)}`).join("&");
  const films = useLoad<Film[]>(q ? `/study/explainers/videos?${q}` : null);
  const scripts = useLoad<Script[]>(q ? `/study/explainers?${q}` : null);
  const [kind, setKind] = useState<"film" | "script" | null>(null);
  const [at, setAt] = useState(0);
  const error = films.error ?? scripts.error;
  const ready = films.data && scripts.data;
  const list = { film: films.data ?? [], script: scripts.data ?? [] };
  const now = kind ?? (list.film.length ? "film" : "script");
  const item = Math.min(at, Math.max(0, list[now].length - 1));
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 90 }}>
      {!ready && (error ? <Notice>{reason(error, t)}</Notice> : q ? <ActivityIndicator size="large" color={C.indigo} /> : null)}
      {(ready || !q) && !list.film.length && !list.script.length && <T testID="explain-none">{t("Pembahasan Sensei untuk pelajaran ini belum ada. Kamu tetap bisa belajar di Smartboard dan bertanya lewat chat Sensei.", "There is no Sensei explanation for this lesson yet. You can still learn on the Smartboard and ask in the Sensei chat.", "この授業の解説はまだありません。Smartboardで学び、先生のチャットで質問できます。")}</T>}
      {!!list.film.length && !!list.script.length && <Chips testID="explain" list={[{ id: "film" as const, label: t("Video Sensei", "Sensei video", "先生の動画") }, { id: "script" as const, label: t("Papan bersuara", "Narrated board", "音声つきの板書") }]} value={now} set={(k) => { stop(); setKind(k); setAt(0); }} />}
      {list[now].length > 1 && <Card><Choose first title={list[now][item].title} sub={t(`${list[now].length} pembahasan`, `${list[now].length} explanations`, `解説 ${list[now].length}件`)} list={list[now].map((x, i) => ({ id: String(i), label: x.title }))} value={String(item)} set={(x) => { stop(); setAt(Number(x)); }} /></Card>}
      {now === "film" && list.film[item] && <Player key={list.film[item].id} film={list.film[item]} />}
      {now === "script" && list.script[item] && <Board key={list.script[item].id} x={list.script[item]} />}
    </ScrollView>
  );
}

/** Subtitle diterjemahkan sekali di server. null = ucapan aslinya. */
function useLines(path: string, lang: string | null) {
  const [st, setSt] = useState<{ key: string; lines?: string[]; error?: unknown }>({ key: "" });
  const key = `${path}|${lang}`;
  useEffect(() => {
    if (!lang) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const ask = (left: number) =>
      api<Lines>(path, { method: "POST", body: { lang } })
        .then((r) => {
          if (!alive) return;
          if (r.state === "ready") setSt({ key, lines: r.lines.map((l) => l.text) });
          else if (left) timer = setTimeout(() => void ask(left - 1), 3000);
          else setSt({ key, error: new Error("lama") });
        })
        .catch((error: unknown) => alive && setSt({ key, error }));
    void ask(60);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [key, path, lang]);
  return lang && st.key === key ? st : { lines: undefined, error: undefined };
}
function SubChoice({ first = true, sub, error, waiting }: { first?: boolean; sub: string | null; error?: unknown; waiting: boolean }) {
  const { t } = useSay();
  return (
    <Choose first={first} testID="sub" title={t("Bahasa subtitle", "Subtitle language", "字幕の言語")} value={sub ?? "asli"} set={(x) => subAtom.set(x === "asli" ? null : x)}
      sub={!sub ? t("Ucapan asli", "Original speech", "元のことば") : error ? t("Terjemahannya belum bisa dibuat, jadi ucapan aslinya tampil", "Translation isn't available, showing the original", "翻訳できないため、元のことばを表示しています") : waiting ? t(`${langName(sub)}, sedang disiapkan`, `${langName(sub)}, being prepared`, `${langName(sub)}、準備中`) : t(`${langName(sub)}, diterjemahkan AI`, `${langName(sub)}, translated by AI`, `${langName(sub)}、AI翻訳`)}
      list={[{ id: "asli", label: t("Ucapan asli", "Original speech", "元のことば") }, ...LANGS.map((l) => ({ id: l.code, label: l.label }))]} />
  );
}
function Controls({ on, press, value, time, seek, line, busy }: { on: boolean; press: () => void; value: number; time: string; seek: (part: number) => void; line: string; busy?: boolean }) {
  const { t } = useSay();
  const [w, setW] = useState(1);
  return (
    <Card style={{ padding: 14, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Tap testID="play" accessibilityLabel={on ? t("Jeda", "Pause", "一時停止") : t("Putar", "Play", "再生")} onPress={press} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.indigo, alignItems: "center", justifyContent: "center" }}>{busy ? <ActivityIndicator color={C.white} /> : <Icon name={on ? "pause" : "play"} color={C.white} />}</Tap>
        <Tap accessibilityRole="adjustable" accessibilityLabel={t("Garis waktu", "Timeline", "再生位置")} onLayout={(e) => setW(e.nativeEvent.layout.width)} onPress={(e) => seek(Math.max(0, Math.min(1, e.nativeEvent.locationX / w)))} style={{ flex: 1, height: 44, justifyContent: "center" }}><View pointerEvents="none"><Bar value={value} /></View></Tap>
        <T bold size={14}>{time}</T>
      </View>
      <T testID="subtitle" size={17} accessibilityLiveRegion="polite" style={{ minHeight: 50 }}>{line}</T>
    </Card>
  );
}

const PART: Record<string, string> = { meaning: "使い方", when: "いつ", form: "作り方", group: "変化", change: "変化", example: "例文", quiz: "練習", key: "練習", points: "ポイント", text: "ポイント", summary: "まとめ" };
const ORDER = ["使い方", "いつ", "作り方", "変化", "例文", "ポイント", "練習", "まとめ"];
function Player({ film: x }: { film: Film }) {
  const { lang, t } = useSay();
  const { width } = useScale();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [round, setRound] = useState(0);
  const sub = useAtom(subAtom);
  const saved = useAtom(dubAtom);
  const dub = saved && saved !== x.lang && DUBS.includes(saved) ? saved : null;
  const [voice, setVoice] = useState<{ lang: string; state: string; url?: string | null; message?: string | null } | null>(null);
  useEffect(() => {
    let alive = true;
    setError(null);
    api<{ url: string }>(`/study/explainers/videos/${x.id}/url`)
      .then((r) => alive && setUrl(r.url.startsWith("/") ? SITE + r.url : r.url))
      .catch((e: unknown) => alive && setError(e));
    return () => {
      alive = false;
    };
  }, [x.id, round]);
  useEffect(() => {
    if (!dub) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const ask = (left: number) =>
      api<{ state: string; url: string | null; message: string | null }>(`/study/explainers/videos/${x.id}/dub`, { method: "POST", body: { lang: dub } })
        .then((r) => {
          if (!alive) return;
          setVoice({ lang: dub, ...r });
          if ((r.state === "making" || r.state === "translating") && left) timer = setTimeout(() => void ask(left - 1), 3000);
        })
        .catch((e: unknown) => alive && setVoice({ lang: dub, state: "failed", message: reason(e, t) }));
    void ask(200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [dub, x.id]); // eslint-disable-line react-hooks/exhaustive-deps -- t hanya untuk pesannya
  const v = dub && voice?.lang === dub ? voice : null;
  const dubUrl = v?.state === "ready" && v.url ? (v.url.startsWith("/") ? SITE + v.url : v.url) : null;
  const player = useVideoPlayer(url, (p) => {
    p.timeUpdateEventInterval = 0.2;
    p.audioMixingMode = "doNotMix";
  });
  const other = useAudioPlayer(dubUrl);
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  const tick = useEvent(player, "timeUpdate", { currentTime: 0, currentLiveTimestamp: null, currentOffsetFromLive: null, bufferedPosition: 0 });
  const now = tick.currentTime;
  const total = x.duration || player.duration || 0;
  // Suara sulih mengikuti gambarnya
  useEffect(() => {
    player.muted = !!dubUrl;
    if (!dubUrl) return;
    if (Math.abs(other.currentTime - now) > 0.4) void other.seekTo(now);
    if (isPlaying) other.play();
    else other.pause();
  }, [dubUrl, isPlaying, now, other, player]);
  const spoken = useMemo(() => x.captions.filter((c) => !c.note), [x.captions]);
  const lines = useLines(`/study/explainers/videos/${x.id}/subtitles`, sub);
  const i = spoken.findIndex((c) => now >= c.start - 0.05 && now < c.end + 0.3);
  const line = i < 0 ? "" : (lines.lines?.[i] ?? spoken[i].text);
  const points = x.captions.filter((c) => c.role && PART[c.role] && c.start <= now + 0.05).sort((a, b) => (a.n ?? 9999) - (b.n ?? 9999) || a.start - b.start);
  const [bw, bh] = [Math.min(150, (width - 40) * 0.36), 0].map(Math.round);
  const wide = bw * 1.25 * ((x.width ?? 16) / (x.height ?? 9));
  const tall = Math.round(bw * 1.25) + bh;
  const press = () => {
    stop();
    if (isPlaying) return player.pause();
    if (total && now >= total - 0.3) player.currentTime = 0;
    player.play();
  };
  return (
    <>
      <Sign style={{ padding: 14, gap: 10 }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}><T testID="film-title" jp size={23}>{x.source.heading || x.title}</T><T>{meanOf(x.source, lang)}</T>{x.source.formation && !points.length ? <T jp size={16}>{x.source.formation}</T> : null}</View>
          {/* Separuh atas berkasnya gambar, separuh bawah topeng untuk web, jadi di sini yang tampil bagian atasnya */}
          <View accessible accessibilityLabel={t("Video Manabi Sensei", "Manabi Sensei video", "マナビ先生の動画")} style={{ width: bw, height: tall, borderRadius: 12, overflow: "hidden", backgroundColor: C.white }}>
            {url && <VideoView player={player} nativeControls={false} contentFit="fill" surfaceType="textureView" style={{ position: "absolute", top: 0, left: (bw - wide) / 2, width: wide, height: tall * (x.keyed ? 2 : 1) }} />}
          </View>
        </View>
        {ORDER.map((part) => {
          const list = points.filter((c) => PART[c.role!] === part);
          return list.length ? <View key={part} style={{ gap: 4 }}><T jp size={14} color={C.yellow}>{part}</T>{list.map((c, n) => (c.tokens?.length ? <Ruby key={n} ruby={ruby(c.tokens)} size={17} /> : <T key={n} jp size={17}>{c.text}</T>))}</View> : null;
        })}
      </Sign>
      <Controls on={isPlaying} press={press} busy={!url && !error ? true : status === "loading"} value={total ? now / total : 0} time={clock(now)} seek={(p) => { player.currentTime = p * total; }} line={line} />
      {(!!error || status === "error") && <Notice>{error ? reason(error, t) : t("Videonya belum bisa diputar.", "The video can't play yet.", "動画を再生できません。")}</Notice>}
      {(!!error || status === "error") && <Tap onPress={() => { setUrl(null); setRound(round + 1); }} style={{ minHeight: 44, justifyContent: "center" }}><T bold style={{ textDecorationLine: "underline" }}>{t("Coba lagi", "Try again", "もう一度")}</T></Tap>}
      <Card>
        <SubChoice sub={sub} error={lines.error} waiting={!lines.lines} />
        <Choose testID="dub" title={t("Bahasa suara", "Voice language", "音声の言語")} value={dub ?? "asli"} set={(c) => dubAtom.set(c === "asli" ? null : c)}
          sub={!dub ? t("Suara asli Sensei", "Sensei's own voice", "先生の声") : v?.state === "ready" ? t(`${langName(dub)}. Suara dibuat mesin.`, `${langName(dub)}. Machine-made voice.`, `${langName(dub)}。機械音声です。`) : v?.state === "failed" ? v.message || t("Suaranya gagal dibuat", "The voice could not be made", "音声を作れませんでした") : t(`${langName(dub)}, sedang disiapkan`, `${langName(dub)}, being prepared`, `${langName(dub)}、準備中`)}
          list={[{ id: "asli", label: t("Suara asli Sensei", "Sensei's own voice", "先生の声") }, ...LANGS.filter((l) => l.code !== x.lang).map((l) => ({ id: l.code, label: l.label, off: DUBS.includes(l.code) ? undefined : t("Belum tersedia", "Not available yet", "まだ使えません") }))]} />
      </Card>
      {dub && <T size={14}>{t("Suara ini dari terjemahan AI, dan gerak mulut mengikuti ucapan aslinya.", "This voice is from an AI translation, and the mouth follows the original speech.", "この音声はAI翻訳から作られ、口の動きは元のことばに合わせています。")}</T>}
      <Sources kind="all" />
    </>
  );
}

function Board({ x }: { x: Script }) {
  const { lang, t } = useSay();
  const sound = useSound();
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const sub = useAtom(subAtom);
  const lines = useLines(`/study/explainers/${x.id}/subtitles`, sub);
  const scene = x.scenes[at];
  const clip = (i: number) => ({ file: `/study/explainers/${x.id}/audio/${i}?lang=${lang}&voice=male`, name: `bahas2-${x.id}-${i}-${lang}.mp3` });
  const play = (i: number) => {
    setAt(i);
    setPlaying(true);
    sound.toggle(`b${i}`, [clip(i)]);
  };
  const id = `b${at}`;
  const [was, setWas] = useState<string | null>(null);
  // Satu bagian selesai: lanjut ke bagian berikutnya
  useEffect(() => {
    if (was === id && !sound.now && playing) {
      if (sound.failed || at + 1 >= x.scenes.length) setPlaying(false);
      else play(at + 1);
    }
    setWas(sound.now);
  }, [sound.now]); // eslint-disable-line react-hooks/exhaustive-deps -- hanya saat suaranya berganti
  const s = x.source;
  const example = scene.kind === "example" && scene.ref !== null ? s.examples[scene.ref] : undefined;
  const ask = ["question", "answer", "arrange"].includes(scene.kind) && scene.ref !== null ? s.questions[scene.ref] : undefined;
  return (
    <>
      <Sign style={{ gap: 10, minHeight: 210 }}>
        <T jp size={24}>{s.heading || x.title}</T>
        {["intro", "pattern", "summary", "opening"].includes(scene.kind) && <T size={17}>{meanOf(s, lang)}</T>}
        {["pattern", "summary"].includes(scene.kind) && s.formation ? <T jp size={18} color={C.yellow}>{s.formation}</T> : null}
        {example && <View style={{ gap: 4 }}><Ruby ruby={example.tokens.length ? ruby(example.tokens) : [{ s: example.ja }]} size={22} /><T>{(lang === "id" && example.id) || example.en}</T></View>}
        {ask && <View style={{ gap: 6 }}><T jp size={18}>{ask.stem}</T>{ask.options.map((o, i) => <T key={i} jp size={17} color={scene.kind === "answer" && i === ask.answer ? C.yellow : undefined}>{`${i + 1}  ${o.text}`}</T>)}</View>}
        {scene.points.map((p, i) => <T key={i} size={17}>{`・${p[lang]}`}</T>)}
      </Sign>
      <Controls on={sound.now === id} press={() => { if (sound.now === id) { setPlaying(false); stop(); } else play(playing || at + 1 < x.scenes.length || sound.failed ? at : 0); }} value={(at + 1) / x.scenes.length} time={`${at + 1}/${x.scenes.length}`} seek={(p) => { const n = Math.min(x.scenes.length - 1, Math.floor(p * x.scenes.length)); if (n !== at) play(n); }} line={(sub && lines.lines?.[at]) || scene.say[lang]} />
      {sound.failed && <Notice>{t("Suaranya belum bisa diputar. Tulisannya tetap bisa dibaca.", "The audio can't play yet. You can still read the text.", "音声を再生できません。文は読めます。")}</Notice>}
      <Card><SubChoice sub={sub} error={lines.error} waiting={!lines.lines} /></Card>
      <T size={14}>{t("Suara dibuat mesin.", "Machine-made voice.", "機械音声です。")}</T>
      <Sources kind="voice" />
    </>
  );
}
