/**
 * Arti kanji, kosakata, dan contoh kalimat dalam bahasa yang dipilih siswa (docs/169). Inggris dan Indonesia yang sudah ada di
 * datanya langsung dipakai. Sisanya ditanyakan ke server sekaligus: yang sudah tersimpan dulu, lalu yang belum ada diterjemahkan
 * AI sekali untuk semua siswa. Tamu hanya membaca yang sudah tersimpan. Selama belum ada, yang tampil arti Inggrisnya.
 */
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import { useVisitor } from "@/components/portal/student-session";
import { api } from "./api";
import { useI18n } from "./i18n/auth-i18n";
import { TRANSLATE_LANGS } from "./translate-langs";

/** ai = wajib ditandai. waiting = masih disiapkan, sementara ini arti Inggrisnya. */
export type Meaning = { text: string; lang: string; ai: boolean; waiting?: boolean };
type Kind = "kanji" | "words" | "sentences";
type Ask = { lang: string; kind: Kind; key: string };
type Origin = string | null | undefined;
type KanjiText = { character: string; meaning_id: string | null; meaning_id_origin?: Origin; meanings_en: string[] };
type WordText = { term: string; reading: string; meaning_id: string | null; meaning_id_origin?: Origin; meanings_en: string[] };
/** Contoh kata (dengan bacaannya) atau contoh kalimat. */
type ExampleText = { ja: string; id?: string | null; en?: string | null; id_origin?: Origin };

const SAVED = "manabi.meaning.lang";
const BATCH = 40; // MEANINGS_BATCH di server
const LONGEST: Record<Kind, number> = { kanji: 2, words: 64, sentences: 500 };
const REST = 60_000;
const item = z.object({ key: z.string(), text: z.string(), ai: z.boolean() });
const schema = z.object({ kanji: z.array(item), words: z.array(item), sentences: z.array(item) });

/** null = tidak ada terjemahannya, "wait" = sedang ditanyakan. */
const found = new Map<string, { text: string; ai: boolean } | "wait" | null>();
const listeners = new Set<() => void>();
let version = 0;
let picked: string | null | undefined;
let student = false;
let queue: Ask[] = [];
let running = false;
let restUntil = 0;

const idOf = (x: Ask) => `${x.lang}|${x.kind}|${x.key}`;
const changed = () => {
  version++;
  listeners.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

function readPicked() {
  if (picked === undefined) {
    try {
      const v = window.localStorage.getItem(SAVED);
      picked = TRANSLATE_LANGS.some((l) => l.code === v) ? v : null;
    } catch {
      picked = null;
    }
  }
  return picked;
}
export function pickMeaningLang(code: string) {
  picked = code;
  try {
    window.localStorage.setItem(SAVED, code);
  } catch {
    /* localStorage diblokir */
  }
  changed();
}

/** Tamu yang baru masuk sebagai siswa bisa melengkapi arti yang tadi belum ada. */
function setStudent(yes: boolean) {
  if (yes && !student) for (const [id, x] of found) if (x === null) found.delete(id);
  student = yes;
}

async function send(path: string, asks: Ask[]) {
  const of = (kind: Kind) => asks.filter((x) => x.kind === kind).map((x) => x.key);
  const body = { lang: asks[0].lang, kanji: of("kanji"), words: of("words").map((x) => x.split("|")), sentences: of("sentences") };
  const got = await api(path, schema, { method: "POST", body });
  for (const kind of ["kanji", "words", "sentences"] as const) for (const x of got[kind]) found.set(idOf({ lang: asks[0].lang, kind, key: x.key }), { text: x.text, ai: x.ai });
  changed();
  return asks.filter((x) => found.get(idOf(x)) === "wait");
}

/** Yang terakhir diminta didahulukan, karena itulah yang sedang dilihat siswa. */
function take(from: Ask[]) {
  const lang = from.at(-1)!.lang;
  const now = from.filter((x) => x.lang === lang).slice(-BATCH);
  return [now, from.filter((x) => !now.includes(x))] as const;
}

async function run() {
  running = true;
  let missing: Ask[] = [];
  while (queue.length || missing.length) {
    const stored = queue.length > 0;
    const [now, rest] = take(stored ? queue : missing);
    if (stored) queue = rest;
    else missing = rest;
    const giveUp = (xs: Ask[]) => xs.forEach((x) => found.set(idOf(x), null));
    const tryLater = () => {
      giveUp(now);
      window.setTimeout(() => now.forEach((x) => found.get(idOf(x)) === null && found.delete(idOf(x))), REST);
    };
    try {
      if (stored) missing.push(...(await send("/study/meanings", now)));
      else if (!student) giveUp(now);
      else if (Date.now() < restUntil) tryLater();
      else giveUp(await send("/study/meanings/make", now));
    } catch {
      // AI mati, jatahnya habis, atau sambungan putus: arti Inggris tetap tampil, dan dicoba lagi sesudah jeda
      restUntil = Date.now() + REST;
      tryLater();
    }
    changed();
  }
  running = false;
}

function want(ask: Ask): Meaning | null {
  const hit = found.get(idOf(ask));
  if (hit === undefined) {
    found.set(idOf(ask), "wait");
    queue.push(ask);
    // Satu layar meminta banyak arti berurutan, jadi dikumpulkan dulu
    if (!running) {
      running = true;
      window.setTimeout(() => void run(), 30);
    }
  }
  return hit && hit !== "wait" ? { ...hit, lang: ask.lang } : null;
}

const isAi = (origin: Origin) => origin === "ai_generated";

function make(lang: string, ready: boolean) {
  const pick = (kind: Kind, key: string, en: string, own: string | null | undefined, origin: Origin): Meaning => {
    const english = { text: en, lang: "en", ai: false };
    if (own && (lang === "id" || !en)) return { text: own, lang: "id", ai: isAi(origin) };
    // Kalimat contohnya sudah bahasa Jepang, jadi tidak diterjemahkan ke やさしい日本語
    if (lang === "en" || !en || (lang === "ja" && kind === "sentences") || key.length > LONGEST[kind]) return english;
    if (!ready) return { ...english, waiting: true };
    const ask = { lang, kind, key };
    return want(ask) ?? { ...english, waiting: found.get(idOf(ask)) === "wait" };
  };
  const kanji = (k: KanjiText, n = 3) => pick("kanji", k.character, k.meanings_en.slice(0, n).join(", "), k.meaning_id, k.meaning_id_origin);
  const word = (w: WordText, n = 2) => pick("words", `${w.term}|${w.reading || w.term}`, w.meanings_en.slice(0, n).join(", "), w.meaning_id, w.meaning_id_origin);
  /** Untuk kuis dan permainan: semuanya satu bahasa, supaya jawabannya tidak ketahuan dari bahasanya. */
  const same = <T,>(xs: T[], of: (x: T) => Meaning, english: (x: T) => string) => {
    const all = xs.map(of);
    return all.every((m) => m.lang === lang) ? all.map((m) => m.text) : xs.map(english);
  };
  return {
    lang,
    kanji,
    word,
    example: (x: ExampleText) => pick("sentences", x.ja, x.en ?? "", x.id, x.id_origin),
    exampleWord: (x: ExampleText & { reading?: string | null }) => pick("words", `${x.ja}|${x.reading || x.ja}`, x.en ?? "", x.id, x.id_origin),
    sameKanji: (ks: KanjiText[]) => same(ks, (k) => kanji(k), (k) => k.meanings_en.slice(0, 3).join(", ") || k.meaning_id || ""),
    sameWords: (ws: WordText[]) => same(ws, (w) => word(w), (w) => w.meanings_en.slice(0, 2).join(", ") || w.meaning_id || ""),
  };
}
export type Meanings = ReturnType<typeof make>;

/** Bahasa arti: pilihan siswa di perangkat ini, kalau belum memilih mengikuti bahasa situs. */
export function useMeanings(): Meanings {
  const { locale } = useI18n();
  const visitor = useVisitor();
  const now = useSyncExternalStore(subscribe, () => version, () => 0);
  const saved = useSyncExternalStore(subscribe, readPicked, () => null);
  useEffect(() => setStudent(!!visitor && visitor !== "other"), [visitor]);
  return useMemo(
    () => make(saved ?? (locale === "id" ? "id" : "en"), !!visitor),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- now = isi simpanan berubah
    [saved, locale, visitor, now],
  );
}

/** Keadaan bahasa ini untuk keterangan di pemilihnya. */
export function meaningState(lang: string): "wait" | "partial" | null {
  let partial = false;
  for (const [id, x] of found) {
    if (!id.startsWith(`${lang}|`)) continue;
    if (x === "wait") return "wait";
    if (x === null) partial = true;
  }
  return partial ? "partial" : null;
}
