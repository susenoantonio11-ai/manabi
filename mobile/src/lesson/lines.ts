/** Enam kelas dan daftar pertemuannya (Roadmap Kelas). Isinya dari data yang sama dengan web. */
import { useEffect, useState } from "react";
import CHOUKAI from "@/content/choukai.json";
import INTRO from "@/content/intro.json";
import READING from "@/content/reading.json";
import { load, type ApiError } from "@/lib/api";
import { atom, useAtom } from "@/lib/atom";
import { say, pick, useSay, type Lang, type Say } from "@/lib/i18n";
import { boardsAtom } from "@/lib/texts";
import { useSession } from "@/lib/session";

export const LINES = ["intro", "vocabulary", "kanji", "grammar", "reading", "choukai"] as const;
export type LineId = (typeof LINES)[number];
export const isLine = (x: unknown): x is LineId => LINES.includes(x as LineId);
export const LINE: Record<LineId, { sign: string; name: string; color: string; about: (t: Say) => string }> = {
  intro: { sign: "あ", name: "Introduce to Japanese", color: "#ff9e8a", about: (t) => t("Huruf Jepang dan 65 hari pertama", "Japanese letters and the first 65 days", "ひらがな・カタカナと最初の65日") },
  vocabulary: { sign: "語", name: "Vocabulary Master Class", color: "#7fd0c4", about: (t) => t("Sepuluh kata setiap pertemuan", "Ten words in every lesson", "毎回10語ずつ") },
  kanji: { sign: "漢", name: "Kanji Master Class", color: "#ffd45e", about: (t) => t("Sepuluh kanji setiap pertemuan", "Ten kanji in every lesson", "毎回10字ずつ") },
  grammar: { sign: "文", name: "Grammar Master Class", color: "#c3bdf8", about: (t) => t("Satu pola kalimat setiap pertemuan", "One sentence pattern in every lesson", "毎回ひとつの文型") },
  reading: { sign: "読", name: "Reading Master Class", color: "#ffb68a", about: (t) => t("Dari pengumuman sampai berita", "From notices to the news", "お知らせからニュースまで") },
  choukai: { sign: "話", name: "Daily Conversation Class", color: "#a8d5f5", about: (t) => t("Mendengar percakapan sehari-hari", "Listening to everyday conversations", "毎日の会話を聞く") },
};

export type Stop = { id: string; /** Kunci catatan di server, jadi selesai di sini juga selesai di web. */ key: string; title: string; sub: string; done: boolean; /** Bagian Roadmap Kelas tempat pelajaran ini. */ group: string; /** Keterangan kecil di kanan, misalnya papan yang sudah selesai. */ mark?: string };
export type SetRow = { id: string; level: number; number: number; word_count: number; mastered: number };
export type ModuleRow = { number: number; levels: number[]; size: number; chars: string; mastered: number };
export type GrammarRow = { id: string; pattern: string; meaning_id: string; meaning_en: string | null; jlpt_level: number; state: { status: string } };
type Letters = { kind: "letters"; day: number; id: string; was?: string; range: string; number: number; script: string };
type DayRow = { kind: "day"; day: number; id: string; number: number; title: string };
export const TEN = 10;

/** Kunci pelajaran yang selesai, dari server dan dari ponsel ini. */
export const doneAtom = atom<string[]>("done", [], true);
export const markDone = (key: string) => doneAtom.set((l) => (l.includes(key) ? l : [...l, key]));

type Data = { sets?: SetRow[]; modules?: ModuleRow[]; grammar?: GrammarRow[] };
const LEVELS = [5, 4, 3, 2, 1];

/** Data daftar satu kelas. Intro, reading, dan choukai ada di dalam aplikasi, jadi tidak menunggu server. */
export async function lineData(line: LineId): Promise<Data> {
  if (line === "vocabulary") return { sets: (await Promise.all(LEVELS.map((l) => load<{ items: SetRow[] }>(`/vocab/sets?level=${l}`)))).flatMap((x) => x.items) };
  if (line === "kanji") return { modules: (await load<{ modules: ModuleRow[] }>("/kanji-library/modules")).modules };
  if (line === "grammar") return { grammar: (await Promise.all(LEVELS.map((l) => load<GrammarRow[]>(`/grammar?level=${l}`)))).flat() };
  return {};
}
const syncDone = async (line: LineId) => {
  const notes = await load<{ lesson_key: string; finished_at: string | null }[]>(`/study/notes?course=${line}&limit=100`);
  const fresh = notes.filter((n) => n.finished_at && !doneAtom.get().includes(n.lesson_key)).map((n) => n.lesson_key);
  if (fresh.length) doneAtom.set((l) => [...l, ...fresh]);
};

export function stopsOf(line: LineId, data: Data, done: readonly string[], lang: Lang): Stop[] {
  const t = say(lang);
  const has = new Set(done);
  const lesson = (n: number) => t(`Pertemuan ${n}`, `Lesson ${n}`, `第${n}回`);
  const boards = (id: string) => {
    const n = boardsAtom.get()[id]?.length;
    return n ? t(`${n} dari 5`, `${n} of 5`, `5つ中${n}`) : undefined;
  };
  const module = (n: number) => {
    const m = INTRO.modules.find((x) => n >= x.days[0] && n <= x.days[1])!;
    if (m.key === "hiragana" || m.key === "katakana") return m.key === "hiragana" ? "Hiragana" : "Katakana";
    return t(`Hari ${m.days[0]} sampai ${m.days[1]}`, `Days ${m.days[0]} to ${m.days[1]}`, `${m.days[0]}〜${m.days[1]}日目`);
  };
  if (line === "intro")
    return (INTRO.lessons as (Letters | DayRow)[]).map((l) => {
      const key = `lesson:intro-${l.id}`;
      if (l.kind === "day") return { id: l.id, key, title: t(`Hari ${l.number}`, `Day ${l.number}`, `${l.number}日目`), sub: l.title, done: has.has(key), group: module(l.day) };
      const name = l.script === "hiragana" ? "Hiragana" : "Katakana";
      return { id: l.id, key, title: l.range, sub: `${name}, ${lesson(l.number)}`, done: has.has(key) || (!!l.was && has.has(`lesson:intro-${l.was}`)), group: module(l.day) };
    });
  if (line === "vocabulary")
    return (data.sets ?? []).flatMap((s) =>
      Array.from({ length: Math.ceil(s.word_count / TEN) }, (_, i) => {
        const key = `lesson:vocab-${s.id}-${i + 1}`;
        const [a, b] = [i * TEN + 1, Math.min(s.word_count, (i + 1) * TEN)];
        return { id: `${s.id}.${i + 1}`, key, title: t(`Kata ${a} – ${b}`, `Words ${a} – ${b}`, `${a} – ${b}語`), sub: `N${s.level}, Set ${s.number}, ${lesson(i + 1)}`, done: has.has(key) || s.mastered >= s.word_count, group: `N${s.level}, Set ${s.number}` };
      }),
    );
  if (line === "kanji")
    return (data.modules ?? []).flatMap((m) =>
      Array.from({ length: Math.ceil(m.size / TEN) }, (_, i) => {
        const key = `lesson:kanji-${m.number}-${i + 1}`;
        return { id: `${m.number}.${i + 1}`, key, title: [...m.chars].slice(i * TEN, i * TEN + 5).join(""), sub: `N${m.levels[0]}, ${t(`Modul ${m.number}`, `Module ${m.number}`, `モジュール${m.number}`)}, ${lesson(i + 1)}`, done: has.has(key) || m.mastered >= m.size, group: `${t(`Modul ${m.number}`, `Module ${m.number}`, `モジュール${m.number}`)}, N${m.levels[0]}` };
      }),
    );
  if (line === "grammar")
    return (data.grammar ?? []).map((g) => ({ id: g.id, key: `grammar:${g.id}`, title: g.pattern, sub: (lang === "id" && g.meaning_id) || g.meaning_en || g.meaning_id, done: has.has(`grammar:${g.id}`) || g.state.status === "familiar" || g.state.status === "mastered", group: `N${g.jlpt_level}` }));
  if (line === "reading") return READING.map((r) => ({ id: r.id, mark: boards(r.id), key: `lesson:reading-${r.id}`, title: r.title.replace(/\u3000/g, ""), sub: `N${r.level}, ${pick(lang, r.name)}`, done: has.has(`lesson:reading-${r.id}`), group: `N${r.level}` }));
  return CHOUKAI.map((c) => ({ id: c.id, key: `lesson:choukai-${c.id}`, title: c.ja, sub: `N${c.level}, ${pick(lang, c.place)}`, done: has.has(`lesson:choukai-${c.id}`), group: `N${c.level}` }));
}
export const currentOf = (stops: Stop[]) => {
  const i = stops.findIndex((s) => !s.done);
  return i < 0 ? stops.length - 1 : i;
};

const LOCAL: LineId[] = ["intro", "reading", "choukai"];
export function useLine(line: LineId) {
  const { lang } = useSay();
  const done = useAtom(doneAtom);
  const { state } = useSession();
  const [st, setSt] = useState<{ line: LineId; data: Data | null; error?: ApiError }>({ line, data: LOCAL.includes(line) ? {} : null });
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (state !== "in") return;
    let alive = true;
    void syncDone(line).catch(() => undefined); // tanpa internet: tanda selesai di ponsel tetap dipakai
    if (!LOCAL.includes(line))
      lineData(line)
        .then((data) => alive && setSt({ line, data }))
        .catch((error: ApiError) => alive && setSt({ line, data: null, error }));
    return () => {
      alive = false;
    };
  }, [line, state, round]);
  const data = LOCAL.includes(line) ? {} : st.line === line ? st.data : null;
  const stops = data ? stopsOf(line, data, done, lang) : null;
  return { stops, at: stops ? currentOf(stops) : 0, error: st.line === line ? st.error : undefined, retry: () => setRound((n) => n + 1) };
}
/** Kelas yang terakhir dipilih siswa, dipakai Beranda dan pengingat. */
export const minutesAtom = atom<10 | 25 | 45>("minutes", 10);
export const lineAtom = atom<LineId>("line", "intro", true);
